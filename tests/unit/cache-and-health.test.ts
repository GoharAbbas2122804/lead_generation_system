import assert from 'node:assert/strict';
import {
  cacheDel,
  cacheDelPrefix,
  cacheGet,
  cacheSet,
  cacheWrap,
  getCacheHealth,
  resetCacheForTest,
} from '../../lib/cache/redis';
import {
  checkRateLimitAsync,
  resetRateLimitForTest,
} from '../../lib/security/rate-limit';
import { logger } from '../../lib/observability/logger';

async function main() {
  // Ensure offline deterministic memory fallback during unit test
  const prevRedisUrl = process.env.REDIS_URL;
  delete process.env.REDIS_URL;
  resetCacheForTest();
  resetRateLimitForTest();

  // 1. Basic set / get / del
  await cacheSet('k:alpha', { ok: true, n: 42 }, 60);
  const hit = await cacheGet<{ ok: boolean; n: number }>('k:alpha');
  assert.deepEqual(hit, { ok: true, n: 42 });

  await cacheDel('k:alpha');
  assert.equal(await cacheGet('k:alpha'), null);

  // 2. Prefix invalidation
  await cacheSet('b2b:search:1', { total: 1 }, 60);
  await cacheSet('b2b:search:2', { total: 2 }, 60);
  await cacheSet('stats:global', { leads: 10 }, 60);
  const removed = await cacheDelPrefix('b2b:search:');
  assert.equal(removed, 2);
  assert.equal(await cacheGet('b2b:search:1'), null);
  assert.deepEqual(await cacheGet('stats:global'), { leads: 10 });

  // 3. Singleflight request coalescing (prevents cache stampede)
  resetCacheForTest();
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 25));
    return { computed: calls };
  };

  const results = await Promise.all([
    cacheWrap('stampede:key', 30, fetcher),
    cacheWrap('stampede:key', 30, fetcher),
    cacheWrap('stampede:key', 30, fetcher),
  ]);
  assert.equal(calls, 1, 'Expected singleflight fetcher to run exactly once');
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, ['COALESCED', 'COALESCED', 'MISS']);

  const cachedAgain = await cacheWrap('stampede:key', 30, fetcher);
  assert.equal(cachedAgain.status, 'HIT');
  assert.equal(calls, 1);

  // 4. Health telemetry
  const health = getCacheHealth();
  assert.equal(health.mode, 'memory');
  assert.equal(health.hits >= 1, true);
  assert.equal(health.coalesced, 2);

  // 5. Distributed rate limit async fallback
  const r1 = await checkRateLimitAsync('test:client', 2, 10_000);
  const r2 = await checkRateLimitAsync('test:client', 2, 10_000);
  const r3 = await checkRateLimitAsync('test:client', 2, 10_000);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);

  // 6. Logger redaction sanity (capture stdout)
  const originalLog = console.log;
  let captured = '';
  console.log = (line: string) => {
    captured = line;
  };
  try {
    logger.info('auth check', { apiKey: 'sk-live-secret', user: 'alice' });
  } finally {
    console.log = originalLog;
  }
  assert.equal(captured.includes('sk-live-secret'), false);
  assert.equal(captured.includes('[REDACTED]'), true);
  assert.equal(captured.includes('alice'), true);

  if (prevRedisUrl !== undefined) {
    process.env.REDIS_URL = prevRedisUrl;
  }
  console.log('CACHE_AND_HEALTH_TESTS_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
