import { NextRequest, NextResponse } from 'next/server';
import {
  verifyPaddleWebhookSignature,
  parsePaddleWebhookEvent,
  PLAN_CATALOG,
} from '@/lib/billing/paddle';
import { setTenantBudgetLimit } from '@/lib/security/usage-budget';
import { setTenantKillSwitch } from '@/lib/security/kill-switch';
import { db, isDbConfigured } from '@/lib/db';
import { clerkClient } from '@clerk/nextjs/server';
import { isClerkConfigured } from '@/lib/auth/clerk-config';

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!webhookSecret?.trim()) {
    return NextResponse.json(
      { error: 'PADDLE_WEBHOOK_SECRET is not configured' },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get('paddle-signature');
  const check = verifyPaddleWebhookSignature(rawBody, signature, webhookSecret);

  if (!check.valid) {
    return NextResponse.json(
      { error: 'Invalid webhook signature', reason: check.reason },
      { status: 401 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const event = parsePaddleWebhookEvent(payload);
  const tenantKey = event.organizationId || event.userId;

  if (tenantKey && event.plan) {
    const limit =
      event.status === 'canceled'
        ? PLAN_CATALOG.free.monthlyCreditLimit
        : PLAN_CATALOG[event.plan].monthlyCreditLimit;
    setTenantBudgetLimit(tenantKey, limit);
  }

  if (tenantKey && event.status === 'past_due') {
    setTenantKillSwitch(tenantKey, true, 'Paddle subscription past_due');
  } else if (tenantKey && event.status === 'active') {
    setTenantKillSwitch(tenantKey, false);
  }

  if (isDbConfigured && event.organizationId && event.status !== 'unknown') {
    try {
      await db.organization.update({
        where: { id: event.organizationId },
        data: {
          subscriptionStatus: event.status,
          ...(event.subscriptionId ? { subscriptionId: event.subscriptionId } : {}),
          ...(event.paddleCustomerId ? { stripeCustomerId: event.paddleCustomerId } : {}),
          ...(event.plan && event.status !== 'canceled'
            ? {
                plan: event.plan,
                monthlyScrapeQuota: PLAN_CATALOG[event.plan].monthlyCreditLimit,
              }
            : event.status === 'canceled'
              ? {
                  plan: 'free',
                  monthlyScrapeQuota: PLAN_CATALOG.free.monthlyCreditLimit,
                }
              : {}),
        },
      });
    } catch (err) {
      console.error('[paddle-webhook] failed to update organization:', err);
    }
  }

  if (isClerkConfigured() && event.userId?.startsWith('user_') && event.plan) {
    try {
      const client = await clerkClient();
      const nextPlan = event.status === 'canceled' ? 'free' : event.plan;
      await client.users.updateUserMetadata(event.userId, {
        publicMetadata: { plan: nextPlan, subscriptionStatus: event.status },
      });
    } catch (err) {
      console.error('[paddle-webhook] failed to sync Clerk metadata:', err);
    }
  }

  return NextResponse.json({
    received: true,
    eventType: event.eventType,
    status: event.status,
    plan: event.plan,
  });
}
