'use client';

import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Globe,
  MapPin,
  ShieldAlert,
  Shuffle,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import {
  extractAuditSummary,
  GHOST_AUDIT_CARD_TOKEN,
  interpolateEmailVariables,
  type LeadAuditSummary,
} from '@/lib/email/audit-card';
import {
  countSpintaxVariations,
  hasSpintax,
  parseSpintax,
} from '@/lib/email/spintax';

export interface DynamicPersonalizationPreviewProps {
  lead: LeadRecord | null | undefined;
  subjectTemplate: string;
  bodyTemplate: string;
  onInsertAuditSnippet: (snippet: string) => void;
  className?: string;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

const PRESET_VARIANT_COUNT = 3;

/**
 * Deterministic Spintax resolver for SSR-safe initial variant tabs (index 0, 1, 2).
 * Random rolling via `parseSpintax` is triggered explicitly on user interaction.
 */
function resolveSpintaxDeterministic(text: string, optionPickIndex: number): string {
  if (!text) return '';
  const placeholders: string[] = [];
  let current = text.replace(/\{\{[^{}]+\}\}/g, (match) => {
    placeholders.push(match);
    return `__VAR_INTERP_${placeholders.length - 1}__`;
  });

  const spintaxRegex = /\{([^{}]*\|[^{}]*)\}/g;
  let loopCount = 0;
  while (spintaxRegex.test(current) && loopCount < 50) {
    loopCount++;
    current = current.replace(spintaxRegex, (_match, group: string) => {
      const options = group.split(/(?<!\\)\|/);
      if (options.length <= 1) return _match;
      return options[optionPickIndex % options.length].trim();
    });
  }

  current = current.replace(/__VAR_INTERP_(\d+)__/g, (_m, idx: string) => {
    return placeholders[Number(idx)] || _m;
  });

  return current.replace(/\\\|/g, '|');
}

function interpolateLeadVariables(
  template: string,
  lead: LeadRecord,
  audit: LeadAuditSummary
): string {
  if (!template) return '';
  const primaryMissing = audit.missingSignals[0]?.label || 'Conversion tracking';
  const websiteLabel = lead.website?.trim() || audit.websiteDisplay;

  const vars: Record<string, string> = {
    businessName: lead.businessName,
    company: lead.businessName,
    city: lead.city?.trim() || '',
    state: lead.state || '',
    website: websiteLabel,
    domain: lead.domain || audit.websiteDisplay,
    category: lead.category || 'business',
    rating: lead.rating ? String(lead.rating) : '',
    reviewCount: lead.reviewCount ? String(lead.reviewCount) : '0',
    contactPerson: lead.contactPerson?.trim() || '',
    missingPixel: primaryMissing,
    missingSignal: primaryMissing,
    servicePitch: audit.pitchHook,
    senderName: 'Your Team',
  };

  return interpolateEmailVariables(template, vars, {
    city: 'your area',
    contactPerson: 'there',
  });
}

function InlineAuditCardPreview({
  lead,
  audit,
}: {
  lead: LeadRecord;
  audit: LeadAuditSummary;
}) {
  const gaps = audit.missingSignals.slice(0, 3);
  return (
    <div className="my-3 rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] overflow-hidden text-xs">
      <div className="border-b border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3.5 py-2.5">
        <div className="font-semibold text-[var(--ink-primary)]">
          {lead.businessName} — {audit.hasTechScan ? 'Site Signal Audit' : 'Conversion Review Snapshot'}
        </div>
        <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-secondary)]">
          {audit.websiteDisplay} | {[lead.city, lead.state].filter(Boolean).join(', ') || 'Local Market'}
          {audit.hasTechScan ? ` | Stack: ${audit.cms}` : ''}
        </div>
      </div>
      <div className="divide-y divide-[var(--surface-hairline)]">
        {!audit.hasTechScan ? (
          <div className="px-3.5 py-2.5 text-[var(--ink-secondary)]">
            <span className="mr-2 rounded-full bg-[var(--surface-obsidian)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-primary)]">
              Review
            </span>
            <strong className="text-[var(--ink-primary)]">Website &amp; Funnel Walkthrough</strong>
          </div>
        ) : gaps.length === 0 ? (
          <div className="px-3.5 py-2.5 text-[var(--signal-emerald)]">
            Core Conversion Stack Active
          </div>
        ) : (
          gaps.map((gap) => (
            <div key={gap.id} className="px-3.5 py-2">
              <span
                className={`mr-2 rounded-full px-2 py-0.5 font-mono text-[10px] ${
                  gap.severity === 'critical'
                    ? 'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)]'
                    : 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)]'
                }`}
              >
                {gap.severity === 'critical' ? 'Gap' : 'Check'}
              </span>
              <strong className="text-[var(--ink-primary)]">{gap.label}</strong>
              <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{gap.detail}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function renderHighlightedLine(
  line: string,
  lead: LeadRecord,
  audit: LeadAuditSummary
) {
  const highlights = [
    { value: lead.businessName, tone: 'emerald' as const },
    { value: lead.city?.trim() || '', tone: 'primary' as const },
    { value: lead.website?.trim() || '', tone: 'primary' as const },
    { value: audit.missingSignals[0]?.label || '', tone: 'amber' as const },
  ].filter((item) => item.value.length > 1);

  if (highlights.length === 0) return line;

  const escapedPattern = highlights
    .map((h) => h.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const matcher = new RegExp(`(${escapedPattern})`, 'g');
  const segments = line.split(matcher);

  return segments.map((segment, idx) => {
    const matched = highlights.find((h) => h.value === segment);
    if (!matched) return <Fragment key={idx}>{segment}</Fragment>;
    if (matched.tone === 'emerald') {
      return (
        <span
          key={idx}
          className="font-medium text-[var(--ink-primary)] underline decoration-[var(--signal-emerald)] underline-offset-4"
        >
          {segment}
        </span>
      );
    }
    if (matched.tone === 'amber') {
      return (
        <span key={idx} className="font-mono text-[var(--signal-amber)]">
          {segment}
        </span>
      );
    }
    return (
      <span key={idx} className="font-medium text-[var(--ink-primary)]">
        {segment}
      </span>
    );
  });
}

export function DynamicPersonalizationPreview({
  lead,
  subjectTemplate,
  bodyTemplate,
  onInsertAuditSnippet,
  className = '',
}: DynamicPersonalizationPreviewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);
  const [rolledVariant, setRolledVariant] = useState<{
    sourceKey: string;
    subject: string;
    body: string;
  } | null>(null);
  const [insertedFeedback, setInsertedFeedback] = useState<boolean>(false);

  const templateKey = `${subjectTemplate}::${bodyTemplate}`;

  const totalVariants = useMemo(() => {
    const subjCount = countSpintaxVariations(subjectTemplate);
    const bodyCount = countSpintaxVariations(bodyTemplate);
    return Math.min(1_000_000, Math.max(1, subjCount * bodyCount));
  }, [subjectTemplate, bodyTemplate]);

  const containsSpintax = useMemo(
    () => hasSpintax(subjectTemplate) || hasSpintax(bodyTemplate),
    [subjectTemplate, bodyTemplate]
  );

  const presetVariants = useMemo(() => {
    return Array.from({ length: PRESET_VARIANT_COUNT }, (_, idx) => ({
      id: idx,
      label: `Variant ${idx + 1}`,
      subject: resolveSpintaxDeterministic(subjectTemplate, idx),
      body: resolveSpintaxDeterministic(bodyTemplate, idx),
    }));
  }, [subjectTemplate, bodyTemplate]);

  const activeCustomRoll =
    rolledVariant && rolledVariant.sourceKey === templateKey ? rolledVariant : null;

  const activeRawCopy = useMemo(() => {
    if (selectedVariantIdx === -1 && activeCustomRoll) {
      return {
        subject: activeCustomRoll.subject,
        body: activeCustomRoll.body,
        key: `rolled-${activeCustomRoll.subject}-${activeCustomRoll.body}`,
      };
    }
    const preset = presetVariants[selectedVariantIdx] ?? presetVariants[0];
    return {
      subject: preset.subject,
      body: preset.body,
      key: `preset-${preset.id}`,
    };
  }, [activeCustomRoll, presetVariants, selectedVariantIdx]);

  const audit = useMemo(() => {
    if (!lead) return null;
    return extractAuditSummary(lead);
  }, [lead]);

  const renderedSubject = useMemo(() => {
    if (!lead || !audit) return activeRawCopy.subject;
    return interpolateLeadVariables(activeRawCopy.subject, lead, audit);
  }, [activeRawCopy.subject, audit, lead]);

  const renderedBody = useMemo(() => {
    if (!lead || !audit) return activeRawCopy.body;
    return interpolateLeadVariables(activeRawCopy.body, lead, audit);
  }, [activeRawCopy.body, audit, lead]);

  const handleRollVariant = () => {
    const nextSubject = parseSpintax(subjectTemplate);
    const nextBody = parseSpintax(bodyTemplate);
    setRolledVariant({
      sourceKey: templateKey,
      subject: nextSubject,
      body: nextBody,
    });
    setSelectedVariantIdx(-1);
  };

  const handleInsertSnippet = () => {
    if (!lead || !audit) return;
    onInsertAuditSnippet(GHOST_AUDIT_CARD_TOKEN);
    setInsertedFeedback(true);
    window.setTimeout(() => setInsertedFeedback(false), 2000);
  };

  const motionTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.16, ease: [0.16, 1, 0.3, 1] as const };

  if (!lead || !audit) {
    return (
      <section
        aria-label="Dynamic personalization preview"
        className={`rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 text-[var(--ink-primary)] ${className}`}
      >
        <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-void)] px-6 py-10 text-center">
          <UserCheck size={22} className="text-[var(--ink-tertiary)] mb-2" aria-hidden="true" />
          <h3 className="text-sm font-medium text-[var(--ink-primary)]">
            Select a lead to preview dynamic personalization
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--ink-secondary)]">
            Pick any verified prospect from your audience list to inspect interpolated variables, detected conversion gaps, and email-safe audit cards.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Dynamic personalization preview"
      className={`rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 text-[var(--ink-primary)] space-y-5 ${className}`}
    >
      {/* Header + Spintax Variant Selector */}
      <div className="flex flex-col gap-3 border-b border-[var(--surface-hairline)] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles size={15} className="text-[var(--signal-emerald)]" aria-hidden="true" />
            <h3 className="text-base font-medium text-[var(--ink-primary)]">
              Dynamic Personalization &amp; Audit Card Preview
            </h3>
            <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 text-xs font-mono text-[var(--ink-secondary)]">
              {totalVariants.toLocaleString()} {totalVariants === 1 ? 'variant' : 'variants'}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Live rendering for {lead.businessName} using verified lead fields and detected conversion gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Spintax preview variant selector">
          {presetVariants.map((variant) => {
            const active = selectedVariantIdx === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedVariantIdx(variant.id)}
                className={`min-h-[32px] rounded-full px-3 text-xs font-mono transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-medium'
                    : 'border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                } ${FOCUS_RING_CLASS}`}
              >
                {variant.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleRollVariant}
            disabled={!containsSpintax}
            title={containsSpintax ? 'Roll a random Spintax combination' : 'Add {Option A|Option B} Spintax to roll variants'}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-mono transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              selectedVariantIdx === -1
                ? 'border-[var(--signal-emerald)] bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]'
                : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/45'
            } ${FOCUS_RING_CLASS}`}
          >
            <Shuffle size={12} aria-hidden="true" />
            <span>Roll variant</span>
          </button>
        </div>
      </div>

      {/* Two-Column Split: Visual Audit Card + Interpolated Email Render */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Crisp Visual Audit Card Preview */}
        <div className="xl:col-span-5 flex flex-col justify-between rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--surface-hairline)] pb-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[var(--ink-primary)] truncate">
                  {lead.businessName}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Globe size={11} className="text-[var(--ink-tertiary)]" aria-hidden="true" />
                    <span className="font-mono truncate max-w-[180px]">{audit.websiteDisplay}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} className="text-[var(--ink-tertiary)]" aria-hidden="true" />
                    <span>{[lead.city, lead.state].filter(Boolean).join(', ') || 'Location N/A'}</span>
                  </span>
                </div>
              </div>

              <span className="shrink-0 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 text-xs font-mono text-[var(--ink-primary)]">
                {audit.cms}
              </span>
            </div>

            {/* Active Stack vs Missing Signals */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                <span>Detected conversion gaps</span>
                <span className="font-mono text-[var(--ink-tertiary)]">
                  {audit.hasTechScan ? 'Verified scan' : 'Not scanned'}
                </span>
              </div>

              {!audit.hasTechScan ? (
                <div className="rounded-[12px] border border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/10 p-3 text-xs text-[var(--ink-primary)] space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--signal-amber)]">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>Domain not yet scanned — run Tech Signals scan in Dossier</span>
                  </div>
                  <p className="text-[var(--ink-secondary)]">
                    No live pixel or metadata telemetry is attached to this lead yet.
                  </p>
                </div>
              ) : audit.missingSignals.length === 0 ? (
                <div className="flex items-center gap-2 rounded-[12px] border border-[var(--signal-emerald)]/30 bg-[var(--signal-emerald)]/10 p-3 text-xs text-[var(--signal-emerald)]">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>Core tracking pixels and metadata checks are active.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {audit.missingSignals.slice(0, 4).map((gap) => (
                    <li
                      key={gap.id}
                      className="rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
                          {gap.severity === 'critical' ? (
                            <ShieldAlert
                              size={13}
                              className="shrink-0 text-[var(--signal-crimson)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertCircle
                              size={13}
                              className="shrink-0 text-[var(--signal-amber)]"
                              aria-hidden="true"
                            />
                          )}
                          <span>{gap.label}</span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-mono ${
                            gap.severity === 'critical'
                              ? 'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)]'
                              : 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)]'
                          }`}
                        >
                          {gap.severity === 'critical' ? 'Missing' : 'Opportunity'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">{gap.detail}</p>
                    </li>
                  ))}
                </ul>
              )}

              {audit.detectedSignals.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {audit.detectedSignals.map((sig) => (
                    <span
                      key={sig}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--signal-emerald)]/30 bg-[var(--signal-emerald)]/10 px-2 py-0.5 text-xs font-mono text-[var(--signal-emerald)]"
                    >
                      <Check size={10} aria-hidden="true" />
                      <span>{sig}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleInsertSnippet}
            className={`inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            {insertedFeedback ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>Audit HTML Block Inserted</span>
              </>
            ) : (
              <>
                <Code2 size={14} aria-hidden="true" />
                <span>Insert clean HTML audit block</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Interpolated Email Message Preview */}
        <div className="xl:col-span-7 flex flex-col rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-hairline)] pb-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[var(--ink-tertiary)]">To:</span>
              <span className="truncate font-mono text-[var(--ink-primary)]">
                {lead.email || lead.emails?.[0] || 'No verified email'}
              </span>
            </div>
            <span className="font-mono text-[var(--ink-tertiary)]">
              {selectedVariantIdx === -1
                ? 'Custom Spintax roll'
                : `Preset ${selectedVariantIdx + 1}`}
            </span>
          </div>

          <div className="border-b border-[var(--surface-hairline)] py-3">
            <div className="text-xs font-mono text-[var(--ink-tertiary)]">Subject</div>
            <div className="mt-1 text-sm font-medium text-[var(--ink-primary)]">
              {renderedSubject.trim()
                ? renderHighlightedLine(renderedSubject, lead, audit)
                : 'No subject line configured yet'}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${lead.id}-${activeRawCopy.key}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={motionTransition}
              className="flex-1 pt-3 text-sm leading-relaxed text-[var(--ink-secondary)] whitespace-pre-wrap"
            >
              {renderedBody.trim()
                ? renderedBody.split(GHOST_AUDIT_CARD_TOKEN).map((segment, segIdx, segments) => (
                    <Fragment key={segIdx}>
                      {segment.split('\n').map((line, index, lines) => (
                        <Fragment key={`${segIdx}-${index}`}>
                          {renderHighlightedLine(line, lead, audit)}
                          {index < lines.length - 1 ? '\n' : null}
                        </Fragment>
                      ))}
                      {segIdx < segments.length - 1 && (
                        <InlineAuditCardPreview lead={lead} audit={audit} />
                      )}
                    </Fragment>
                  ))
                : 'Write your email body template to preview interpolated personalization.'}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
