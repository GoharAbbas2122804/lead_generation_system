'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  X,
  Globe,
  MapPin,
  User,
  Calendar,
  Target,
  Sparkles,
  Send,
  Clock,
  Edit3,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  Activity,
  LayoutDashboard,
  Plus,
  Server,
  SearchCheck,
  XCircle,
  ChevronRight,
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import type { EmailVerificationResult } from '@/lib/scraper/smtp-verifier';
import type { WaterfallResult, WaterfallStepTrace } from '@/lib/enrichment/waterfall';
import type { TechStackReport } from '@/lib/scraper/tech-detector';
import { AIGatewayCard } from '@/components/ai-gateway-card';
import { calculateLeadScore } from '@/lib/scoring';
import { LeadScoreGauge } from './lead-score-gauge';
import { LeadScoreSimulator } from './lead-score-simulator';

interface CompanyInspectorDrawerProps {
  lead: LeadRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal?: (lead: LeadRecord) => void;
  onClaimLead?: (id: string) => Promise<void>;
  isClaimingLead?: boolean;
  isLeadClaimed?: boolean;
  onToggleICP: (lead: LeadRecord) => Promise<void>;
  onUpdateLeadScore?: (leadId: string, newScore: number) => void;
  escapeDisabled?: boolean;
}

type DrawerTab = 'overview' | 'verification' | 'tech' | 'icp';

type CascadeStageStatus = 'idle' | 'hit' | 'miss' | 'skipped' | 'error';

interface CascadeStageRow {
  id: string;
  label: string;
  subtitle: string;
  status: CascadeStageStatus;
  latencyMs?: number;
  detail: string;
}

interface SmtpStageRow {
  id: string;
  stage: string;
  command: string;
  state: 'pass' | 'warn' | 'fail' | 'idle';
  detail: string;
}

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

function formatVerificationLabel(status: EmailVerificationResult['status']): {
  label: string;
  toneClass: string;
} {
  switch (status) {
    case 'deliverable':
      return {
        label: 'Verified Deliverable',
        toneClass:
          'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/35',
      };
    case 'catch_all':
      return {
        label: 'Catch-All Domain',
        toneClass:
          'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/35',
      };
    case 'mx_only_port25_blocked':
      return {
        label: 'MX Verified (Port 25 Filtered)',
        toneClass:
          'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/35',
      };
    case 'disposable':
      return {
        label: 'Disposable Domain',
        toneClass:
          'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)] border-[var(--signal-crimson)]/35',
      };
    case 'invalid_syntax':
      return {
        label: 'Invalid Email Syntax',
        toneClass:
          'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)] border-[var(--signal-crimson)]/35',
      };
    case 'undeliverable':
    default:
      return {
        label: 'Undeliverable',
        toneClass:
          'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)] border-[var(--signal-crimson)]/35',
      };
  }
}

function mapWaterfallStepStatus(step?: WaterfallStepTrace): CascadeStageStatus {
  if (!step) return 'idle';
  if (step.status === 'skipped_no_key') return 'skipped';
  return step.status;
}

function renderStageBadge(status: CascadeStageStatus) {
  switch (status) {
    case 'hit':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30">
          <CheckCircle2 size={11} />
          <span>Hit</span>
        </span>
      );
    case 'miss':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
          <span>Miss</span>
        </span>
      );
    case 'skipped':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border border-[var(--signal-amber)]/30">
          <AlertTriangle size={11} />
          <span>Skipped</span>
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)] border border-[var(--signal-crimson)]/30">
          <XCircle size={11} />
          <span>Error</span>
        </span>
      );
    case 'idle':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-void)] text-[var(--ink-tertiary)] border border-[var(--surface-hairline)]">
          <span>Ready</span>
        </span>
      );
  }
}

