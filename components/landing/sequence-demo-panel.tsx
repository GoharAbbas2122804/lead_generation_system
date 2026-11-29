'use client';

import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Shuffle } from 'lucide-react';
import { countSpintaxVariations, parseSpintax } from '@/lib/email/spintax';

type SequenceNodeId = 'trigger' | 'email' | 'opened' | 'replied';

interface SequenceNodeMeta {
  id: SequenceNodeId;
  label: string;
  title: string;
  description: string;
}

interface AuditProspect {
  id: string;
  businessName: string;
  domain: string;
  city: string;
  missingPixel: string;
  detectedStack: string[];
}

const SEQUENCE_TEMPLATE =
  '{Hi|Hello|Hey} {{businessName}} team,\n\n{I noticed|Our audit flagged|I saw} your site in {{city}} is {currently running|converting traffic} without {{missingPixel}}.\n\n{Would you be open to|Are you free for} a {2-minute|brief} breakdown {this week|tomorrow}?';

const INITIAL_RESOLVED_VARIANT =
  'Hi {{businessName}} team,\n\nI noticed your site in {{city}} is currently running without {{missingPixel}}.\n\nWould you be open to a 2-minute breakdown this week?';

const SEQUENCE_NODES: ReadonlyArray<SequenceNodeMeta> = [
  {
    id: 'trigger',
    label: 'Trigger',
    title: 'Missing pixel detected',
    description:
      'Enrolls verified accounts whose public domain scan lacks an active retargeting or analytics pixel.',
  },
  {
    id: 'email',
    label: 'Email step',
    title: 'Spintax pitch dispatched',
    description:
      'Resolves nested Spintax blocks and interpolates company and audit variables per recipient.',
  },
  {
    id: 'opened',
    label: 'Opened',
    title: 'Follow-up step queued',
    description:
      'When an open event is recorded without a reply, queues a concise 48-hour pixel audit follow-up.',
  },
  {
    id: 'replied',
    label: 'Replied',
    title: 'Sequence paused for CRM handoff',
    description:
      'Halts automated follow-ups immediately on reply and advances the lead stage inside your pipeline.',
  },
];

const AUDIT_PROSPECTS: ReadonlyArray<AuditProspect> = [
  {
    id: 'austin-dental',
    businessName: 'Austin Modern Dentistry',
    domain: 'austinmoderndental.io',
    city: 'Austin, TX',
    missingPixel: 'Meta Pixel',
    detectedStack: ['Squarespace', 'GA4'],
  },
  {
    id: 'lone-star-realty',
    businessName: 'Lone Star Land Realty',
    domain: 'lonestarlandrealty.com',
    city: 'Dallas, TX',
    missingPixel: 'Google Ads tag',
    detectedStack: ['Wix'],
  },
  {
    id: 'harley-dental',
    businessName: 'Harley Street Dental Centre',
    domain: 'harleystreetdentalcentre.co.uk',
    city: 'London, GB',
    missingPixel: 'GA4',
    detectedStack: ['WordPress', 'HubSpot'],
  },
];

const INTERPOLATION_TOKEN_RE = /(\{\{businessName\}\}|\{\{city\}\}|\{\{missingPixel\}\})/g;

function renderInterpolatedCopy(templateText: string, prospect: AuditProspect) {
  const segments = templateText.split(INTERPOLATION_TOKEN_RE);

  return segments.map((segment, index) => {
    if (segment === '{{businessName}}') {
      return (
        <span key={index} className="font-medium text-[var(--ink-primary)] underline decoration-[var(--signal-emerald)] underline-offset-4">
          {prospect.businessName}
        </span>
      );
    }
    if (segment === '{{city}}') {
      return (
        <span key={index} className="font-medium text-[var(--ink-primary)]">
          {prospect.city}
        </span>
      );
    }
    if (segment === '{{missingPixel}}') {
      return (
        <span key={index} className="font-mono text-[var(--signal-amber)]">
          {prospect.missingPixel}
        </span>
      );
    }
    return <Fragment key={index}>{segment}</Fragment>;
  });
}

