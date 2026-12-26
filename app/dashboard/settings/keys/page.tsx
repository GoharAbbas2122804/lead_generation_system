import { ApiKeysPanel } from '@/components/settings/api-keys-panel';

export default function SettingsKeysPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
          API keys &amp; integrations
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Configure local overrides, enrichment keys, and LinkedIn access.
        </p>
      </div>
      <ApiKeysPanel />
    </div>
  );
}