function buildCascadeRows(
  hasRun: boolean,
  hasDomain: boolean,
  targetEmail: string,
  waterfall: WaterfallResult | null,
  verification: EmailVerificationResult | null
): CascadeStageRow[] {
  const traceMap = new Map<WaterfallStepTrace['provider'], WaterfallStepTrace>();
  for (const step of waterfall?.trace ?? []) {
    traceMap.set(step.provider, step);
  }

  const hunterStep = traceMap.get('hunter_io');
  const apolloStep = traceMap.get('apollo_io');
  const serpStep = traceMap.get('serpapi');
  const smtpStep = traceMap.get('smtp_handshake');

  const resolvedUpstream = Boolean(hunterStep?.status === 'hit' || apolloStep?.status === 'hit');

  const resolveSkippedOrIdle = (
    step: WaterfallStepTrace | undefined,
    fallbackIdle: string,
    earlierHit: boolean
  ): { status: CascadeStageStatus; latencyMs?: number; detail: string } => {
    if (step) {
      return {
        status: mapWaterfallStepStatus(step),
        latencyMs: step.latencyMs,
        detail: step.detail,
      };
    }
    if (!hasRun) {
      return { status: 'idle', detail: fallbackIdle };
    }
    if (!hasDomain) {
      return { status: 'skipped', detail: 'Skipped (no company website or domain recorded)' };
    }
    if (earlierHit) {
      return { status: 'skipped', detail: 'Bypassed (contact resolved by prior provider)' };
    }
    return { status: 'miss', detail: 'Not executed' };
  };

  const hunterState = resolveSkippedOrIdle(hunterStep, 'Domain executive mailbox lookup', false);
  const apolloState = resolveSkippedOrIdle(
    apolloStep,
    'People graph executive match',
    hunterStep?.status === 'hit'
  );
  const serpState = resolveSkippedOrIdle(
    serpStep,
    'Search engine X-ray fallback',
    resolvedUpstream
  );

  let patternStatus: CascadeStageStatus = 'idle';
  let patternLatency: number | undefined;
  let patternDetail = 'Local mailbox pattern & direct MX check';

  if (hasRun) {
    if (verification) {
      patternStatus = verification.isValid ? 'hit' : 'miss';
      patternLatency = verification.latencyMs;
      patternDetail = `Mailbox ${verification.email} (${verification.reason})`;
    } else if (smtpStep) {
      patternStatus = mapWaterfallStepStatus(smtpStep);
      patternLatency = smtpStep.latencyMs;
      patternDetail = smtpStep.detail;
    } else if (targetEmail) {
      patternStatus = 'miss';
      patternDetail = `Could not verify ${targetEmail}`;
    } else {
      patternStatus = 'skipped';
      patternDetail = 'No email discovered for mailbox verification';
    }
  }

  return [
    {
      id: 'hunter',
      label: 'Hunter',
      subtitle: 'Domain Search API',
      ...hunterState,
    },
    {
      id: 'apollo',
      label: 'Apollo',
      subtitle: 'Executive Match API',
      ...apolloState,
    },
    {
      id: 'serpapi',
      label: 'SerpApi',
      subtitle: 'Google X-Ray Fallback',
      ...serpState,
    },
    {
      id: 'pattern',
      label: 'Pattern',
      subtitle: 'Mailbox & MX Resolution',
      status: patternStatus,
      latencyMs: patternLatency,
      detail: patternDetail,
    },
  ];
}

function buildSmtpStages(
  hasRun: boolean,
  verification: EmailVerificationResult | null
): SmtpStageRow[] {
  if (!hasRun || !verification) {
    return [
      {
        id: 'mx',
        stage: 'MX Lookup',
        command: 'DNS RESOLVE MX',
        state: 'idle',
        detail: 'Awaiting trace run to resolve primary mail exchanger',
      },
      {
        id: 'helo',
        stage: 'HELO',
        command: 'EHLO verifier.ghostlead.local',
        state: 'idle',
        detail: 'Awaiting TCP handshake on port 25',
      },
      {
        id: 'mail_from',
        stage: 'MAIL FROM',
        command: 'MAIL FROM:<verify@ghostlead.local>',
        state: 'idle',
        detail: 'Awaiting envelope sender acknowledgement',
      },
      {
        id: 'rcpt_to',
        stage: 'RCPT TO',
        command: 'RCPT TO + Catch-All Probe',
        state: 'idle',
        detail: 'Awaiting recipient mailbox & catch-all response',
      },
    ];
  }

  const mxState: SmtpStageRow['state'] = verification.mxFound ? 'pass' : 'fail';
  const mxDetail = verification.mxFound
    ? `Primary MX: ${verification.mxHost || 'Resolved'}`
    : `No MX records (${verification.reason})`;

  const isPort25Filtered = verification.status === 'mx_only_port25_blocked';
  const heloState: SmtpStageRow['state'] = verification.smtpConnected
    ? 'pass'
    : isPort25Filtered
      ? 'warn'
      : 'fail';
  const heloDetail = verification.smtpConnected
    ? '250 Greeting accepted on port 25'
    : isPort25Filtered
      ? `Port 25 outbound filtered (${verification.reason}); degraded to MX verification`
      : `Socket not connected (${verification.reason})`;

  const mailFromState: SmtpStageRow['state'] = verification.smtpConnected
    ? 'pass'
    : isPort25Filtered
      ? 'warn'
      : 'fail';
  const mailFromDetail = verification.smtpConnected
    ? '250 Sender envelope accepted'
    : 'Skipped because SMTP socket could not be opened';

  let rcptState: SmtpStageRow['state'] = 'fail';
  let rcptDetail = verification.reason;

  if (verification.status === 'deliverable') {
    rcptState = 'pass';
    rcptDetail = `${verification.smtpCode ?? 250} Mailbox accepted (strict domain, not catch-all)`;
  } else if (verification.status === 'catch_all' || verification.isCatchAll) {
    rcptState = 'warn';
    rcptDetail = `${verification.smtpCode ?? 250} Accepted, randomized probe also accepted (Catch-All)`;
  } else if (isPort25Filtered) {
    rcptState = 'warn';
    rcptDetail = 'Skipped socket RCPT probe (MX record verified)';
  } else if (verification.smtpConnected) {
    rcptState = 'fail';
    rcptDetail = `${verification.smtpCode ?? 550} Rejected (${verification.reason})`;
  }

  return [
    {
      id: 'mx',
      stage: 'MX Lookup',
      command: `DNS MX (${verification.email.split('@')[1] || 'domain'})`,
      state: mxState,
      detail: mxDetail,
    },
    {
      id: 'helo',
      stage: 'HELO',
      command: 'EHLO verifier.ghostlead.local',
      state: heloState,
      detail: heloDetail,
    },
    {
      id: 'mail_from',
      stage: 'MAIL FROM',
      command: 'MAIL FROM:<verify@ghostlead.local>',
      state: mailFromState,
      detail: mailFromDetail,
    },
    {
      id: 'rcpt_to',
      stage: 'RCPT TO',
      command: `RCPT TO:<${verification.email}>`,
      state: rcptState,
      detail: rcptDetail,
    },
  ];
}

