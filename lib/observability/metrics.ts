// lib/observability/metrics.ts — Bounded ring-buffer latency tracker (p50 / p95 / p99 & error rate)

const MAX_SAMPLES_PER_ROUTE = 200;

interface RouteBucket {
  samples: number[];
  total: number;
  errors: number;
}

export interface RouteLatencySummary {
  route: string;
  count: number;
  errors: number;
  errorRatePercent: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
}

const buckets = new Map<string, RouteBucket>();

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

export function recordApiLatency(route: string, durationMs: number, isError = false): void {
  let bucket = buckets.get(route);
  if (!bucket) {
    bucket = { samples: [], total: 0, errors: 0 };
    buckets.set(route, bucket);
  }
  bucket.total += 1;
  if (isError) bucket.errors += 1;
  bucket.samples.push(Math.max(0, durationMs));
  if (bucket.samples.length > MAX_SAMPLES_PER_ROUTE) {
    bucket.samples.shift();
  }
}

export function getLatencySummaries(): RouteLatencySummary[] {
  const summaries: RouteLatencySummary[] = [];
  for (const [route, bucket] of buckets) {
    const sorted = [...bucket.samples].sort((a, b) => a - b);
    summaries.push({
      route,
      count: bucket.total,
      errors: bucket.errors,
      errorRatePercent: bucket.total ? Math.round((bucket.errors / bucket.total) * 1000) / 10 : 0,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
    });
  }
  return summaries.sort((a, b) => b.p95Ms - a.p95Ms);
}

export function resetMetricsForTest(): void {
  buckets.clear();
}
