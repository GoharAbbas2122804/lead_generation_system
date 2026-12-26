import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { addActivity } from '@/lib/store';
import { normalizeEmail, suppressEmail } from '@/lib/email/suppression';
import { recordBounceOutcome } from '@/lib/security/kill-switch';

const SVIX_TOLERANCE_SECONDS = 300;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ResendWebhookData {
  tags?: { leadId?: unknown; userId?: unknown; tenantId?: unknown } | Array<{ name?: unknown; value?: unknown }>;
  userId?: unknown;
  tenantId?: unknown;
  to?: unknown[] | unknown;
  email?: unknown;
  [key: string]: unknown;
}

export interface ResendWebhookPayload {
  type?: unknown;
  data?: ResendWebhookData;
}

export interface ResendWebhookResult {
  received: true;
  eventType: string;
  suppressed: boolean;
  reason?: 'bounce' | 'complaint';
  recipient?: string;
  leadId?: string;
}

function extractTagValue(tags: unknown, key: string): string {
  if (tags && typeof tags === 'object' && !Array.isArray(tags)) {
    const val = (tags as Record<string, unknown>)[key];
    return typeof val === 'string' ? val.trim() : '';
  }
  if (Array.isArray(tags)) {
    const entry = tags.find(
      (tag): tag is { name?: unknown; value?: unknown } =>
        Boolean(tag) && typeof tag === 'object' && (tag as { name?: unknown }).name === key
    );
    return typeof entry?.value === 'string' ? entry.value.trim() : '';
  }
  return '';
}

function extractLeadId(tags: unknown): string {
  return extractTagValue(tags, 'leadId');
}

function extractTenantId(data: ResendWebhookData | undefined): string {
  const fromTags =
    extractTagValue(data?.tags, 'userId') || extractTagValue(data?.tags, 'tenantId');
  if (fromTags) return fromTags;
  if (typeof data?.userId === 'string' && data.userId.trim()) return data.userId.trim();
  if (typeof data?.tenantId === 'string' && data.tenantId.trim()) return data.tenantId.trim();
  return '';
}

function extractRecipientEmail(data: ResendWebhookData | undefined): string {
  const raw =
    Array.isArray(data?.to) && typeof data.to[0] === 'string'
      ? data.to[0]
      : typeof data?.to === 'string'
        ? data.to
        : typeof data?.email === 'string'
          ? data.email
          : '';
  const normalized = normalizeEmail(raw);
  return EMAIL_PATTERN.test(normalized) ? normalized : '';
}

function decodeWebhookSecret(secret: string): Buffer {
  if (secret.startsWith('whsec_')) {
    return Buffer.from(secret.slice('whsec_'.length), 'base64');
  }
  return Buffer.from(secret, 'utf8');
}

/**
 * Verifies a Svix/Resend HMAC-SHA256 webhook signature.
 * Allows unsigned payloads when no secret is configured (local dev/tests).
 */
export function verifyResendWebhookSignature(
  rawBody: string,
  headers: Headers,
  secret?: string
): boolean {
  const resolvedSecret = (secret ?? process.env.RESEND_WEBHOOK_SECRET ?? '').trim();
  if (!resolvedSecret) {
    return true;
  }

  const svixId = headers.get('svix-id')?.trim() || '';
  const svixTimestamp = headers.get('svix-timestamp')?.trim() || '';
  const svixSignature = headers.get('svix-signature')?.trim() || '';
  if (!svixId || !svixTimestamp || !svixSignature) {
    return false;
  }

  const timestampSec = Number(svixTimestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(timestampSec) || Math.abs(nowSec - timestampSec) > SVIX_TOLERANCE_SECONDS) {
    return false;
  }

  const key = decodeWebhookSecret(resolvedSecret);
  if (key.length === 0) {
    return false;
  }

  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(signedContent, 'utf8')
    .digest('base64');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  const signatures = svixSignature.split(/\s+/).filter(Boolean);
  for (const entry of signatures) {
    const commaIdx = entry.indexOf(',');
    if (commaIdx <= 0) continue;
    const version = entry.slice(0, commaIdx);
    const sigValue = entry.slice(commaIdx + 1);
    if (version !== 'v1' || !sigValue) continue;

    const actualBuf = Buffer.from(sigValue, 'utf8');
    if (actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return true;
    }
  }

  return false;
}

/**
 * Processes a parsed Resend webhook payload: closes the bounce/complaint flywheel
 * by suppressing undeliverable addresses and recording lead activity.
 */
export async function processResendWebhookEvent(
  payload: ResendWebhookPayload
): Promise<ResendWebhookResult> {
  const eventType = typeof payload?.type === 'string' ? payload.type : '';
  const data = payload?.data;
  const leadId = extractLeadId(data?.tags);
  const tenantId = extractTenantId(data);
  const recipient = extractRecipientEmail(data);

  if (eventType === 'email.bounced' || eventType === 'email.complained') {
    const reason = eventType === 'email.bounced' ? 'bounce' : 'complaint';
    let suppressed = false;

    if (tenantId) {
      const outcome = recordBounceOutcome(tenantId, true);
      if (outcome.tripped) {
        console.warn(
          `[KillSwitch] Outbound auto-paused for tenant ${tenantId}: bounce rate ${(outcome.bounceRate * 100).toFixed(1)}% after ${eventType}.`
        );
      }
    }

    if (recipient) {
      await suppressEmail(recipient, reason, leadId || undefined);
      suppressed = true;
    }

    if (suppressed) {
      await addActivity({
        leadId,
        type: 'note_added',
        description:
          reason === 'bounce'
            ? `Hard bounce detected for ${recipient} — email suppressed and marked unverified.`
            : `Spam complaint received for ${recipient} — email suppressed and marked unverified.`,
        metadata: data as Record<string, unknown> | undefined,
      });
    } else if (leadId) {
      await addActivity({
        leadId,
        type: 'note_added',
        description:
          reason === 'bounce'
            ? 'Bounce event received without a valid recipient address; no email suppressed.'
            : 'Complaint event received without a valid recipient address; no email suppressed.',
        metadata: data as Record<string, unknown> | undefined,
      });
    }

    return {
      received: true,
      eventType,
      suppressed,
      reason,
      recipient: recipient || undefined,
      leadId: leadId || undefined,
    };
  }

  if (eventType === 'email.delivered' || eventType === 'email.sent') {
    if (tenantId) {
      const outcome = recordBounceOutcome(tenantId, false);
      if (outcome.tripped) {
        console.warn(
          `[KillSwitch] Outbound auto-paused for tenant ${tenantId}: bounce rate ${(outcome.bounceRate * 100).toFixed(1)}% after ${eventType}.`
        );
      }
    }
  }

  if (eventType === 'email.opened' || eventType === 'email.clicked' || eventType === 'email.replied') {
    const type =
      eventType === 'email.opened'
        ? 'email_opened'
        : eventType === 'email.clicked'
          ? 'email_clicked'
          : 'email_replied';
    const displayRecipient = recipient || 'lead';
    await addActivity({
      leadId,
      type,
      description: `${eventType.replace('email.', '')} event received for ${displayRecipient}.`,
      metadata: data as Record<string, unknown> | undefined,
    });
  }

  return {
    received: true,
    eventType,
    suppressed: false,
    recipient: recipient || undefined,
    leadId: leadId || undefined,
  };
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
    if (secret && !verifyResendWebhookSignature(rawBody, req.headers, secret)) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }

    const payload = (rawBody ? JSON.parse(rawBody) : {}) as ResendWebhookPayload;
    const result = await processResendWebhookEvent(payload);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Webhook processing error.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
