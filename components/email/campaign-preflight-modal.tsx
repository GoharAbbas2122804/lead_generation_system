'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { InboxAccountRecord } from '@/lib/store';
import {
  computeEffectiveDailyQuota,
  type DnsAuditReport,
} from '@/lib/email/deliverability-score';

export interface CampaignPreFlightModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmLaunch: () => void | Promise<void>;
  isLaunching?: boolean;
  campaignName: string;
  provider: 'inbox_pool' | 'gmail' | 'resend' | 'simulated';
  gmailConnected: boolean;
  totalSelectedCount: number;
  suppressedExcludedCount: number;
  missingEmailCount?: number;
  eligibleRecipientCount: number;
  unverifiedRecipientCount: number;
  dnsReport: DnsAuditReport | null;
  spintaxPermutations: number;
  inboxes: InboxAccountRecord[];
  onGoToDeliverability?: () => void;
}

type CheckLevel = 'pass' | 'warn' | 'block';

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

function CheckStatusBadge({ level, label }: { level: CheckLevel; label: string }) {
  const classes =
    level === 'pass'
      ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]'
      : level === 'warn'
        ? 'border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/15 text-[var(--signal-amber)]'
        : 'border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)]';

  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-mono ${classes}`}>
      {label}
    </span>
  );
}

function CheckLeadingIcon({ level }: { level: CheckLevel }) {
  if (level === 'pass') {
    return <CheckCircle2 size={16} className="shrink-0 text-[var(--signal-emerald)]" aria-hidden="true" />;
  }
  if (level === 'warn') {
    return <AlertTriangle size={16} className="shrink-0 text-[var(--signal-amber)]" aria-hidden="true" />;
  }
  return <ShieldAlert size={16} className="shrink-0 text-[var(--signal-crimson)]" aria-hidden="true" />;
}

export function CampaignPreFlightModal({
  isOpen,
  onClose,
  onConfirmLaunch,
  isLaunching = false,
  campaignName,
  provider,
  gmailConnected,
  totalSelectedCount,
  suppressedExcludedCount,
  missingEmailCount = 0,
  eligibleRecipientCount,
  unverifiedRecipientCount,
  dnsReport,
  spintaxPermutations,
  inboxes,
  onGoToDeliverability,
}: CampaignPreFlightModalProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLaunching) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLaunching, isOpen, onClose]);

  const connectedInboxes = inboxes.filter((i) => i.status === 'connected');
  const totalDailyCapacity = connectedInboxes.reduce(
    (sum, i) => sum + computeEffectiveDailyQuota(i),
    0
  );
  const usedToday = connectedInboxes.reduce((sum, i) => sum + i.sentToday, 0);
  const remainingCapacity = Math.max(0, totalDailyCapacity - usedToday);

  const noEligibleRecipients = eligibleRecipientCount <= 0;
  const noPoolInboxes = provider === 'inbox_pool' && connectedInboxes.length === 0;
  const noGmailAccount = provider === 'gmail' && !gmailConnected;
  const isBlocked = noEligibleRecipients || noPoolInboxes || noGmailAccount;

  const suppressionLevel: CheckLevel = noEligibleRecipients
    ? 'block'
    : suppressedExcludedCount > 0 || missingEmailCount > 0
      ? 'warn'
      : 'pass';

  const verificationLevel: CheckLevel =
    eligibleRecipientCount === 0
      ? 'block'
      : unverifiedRecipientCount > 0
        ? 'warn'
        : 'pass';

  const dnsFailCount = dnsReport
    ? Object.values(dnsReport.checks).filter((c) => c.status === 'fail').length
    : 0;
  const dnsWarnCount = dnsReport
    ? Object.values(dnsReport.checks).filter((c) => c.status === 'warn').length
    : 0;
  const dnsLevel: CheckLevel = !dnsReport || dnsFailCount > 0 || dnsWarnCount > 0 ? 'warn' : 'pass';

  const spintaxLevel: CheckLevel = spintaxPermutations > 1 ? 'pass' : 'warn';

  const capacityLevel: CheckLevel =
    noPoolInboxes || noGmailAccount
      ? 'block'
      : provider === 'inbox_pool' && eligibleRecipientCount > remainingCapacity
        ? 'warn'
        : 'pass';

  const blockingReasons: string[] = [];
  if (noEligibleRecipients) {
    blockingReasons.push('0 eligible unsuppressed recipients with email addresses remain to send to.');
  }
  if (noPoolInboxes) {
    blockingReasons.push('0 connected inboxes in sending pool for inbox_pool channel.');
  }
  if (noGmailAccount) {
    blockingReasons.push('Gmail channel selected, but no Gmail account is connected.');
  }

  const modalTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.16, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            if (!isLaunching) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="preflight-modal-title"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98, y: 6 }}
            transition={modalTransition}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 text-[var(--ink-primary)] shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--surface-hairline)] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)]">
                  <ShieldCheck size={18} aria-hidden="true" />
                </div>
                <div>
                  <h2 id="preflight-modal-title" className="text-base font-medium text-[var(--ink-primary)]">
                    Pre-Flight Launch Gate
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    {campaignName || 'Outbound Sequence'} via {provider}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={isLaunching}
                aria-label="Close pre-flight modal"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {/* 5 Pre-flight Checks */}
            <div className="space-y-2.5">
              {/* (a) Suppression exclusions */}
              <div className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckLeadingIcon level={suppressionLevel} />
                  <div className="text-xs space-y-0.5">
                    <div className="font-medium text-[var(--ink-primary)]">
                      Suppression &amp; Opt-Out Exclusion
                    </div>
                    <p className="text-[var(--ink-secondary)]">
                      {suppressedExcludedCount} suppressed or bounced{' '}
                      {suppressedExcludedCount === 1 ? 'contact' : 'contacts'} excluded
                      {missingEmailCount > 0
                        ? ` and ${missingEmailCount} ${
                            missingEmailCount === 1 ? 'lead' : 'leads'
                          } skipped without an email address`
                        : ''}{' '}
                      from {totalSelectedCount} selected. {eligibleRecipientCount} eligible{' '}
                      {eligibleRecipientCount === 1 ? 'recipient' : 'recipients'} ready.
                    </p>
                  </div>
                </div>
                <CheckStatusBadge
                  level={suppressionLevel}
                  label={
                    noEligibleRecipients
                      ? '0 eligible'
                      : `${eligibleRecipientCount} ready`
                  }
                />
              </div>

              {/* (b) Unverified recipients warning */}
              <div className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckLeadingIcon level={verificationLevel} />
                  <div className="text-xs space-y-0.5">
                    <div className="font-medium text-[var(--ink-primary)]">
                      Recipient SMTP Verification
                    </div>
                    <p className="text-[var(--ink-secondary)]">
                      {unverifiedRecipientCount > 0
                        ? `${unverifiedRecipientCount} eligible ${
                            unverifiedRecipientCount === 1 ? 'recipient lacks' : 'recipients lack'
                          } verified email status and may increase bounce risk.`
                        : 'All eligible recipients carry verified email status.'}
                    </p>
                  </div>
                </div>
                <CheckStatusBadge
                  level={verificationLevel}
                  label={
                    unverifiedRecipientCount > 0
                      ? `${unverifiedRecipientCount} unverified`
                      : 'Verified'
                  }
                />
              </div>

              {/* (c) DNS audit check result */}
              <div className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckLeadingIcon level={dnsLevel} />
                  <div className="text-xs space-y-1">
                    <div className="font-medium text-[var(--ink-primary)]">
                      Domain DNS Authentication (MX / SPF / DMARC / DKIM)
                    </div>
                    {dnsReport ? (
                      <p className="text-[var(--ink-secondary)]">
                        Audited {dnsReport.domain}: {dnsReport.scoreContribution}/40 DNS points
                        {dnsFailCount > 0 ? ` (${dnsFailCount} failed)` : ''}
                        {dnsWarnCount > 0 ? ` (${dnsWarnCount} warning)` : ''}.
                      </p>
                    ) : (
                      <p className="text-[var(--ink-secondary)]">
                        No live DNS audit recorded in this session yet.{' '}
                        {onGoToDeliverability && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onGoToDeliverability();
                            }}
                            className={`underline text-[var(--signal-amber)] hover:opacity-90 cursor-pointer ${FOCUS_RING_CLASS}`}
                          >
                            Open Deliverability Cockpit
                          </button>
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <CheckStatusBadge
                  level={dnsLevel}
                  label={
                    !dnsReport
                      ? 'Not audited'
                      : dnsFailCount > 0
                        ? `${dnsFailCount} fail`
                        : dnsWarnCount > 0
                          ? `${dnsWarnCount} warn`
                          : '4/4 pass'
                  }
                />
              </div>

              {/* (d) Spintax permutation count */}
              <div className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Shuffle
                    size={16}
                    className={`shrink-0 ${
                      spintaxLevel === 'pass'
                        ? 'text-[var(--signal-emerald)]'
                        : 'text-[var(--signal-amber)]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-medium text-[var(--ink-primary)]">
                      Spintax Fingerprint Diversity
                    </div>
                    <p className="text-[var(--ink-secondary)]">
                      {spintaxPermutations > 1
                        ? `Step 1 copy produces ${spintaxPermutations.toLocaleString()} unique message variations.`
                        : 'Only 1 static variant detected. Add {Option A|Option B} Spintax to vary outbound payloads.'}
                    </p>
                  </div>
                </div>
                <CheckStatusBadge
                  level={spintaxLevel}
                  label={`${spintaxPermutations.toLocaleString()} ${
                    spintaxPermutations === 1 ? 'variant' : 'variants'
                  }`}
                />
              </div>

              {/* (e) Connected inbox daily capacity */}
              <div className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Users
                    size={16}
                    className={`shrink-0 ${
                      capacityLevel === 'pass'
                        ? 'text-[var(--signal-emerald)]'
                        : capacityLevel === 'warn'
                          ? 'text-[var(--signal-amber)]'
                          : 'text-[var(--signal-crimson)]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-medium text-[var(--ink-primary)]">
                      Sending Channel &amp; Daily Pool Capacity
                    </div>
                    {provider === 'inbox_pool' ? (
                      <p className="text-[var(--ink-secondary)]">
                        {connectedInboxes.length} connected{' '}
                        {connectedInboxes.length === 1 ? 'inbox' : 'inboxes'} with{' '}
                        {remainingCapacity.toLocaleString()} of {totalDailyCapacity.toLocaleString()} daily
                        sends remaining today.
                      </p>
                    ) : provider === 'gmail' ? (
                      <p className="text-[var(--ink-secondary)]">
                        {gmailConnected
                          ? 'Connected single Gmail SMTP channel ready.'
                          : 'No Gmail account connected. Connect Gmail in Settings or switch channel.'}
                      </p>
                    ) : (
                      <p className="text-[var(--ink-secondary)]">
                        Dispatching via {provider === 'resend' ? 'Resend Cloud Transport' : 'Dry-Run Simulation'}.
                      </p>
                    )}
                  </div>
                </div>
                <CheckStatusBadge
                  level={capacityLevel}
                  label={
                    provider === 'inbox_pool'
                      ? `${connectedInboxes.length} inboxes`
                      : provider
                  }
                />
              </div>
            </div>

            {/* Blocking Banner */}
            {isBlocked && (
              <div
                role="alert"
                className="rounded-[14px] border border-[var(--signal-crimson)]/40 bg-[var(--signal-crimson)]/12 px-4 py-3 text-xs text-[var(--signal-crimson)] space-y-1"
              >
                <div className="font-semibold">Launch blocked until resolved:</div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {blockingReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--surface-hairline)] pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={isLaunching}
                className={`min-h-[38px] rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void onConfirmLaunch()}
                disabled={isLaunching || isBlocked}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-5 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                {isLaunching ? (
                  <>
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    <span>Launching...</span>
                  </>
                ) : (
                  <>
                    <Zap size={14} aria-hidden="true" />
                    <span>
                      Launch Step 1 to {eligibleRecipientCount} Recipients
                    </span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
