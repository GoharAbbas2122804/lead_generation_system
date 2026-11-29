'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Globe,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';
import type { InboxAccountRecord } from '@/lib/store';
import {
  type DnsAuditChecks,
  type DnsAuditReport,
  type DnsCheckItem,
  type DnsCheckStatus,
  calculateDeliverabilityScore,
  computeEffectiveDailyQuota,
} from '@/lib/email/deliverability-score';

export interface DeliverabilityHealthCockpitProps {
  inboxes: InboxAccountRecord[];
  dnsReport: DnsAuditReport | null;
  onDnsReportChange: (report: DnsAuditReport | null) => void;
  bounceRatePct: number;
  bouncedCount?: number;
  totalSentCount?: number;
  onRefresh: () => void | Promise<void>;
  onAddInbox: () => void;
  className?: string;
}

interface WarmupDraft {
  warmupEnabled: boolean;
  warmupStartQuota: number;
  warmupStepPerDay: number;
  warmupTargetQuota: number;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

const DNS_CHECK_LABELS: ReadonlyArray<{
  key: keyof DnsAuditChecks;
  title: string;
  subtitle: string;
}> = [
  { key: 'mx', title: 'MX Routing', subtitle: 'Inbound reply and bounce handling' },
  { key: 'spf', title: 'SPF Policy', subtitle: 'Authorized sending hosts (v=spf1)' },
  { key: 'dmarc', title: 'DMARC Alignment', subtitle: 'Domain spoofing policy (_dmarc)' },
  { key: 'dkim', title: 'DKIM Signature', subtitle: 'Cryptographic message signing' },
];

const GAUGE_RADIUS = 56;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

function getStatusBadgeClasses(status: DnsCheckStatus): string {
  if (status === 'pass') {
    return 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]';
  }
  if (status === 'warn') {
    return 'border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/15 text-[var(--signal-amber)]';
  }
  return 'border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)]';
}

function getScoreStrokeToken(score: number | null): string {
  if (score === null) return 'var(--ink-tertiary)';
  if (score >= 80) return 'var(--signal-emerald)';
  if (score >= 50) return 'var(--signal-amber)';
  return 'var(--signal-crimson)';
}

function getScoreVerdict(score: number | null): string {
  if (score === null) return 'Pending DNS audit';
  if (score >= 80) return 'Healthy inbox placement';
  if (score >= 50) return 'Needs authentication tuning';
  return 'At risk of spam placement';
}

function StatusIcon({ status }: { status: DnsCheckStatus }) {
  if (status === 'pass') {
    return <CheckCircle2 size={14} className="text-[var(--signal-emerald)]" aria-hidden="true" />;
  }
  if (status === 'warn') {
    return <AlertTriangle size={14} className="text-[var(--signal-amber)]" aria-hidden="true" />;
  }
  return <ShieldAlert size={14} className="text-[var(--signal-crimson)]" aria-hidden="true" />;
}

function buildWarmupDraft(inbox: InboxAccountRecord): WarmupDraft {
  return {
    warmupEnabled: Boolean(inbox.warmupEnabled),
    warmupStartQuota: inbox.warmupStartQuota ?? 5,
    warmupStepPerDay: inbox.warmupStepPerDay ?? 3,
    warmupTargetQuota: inbox.warmupTargetQuota ?? Math.max(inbox.dailyQuota, 40),
  };
}

