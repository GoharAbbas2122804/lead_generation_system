import { BillingPanel } from '@/components/settings/billing-panel';

export default function SettingsBillingPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
          Billing &amp; usage
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Track monthly credits and manage your plan.
        </p>
      </div>
      <BillingPanel />
    </div>
  );
}
