import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { buildPaddleCheckoutConfig, PLAN_CATALOG, type PlanTier } from '@/lib/billing/paddle';
import {
  getIdempotentResponse,
  readIdempotencyKey,
  saveIdempotentResponse,
} from '@/lib/resilience/idempotency';
import { extractOrCreateTrace } from '@/lib/observability/tracing';
import { recordApiLatency } from '@/lib/observability/metrics';

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  const trace = extractOrCreateTrace(req.headers);
  const authUser = await getAuthUser(req);
  if (!authUser) {
    recordApiLatency('/api/billing/checkout', performance.now() - startedAt, true);
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { traceparent: trace.traceparent } }
    );
  }

  const idemKey = readIdempotencyKey(req.headers);
  if (idemKey) {
    const cached = await getIdempotentResponse<Record<string, unknown>>(
      `checkout:${authUser.sub}`,
      idemKey
    );
    if (cached) {
      recordApiLatency('/api/billing/checkout', performance.now() - startedAt, false);
      return NextResponse.json(cached.body, {
        status: cached.status,
        headers: {
          'X-Idempotent-Replay': 'true',
          traceparent: trace.traceparent,
        },
      });
    }
  }

  let body: { plan?: string; organizationId?: string };
  try {
    body = await req.json();
  } catch {
    recordApiLatency('/api/billing/checkout', performance.now() - startedAt, true);
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400, headers: { traceparent: trace.traceparent } }
    );
  }

  const plan = body.plan as PlanTier | undefined;
  if (!plan || !(plan in PLAN_CATALOG)) {
    recordApiLatency('/api/billing/checkout', performance.now() - startedAt, true);
    return NextResponse.json(
      { error: 'Invalid plan. Expected free, pro, or agency.' },
      { status: 400, headers: { traceparent: trace.traceparent } }
    );
  }

  const checkout = buildPaddleCheckoutConfig({
    plan,
    customerEmail: authUser.email,
    userId: authUser.sub,
    organizationId: body.organizationId,
  });

  if (!checkout.configured) {
    recordApiLatency('/api/billing/checkout', performance.now() - startedAt, true);
    return NextResponse.json(
      {
        error: 'Paddle billing is not yet configured in environment variables.',
        missingEnvKeys: checkout.missingEnvKeys,
      },
      { status: 503, headers: { traceparent: trace.traceparent } }
    );
  }

  const payload = {
    success: true,
    provider: 'paddle',
    plan,
    ...checkout,
  };

  if (idemKey) {
    await saveIdempotentResponse(`checkout:${authUser.sub}`, idemKey, 200, payload);
  }

  recordApiLatency('/api/billing/checkout', performance.now() - startedAt, false);
  return NextResponse.json(payload, {
    headers: { traceparent: trace.traceparent },
  });
}
