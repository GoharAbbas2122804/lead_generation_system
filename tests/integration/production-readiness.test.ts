import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {
  comparePassword,
  hashPassword,
  needsPasswordRehash,
} from '../../lib/auth/password';
import { hasRole, requireRoleResponse } from '../../lib/auth/rbac';
import {
  CircuitBreaker,
  CircuitOpenError,
} from '../../lib/resilience/circuit-breaker';
import { fetchWithTimeout } from '../../lib/resilience/fetch-with-timeout';
import {
  getIdempotentResponse,
  saveIdempotentResponse,
} from '../../lib/resilience/idempotency';
import { resetCacheForTest } from '../../lib/cache/redis';
import {
  getLatencySummaries,
  recordApiLatency,
  resetMetricsForTest,
} from '../../lib/observability/metrics';
import {
  extractOrCreateTrace,
  withSpan,
} from '../../lib/observability/tracing';

async function main() {
  delete process.env.REDIS_URL;
  resetCacheForTest();
  resetMetricsForTest();

  // 1. Argon2id hashing + legacy bcrypt compatibility
  const argonHash = await hashPassword('StrongPass123!');
  assert.equal(argonHash.startsWith('$argon2id$'), true);
  assert.equal(needsPasswordRehash(argonHash), false);
  assert.equal(await comparePassword('StrongPass123!', argonHash), true);
  assert.equal(await comparePassword('WrongPass!', argonHash), false);

  const legacyBcrypt = await bcrypt.hash('LegacyPass9!', 4);
  assert.equal(needsPasswordRehash(legacyBcrypt), true);
  assert.equal(await comparePassword('LegacyPass9!', legacyBcrypt), true);

  // 2. RBAC hierarchy & response guards
  assert.equal(hasRole({ role: 'admin' }, 'admin'), true);
  assert.equal(hasRole({ role: 'moderator' }, 'user'), true);
  assert.equal(hasRole({ role: 'user' }, 'admin'), false);
  assert.equal(hasRole(null, 'viewer'), false);
  assert.equal(requireRoleResponse(null, 'user')?.status, 401);
  assert.equal(requireRoleResponse({ role: 'user' }, 'admin')?.status, 403);
  assert.equal(requireRoleResponse({ role: 'admin' }, 'admin'), null);

  // 3. Circuit breaker state transitions: CLOSED -> OPEN -> HALF_OPEN -> CLOSED
  const cb = new CircuitBreaker({ name: 'test-upstream', failureThreshold: 2, cooldownMs: 40 });
  assert.equal(cb.getSnapshot().state, 'CLOSED');
  for (let i = 0; i < 2; i++) {
    await assert.rejects(() => cb.execute(async () => { throw new Error('boom'); }));
  }
  assert.equal(cb.getSnapshot().state, 'OPEN');
  await assert.rejects(
    () => cb.execute(async () => 'should-not-run'),
    (err) => err instanceof CircuitOpenError
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(cb.getSnapshot().state, 'HALF_OPEN');
  const recovered = await cb.execute(async () => 'ok');
  assert.equal(recovered, 'ok');
  assert.equal(cb.getSnapshot().state, 'CLOSED');

  // 4. Idempotency key replay
  await saveIdempotentResponse('checkout:u1', 'idem-123', 200, { sessionId: 'cs_1' }, 60);
  const replayed = await getIdempotentResponse<{ sessionId: string }>('checkout:u1', 'idem-123');
  assert.deepEqual(replayed?.body, { sessionId: 'cs_1' });
  assert.equal(replayed?.status, 200);
  assert.equal(await getIdempotentResponse('checkout:u1', 'other-key'), null);

  // 5. p95 latency metrics ring buffer
  for (let ms = 10; ms <= 100; ms += 10) {
    recordApiLatency('/api/test', ms, ms === 100);
  }
  const [summary] = getLatencySummaries();
  assert.equal(summary.route, '/api/test');
  assert.equal(summary.count, 10);
  assert.equal(summary.errors, 1);
  assert.equal(summary.p50Ms, 50);
  assert.equal(summary.p95Ms, 100);

  // 6. W3C traceparent extraction & propagation
  const parentTrace = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
  const trace = extractOrCreateTrace(new Headers({ traceparent: parentTrace }));
  assert.equal(trace.traceId, '4bf92f3577b34da6a3ce929d0e0e4736');
  assert.equal(trace.parentSpanId, '00f067aa0ba902b7');
  assert.notEqual(trace.spanId, trace.parentSpanId);
  const spanVal = await withSpan('test.op', trace, async () => 7);
  assert.equal(spanVal, 7);

  // 7. fetchWithTimeout aborts slow requests
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
    })) as typeof fetch;
  try {
    await assert.rejects(() => fetchWithTimeout('http://slow.example', {}, 25));
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log('PRODUCTION_READINESS_INTEGRATION_TESTS_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
