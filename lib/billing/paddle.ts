import crypto from 'crypto';

// Phase 2: `enterprise` tier (dedicated proxy pools, SSO, custom SLA) deferred until infra is built.
export type PlanTier = 'free' | 'pro' | 'agency';

export interface PlanSpec {
  id: PlanTier;
  name: string;
  priceUsdMonthly: number;
  monthlyCreditLimit: number;
  concurrentJobs: number;
  priceEnvKey: string | null;
}

export const PLAN_CATALOG: Record<PlanTier, PlanSpec> = {
  free: {
    id: 'free',
    name: 'Free Explorer',
    priceUsdMonthly: 0,
    monthlyCreditLimit: 100,
    concurrentJobs: 1,
    priceEnvKey: null,
  },
  pro: {
    id: 'pro',
    name: 'Pro Growth',
    priceUsdMonthly: 49,
    monthlyCreditLimit: 2500,
    concurrentJobs: 5,
    priceEnvKey: 'PADDLE_PRICE_ID_PRO',
  },
  agency: {
    id: 'agency',
    name: 'Agency Scale',
    priceUsdMonthly: 149,
    monthlyCreditLimit: 10000,
    concurrentJobs: 20,
    priceEnvKey: 'PADDLE_PRICE_ID_AGENCY',
  },
};

export interface PaddleSignatureResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies Paddle Billing v2 webhook signature header:
 * `Paddle-Signature: ts=<unix_seconds>;h1=<hex_hmac_sha256>`
 * Signed payload format: `${ts}:${rawBody}`
 */
export function verifyPaddleWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  webhookSecret: string | null | undefined,
  toleranceSeconds = 300,
  nowUnixSeconds = Math.floor(Date.now() / 1000)
): PaddleSignatureResult {
  if (!webhookSecret || !webhookSecret.trim()) {
    return { valid: false, reason: 'PADDLE_WEBHOOK_SECRET is not configured' };
  }
  if (!signatureHeader || !signatureHeader.trim()) {
    return { valid: false, reason: 'Missing Paddle-Signature header' };
  }

  let ts: string | undefined;
  const hashes: string[] = [];

  for (const part of signatureHeader.split(';')) {
    const [k, v] = part.trim().split('=', 2);
    if (k === 'ts' && v) ts = v;
    if (k === 'h1' && v) hashes.push(v);
  }

  if (!ts || hashes.length === 0) {
    return { valid: false, reason: 'Malformed Paddle-Signature header' };
  }

  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || Math.abs(nowUnixSeconds - tsNum) > toleranceSeconds) {
    return { valid: false, reason: 'Webhook timestamp outside tolerance window' };
  }

  const expectedHex = crypto
    .createHmac('sha256', webhookSecret.trim())
    .update(`${ts}:${rawBody}`, 'utf8')
    .digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  for (const h1 of hashes) {
    if (!/^[0-9a-fA-F]+$/.test(h1) || h1.length !== expectedHex.length) continue;
    const candidateBuf = Buffer.from(h1, 'hex');
    if (crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
      return { valid: true };
    }
  }

  return { valid: false, reason: 'Signature mismatch' };
}

export interface NormalizedPaddleEvent {
  eventType: string;
  subscriptionId: string | null;
  paddleCustomerId: string | null;
  status: 'active' | 'past_due' | 'canceled' | 'unknown';
  plan: PlanTier | null;
  organizationId: string | null;
  userId: string | null;
  monthlyCreditLimit: number | null;
}

export function resolvePlanFromPriceId(priceId: string | null | undefined): PlanTier | null {
  if (!priceId) return null;
  for (const tier of ['pro', 'agency'] as PlanTier[]) {
    const envKey = PLAN_CATALOG[tier].priceEnvKey;
    if (envKey && process.env[envKey] && process.env[envKey] === priceId) {
      return tier;
    }
  }
  return null;
}

export function normalizePaddleStatus(raw: string | undefined): NormalizedPaddleEvent['status'] {
  switch ((raw || '').toLowerCase()) {
    case 'active':
    case 'trialing':
    case 'completed':
      return 'active';
    case 'past_due':
    case 'paused':
      return 'past_due';
    case 'canceled':
    case 'cancelled':
      return 'canceled';
    default:
      return 'unknown';
  }
}

export function parsePaddleWebhookEvent(payload: unknown): NormalizedPaddleEvent {
  const evt = (payload && typeof payload === 'object' ? payload : {}) as Record<string, any>;
  const data = (evt.data && typeof evt.data === 'object' ? evt.data : {}) as Record<string, any>;
  const custom = (data.custom_data && typeof data.custom_data === 'object'
    ? data.custom_data
    : {}) as Record<string, any>;

  const firstPriceId: string | undefined =
    data.items?.[0]?.price?.id ?? data.items?.[0]?.price_id;
  const planFromCustom =
    typeof custom.plan === 'string' && custom.plan in PLAN_CATALOG
      ? (custom.plan as PlanTier)
      : null;
  const plan = resolvePlanFromPriceId(firstPriceId) ?? planFromCustom;

  const status =
    evt.event_type === 'subscription.canceled'
      ? 'canceled'
      : evt.event_type === 'subscription.past_due'
        ? 'past_due'
        : normalizePaddleStatus(data.status);

  return {
    eventType: String(evt.event_type || 'unknown'),
    subscriptionId: typeof data.id === 'string' ? data.id : null,
    paddleCustomerId: typeof data.customer_id === 'string' ? data.customer_id : null,
    status,
    plan,
    organizationId: typeof custom.organizationId === 'string' ? custom.organizationId : null,
    userId: typeof custom.userId === 'string' ? custom.userId : null,
    monthlyCreditLimit: plan ? PLAN_CATALOG[plan].monthlyCreditLimit : null,
  };
}

export interface PaddleCheckoutRequest {
  plan: PlanTier;
  customerEmail?: string;
  organizationId?: string;
  userId?: string;
}

export interface PaddleCheckoutConfig {
  configured: boolean;
  environment?: 'sandbox' | 'production';
  priceId?: string;
  customData?: Record<string, string>;
  missingEnvKeys?: string[];
}

export function buildPaddleCheckoutConfig(req: PaddleCheckoutRequest): PaddleCheckoutConfig {
  const spec = PLAN_CATALOG[req.plan];
  if (!spec || spec.id === 'free' || !spec.priceEnvKey) {
    return { configured: true, customData: { plan: 'free' } };
  }

  const missing: string[] = [];
  if (!process.env.PADDLE_API_KEY?.trim()) missing.push('PADDLE_API_KEY');
  const priceId = process.env[spec.priceEnvKey]?.trim();
  if (!priceId) missing.push(spec.priceEnvKey);

  if (missing.length > 0) {
    return { configured: false, missingEnvKeys: missing };
  }

  const customData: Record<string, string> = { plan: spec.id };
  if (req.organizationId) customData.organizationId = req.organizationId;
  if (req.userId) customData.userId = req.userId;

  const env = process.env.PADDLE_ENV === 'production' ? 'production' : 'sandbox';
  return { configured: true, environment: env, priceId, customData };
}
