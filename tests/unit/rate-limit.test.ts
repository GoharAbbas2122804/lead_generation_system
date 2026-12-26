import assert from 'node:assert/strict';
import { checkRateLimit, getClientIp, resetRateLimitForTest } from '../../lib/security/rate-limit';

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  resetRateLimitForTest();

  // 1. Allows up to limit
  const r1 = checkRateLimit('ip:1.2.3.4', 3, 200);
  const r2 = checkRateLimit('ip:1.2.3.4', 3, 200);
  const r3 = checkRateLimit('ip:1.2.3.4', 3, 200);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 2);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 1);
  assert.equal(r3.allowed, true);
  assert.equal(r3.remaining, 0);

  // 2. Blocks limit + 1 with allowed: false
  const r4 = checkRateLimit('ip:1.2.3.4', 3, 200);
  assert.equal(r4.allowed, false);
  assert.equal(r4.remaining, 0);
  assert.ok(r4.resetAt > Date.now());

  // 3. Independent keys do not interfere
  const other = checkRateLimit('ip:5.6.7.8', 3, 200);
  assert.equal(other.allowed, true);
  assert.equal(other.remaining, 2);

  // 4. Resets after windowMs
  await sleep(230);
  const afterWindow = checkRateLimit('ip:1.2.3.4', 3, 200);
  assert.equal(afterWindow.allowed, true);
  assert.equal(afterWindow.remaining, 2);

  // getClientIp sanity checks
  assert.equal(
    getClientIp(new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' })),
    '203.0.113.10'
  );
  assert.equal(getClientIp(new Headers({ 'x-real-ip': '198.51.100.5' })), '198.51.100.5');
  assert.equal(getClientIp(new Headers()), 'unknown');

  console.log('rate-limit unit tests PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
