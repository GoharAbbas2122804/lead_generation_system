import { SystemHealthPanel } from '@/components/settings/system-health-panel';

export default function SettingsHealthPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
          System health
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Live database, cache, circuit breaker, and p95 latency telemetry.
        </p>
      </div>
      <SystemHealthPanel />
    </div>
  );
}