export function CompanyInspectorDrawer({
  lead,
  isOpen,
  onClose,
  onOpenMeetingModal,
  onOpenEditModal,
  onClaimLead,
  isClaimingLead = false,
  isLeadClaimed = false,
  onToggleICP,
  onUpdateLeadScore,
  escapeDisabled = false,
}: CompanyInspectorDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');

  // Close drawer cleanly on Escape unless a higher-priority overlay is open
  useEffect(() => {
    if (!isOpen || escapeDisabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, escapeDisabled, onClose]);

  return (
    <AnimatePresence>
      {isOpen && lead && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-[var(--surface-void)]/80 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${lead.businessName} verification dossier`}
            initial={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', damping: 30, stiffness: 350 }
            }
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl h-full bg-[var(--surface-carbon)] border-l border-[var(--surface-hairline)] shadow-[var(--shadow-subtle-3)] flex flex-col text-[var(--ink-primary)] overflow-y-auto"
          >
            <DossierContent
              key={lead.id}
              lead={lead}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              onClose={onClose}
              onOpenMeetingModal={onOpenMeetingModal}
              onOpenEditModal={onOpenEditModal}
              onClaimLead={onClaimLead}
              isClaimingLead={isClaimingLead}
              isLeadClaimed={isLeadClaimed}
              onToggleICP={onToggleICP}
              onUpdateLeadScore={onUpdateLeadScore}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface DossierContentProps {
  lead: LeadRecord;
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal?: (lead: LeadRecord) => void;
  onClaimLead?: (id: string) => Promise<void>;
  isClaimingLead: boolean;
  isLeadClaimed: boolean;
  onToggleICP: (lead: LeadRecord) => Promise<void>;
  onUpdateLeadScore?: (leadId: string, newScore: number) => void;
  escapeDisabled?: boolean;
}

function DossierContent({
  lead,
  activeTab,
  onTabChange,
  onClose,
  onOpenMeetingModal,
  onOpenEditModal,
  onClaimLead,
  isClaimingLead,
  isLeadClaimed,
  onToggleICP,
  onUpdateLeadScore,
}: DossierContentProps) {
  const [isScanningTech, setIsScanningTech] = useState(false);
  const [techScanError, setTechScanError] = useState<string | null>(null);
  const [liveTechStack, setLiveTechStack] = useState<TechStackReport | null>(null);
  const [copiedHook, setCopiedHook] = useState(false);

  const [isRunningVerification, setIsRunningVerification] = useState(false);
  const [hasRunVerification, setHasRunVerification] = useState(false);
  const [verificationResult, setVerificationResult] = useState<EmailVerificationResult | null>(
    null
  );
  const [waterfallResult, setWaterfallResult] = useState<WaterfallResult | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const [isClaimingLocal, setIsClaimingLocal] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const rawDomain =
    lead.domain ||
    (lead.website
      ? lead.website.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '')
      : '');
  const resolvedDomain = rawDomain.trim();
  const displayDomain = resolvedDomain || 'No domain recorded';
  const targetEmail = (lead.email || lead.emails?.[0] || '').trim();

  const customFields = (lead.customFields || {}) as Record<string, unknown>;
  const directoryTechList = Array.isArray(customFields.techStackList)
    ? (customFields.techStackList as string[])
    : [];
  const activeTechStack = liveTechStack || (customFields.techStack as TechStackReport | undefined);

  const scoreBreakdown = calculateLeadScore(lead);
  const effectiveScore = lead.leadScore || scoreBreakdown.score || 0;

  const scoreBadgeTone =
    effectiveScore >= 75
      ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/35'
      : effectiveScore >= 35
        ? 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/35'
        : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]';

  const handleScanTech = async () => {
    if (!lead.website) {
      setTechScanError('No company website is recorded for live tech detection.');
      return;
    }

    setIsScanningTech(true);
    setTechScanError(null);
    try {
      const res = await fetch('/api/leads/detect-tech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          url: lead.website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        report?: TechStackReport;
        error?: string;
      };
      if (!res.ok || !data.success || !data.report) {
        setTechScanError(data.error || `Tech scan failed (HTTP ${res.status})`);
        return;
      }
      setLiveTechStack(data.report);
    } catch (err) {
      setTechScanError(
        err instanceof Error ? err.message : 'Unable to reach tech stack detector'
      );
    } finally {
      setIsScanningTech(false);
    }
  };

  const handleRunVerificationTrace = async () => {
    setVerificationError(null);
    setVerificationNotice(null);

    if (!resolvedDomain && !targetEmail) {
      setHasRunVerification(true);
      setVerificationResult(null);
      setWaterfallResult(null);
      setVerificationNotice(
        'Missing both company website/domain and direct email. Add at least one to run waterfall discovery or SMTP handshake.'
      );
      return;
    }

    setIsRunningVerification(true);

    const errors: string[] = [];

    const verifyPromise: Promise<EmailVerificationResult | null> = targetEmail
      ? (async () => {
          try {
            const res = await fetch('/api/leads/verify-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: targetEmail }),
            });
            const data = (await res.json().catch(() => ({}))) as {
              success?: boolean;
              result?: EmailVerificationResult;
              error?: string;
            };
            if (!res.ok || !data.success || !data.result) {
              errors.push(
                data.error || `Email verification failed (HTTP ${res.status})`
              );
              return null;
            }
            return data.result;
          } catch (err) {
            errors.push(
              err instanceof Error ? err.message : 'SMTP verification request failed'
            );
            return null;
          }
        })()
      : Promise.resolve(null);

    const waterfallPromise: Promise<WaterfallResult | null> = resolvedDomain
      ? (async () => {
          try {
            const res = await fetch('/api/enrichment/waterfall', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                companyName: lead.businessName,
                domain: resolvedDomain,
                contactName: lead.contactPerson,
                city: lead.city,
              }),
            });
            const data = (await res.json().catch(() => ({}))) as {
              success?: boolean;
              error?: string;
            } & Partial<WaterfallResult>;

            if (!res.ok || !data.success) {
              errors.push(
                data.error || `Waterfall enrichment failed (HTTP ${res.status})`
              );
              return null;
            }

            return {
              found: Boolean(data.found),
              contactPerson: data.contactPerson,
              title: data.title,
              email: data.email,
              sourceProvider: data.sourceProvider,
              verification: data.verification,
              trace: Array.isArray(data.trace) ? data.trace : [],
            };
          } catch (err) {
            errors.push(
              err instanceof Error ? err.message : 'Waterfall enrichment request failed'
            );
            return null;
          }
        })()
      : Promise.resolve(null);

    const [nextVerification, nextWaterfall] = await Promise.all([
      verifyPromise,
      waterfallPromise,
    ]);

    const waterfallVerification =
      nextWaterfall?.found && nextWaterfall.verification
        ? nextWaterfall.verification
        : null;
    const resolvedVerification =
      waterfallVerification &&
      (!nextVerification || !nextVerification.isValid || waterfallVerification.isValid)
        ? waterfallVerification
        : (nextVerification ?? nextWaterfall?.verification ?? null);

    if (!resolvedDomain && targetEmail) {
      setVerificationNotice(
        'No company website or domain recorded. Ran direct SMTP handshake on the existing email and skipped domain waterfall discovery.'
      );
    } else if (resolvedVerification?.status === 'mx_only_port25_blocked') {
      setVerificationNotice(
        'Outbound port 25 is filtered or offline in this environment. MX routing was verified without blocking the trace.'
      );
    }

    setVerificationResult(resolvedVerification);
    setWaterfallResult(nextWaterfall);
    setVerificationError(errors.length > 0 ? errors.join(' | ') : null);
    setHasRunVerification(true);
    setIsRunningVerification(false);
  };

  const handleCopyHook = (hookText: string) => {
    void navigator.clipboard.writeText(hookText).catch(() => {});
    setCopiedHook(true);
    window.setTimeout(() => setCopiedHook(false), 2000);
  };

  const handleClaimAction = async () => {
    if (!onClaimLead) return;
    setIsClaimingLocal(true);
    setClaimError(null);
    try {
      await onClaimLead(lead.id);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Failed to claim lead to CRM');
    } finally {
      setIsClaimingLocal(false);
    }
  };

  const cascadeRows = buildCascadeRows(
    hasRunVerification,
    Boolean(resolvedDomain),
    targetEmail,
    waterfallResult,
    verificationResult
  );
  const smtpStages = buildSmtpStages(hasRunVerification, verificationResult);
  const claimingActive = isClaimingLead || isClaimingLocal;

  const tabs: ReadonlyArray<{
    id: DrawerTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'verification', label: 'Waterfall & SMTP', icon: Server },
    { id: 'tech', label: 'Tech & Pixels', icon: Cpu },
    { id: 'icp', label: 'ICP Matrix', icon: Target },
  ];

  return (
    <>
            {/* Drawer Header */}
            <div className="p-5 border-b border-[var(--surface-hairline)] flex items-start justify-between bg-[var(--surface-obsidian)] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] flex items-center justify-center font-bold text-base shrink-0">
                  {lead.businessName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-[var(--ink-primary)] tracking-tight truncate">
                      {lead.businessName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => void onToggleICP(lead)}
                      title="Click to toggle ICP fit"
                      className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold flex items-center gap-1 cursor-pointer transition-colors duration-150 ${FOCUS_RING} ${
                        lead.icp
                          ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)]'
                          : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Target size={11} />
                      <span>ICP: {lead.icp ? 'True' : 'False'}</span>
                    </button>
                  </div>
                  <p className="text-xs font-mono text-[var(--ink-secondary)] mt-0.5 truncate">
                    {lead.category}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onOpenEditModal && (
                  <button
                    type="button"
                    onClick={() => onOpenEditModal(lead)}
                    aria-label="Edit deal"
                    title="Edit Deal"
                    className={`p-2 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] transition-colors duration-150 cursor-pointer ${FOCUS_RING}`}
                  >
                    <Edit3 size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dossier"
                  title="Close (Esc)"
                  className={`p-2 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] transition-colors duration-150 cursor-pointer ${FOCUS_RING}`}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Quick Metrics & Tab Bar */}
            <div className="px-5 pt-4 pb-2 border-b border-[var(--surface-hairline)] bg-[var(--surface-carbon)] space-y-3 shrink-0">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
                  <span className="text-xs font-mono text-[var(--ink-secondary)] block">
                    Deal Value
                  </span>
                  <div className="text-xs font-bold text-[var(--ink-primary)] font-mono mt-0.5">
                    ${(lead.dealValue || 15000).toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
                  <span className="text-xs font-mono text-[var(--ink-secondary)] block">
                    Win Prob
                  </span>
                  <div className="text-xs font-bold text-[var(--ink-primary)] font-mono mt-0.5">
                    {lead.probability ?? 50}%
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
                  <span className="text-xs font-mono text-[var(--ink-secondary)] block">
                    Stage
                  </span>
                  <div className="text-xs font-bold text-[var(--ink-primary)] font-mono capitalize mt-0.5 truncate">
                    {lead.stage}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
                  <span className="text-xs font-mono text-[var(--ink-secondary)] block">
                    Score
                  </span>
                  <div
                    className={`text-xs font-bold font-mono mt-0.5 px-1.5 py-0.5 rounded border inline-block ${scoreBadgeTone}`}
                  >
                    {effectiveScore}
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div
                role="tablist"
                aria-label="Dossier sections"
                className="flex flex-wrap items-center gap-1 pt-1"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onTabChange(tab.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition-colors duration-150 cursor-pointer ${FOCUS_RING} ${
                        isActive
                          ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] font-semibold'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)]'
                      }`}
                    >
                      <Icon size={12} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Drawer Body Content */}
            <div className="p-5 space-y-5 text-xs flex-1">
              {activeTab === 'overview' && (
                <div className="space-y-5">
                  {/* AI ICP & Fit Assessment */}
                  <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[var(--ink-primary)] font-semibold text-xs">
                      <Sparkles size={13} className="text-[var(--signal-emerald)]" />
                      <span>AI Deal Qualification Assessment</span>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      {lead.icp
                        ? `High ICP alignment: Deal value $${(lead.dealValue || 0).toLocaleString()} meets enterprise tier with verified decision-maker access (${lead.contactPerson || 'Executive'}). High closing velocity recommended.`
                        : `Secondary fit: Outside core ICP revenue threshold. AI suggests qualifying technical requirements before committing dedicated sprint time.`}
                    </p>
                  </div>

                  {/* AI Gateway Profile & Services Intelligence */}
                  <AIGatewayCard lead={lead} compact />

                  {/* Inbound Reply / Activity Highlights */}
                  {lead.tags?.some((t) =>
                    ['meeting-ready', 'ooo', 'unsubscribed'].includes(t)
                  ) && (
                    <div className="p-3.5 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[var(--ink-primary)] font-semibold text-xs">
                        <Activity size={13} className="text-[var(--signal-emerald)]" />
                        <span>Inbound Reply Status</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {lead.tags?.includes('meeting-ready') && (
                          <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/35 font-semibold">
                            Meeting Requested by Prospect
                          </span>
                        )}
                        {lead.tags?.includes('ooo') && (
                          <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border border-[var(--signal-amber)]/35 font-semibold">
                            Prospect Out of Office
                          </span>
                        )}
                        {lead.tags?.includes('unsubscribed') && (
                          <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)] border border-[var(--signal-crimson)]/35 font-semibold">
                            Suppressed / Unsubscribed
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Contact & Company Details */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-[var(--ink-secondary)] font-mono">
                      Account Overview
                    </h4>
                    <div className="space-y-2.5 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] p-4 text-xs font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <Globe size={13} /> Domain
                        </span>
                        {resolvedDomain ? (
                          <a
                            href={`https://${resolvedDomain}`}
                            target="_blank"
                            rel="noreferrer"
                            className={`text-[var(--ink-primary)] underline rounded ${FOCUS_RING}`}
                          >
                            {resolvedDomain}
                          </a>
                        ) : (
                          <span className="text-[var(--ink-tertiary)]">{displayDomain}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <User size={13} /> Account Owner
                        </span>
                        <span className="text-[var(--ink-primary)] font-medium">
                          {lead.assignedTo || 'Henry Wilson'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <MapPin size={13} /> Location
                        </span>
                        <span className="text-[var(--ink-secondary)] text-right truncate max-w-[220px]">
                          {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <Clock size={13} /> Idle Time
                        </span>
                        <span className="text-[var(--ink-primary)]">
                          {lead.idleDays ?? 2} days
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Key Decision Maker */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-[var(--ink-secondary)] font-mono">
                      Key Contact Person
                    </h4>
                    <div className="space-y-2.5 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] p-4 text-xs font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-secondary)]">Full Name</span>
                        <span className="text-[var(--ink-primary)] font-semibold">
                          {lead.contactPerson || 'Key Decision Maker'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-secondary)]">Role / Title</span>
                        <span className="text-[var(--ink-primary)]">
                          {lead.contactRole || 'Founder / CTO'}
                        </span>
                      </div>
                      {lead.email && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--ink-secondary)]">Direct Email</span>
                          <a
                            href={`mailto:${lead.email}`}
                            className={`text-[var(--signal-emerald)] underline truncate max-w-[220px] rounded ${FOCUS_RING}`}
                          >
                            {lead.email}
                          </a>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--ink-secondary)]">Phone</span>
                          <a
                            href={`tel:${lead.phone}`}
                            className={`text-[var(--ink-primary)] hover:underline rounded ${FOCUS_RING}`}
                          >
                            {lead.phone}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Scheduled Meeting Section */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-[var(--ink-secondary)] font-mono">
                        Meeting Schedule
                      </h4>
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className={`text-xs font-mono text-[var(--ink-primary)] underline flex items-center gap-1 cursor-pointer rounded ${FOCUS_RING}`}
                      >
                        <Sparkles size={11} className="text-[var(--signal-emerald)]" />
                        <span>AI Meeting Prep</span>
                      </button>
                    </div>
                    <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Calendar size={15} className="text-[var(--ink-primary)]" />
                        <div>
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {lead.meetingTime
                              ? new Date(lead.meetingTime).toLocaleString('en-US', {
                                  weekday: 'short',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : 'No meeting currently set'}
                          </div>
                          <div className="text-xs text-[var(--ink-secondary)] font-mono">
                            {lead.meetingTime ? 'Calendar slot confirmed' : 'Click to book call'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className={`px-4 py-1.5 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-mono font-semibold cursor-pointer transition-opacity duration-150 ${FOCUS_RING}`}
                      >
                        {lead.meetingTime ? 'Briefing' : 'Schedule'}
                      </button>
                    </div>
                  </div>

                  {/* Strategic Scope & AI Notes */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[var(--ink-secondary)] font-mono">
                      Deal Notes & Strategic Scope
                    </h4>
                    <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-secondary)] leading-relaxed whitespace-pre-wrap font-mono">
                      {lead.aiNotes || lead.notes || 'No custom notes recorded for this deal.'}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'verification' && (
                <div className="space-y-4">
                  {/* Email Status & Trace Trigger */}
                  <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-[var(--ink-primary)] font-semibold text-xs">
                          <SearchCheck size={14} className="text-[var(--signal-emerald)]" />
                          <span>Waterfall & SMTP Proof</span>
                        </div>
                        <p className="text-xs font-mono text-[var(--ink-secondary)] truncate">
                          {verificationResult?.email ||
                            waterfallResult?.email ||
                            targetEmail ||
                            'No direct email recorded yet'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleRunVerificationTrace()}
                        disabled={isRunningVerification}
                        className={`px-3.5 py-1.5 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 text-xs font-mono font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition-opacity duration-150 cursor-pointer shrink-0 ${FOCUS_RING}`}
                      >
                        {isRunningVerification ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            <span>Tracing...</span>
                          </>
                        ) : (
                          <>
                            <Server size={12} />
                            <span>Run Waterfall & SMTP Trace</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Current Verification Status Pill Row */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--surface-hairline)]">
                      {verificationResult ? (
                        <>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${
                              formatVerificationLabel(verificationResult.status).toneClass
                            }`}
                          >
                            {formatVerificationLabel(verificationResult.status).label}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-void)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                            Latency: {verificationResult.latencyMs} ms
                          </span>
                          {verificationResult.isCatchAll && (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border border-[var(--signal-amber)]/30">
                              Catch-All Detected
                            </span>
                          )}
                          {verificationResult.isRoleBased && (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-void)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                              Role-Based Inbox
                            </span>
                          )}
                        </>
                      ) : (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-mono border ${
                            lead.isEmailVerified
                              ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/30'
                              : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]'
                          }`}
                        >
                          {lead.isEmailVerified
                            ? 'Directory Status: Email Verified'
                            : targetEmail
                              ? 'Directory Status: Unverified Mailbox'
                              : 'Directory Status: Discovery Needed'}
                        </span>
                      )}
                    </div>

                    {verificationNotice && (
                      <div className="p-3 rounded-xl bg-[var(--signal-amber)]/10 border border-[var(--signal-amber)]/30 text-xs text-[var(--signal-amber)] flex items-start gap-2">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                        <span>{verificationNotice}</span>
                      </div>
                    )}

                    {verificationError && (
                      <div className="p-3 rounded-xl bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-xs text-[var(--signal-crimson)] flex items-start gap-2">
                        <XCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{verificationError}</span>
                      </div>
                    )}
                  </div>

                  {/* Discovered Executive Summary (if Waterfall hit) */}
                  {waterfallResult?.found && (
                    <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--signal-emerald)]/10 border border-[var(--signal-emerald)]/30 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--signal-emerald)]">
                          Waterfall Discovered Contact
                        </span>
                        {waterfallResult.sourceProvider && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-void)] text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30">
                            Source: {waterfallResult.sourceProvider}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-[var(--ink-primary)] space-y-0.5">
                        {waterfallResult.contactPerson && (
                          <div>
                            Contact: {waterfallResult.contactPerson}
                            {waterfallResult.title ? ` (${waterfallResult.title})` : ''}
                          </div>
                        )}
                        {waterfallResult.email && <div>Email: {waterfallResult.email}</div>}
                      </div>
                    </div>
                  )}

                  {/* Provider Cascade Trace */}
                  <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[var(--ink-primary)]">
                        Provider Cascade Trace
                      </h4>
                      <div className="flex items-center gap-1 text-xs font-mono text-[var(--ink-secondary)]">
                        <span>Hunter</span>
                        <ChevronRight size={12} className="text-[var(--ink-tertiary)]" />
                        <span>Apollo</span>
                        <ChevronRight size={12} className="text-[var(--ink-tertiary)]" />
                        <span>SerpApi</span>
                        <ChevronRight size={12} className="text-[var(--ink-tertiary)]" />
                        <span>Pattern</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {cascadeRows.map((row, index) => (
                        <div
                          key={row.id}
                          className="p-3 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] text-xs font-mono flex items-center justify-center shrink-0 mt-0.5">
                              {index + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                                  {row.label}
                                </span>
                                <span className="text-xs font-mono text-[var(--ink-tertiary)]">
                                  {row.subtitle}
                                </span>
                              </div>
                              <p className="text-xs font-mono text-[var(--ink-secondary)] mt-0.5 break-words">
                                {row.detail}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            {renderStageBadge(row.status)}
                            {typeof row.latencyMs === 'number' && (
                              <span className="text-xs font-mono text-[var(--ink-tertiary)]">
                                {row.latencyMs} ms
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Raw SMTP Handshake Stages */}
                  <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[var(--ink-primary)]">
                        Raw SMTP Handshake Stages
                      </h4>
                      {verificationResult && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-mono border ${
                            verificationResult.isCatchAll
                              ? 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/30'
                              : verificationResult.smtpConnected
                                ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/30'
                                : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]'
                          }`}
                        >
                          {verificationResult.isCatchAll
                            ? 'Catch-All: Yes'
                            : verificationResult.smtpConnected
                              ? 'Catch-All: No'
                              : 'Socket Degraded'}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {smtpStages.map((step) => {
                        const dotColor =
                          step.state === 'pass'
                            ? 'bg-[var(--signal-emerald)]'
                            : step.state === 'warn'
                              ? 'bg-[var(--signal-amber)]'
                              : step.state === 'fail'
                                ? 'bg-[var(--signal-crimson)]'
                                : 'bg-[var(--ink-tertiary)]';

                        const labelColor =
                          step.state === 'pass'
                            ? 'text-[var(--signal-emerald)]'
                            : step.state === 'warn'
                              ? 'text-[var(--signal-amber)]'
                              : step.state === 'fail'
                                ? 'text-[var(--signal-crimson)]'
                                : 'text-[var(--ink-secondary)]';

                        return (
                          <div
                            key={step.id}
                            className="p-3 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                                <span className="text-xs font-semibold font-mono text-[var(--ink-primary)]">
                                  {step.stage}
                                </span>
                              </div>
                              <span className={`text-xs font-mono ${labelColor}`}>
                                {step.state === 'pass'
                                  ? 'Passed'
                                  : step.state === 'warn'
                                    ? 'Degraded'
                                    : step.state === 'fail'
                                      ? 'Failed'
                                      : 'Pending'}
                              </span>
                            </div>
                            <div className="text-xs font-mono text-[var(--ink-tertiary)] truncate">
                              {step.command}
                            </div>
                            <div className="text-xs font-mono text-[var(--ink-secondary)]">
                              {step.detail}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'tech' && (
                <div className="space-y-4">
                  {/* Website Tech Stack & Conversion Detector */}
                  <div className="p-4 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[var(--ink-primary)] font-semibold text-xs">
                        <Cpu size={13} className="text-[var(--signal-emerald)]" />
                        <span>Website Tech & Conversion Signals</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleScanTech()}
                        disabled={isScanningTech || !lead.website}
                        className={`px-3 py-1 rounded-full bg-[var(--surface-void)] hover:border-[var(--signal-emerald)]/40 border border-[var(--surface-hairline)] text-xs font-mono text-[var(--ink-primary)] flex items-center gap-1.5 disabled:opacity-40 transition-colors duration-150 cursor-pointer ${FOCUS_RING}`}
                        title="Detect live website CMS, analytics pixels, and conversion gaps"
                      >
                        {isScanningTech ? (
                          <>
                            <Loader2 size={11} className="animate-spin" />
                            <span>Scanning...</span>
                          </>
                        ) : (
                          <>
                            <Globe size={11} />
                            <span>{activeTechStack ? 'Re-scan Tech' : 'Scan Tech Stack'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {techScanError && (
                      <div className="p-3 rounded-xl bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-xs text-[var(--signal-crimson)] flex items-start gap-2">
                        <XCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{techScanError}</span>
                      </div>
                    )}

                    {activeTechStack ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                          <span className="px-2.5 py-1 rounded-md bg-[var(--surface-void)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] font-semibold">
                            CMS: {activeTechStack.cms}
                          </span>
                          {activeTechStack.analytics.map((px, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-md bg-[var(--surface-void)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]"
                            >
                              {px}
                            </span>
                          ))}
                          {activeTechStack.hasSsl && (
                            <span className="px-2.5 py-1 rounded-md bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30 flex items-center gap-1">
                              <ShieldCheck size={11} /> SSL Active
                            </span>
                          )}
                        </div>

                        {/* Conversion Pain Points */}
                        {activeTechStack.detectedPainPoints.length > 0 && (
                          <div className="p-3 rounded-xl bg-[var(--signal-amber)]/10 border border-[var(--signal-amber)]/25 text-xs space-y-1.5">
                            <span className="text-[var(--signal-amber)] font-semibold flex items-center gap-1.5">
                              <AlertTriangle size={12} /> Identified Conversion Deficiencies:
                            </span>
                            <ul className="list-disc list-inside space-y-1 text-[var(--ink-secondary)] pl-1 font-mono">
                              {activeTechStack.detectedPainPoints.map((pt, idx) => (
                                <li key={idx}>{pt}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Opportunity Pitch Hook */}
                        {activeTechStack.opportunityPitchHook && (
                          <div className="p-3.5 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] space-y-2">
                            <div className="flex items-center justify-between text-[var(--signal-emerald)] font-semibold text-xs">
                              <span className="flex items-center gap-1.5">
                                <Sparkles size={12} /> Tailored Outbound Pitch Angle:
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyHook(activeTechStack.opportunityPitchHook)
                                }
                                className={`text-xs font-mono underline hover:text-[var(--ink-primary)] flex items-center gap-1 cursor-pointer rounded ${FOCUS_RING}`}
                              >
                                {copiedHook ? <Check size={11} /> : <Copy size={11} />}
                                <span>{copiedHook ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <p className="text-xs text-[var(--ink-primary)] italic leading-relaxed font-mono">
                              &quot;{activeTechStack.opportunityPitchHook}&quot;
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {directoryTechList.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {directoryTechList.map((tech) => (
                              <span
                                key={tech}
                                className="px-2.5 py-1 rounded-full text-xs font-mono bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)]"
                              >
                                {tech.replace(/_/g, ' ')}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="p-6 rounded-xl bg-[var(--surface-void)] border border-dashed border-[var(--surface-hairline)] text-center text-[var(--ink-secondary)]">
                          {lead.website ? (
                            <>
                              Click <strong className="text-[var(--ink-primary)]">Scan Tech Stack</strong>{' '}
                              to analyze {displayDomain}&apos;s CMS, marketing pixels, and cold
                              email pitch hooks.
                            </>
                          ) : (
                            'No website URL recorded for live tech-stack inspection.'
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'icp' && (
                <div className="space-y-5">
                  {/* Gauge & Factor Matrix */}
                  <div className="p-5 rounded-[var(--radius-elevatedcards)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex flex-col items-center justify-center space-y-4">
                    <LeadScoreGauge
                      score={effectiveScore}
                      tierLabel={scoreBreakdown.tierLabel}
                      size={120}
                      strokeWidth={10}
                    />

                    <div className="w-full space-y-2.5 pt-3 border-t border-[var(--surface-hairline)]">
                      {scoreBreakdown.factors.map((factor, idx) => {
                        const pct = Math.round((factor.points / factor.maxPoints) * 100);
                        return (
                          <div key={idx} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-mono">
                              <span className="text-[var(--ink-primary)] font-medium">
                                {factor.category}
                              </span>
                              <span className="text-[var(--signal-emerald)] font-semibold">
                                {factor.points}/{factor.maxPoints} pts
                              </span>
                            </div>
                            <span className="text-xs text-[var(--ink-secondary)] block font-mono truncate">
                              {factor.reason}
                            </span>
                            <div className="h-1.5 w-full bg-[var(--surface-void)] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[var(--signal-emerald)]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Interactive Lead Score Simulator */}
                  <LeadScoreSimulator
                    initialLead={lead}
                    onApplyScore={(newScore) => {
                      if (onUpdateLeadScore) {
                        onUpdateLeadScore(lead.id, newScore);
                      }
                    }}
                  />
                </div>
              )}
            </div>

            {/* Claim Error Feedback (if any) */}
            {claimError && (
              <div className="mx-4 mb-2 p-2.5 rounded-xl bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-xs text-[var(--signal-crimson)] flex items-center gap-2">
                <XCircle size={13} className="shrink-0" />
                <span>{claimError}</span>
              </div>
            )}

            {/* Drawer Footer Actions */}
            <div className="p-4 border-t border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <a
                href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(
                  `Partnership discussion — ${lead.businessName}`
                )}`}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] text-xs font-mono text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer ${FOCUS_RING}`}
              >
                <Send size={13} />
                <span>Compose Email</span>
              </a>

              <div className="flex items-center gap-2">
                {onClaimLead && (
                  <button
                    type="button"
                    onClick={() => void handleClaimAction()}
                    disabled={claimingActive || isLeadClaimed}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-mono font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-60 ${FOCUS_RING} ${
                      isLeadClaimed
                        ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/35'
                        : 'bg-[var(--surface-void)] hover:border-[var(--signal-emerald)]/50 text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
                    }`}
                  >
                    {claimingActive ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : isLeadClaimed ? (
                      <>
                        <CheckCircle2 size={13} />
                        <span>Saved to CRM</span>
                      </>
                    ) : (
                      <>
                        <Plus size={13} />
                        <span>Save to CRM</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenMeetingModal(lead)}
                  className={`flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-mono font-semibold transition-opacity duration-150 cursor-pointer ${FOCUS_RING}`}
                >
                  <Sparkles size={14} />
                  <span>{onClaimLead ? 'Launch Scout' : 'AI Actions'}</span>
                </button>
              </div>
            </div>
          </>
  );
}
