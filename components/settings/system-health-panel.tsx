'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, Database, RefreshCw, Server, ShieldCheck } from 'lucide-react';
import { CardSkeleton } from '@/components/ui/skeleton';

interface HealthPayload {
  status: 'ok' | 'degraded' | 'unhealthy';
  uptimeSeconds: number;
  responseMs: number;
  database: { configured: boolean; connected: boolean; latencyMs: number | null; error: string | null };
  cache: { mode: 'redis' | 'memory'; configured: boolean; connected: boolean; hits: number; misses: number; coalesced: number; memoryEntries: number };
  circuitBreakers: Array<{ name: string; state: string; failures: number }>;
  latency: Array<{ route: string; count: number; errors: number; errorRatePercent: number; p50Ms: number; p95Ms: number; p99Ms: number }>;
  memoryMb: { rss: number; heapUsed: number };
}

export function SystemHealthPanel() {
  const [data, setData] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const json = (await res.json()) as HealthPayload;
      setData(json);
    } catch {
      setError('Failed to reach /api/health.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs uppercase ${
            data?.status === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : data?.status === 'degraded'
                ? 'border-amber-200 bg-amber-50 text-[var(--signal-amber)]'
                : 'border-red-200 bg-red-50 text-[var(--signal-crimson)]'
          }`}
        >
          <ShieldCheck size={13} />
          {data?.status || 'unknown'}
        </span>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-[var(--signal-crimson)]">
          {error}
        </p>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--ink-tertiary)]">
                <span>PostgreSQL</span>
                <Database size={14} />
              </div>
              <div className="mt-2 font-mono text-lg font-medium text-[var(--ink-primary)]">
                {data.database.connected ? 'Connected' : 'Offline'}
              </div>
              <div className="mt-1 font-mono text-[11px] text-[var(--ink-secondary)]">
                {data.database.latencyMs !== null ? `${data.database.latencyMs}ms ping` : data.database.error || '-'}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--ink-tertiary)]">
                <span>Cache ({data.cache.mode})</span>
                <Activity size={14} />
              </div>
              <div className="mt-2 font-mono text-lg font-medium tabular-nums text-[var(--ink-primary)]">
                {data.cache.hits} hits
              </div>
              <div className="mt-1 font-mono text-[11px] text-[var(--ink-secondary)]">
                {data.cache.misses} misses / {data.cache.coalesced} coalesced
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--ink-tertiary)]">
                <span>Memory</span>
                <Server size={14} />
              </div>
              <div className="mt-2 font-mono text-lg font-medium tabular-nums text-[var(--ink-primary)]">
                {data.memoryMb.rss} MB RSS
              </div>
              <div className="mt-1 font-mono text-[11px] text-[var(--ink-secondary)]">
                {data.memoryMb.heapUsed} MB heap / {data.uptimeSeconds}s up
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-4">
              <div className="flex items-center justify-between text-xs text-[var(--ink-tertiary)]">
                <span>Circuit breaker</span>
                <ShieldCheck size={14} />
              </div>
              <div className="mt-2 font-mono text-lg font-medium text-[var(--ink-primary)]">
                {data.circuitBreakers[0]?.state || 'CLOSED'}
              </div>
              <div className="mt-1 font-mono text-[11px] text-[var(--ink-secondary)]">
                {data.circuitBreakers[0]?.name || 'scraper-backend'} ({data.circuitBreakers[0]?.failures ?? 0} fails)
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)]">
            <div className="border-b border-[var(--surface-hairline)] px-4 py-3 text-xs font-medium text-[var(--ink-primary)]">
              API latency (p50 / p95 / p99)
            </div>
            {data.latency.length === 0 ? (
              <p className="px-4 py-6 text-center font-mono text-xs text-[var(--ink-tertiary)]">
                No API traffic recorded yet.
              </p>
            ) : (
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-[var(--surface-obsidian)] text-[10px] uppercase text-[var(--ink-tertiary)]">
                  <tr>
                    <th className="px-4 py-2">Route</th>
                    <th className="px-4 py-2">Calls</th>
                    <th className="px-4 py-2">p50</th>
                    <th className="px-4 py-2">p95</th>
                    <th className="px-4 py-2">p99</th>
                    <th className="px-4 py-2">Err %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--surface-hairline)] tabular-nums text-[var(--ink-primary)]">
                  {data.latency.map((row) => (
                    <tr key={row.route}>
                      <td className="px-4 py-2.5">{row.route}</td>
                      <td className="px-4 py-2.5">{row.count}</td>
                      <td className="px-4 py-2.5">{row.p50Ms}ms</td>
                      <td className="px-4 py-2.5 font-semibold">{row.p95Ms}ms</td>
                      <td className="px-4 py-2.5">{row.p99Ms}ms</td>
                      <td className="px-4 py-2.5">{row.errorRatePercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
