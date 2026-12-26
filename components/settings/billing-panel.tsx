'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard } from 'lucide-react';

interface UsageBudgetData {
  used: number;
  limit: number;
  remaining: number;
}

interface BillingPlan {
  id: 'free' | 'pro' | 'agency';
  name: string;
  priceUsdMonthly: number;
  monthlyCreditLimit: number;
  concurrentJobs: number;
  checkoutReady: boolean;
}

export function BillingPanel() {
  const [usage, setUsage] = useState<UsageBudgetData | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [billingEnv, setBillingEnv] = useState<'sandbox' | 'production'>('sandbox');
  const [billingError, setBillingError] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<{
    tone: 'ok' | 'warn' | 'error';
    message: string;
    missingEnvKeys?: string[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch('/api/usage/budget', { cache: 'no-store' }),
      fetch('/api/billing/plans', { cache: 'no-store' }),
    ]).then(async ([usageRes, plansRes]) => {
      if (!active) return;

      if (usageRes.status === 'fulfilled') {
        try {
          const data = await usageRes.value.json();
          if (usageRes.value.ok && data.success) {
            setUsage({
              used: Number(data.used) || 0,
              limit: Number(data.limit) || 0,
              remaining: Number(data.remaining) || 0,
            });
            setUsageError(null);
          } else {
            setUsageError(usageRes.value.status === 401 ? 'Sign in to view usage.' : data.error || 'Usage unavailable.');
          }
        } catch {
          setUsageError('Unable to read usage.');
        }
      }

      if (plansRes.status === 'fulfilled') {
        try {
          const data = await plansRes.value.json();
          if (plansRes.value.ok && Array.isArray(data.plans)) {
            setPlans(data.plans);
            setBillingEnv(data.environment === 'production' ? 'production' : 'sandbox');
            setBillingError(null);
          } else {
            setBillingError(data.error || 'Plans unavailable.');
          }
        } catch {
          setBillingError('Unable to read plans.');
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const startCheckout = async (planId: BillingPlan['id']) => {
    setCheckoutBusy(planId);
    setCheckoutNotice(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `checkout-${planId}-${Date.now()}`,
        },
        body: JSON.stringify({ plan: planId }),
      });
      const data = await res.json();
      if (res.status === 503) {
        setCheckoutNotice({
          tone: 'warn',
          message: data.error || 'Paddle billing is not configured.',
          missingEnvKeys: Array.isArray(data.missingEnvKeys) ? data.missingEnvKeys : undefined,
        });
        return;
      }
      if (!res.ok) {
        setCheckoutNotice({ tone: 'error', message: data.error || 'Checkout failed.' });
        return;
      }
      setCheckoutNotice({
        tone: 'ok',
        message:
          planId === 'free'
            ? 'Free tier selected.'
            : `Checkout ready for ${planId.toUpperCase()}.`,
      });
    } catch (err) {
      setCheckoutNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Checkout request failed.',
      });
    } finally {
      setCheckoutBusy(null);
    }
  };

  const usageRatio = usage && usage.limit > 0 ? Math.min(1, Math.max(0, usage.used / usage.limit)) : 0;
  const usageColor =
    usageRatio >= 0.9
      ? 'var(--signal-crimson)'
      : usageRatio >= 0.7
        ? 'var(--signal-amber)'
        : 'var(--signal-emerald)';

  return (
    <section className="space-y-4 rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CreditCard size={16} className="text-[var(--signal-emerald)]" />
          <h2 className="font-serif text-lg font-normal text-[var(--ink-primary)]">
            Credits and plans
          </h2>
        </div>
        <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
          Paddle / {billingEnv}
        </span>
      </div>

      <div className="space-y-2 rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-4">
        {usage ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="text-[var(--ink-secondary)]">Monthly credits</span>
              <span className="font-mono tabular-nums text-[var(--ink-primary)]">
                {usage.used.toLocaleString()} / {usage.limit.toLocaleString()} ({usage.remaining.toLocaleString()} left)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-void)]">
              <div
                className="h-full w-full origin-left transition-transform duration-300"
                style={{ backgroundColor: usageColor, transform: `scaleX(${usageRatio})` }}
              />
            </div>
          </>
        ) : (
          <p className="text-xs text-[var(--ink-secondary)]">{usageError || 'Loading usage...'}</p>
        )}
      </div>

      {billingError ? (
        <p className="text-xs text-[var(--signal-amber)]">{billingError}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-base text-[var(--ink-primary)]">{plan.name}</span>
                  {!plan.checkoutReady && (
                    <span className="rounded-full border border-[var(--surface-hairline)] px-2 py-0.5 font-mono text-[10px] text-[var(--signal-amber)]">
                      Pending keys
                    </span>
                  )}
                </div>
                <div className="font-mono text-2xl tabular-nums text-[var(--ink-primary)]">
                  ${plan.priceUsdMonthly}
                  <span className="text-xs text-[var(--ink-tertiary)]">/mo</span>
                </div>
                <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
                  {plan.monthlyCreditLimit.toLocaleString()} credits / {plan.concurrentJobs} jobs
                </div>
              </div>

              <button
                type="button"
                disabled={checkoutBusy === plan.id}
                onClick={() => startCheckout(plan.id)}
                className={`w-full cursor-pointer rounded-xl border py-2 font-mono text-xs font-medium transition-colors disabled:opacity-50 ${
                  plan.id === 'pro'
                    ? 'border-[var(--signal-emerald)] bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)]'
                    : 'border-[var(--surface-hairline)] bg-[var(--surface-carbon)] text-[var(--ink-primary)] hover:bg-[var(--surface-void)]'
                }`}
              >
                {checkoutBusy === plan.id
                  ? 'Preparing...'
                  : plan.id === 'free'
                    ? 'Select Free'
                    : `Upgrade to ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
      )}

      {checkoutNotice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            checkoutNotice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : checkoutNotice.tone === 'warn'
                ? 'border-amber-200 bg-amber-50 text-[var(--signal-amber)]'
                : 'border-red-200 bg-red-50 text-[var(--signal-crimson)]'
          }`}
        >
          {checkoutNotice.tone === 'ok' ? (
            <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          )}
          <div className="space-y-0.5">
            <p>{checkoutNotice.message}</p>
            {checkoutNotice.missingEnvKeys && checkoutNotice.missingEnvKeys.length > 0 && (
              <p className="font-mono text-[11px] opacity-85">
                Missing: {checkoutNotice.missingEnvKeys.join(', ')}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
