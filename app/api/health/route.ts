// app/api/health/route.ts — Liveness, readiness, cache, circuit breaker & p95 latency probe
import { NextRequest, NextResponse } from 'next/server';
import { db, isDbConfigured } from '@/lib/db';
import { getCacheHealth } from '@/lib/cache/redis';
import { logger } from '@/lib/observability/logger';
import { getLatencySummaries } from '@/lib/observability/metrics';
import { extractOrCreateTrace } from '@/lib/observability/tracing';
import { scraperCircuitBreaker } from '@/lib/resilience/circuit-breaker';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const startedAt = Date.now();
  const trace = extractOrCreateTrace(req.headers);
  let dbOk = false;
  let dbLatencyMs: number | null = null;
  let dbError: string | null = null;

  if (isDbConfigured) {
    const dbStart = Date.now();
    try {
      await db.$queryRaw`SELECT 1`;
      dbOk = true;
      dbLatencyMs = Date.now() - dbStart;
    } catch (err) {
      dbOk = false;
      dbLatencyMs = Date.now() - dbStart;
      dbError = err instanceof Error ? err.message : 'Database ping failed';
      logger.error('Health check DB probe failed', { error: dbError, traceId: trace.traceId });
    }
  } else {
    dbError = 'DATABASE_URL not configured';
  }

  const cache = getCacheHealth();
  const mem = process.memoryUsage();
  const healthy = !isDbConfigured || dbOk;
  const degraded = healthy && cache.configured && !cache.connected;
  const status = !healthy ? 'unhealthy' : degraded ? 'degraded' : 'ok';

  return NextResponse.json(
    {
      status,
      service: 'ghost-web',
      traceId: trace.traceId,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      responseMs: Date.now() - startedAt,
      database: {
        configured: isDbConfigured,
        connected: dbOk,
        latencyMs: dbLatencyMs,
        error: dbError,
      },
      cache,
      circuitBreakers: [scraperCircuitBreaker.getSnapshot()],
      latency: getLatencySummaries(),
      memoryMb: {
        rss: Math.round(mem.rss / 1024 / 1024),
        heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        traceparent: trace.traceparent,
      },
    }
  );
}
