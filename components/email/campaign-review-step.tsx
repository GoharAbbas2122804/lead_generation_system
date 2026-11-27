'use client';

import { ArrowLeft, Loader2, ShieldCheck, Zap } from 'lucide-react';
import type { InboxAccountRecord } from '@/lib/store';

export interface ExecutionProgressState {
  current: number;
  total: number;
  activeLeadName?: string;
  statusText: string;
  logs: Array<{ leadName: string; email: string; status: 'sent' | 'failed'; message?: string }>;
}

export interface CampaignReviewStepProps {
  campaignName: string;
  onCampaignNameChange: (name: string) => void;
  provider: 'inbox_pool' | 'gmail' | 'resend' | 'simulated';
  onProviderChange: (provider: 'inbox_pool' | 'gmail' | 'resend' | 'simulated') => void;
  delaySeconds: number;
  onDelaySecondsChange: (seconds: number) => void;
  inboxPool: InboxAccountRecord[];
  gmailConnected: boolean;
  gmailEmail: string;
  totalSelectedCount: number;
  eligibleCount: number;
  suppressedExcludedCount: number;
  missingEmailCount?: number;
  sequenceStepsCount: number;
  isExecuting: boolean;
  executionProgress: ExecutionProgressState | null;
  onBack: () => void;
  onOpenPreflight: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export function CampaignReviewStep({
  campaignName,
  onCampaignNameChange,
  provider,
  onProviderChange,
  delaySeconds,
  onDelaySecondsChange,
  inboxPool,
  gmailConnected,
  gmailEmail,
  totalSelectedCount,
  eligibleCount,
  suppressedExcludedCount,
  missingEmailCount = 0,
  sequenceStepsCount,
  isExecuting,
  executionProgress,
  onBack,
  onOpenPreflight,
}: CampaignReviewStepProps) {
  const connectedCount = inboxPool.filter((i) => i.status === 'connected').length;

  return (
    <div className="space-y-6">
      <section
        aria-label="Step 3: Review and Dispatch"
        className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--surface-hairline)] pb-4">
          <div>
            <h2 className="text-base font-medium text-[var(--ink-primary)] flex items-center gap-2">
              <Zap size={17} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <span>Step 3: Dispatch Settings &amp; Pre-Flight Gate</span>
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Select your outbound transport and throttle cadence, then verify all 5 deliverability checks before Step 1 dispatch.
            </p>
          </div>

          <button
            type="button"
            onClick={onBack}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            <ArrowLeft size={12} aria-hidden="true" />
            <span>Back to Sequence</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Channel & Throttle */}
          <div className="lg:col-span-6 rounded-[18px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-4">
            <div>
              <label
                htmlFor="review-campaign-name"
                className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
              >
                Campaign Name
              </label>
              <input
                id="review-campaign-name"
                type="text"
                value={campaignName}
                onChange={(e) => onCampaignNameChange(e.target.value)}
                placeholder="Outbound Sequence"
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
              />
            </div>

            <div>
              <label
                htmlFor="review-provider-select"
                className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
              >
                Outbound Email Channel
              </label>
              <select
                id="review-provider-select"
                value={provider}
                onChange={(e) =>
                  onProviderChange(
                    e.target.value as 'inbox_pool' | 'gmail' | 'resend' | 'simulated'
                  )
                }
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
              >
                <option value="inbox_pool">
                  Multi-Inbox Pool ({connectedCount} connected)
                </option>
                <option value="gmail">
                  {gmailConnected ? `Connected Gmail (${gmailEmail})` : 'Connected Gmail (Not connected)'}
                </option>
                <option value="resend">Resend Cloud Transport</option>
                <option value="simulated">Dry-Run Simulation Mode</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="review-throttle-select"
                className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
              >
                Throttle Cadence Between Leads
              </label>
              <select
                id="review-throttle-select"
                value={delaySeconds}
                onChange={(e) => onDelaySecondsChange(Number(e.target.value))}
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
              >
                <option value={3}>3 seconds delay (Fast Sprint)</option>
                <option value={5}>5 seconds delay (Recommended)</option>
                <option value={10}>10 seconds delay (High Inbox Placement)</option>
                <option value={20}>20 seconds delay (Conservative Warmup)</option>
              </select>
            </div>
          </div>

          {/* Right: Summary + Pre-Flight Trigger */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-[18px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-4">
            <div className="space-y-2.5 text-xs">
              <div className="font-medium text-[var(--ink-primary)]">
                Pre-Launch Dispatch Summary
              </div>
              <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] py-1.5">
                <span className="text-[var(--ink-secondary)]">Selected Prospects</span>
                <span className="font-mono text-[var(--ink-primary)]">{totalSelectedCount}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] py-1.5">
                <span className="text-[var(--ink-secondary)]">Suppressed Excluded</span>
                <span className="font-mono text-[var(--signal-amber)]">{suppressedExcludedCount}</span>
              </div>
              {missingEmailCount > 0 && (
                <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] py-1.5">
                  <span className="text-[var(--ink-secondary)]">Missing Email Address</span>
                  <span className="font-mono text-[var(--ink-tertiary)]">{missingEmailCount}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] py-1.5">
                <span className="text-[var(--ink-secondary)]">Eligible Step 1 Recipients</span>
                <span className="font-mono text-[var(--signal-emerald)]">{eligibleCount}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[var(--ink-secondary)]">Sequence Email Steps</span>
                <span className="font-mono text-[var(--ink-primary)]">{sequenceStepsCount}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenPreflight}
              disabled={isExecuting}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--signal-emerald)] px-5 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              {isExecuting ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  <span>
                    Dispatching ({executionProgress?.current ?? 0}/{executionProgress?.total ?? eligibleCount})...
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>Review Pre-Flight Gate &amp; Launch</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Live Execution Progress */}
      {executionProgress && (
        <section
          aria-label="Live campaign execution progress"
          className="rounded-[24px] border border-[var(--signal-emerald)]/35 bg-[var(--surface-carbon)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-[var(--ink-primary)] flex items-center gap-2">
                <Loader2
                  size={15}
                  className={isExecuting ? 'animate-spin text-[var(--signal-emerald)]' : 'text-[var(--signal-emerald)]'}
                  aria-hidden="true"
                />
                <span>{executionProgress.statusText}</span>
              </h3>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                {executionProgress.current} of {executionProgress.total} contacts processed
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[var(--signal-emerald)]">
              {executionProgress.total > 0
                ? Math.round((executionProgress.current / executionProgress.total) * 100)
                : 0}
              %
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-void)]">
            <div
              className="h-2 rounded-full bg-[var(--signal-emerald)] transition-[width] duration-300"
              style={{
                width: `${
                  executionProgress.total > 0
                    ? (executionProgress.current / executionProgress.total) * 100
                    : 0
                }%`,
              }}
            />
          </div>

          <div className="max-h-44 overflow-y-auto rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3 font-mono text-xs space-y-1.5">
            {executionProgress.logs.map((log, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3">
                <span className="truncate text-[var(--ink-primary)]">
                  {log.leadName} &lt;{log.email}&gt;
                </span>
                <span
                  className={`shrink-0 ${
                    log.status === 'sent'
                      ? 'text-[var(--signal-emerald)]'
                      : 'text-[var(--signal-crimson)]'
                  }`}
                >
                  {log.status.toUpperCase()}: {log.message}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