export function SequenceDemoPanel() {
  const prefersReducedMotion = useReducedMotion();
  const [activeNode, setActiveNode] = useState<SequenceNodeId>('opened');
  const [currentVariant, setCurrentVariant] = useState<string>(INITIAL_RESOLVED_VARIANT);
  const [variantCycle, setVariantCycle] = useState<number>(1);
  const [selectedProspectId, setSelectedProspectId] = useState<string>(AUDIT_PROSPECTS[0].id);

  const totalVariations = useMemo(() => countSpintaxVariations(SEQUENCE_TEMPLATE), []);

  const selectedProspect = useMemo(
    () => AUDIT_PROSPECTS.find((item) => item.id === selectedProspectId) ?? AUDIT_PROSPECTS[0],
    [selectedProspectId]
  );

  const activeNodeMeta = useMemo(
    () => SEQUENCE_NODES.find((node) => node.id === activeNode) ?? SEQUENCE_NODES[0],
    [activeNode]
  );

  const handleGenerateVariant = () => {
    let nextVariant = parseSpintax(SEQUENCE_TEMPLATE);
    if (totalVariations > 1) {
      let attempts = 0;
      while (nextVariant === currentVariant && attempts < 5) {
        nextVariant = parseSpintax(SEQUENCE_TEMPLATE);
        attempts++;
      }
    }
    setCurrentVariant(nextVariant);
    setVariantCycle((prev) => prev + 1);
  };

  const motionTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const };

  const isTriggerActive =
    activeNode === 'trigger' || activeNode === 'email' || activeNode === 'opened' || activeNode === 'replied';
  const isEmailActive = activeNode === 'email' || activeNode === 'opened' || activeNode === 'replied';
  const isOpenedActive = activeNode === 'opened';
  const isRepliedActive = activeNode === 'replied';

  return (
    <section
      aria-label="Visual sequence and Spintax studio"
      className="w-full rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 text-[var(--ink-primary)]"
    >
      {/* Interactive SVG Flowchart Preview */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-[22px] sm:text-[26px] font-normal leading-tight text-[var(--ink-primary)]">
              Branching sequence logic with live Spintax
            </h3>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Inspect how domain signals trigger personalized sequences and branch on recipient behavior.
            </p>
          </div>

          <div
            role="group"
            aria-label="Inspect sequence step"
            className="flex flex-wrap items-center gap-2"
          >
            {SEQUENCE_NODES.map((node) => {
              const selected = activeNode === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setActiveNode(node.id)}
                  aria-pressed={selected}
                  className={`inline-flex min-h-[36px] items-center rounded-full px-3.5 text-sm font-medium transition-[transform,opacity] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                    selected
                      ? 'bg-[var(--ink-primary)] text-[var(--surface-void)]'
                      : 'border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:opacity-90'
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* SVG Flowchart Canvas */}
        <div className="w-full overflow-hidden py-2">
          <svg
            viewBox="0 0 880 184"
            role="img"
            aria-label="Interactive sequence flowchart: Trigger feeds Email Step, branching into Opened or Replied conditions"
            className="h-auto w-full"
          >
            {/* Trigger -> Email Step connector */}
            <path
              d="M 216 92 L 296 92"
              fill="none"
              stroke={isEmailActive ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
              strokeWidth="2"
              strokeOpacity={isEmailActive ? 0.9 : 1}
            />

            {/* Email Step -> Opened branch connector */}
            <path
              d="M 512 92 C 556 92, 556 44, 608 44"
              fill="none"
              stroke={isOpenedActive ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
              strokeWidth="2"
              strokeOpacity={isOpenedActive ? 0.95 : 1}
            />

            {/* Email Step -> Replied branch connector */}
            <path
              d="M 512 92 C 556 92, 556 140, 608 140"
              fill="none"
              stroke={isRepliedActive ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
              strokeWidth="2"
              strokeOpacity={isRepliedActive ? 0.95 : 1}
            />

            {/* Node 1: Trigger */}
            <g
              onClick={() => setActiveNode('trigger')}
              className="cursor-pointer"
            >
              <rect
                x="12"
                y="54"
                width="204"
                height="76"
                rx="16"
                fill="var(--surface-obsidian)"
                stroke={activeNode === 'trigger' ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                strokeWidth={activeNode === 'trigger' ? 1.5 : 1}
              />
              <circle
                cx="34"
                cy="78"
                r="4"
                fill={isTriggerActive ? 'var(--signal-emerald)' : 'var(--ink-tertiary)'}
              />
              <text
                x="46"
                y="82"
                fill="var(--ink-secondary)"
                fontSize="12"
                className="font-mono"
              >
                Trigger
              </text>
              <text
                x="30"
                y="108"
                fill="var(--ink-primary)"
                fontSize="14"
                fontWeight="500"
                className="font-body"
              >
                Missing pixel audit
              </text>
            </g>

            {/* Node 2: Email Step */}
            <g
              onClick={() => setActiveNode('email')}
              className="cursor-pointer"
            >
              <rect
                x="296"
                y="54"
                width="216"
                height="76"
                rx="16"
                fill="var(--surface-obsidian)"
                stroke={activeNode === 'email' ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                strokeWidth={activeNode === 'email' ? 1.5 : 1}
              />
              <circle
                cx="318"
                cy="78"
                r="4"
                fill={isEmailActive ? 'var(--signal-emerald)' : 'var(--ink-tertiary)'}
              />
              <text
                x="330"
                y="82"
                fill="var(--ink-secondary)"
                fontSize="12"
                className="font-mono"
              >
                Email step
              </text>
              <text
                x="314"
                y="108"
                fill="var(--ink-primary)"
                fontSize="14"
                fontWeight="500"
                className="font-body"
              >
                Spintax intro + audit
              </text>
            </g>

            {/* Node 3a: Condition Branch — Opened */}
            <g
              onClick={() => setActiveNode('opened')}
              className="cursor-pointer"
            >
              <rect
                x="608"
                y="12"
                width="260"
                height="64"
                rx="16"
                fill="var(--surface-obsidian)"
                stroke={isOpenedActive ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                strokeWidth={isOpenedActive ? 1.5 : 1}
              />
              <circle
                cx="630"
                cy="34"
                r="4"
                fill={isOpenedActive ? 'var(--signal-emerald)' : 'var(--signal-amber)'}
              />
              <text
                x="642"
                y="38"
                fill="var(--ink-secondary)"
                fontSize="12"
                className="font-mono"
              >
                Condition: Opened
              </text>
              <text
                x="626"
                y="59"
                fill="var(--ink-primary)"
                fontSize="13"
                fontWeight="500"
                className="font-body"
              >
                Queue 48h follow-up audit
              </text>
            </g>

            {/* Node 3b: Condition Branch — Replied */}
            <g
              onClick={() => setActiveNode('replied')}
              className="cursor-pointer"
            >
              <rect
                x="608"
                y="108"
                width="260"
                height="64"
                rx="16"
                fill="var(--surface-obsidian)"
                stroke={isRepliedActive ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                strokeWidth={isRepliedActive ? 1.5 : 1}
              />
              <circle
                cx="630"
                cy="130"
                r="4"
                fill={isRepliedActive ? 'var(--signal-emerald)' : 'var(--ink-tertiary)'}
              />
              <text
                x="642"
                y="134"
                fill="var(--ink-secondary)"
                fontSize="12"
                className="font-mono"
              >
                Condition: Replied
              </text>
              <text
                x="626"
                y="155"
                fill="var(--ink-primary)"
                fontSize="13"
                fontWeight="500"
                className="font-body"
              >
                Pause &amp; move to CRM stage
              </text>
            </g>
          </svg>
        </div>

        {/* Active Node Explanation Strip */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeNodeMeta.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={motionTransition}
            className="flex flex-col gap-1 border-t border-[var(--surface-hairline)] pt-3 text-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-medium text-[var(--ink-primary)]">{activeNodeMeta.title}</span>
            <span className="text-[var(--ink-secondary)]">{activeNodeMeta.description}</span>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Spintax Cycler + Personalized Audit Preview */}
      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[var(--surface-hairline)] pt-6 lg:grid-cols-2 lg:gap-8">
        {/* Left: Live Spintax Template & Variation Cycler */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-medium text-[var(--ink-primary)]">
                Spintax variation engine
              </h4>
              <p className="text-sm text-[var(--ink-secondary)]">
                <span className="font-mono tabular-nums text-[var(--signal-emerald)]">
                  {totalVariations.toLocaleString()}
                </span>{' '}
                computed permutations from this template
              </p>
            </div>

            <button
              type="button"
              onClick={handleGenerateVariant}
              className="inline-flex h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--signal-emerald)] px-5 text-sm font-medium text-[var(--signal-emerald-ink)] transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <Shuffle size={15} aria-hidden="true" />
              <span>Generate new variant</span>
            </button>
          </div>

          <div className="rounded-[16px] bg-[var(--surface-obsidian)] p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-[var(--ink-tertiary)]">
              <span>Source template</span>
              <span className="font-mono tabular-nums">Variant #{variantCycle}</span>
            </div>
            <pre className="whitespace-pre-wrap break-words font-mono text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
              {SEQUENCE_TEMPLATE}
            </pre>
          </div>
        </div>

        {/* Right: Personalized Audit Card Preview */}
        <div className="space-y-4 border-t border-[var(--surface-hairline)] pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="text-base font-medium text-[var(--ink-primary)]">
                Personalized audit preview
              </h4>
              <p className="text-sm text-[var(--ink-secondary)]">
                Live interpolation for {selectedProspect.domain}
              </p>
            </div>

            <div role="group" aria-label="Select sample prospect" className="flex flex-wrap gap-1.5">
              {AUDIT_PROSPECTS.map((prospect) => {
                const isSelected = prospect.id === selectedProspect.id;
                return (
                  <button
                    key={prospect.id}
                    type="button"
                    onClick={() => setSelectedProspectId(prospect.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-medium transition-[transform,opacity] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                      isSelected
                        ? 'bg-[var(--ink-primary)] text-[var(--surface-void)]'
                        : 'border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:opacity-90'
                    }`}
                  >
                    {prospect.businessName.split(' ').slice(0, 2).join(' ')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audit Telemetry Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[var(--surface-obsidian)] px-2.5 py-1 font-mono text-[var(--signal-amber)]">
              Missing {selectedProspect.missingPixel}
            </span>
            {selectedProspect.detectedStack.map((tech) => (
              <span
                key={tech}
                className="rounded-full bg-[var(--surface-obsidian)] px-2.5 py-1 text-[var(--ink-secondary)]"
              >
                {tech} detected
              </span>
            ))}
          </div>

          {/* Interpolated Message Output */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${variantCycle}-${selectedProspect.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={motionTransition}
              className="rounded-[16px] bg-[var(--surface-obsidian)] p-4 text-sm leading-relaxed text-[var(--ink-secondary)] whitespace-pre-wrap"
            >
              {renderInterpolatedCopy(currentVariant, selectedProspect)}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
