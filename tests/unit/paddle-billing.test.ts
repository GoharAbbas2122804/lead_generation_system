import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyPaddleWebhookSignature,
  parsePaddleWebhookEvent,
  buildPaddleCheckoutConfig,
  PLAN_CATALOG,
} from '../../lib/billing/paddle';

function sign(rawBody: string, secret: string, ts: number): string {
  const h1 = crypto
    .createHmac('sha256', secret)
    .update(`${ts}:${rawBody}`, 'utf8')
    .digest('hex');
  return `ts=${ts};h1=${h1}`;
}

const secret = 'pdl_ntfset_test_secret_12345';
const now = 1_700_000_000;
const body = JSON.stringify({
  event_type: 'subscription.updated',
  data: {
    id: 'sub_01abc',
    customer_id: 'ctm_01xyz',
    status: 'active',
    items: [{ price: { id: 'pri_agency_123' } }],
    custom_data: { organizationId: 'org_1', userId: 'usr_1', plan: 'agency' },
  },
});

// 1. Valid signature passes
assert.deepEqual(
  verifyPaddleWebhookSignature(body, sign(body, secret, now), secret, 300, now),
  { valid: true }
);

// 2. Tampered body fails
const tampered = verifyPaddleWebhookSignature(body + ' ', sign(body, secret, now), secret, 300, now);
assert.equal(tampered.valid, false);
assert.equal(tampered.reason, 'Signature mismatch');

// 3. Stale timestamp (replay attack) fails
const stale = verifyPaddleWebhookSignature(body, sign(body, secret, now - 600), secret, 300, now);
assert.equal(stale.valid, false);
assert.equal(stale.reason, 'Webhook timestamp outside tolerance window');

// 4. Missing secret fails closed
const missingSecret = verifyPaddleWebhookSignature(body, sign(body, secret, now), '', 300, now);
assert.equal(missingSecret.valid, false);

// 5. Missing header fails closed
const missingHeader = verifyPaddleWebhookSignature(body, null, secret, 300, now);
assert.equal(missingHeader.valid, false);

// 6. Event parsing maps price ID & status accurately
process.env.PADDLE_PRICE_ID_AGENCY = 'pri_agency_123';
const parsed = parsePaddleWebhookEvent(JSON.parse(body));
assert.equal(parsed.eventType, 'subscription.updated');
assert.equal(parsed.subscriptionId, 'sub_01abc');
assert.equal(parsed.paddleCustomerId, 'ctm_01xyz');
assert.equal(parsed.status, 'active');
assert.equal(parsed.plan, 'agency');
assert.equal(parsed.organizationId, 'org_1');
assert.equal(parsed.monthlyCreditLimit, PLAN_CATALOG.agency.monthlyCreditLimit);

// 7. Canceled event resolves status = canceled
const canceled = parsePaddleWebhookEvent({
  event_type: 'subscription.canceled',
  data: { id: 'sub_02', status: 'active', custom_data: { plan: 'pro' } },
});
assert.equal(canceled.status, 'canceled');
assert.equal(canceled.plan, 'pro');

// 8. Checkout config reports missing env keys cleanly
delete process.env.PADDLE_API_KEY;
delete process.env.PADDLE_PRICE_ID_PRO;
const unconfigured = buildPaddleCheckoutConfig({ plan: 'pro', userId: 'usr_1' });
assert.equal(unconfigured.configured, false);
assert.deepEqual(unconfigured.missingEnvKeys, ['PADDLE_API_KEY', 'PADDLE_PRICE_ID_PRO']);

// 9. Checkout config succeeds when env vars are set
process.env.PADDLE_API_KEY = 'pdl_sdbx_apikey_test';
process.env.PADDLE_PRICE_ID_PRO = 'pri_pro_999';
process.env.PADDLE_ENV = 'sandbox';
const configured = buildPaddleCheckoutConfig({ plan: 'pro', userId: 'usr_1', organizationId: 'org_1' });
assert.equal(configured.configured, true);
assert.equal(configured.environment, 'sandbox');
assert.equal(configured.priceId, 'pri_pro_999');
assert.deepEqual(configured.customData, { plan: 'pro', organizationId: 'org_1', userId: 'usr_1' });

console.log('ALL PADDLE BILLING TESTS PASSED');