export function DeliverabilityHealthCockpit({
  inboxes,
  dnsReport,
  onDnsReportChange,
  bounceRatePct,
  bouncedCount = 0,
  totalSentCount = 0,
  onRefresh,
  onAddInbox,
  className = '',
}: DeliverabilityHealthCockpitProps) {
  const prefersReducedMotion = useReducedMotion();

  const defaultDomain = useMemo(() => {
    const firstInbox = inboxes.find((i) => i.email.includes('@'));
    return firstInbox ? firstInbox.email.split('@')[1] : '';
  }, [inboxes]);

  const [auditDomain, setAuditDomain] = useState<string>('');
  const hasAutoPopulatedDomainRef = useRef<boolean>(false);
  const [dkimSelector, setDkimSelector] = useState<string>('');
  const [auditingDns, setAuditingDns] = useState<boolean>(false);
  const [dnsError, setDnsError] = useState<string | null>(null);

  const [testingId, setTestingId] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [expandedWarmupId, setExpandedWarmupId] = useState<string | null>(null);
  const [warmupDrafts, setWarmupDrafts] = useState<Record<string, WarmupDraft>>({});
  const [savingWarmupId, setSavingWarmupId] = useState<string | null>(null);
  const [warmupFeedback, setWarmupFeedback] = useState<Record<string, { ok: boolean; message: string }>>({});

  useEffect(() => {
    if (!hasAutoPopulatedDomainRef.current && !auditDomain && defaultDomain) {
      hasAutoPopulatedDomainRef.current = true;
      setAuditDomain(defaultDomain);
    }
  }, [auditDomain, defaultDomain]);

  const connectedInboxes = useMemo(
    () => inboxes.filter((inbox) => inbox.status === 'connected'),
    [inboxes]
  );

  const totalCapacity = useMemo(
    () => connectedInboxes.reduce((acc, inbox) => acc + computeEffectiveDailyQuota(inbox), 0),
    [connectedInboxes]
  );

  const totalSentToday = useMemo(
    () => inboxes.reduce((acc, inbox) => acc + inbox.sentToday, 0),
    [inboxes]
  );

  const utilizationPct = totalCapacity > 0 ? Math.min(100, Math.round((totalSentToday / totalCapacity) * 100)) : 0;

  const deliverabilityScore = useMemo(() => {
    if (!dnsReport) return null;
    return calculateDeliverabilityScore({
      dnsChecks: dnsReport.checks,
      totalQuota: totalCapacity,
      sentToday: totalSentToday,
      bounceRatePct,
    });
  }, [bounceRatePct, dnsReport, totalCapacity, totalSentToday]);

  const strokeDashoffset = useMemo(() => {
    if (deliverabilityScore === null) return GAUGE_CIRCUMFERENCE;
    const progress = Math.max(0, Math.min(100, deliverabilityScore)) / 100;
    return GAUGE_CIRCUMFERENCE * (1 - progress);
  }, [deliverabilityScore]);

  const handleRunDnsAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedDomain = auditDomain.trim();
    if (!cleanedDomain) {
      setDnsError('Enter a sending domain (e.g. mail.company.io) to audit.');
      return;
    }

    setAuditingDns(true);
    setDnsError(null);
    try {
      const res = await fetch('/api/email-engine/dns-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: cleanedDomain,
          dkimSelector: dkimSelector.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checks) {
        throw new Error(data.error || 'Live DNS audit failed.');
      }
      onDnsReportChange({
        domain: data.domain,
        checkedAt: data.checkedAt,
        dkimSelectorUsed: data.dkimSelectorUsed,
        scoreContribution: data.scoreContribution,
        checks: data.checks,
      });
    } catch (err) {
      setDnsError(err instanceof Error ? err.message : 'Unable to reach DNS check endpoint.');
    } finally {
      setAuditingDns(false);
    }
  };

  const handleTestInbox = async (id: string) => {
    setTestingId(id);
    try {
      const res = await fetch(`/api/email-engine/inboxes/${id}`, {
        method: 'POST',
      });
      const data = await res.json();
      setTestStatus((prev) => ({
        ...prev,
        [id]: {
          ok: Boolean(data.success),
          message: data.message || (data.success ? 'SMTP handshake verified' : 'Authentication failed'),
        },
      }));
      if (res.ok) {
        await onRefresh();
      }
    } catch {
      setTestStatus((prev) => ({
        ...prev,
        [id]: { ok: false, message: 'Connection timeout' },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteInbox = async (id: string, email: string) => {
    if (!confirm(`Remove "${email}" from the sending pool?`)) return;
    try {
      const res = await fetch(`/api/email-engine/inboxes/${id}`, { method: 'DELETE' });
      if (res.ok) {
        await onRefresh();
      }
    } catch {
      setTestStatus((prev) => ({
        ...prev,
        [id]: { ok: false, message: 'Failed to remove inbox' },
      }));
    }
  };

  const toggleWarmupEditor = (inbox: InboxAccountRecord) => {
    if (expandedWarmupId === inbox.id) {
      setExpandedWarmupId(null);
      return;
    }
    setWarmupDrafts((prev) => ({
      ...prev,
      [inbox.id]: prev[inbox.id] ?? buildWarmupDraft(inbox),
    }));
    setExpandedWarmupId(inbox.id);
  };

  const updateWarmupDraft = (id: string, patch: Partial<WarmupDraft>, inbox: InboxAccountRecord) => {
    setWarmupDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? buildWarmupDraft(inbox)),
        ...patch,
      },
    }));
  };

  const handleSaveWarmup = async (inbox: InboxAccountRecord) => {
    const draft = warmupDrafts[inbox.id] ?? buildWarmupDraft(inbox);
    setSavingWarmupId(inbox.id);
    setWarmupFeedback((prev) => {
      const next = { ...prev };
      delete next[inbox.id];
      return next;
    });

    try {
      const res = await fetch(`/api/email-engine/inboxes/${inbox.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          warmupEnabled: draft.warmupEnabled,
          warmupStartQuota: Math.max(1, Number(draft.warmupStartQuota) || 5),
          warmupStepPerDay: Math.max(1, Number(draft.warmupStepPerDay) || 3),
          warmupTargetQuota: Math.max(1, Number(draft.warmupTargetQuota) || 40),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save warmup settings.');
      }
      setWarmupFeedback((prev) => ({
        ...prev,
        [inbox.id]: { ok: true, message: 'Warmup schedule saved' },
      }));
      await onRefresh();
    } catch (err) {
      setWarmupFeedback((prev) => ({
        ...prev,
        [inbox.id]: {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to save warmup settings',
        },
      }));
    } finally {
      setSavingWarmupId(null);
    }
  };

  const gaugeTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <section
      aria-label="Deliverability Health Cockpit"
      className={`rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 text-[var(--ink-primary)] space-y-6 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[var(--surface-hairline)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)]">
            <ShieldCheck size={17} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-medium text-[var(--ink-primary)]">
                Deliverability Health Cockpit
              </h2>
              <span className="rounded-full border border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 px-2.5 py-0.5 text-xs font-mono text-[var(--signal-emerald)]">
                {connectedInboxes.length} connected
              </span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Live MX, SPF, DMARC, and DKIM verification paired with multi-inbox quota rotation and warmup ramps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onRefresh()}
            aria-label="Refresh inbox pool"
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 text-xs text-[var(--ink-secondary)] transition-colors duration-150 hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onAddInbox}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            <Plus size={14} aria-hidden="true" />
            <span>Connect Inbox</span>
          </button>
        </div>
      </div>

      {/* Top Grid: 0-100 Radial Gauge + Live DNS Auditor */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Radial Health Gauge Card */}
        <div className="lg:col-span-5 rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-[var(--ink-primary)]">
                Composite Health Score
              </h3>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                {getScoreVerdict(deliverabilityScore)}
              </p>
            </div>
            {dnsReport && (
              <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 text-xs font-mono text-[var(--ink-secondary)]">
                {dnsReport.domain}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90" role="img" aria-label={deliverabilityScore !== null ? `Deliverability score ${deliverabilityScore} out of 100` : 'Deliverability score pending DNS audit'}>
                <circle
                  cx="70"
                  cy="70"
                  r={GAUGE_RADIUS}
                  fill="none"
                  stroke="var(--surface-hairline)"
                  strokeWidth="10"
                />
                <motion.circle
                  cx="70"
                  cy="70"
                  r={GAUGE_RADIUS}
                  fill="none"
                  stroke={getScoreStrokeToken(deliverabilityScore)}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={GAUGE_CIRCUMFERENCE}
                  initial={prefersReducedMotion ? { strokeDashoffset } : { strokeDashoffset: GAUGE_CIRCUMFERENCE }}
                  animate={{ strokeDashoffset }}
                  transition={gaugeTransition}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-semibold font-mono text-[var(--ink-primary)]">
                  {deliverabilityScore !== null ? deliverabilityScore : '--'}
                </span>
                <span className="text-xs font-mono text-[var(--ink-tertiary)]">
                  {deliverabilityScore !== null ? 'of 100' : 'Run audit'}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-1.5">
                <span className="text-[var(--ink-secondary)]">DNS Auth Points</span>
                <span className="font-mono text-[var(--ink-primary)]">
                  {dnsReport ? `${dnsReport.scoreContribution} / 40` : 'Not checked'}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-1.5">
                <span className="text-[var(--ink-secondary)]">Daily Pool Capacity</span>
                <span className="font-mono text-[var(--ink-primary)]">
                  {totalCapacity > 0 ? `${totalSentToday} / ${totalCapacity} (${utilizationPct}%)` : '0 active'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">Observed Bounce Rate</span>
                <span
                  className={`font-mono ${
                    bounceRatePct >= 5
                      ? 'text-[var(--signal-crimson)]'
                      : bounceRatePct > 0
                        ? 'text-[var(--signal-amber)]'
                        : 'text-[var(--signal-emerald)]'
                  }`}
                >
                  {bounceRatePct.toFixed(1)}% ({bouncedCount}/{totalSentCount + bouncedCount})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Live Domain DNS Auditor */}
        <div className="lg:col-span-7 rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe size={15} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <h3 className="text-sm font-medium text-[var(--ink-primary)]">
                Live Domain DNS Auditor
              </h3>
            </div>
            {dnsReport?.checkedAt && (
              <span className="text-xs font-mono text-[var(--ink-tertiary)]">
                Checked {new Date(dnsReport.checkedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          <form onSubmit={handleRunDnsAudit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label htmlFor="dns-audit-domain" className="sr-only">
                Sending domain
              </label>
              <input
                id="dns-audit-domain"
                type="text"
                value={auditDomain}
                onChange={(e) => {
                  hasAutoPopulatedDomainRef.current = true;
                  setAuditDomain(e.target.value);
                }}
                placeholder="mail.company.io"
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs font-mono text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="dns-audit-dkim" className="sr-only">
                Optional DKIM selector
              </label>
              <input
                id="dns-audit-dkim"
                type="text"
                value={dkimSelector}
                onChange={(e) => setDkimSelector(e.target.value)}
                placeholder="DKIM selector (optional)"
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs font-mono text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={auditingDns}
                className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-3.5 text-xs font-semibold text-[var(--surface-void)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                {auditingDns ? (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck size={13} aria-hidden="true" />
                )}
                <span>{auditingDns ? 'Auditing...' : 'Run Audit'}</span>
              </button>
            </div>
          </form>

          {dnsError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[12px] border border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/12 px-3 py-2 text-xs text-[var(--signal-crimson)]"
            >
              <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
              <span>{dnsError}</span>
            </div>
          )}

          {!dnsReport ? (
            <div className="rounded-[16px] border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-carbon)]/60 px-4 py-6 text-center text-xs text-[var(--ink-secondary)]">
              Enter your outbound domain above and run a live DNS query to verify MX, SPF, DMARC, and DKIM records.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DNS_CHECK_LABELS.map(({ key, title, subtitle }) => {
                const item: DnsCheckItem = dnsReport.checks[key];
                return (
                  <div
                    key={key}
                    className="rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <StatusIcon status={item.status} />
                        <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                          {title}
                        </span>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-mono ${getStatusBadgeClasses(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      {item.summary}
                    </p>
                    {item.records.length > 0 ? (
                      <div className="rounded-[10px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-tertiary)] truncate">
                        {item.records[0]}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[var(--ink-tertiary)]">{subtitle}</div>
                    )}
                    {item.remediation && (
                      <p className="text-[11px] text-[var(--signal-amber)] leading-relaxed">
                        Fix: {item.remediation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Connected Inbox Pool & Warmup Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail size={15} className="text-[var(--ink-secondary)]" aria-hidden="true" />
            <h3 className="text-sm font-medium text-[var(--ink-primary)]">
              Sending Inbox Pool &amp; Warmup Ramps
            </h3>
          </div>
          <span className="text-xs font-mono text-[var(--ink-secondary)]">
            {totalSentToday.toLocaleString()} / {totalCapacity.toLocaleString()} emails sent today
          </span>
        </div>

        {inboxes.length === 0 ? (
          <div className="rounded-[16px] border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-void)] px-5 py-8 text-center text-xs text-[var(--ink-secondary)]">
            No inboxes connected to the sending pool yet. Use Connect Inbox to verify Google Workspace or custom SMTP credentials.
          </div>
        ) : (
          <div className="space-y-2.5">
            {inboxes.map((inbox) => {
              const effectiveQuota = computeEffectiveDailyQuota(inbox);
              const usagePct =
                effectiveQuota > 0
                  ? Math.min(100, Math.round((inbox.sentToday / effectiveQuota) * 100))
                  : 0;
              const status = testStatus[inbox.id];
              const isWarmupOpen = expandedWarmupId === inbox.id;
              const draft = warmupDrafts[inbox.id] ?? buildWarmupDraft(inbox);
              const feedback = warmupFeedback[inbox.id];

              return (
                <div
                  key={inbox.id}
                  className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          inbox.status === 'connected'
                            ? 'bg-[var(--signal-emerald)]'
                            : inbox.status === 'paused'
                              ? 'bg-[var(--signal-amber)]'
                              : 'bg-[var(--signal-crimson)]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[var(--ink-primary)] truncate">
                            {inbox.email}
                          </span>
                          <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2 py-0.5 text-[11px] font-mono text-[var(--ink-secondary)]">
                            {inbox.provider}
                          </span>
                          {inbox.warmupEnabled && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/12 px-2 py-0.5 text-[11px] font-mono text-[var(--signal-amber)]">
                              <Flame size={10} aria-hidden="true" />
                              <span>Warmup on</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-mono text-[var(--ink-secondary)]">
                          <span>
                            Quota: {inbox.sentToday} / {effectiveQuota} ({usagePct}%)
                            {inbox.warmupEnabled && effectiveQuota < inbox.dailyQuota
                              ? ` (ramping to ${inbox.dailyQuota})`
                              : ''}
                          </span>
                          {inbox.lastError && inbox.status === 'error' && (
                            <span className="text-[var(--signal-crimson)] truncate max-w-xs">
                              {inbox.lastError}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="hidden sm:block h-1.5 w-24 overflow-hidden rounded-full bg-[var(--surface-obsidian)]">
                        <div
                          className={`h-full ${
                            usagePct > 90 ? 'bg-[var(--signal-crimson)]' : 'bg-[var(--signal-emerald)]'
                          }`}
                          style={{ width: `${usagePct}%` }}
                        />
                      </div>

                      {status && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-mono ${
                            status.ok
                              ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 text-[var(--signal-emerald)]'
                              : 'border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/12 text-[var(--signal-crimson)]'
                          }`}
                        >
                          {status.message}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleWarmupEditor(inbox)}
                        aria-expanded={isWarmupOpen}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                          isWarmupOpen
                            ? 'border-[var(--signal-emerald)] bg-[var(--signal-emerald)]/12 text-[var(--signal-emerald)]'
                            : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        } ${FOCUS_RING_CLASS}`}
                      >
                        <Sliders size={12} aria-hidden="true" />
                        <span>Warmup</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleTestInbox(inbox.id)}
                        disabled={testingId === inbox.id}
                        aria-label={`Test connection for ${inbox.email}`}
                        title="Test SMTP Connection"
                        className={`inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 text-xs text-[var(--ink-primary)] transition-colors duration-150 hover:border-[var(--signal-emerald)]/50 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
                      >
                        {testingId === inbox.id ? (
                          <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                        ) : (
                          <Zap size={13} className="text-[var(--signal-emerald)]" aria-hidden="true" />
                        )}
                        <span>Test</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteInbox(inbox.id, inbox.email)}
                        aria-label={`Remove ${inbox.email} from pool`}
                        title="Remove Inbox"
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] transition-colors duration-150 hover:border-[var(--signal-crimson)]/50 hover:text-[var(--signal-crimson)] cursor-pointer ${FOCUS_RING_CLASS}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Warmup Ramp Configuration Drawer */}
                  {isWarmupOpen && (
                    <div className="rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.warmupEnabled}
                            onChange={(e) =>
                              updateWarmupDraft(inbox.id, { warmupEnabled: e.target.checked }, inbox)
                            }
                            className="h-4 w-4 rounded accent-[var(--signal-emerald)] cursor-pointer"
                          />
                          <span>Enable progressive daily warmup ramp</span>
                        </label>
                        {feedback && (
                          <span
                            className={`text-xs font-mono ${
                              feedback.ok ? 'text-[var(--signal-emerald)]' : 'text-[var(--signal-crimson)]'
                            }`}
                          >
                            {feedback.message}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`warmup-start-${inbox.id}`}
                            className="block text-xs text-[var(--ink-secondary)] mb-1"
                          >
                            Start Quota / Day
                          </label>
                          <input
                            id={`warmup-start-${inbox.id}`}
                            type="number"
                            min={1}
                            max={200}
                            value={draft.warmupStartQuota}
                            onChange={(e) =>
                              updateWarmupDraft(
                                inbox.id,
                                { warmupStartQuota: Number(e.target.value) },
                                inbox
                              )
                            }
                            className={`w-full rounded-[10px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1.5 text-xs font-mono text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`warmup-step-${inbox.id}`}
                            className="block text-xs text-[var(--ink-secondary)] mb-1"
                          >
                            Ramp Step / Day
                          </label>
                          <input
                            id={`warmup-step-${inbox.id}`}
                            type="number"
                            min={1}
                            max={50}
                            value={draft.warmupStepPerDay}
                            onChange={(e) =>
                              updateWarmupDraft(
                                inbox.id,
                                { warmupStepPerDay: Number(e.target.value) },
                                inbox
                              )
                            }
                            className={`w-full rounded-[10px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1.5 text-xs font-mono text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`warmup-target-${inbox.id}`}
                            className="block text-xs text-[var(--ink-secondary)] mb-1"
                          >
                            Target Daily Cap
                          </label>
                          <input
                            id={`warmup-target-${inbox.id}`}
                            type="number"
                            min={1}
                            max={500}
                            value={draft.warmupTargetQuota}
                            onChange={(e) =>
                              updateWarmupDraft(
                                inbox.id,
                                { warmupTargetQuota: Number(e.target.value) },
                                inbox
                              )
                            }
                            className={`w-full rounded-[10px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1.5 text-xs font-mono text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => void handleSaveWarmup(inbox)}
                          disabled={savingWarmupId === inbox.id}
                          className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-3.5 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
                        >
                          {savingWarmupId === inbox.id && (
                            <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                          )}
                          <span>{savingWarmupId === inbox.id ? 'Saving...' : 'Save Warmup'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
