'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CornerDownRight,
  GitBranch,
  Loader2,
  Mail,
  Plus,
  Save,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  type SequenceActionType,
  type SequenceBranchCondition,
  type SequenceNode,
  validateSequenceGraph,
} from '@/lib/email/sequence-types';
import { countSpintaxVariations } from '@/lib/email/spintax';

export interface SequenceFlowchartBuilderProps {
  nodes: SequenceNode[];
  onChange: (nodes: SequenceNode[]) => void;
  selectedStepId: string | null;
  onSelectStep: (stepId: string | null) => void;
  onSaveSequence: () => void | Promise<void>;
  saving?: boolean;
  audienceCount?: number;
  sequenceName?: string;
  onSequenceNameChange?: (name: string) => void;
  className?: string;
}

interface BranchSplitPreset {
  id: string;
  condition: SequenceBranchCondition;
  conditionLabel: string;
  action: SequenceActionType;
  actionLabel: string;
  description: string;
  minOpenCount?: number;
  tone: 'emerald' | 'amber' | 'crimson';
}

const BRANCH_SPLIT_PRESETS: ReadonlyArray<BranchSplitPreset> = [
  {
    id: 'branch_replied',
    condition: 'if_replied',
    conditionLabel: 'If Replied',
    action: 'route_ghost_closer',
    actionLabel: 'Route to Ghost Closer',
    description: 'Pauses automated follow-ups immediately and assigns the thread to closer handoff.',
    tone: 'emerald',
  },
  {
    id: 'branch_opened',
    condition: 'if_opened',
    conditionLabel: 'If Opened >= 2x',
    action: 'follow_up',
    actionLabel: 'Follow-up Angle',
    description: 'Triggers a high-intent follow-up angle when a prospect opens twice without replying.',
    minOpenCount: 2,
    tone: 'amber',
  },
  {
    id: 'branch_bounced',
    condition: 'if_bounced',
    conditionLabel: 'If Bounced',
    action: 'global_suppress',
    actionLabel: 'Global Suppress',
    description: 'Adds hard-bounced addresses to the global suppression registry to protect domain health.',
    tone: 'crimson',
  },
];

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

/**
 * Materializes the 3 standard engagement routing branch nodes so callers
 * initializing a new sequence can include active branches explicitly in `nodes`.
 */
export function createDefaultSequenceBranchNodes(): SequenceNode[] {
  return BRANCH_SPLIT_PRESETS.map((preset) => ({
    id: preset.id,
    type: 'branch',
    condition: preset.condition,
    action: preset.action,
    minOpenCount: preset.minOpenCount,
    label: `${preset.conditionLabel}: ${preset.actionLabel}`,
  }));
}

function createStepId(): string {
  return `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function getBranchToneClasses(tone: BranchSplitPreset['tone'], active: boolean): string {
  if (!active) {
    return 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)]/60 text-[var(--ink-tertiary)]';
  }
  if (tone === 'emerald') {
    return 'border-[var(--signal-emerald)]/45 bg-[var(--surface-obsidian)] text-[var(--ink-primary)]';
  }
  if (tone === 'amber') {
    return 'border-[var(--signal-amber)]/45 bg-[var(--surface-obsidian)] text-[var(--ink-primary)]';
  }
  return 'border-[var(--signal-crimson)]/45 bg-[var(--surface-obsidian)] text-[var(--ink-primary)]';
}

function getBranchPillClasses(tone: BranchSplitPreset['tone'], active: boolean): string {
  if (!active) {
    return 'border-[var(--surface-hairline)] bg-[var(--surface-void)] text-[var(--ink-tertiary)]';
  }
  if (tone === 'emerald') {
    return 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]';
  }
  if (tone === 'amber') {
    return 'border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/15 text-[var(--signal-amber)]';
  }
  return 'border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)]';
}

function relinkSequenceNodes(rawNodes: SequenceNode[]): SequenceNode[] {
  const triggerNodes = rawNodes.filter((n) => n.type === 'trigger');
  const emailNodes = rawNodes
    .filter((n) => n.type === 'email')
    .sort((a, b) => (a.stepNumber ?? Number.MAX_SAFE_INTEGER) - (b.stepNumber ?? Number.MAX_SAFE_INTEGER))
    .map((node, index) => ({
      ...node,
      stepNumber: index + 1,
      label: node.label && !/^Email Step \d+$/.test(node.label) ? node.label : `Email Step ${index + 1}`,
    }));
  const branchNodes = rawNodes.filter((n) => n.type === 'branch');
  const otherNodes = rawNodes.filter(
    (n) => n.type !== 'trigger' && n.type !== 'email' && n.type !== 'branch'
  );

  for (let i = 0; i < emailNodes.length; i++) {
    const nextEmail = emailNodes[i + 1];
    emailNodes[i] = {
      ...emailNodes[i],
      nextNodeId: nextEmail ? nextEmail.id : null,
      branches:
        !nextEmail && branchNodes.length > 0
          ? branchNodes.map((b, idx) => ({
              id: `edge_${b.id}_${idx}`,
              condition: b.condition ?? 'default',
              label: b.label,
              targetNodeId: b.id,
              action: b.action,
              minOpenCount: b.minOpenCount,
            }))
          : undefined,
    };
  }

  const updatedTriggers = triggerNodes.map((t) => ({
    ...t,
    nextNodeId: emailNodes[0]?.id ?? null,
  }));

  return [...updatedTriggers, ...emailNodes, ...branchNodes, ...otherNodes];
}

export function SequenceFlowchartBuilder({
  nodes,
  onChange,
  selectedStepId,
  onSelectStep,
  onSaveSequence,
  saving = false,
  audienceCount,
  sequenceName,
  onSequenceNameChange,
  className = '',
}: SequenceFlowchartBuilderProps) {
  const prefersReducedMotion = useReducedMotion();

  const triggerNode = useMemo(
    () => nodes.find((node) => node.type === 'trigger') ?? null,
    [nodes]
  );

  const emailNodes = useMemo(
    () =>
      nodes
        .filter((node) => node.type === 'email')
        .sort((a, b) => (a.stepNumber ?? 0) - (b.stepNumber ?? 0)),
    [nodes]
  );

  const branchNodes = useMemo(
    () => nodes.filter((node) => node.type === 'branch'),
    [nodes]
  );

  const resolvedAudienceCount = useMemo(() => {
    if (typeof audienceCount === 'number' && Number.isFinite(audienceCount)) {
      return Math.max(0, audienceCount);
    }
    const metaCount = triggerNode?.metadata?.audienceCount;
    return typeof metaCount === 'number' && Number.isFinite(metaCount) ? Math.max(0, metaCount) : 0;
  }, [audienceCount, triggerNode]);

  const validation = useMemo(
    () =>
      validateSequenceGraph({
        name: sequenceName?.trim() || 'Outbound Sequence',
        steps: nodes,
      }),
    [nodes, sequenceName]
  );

  const totalVariants = useMemo(() => {
    if (emailNodes.length === 0) return 1;
    return emailNodes.reduce((acc, node) => {
      const variants = countSpintaxVariations(`${node.subject ?? ''} ${node.body ?? ''}`);
      return Math.min(1_000_000, acc * Math.max(1, variants));
    }, 1);
  }, [emailNodes]);

  const isBranchActive = (preset: BranchSplitPreset): boolean =>
    branchNodes.some(
      (b) => b.condition === preset.condition && b.action === preset.action
    );

  const handleUpdateEmailNode = (nodeId: string, patch: Partial<SequenceNode>) => {
    const nextNodes = nodes.map((node) =>
      node.id === nodeId
        ? {
            ...node,
            ...patch,
          }
        : node
    );
    onChange(nextNodes);
  };

  const handleToggleAiIcebreaker = (node: SequenceNode) => {
    const current = Boolean(node.metadata?.aiIcebreaker);
    handleUpdateEmailNode(node.id, {
      metadata: {
        ...(node.metadata ?? {}),
        aiIcebreaker: !current,
      },
    });
  };

  const handleAddStep = (insertAfterId?: string) => {
    const nextStepNumber = emailNodes.length + 1;
    const newNode: SequenceNode = {
      id: createStepId(),
      type: 'email',
      stepNumber: nextStepNumber,
      label: `Email Step ${nextStepNumber}`,
      subject:
        nextStepNumber === 1
          ? '{Quick question|Brief note} for {{businessName}}'
          : 'Re: {{businessName}} audit follow-up',
      body:
        nextStepNumber === 1
          ? '{Hi|Hello} {{contactPerson|there}},\n\nNoticed {{businessName}} in {{city}} could capture more inbound leads with a few quick fixes.\n\nOpen to a 2-minute breakdown?'
          : '{Circling back|Following up briefly} on my note above for {{businessName}}.\n\nWould this week work for a quick walkthrough?',
      delayDays: nextStepNumber === 1 ? 0 : 2,
      metadata: { aiIcebreaker: false },
    };

    const nonEmailNodes = nodes.filter((n) => n.type !== 'email');
    const updatedEmails = [...emailNodes];
    if (insertAfterId) {
      const idx = updatedEmails.findIndex((n) => n.id === insertAfterId);
      if (idx >= 0) {
        updatedEmails.splice(idx + 1, 0, newNode);
      } else {
        updatedEmails.push(newNode);
      }
    } else {
      updatedEmails.push(newNode);
    }

    const reindexedEmails = updatedEmails.map((node, idx) => ({
      ...node,
      stepNumber: idx + 1,
    }));

    const relinked = relinkSequenceNodes([...nonEmailNodes, ...reindexedEmails]);
    onChange(relinked);
    onSelectStep(newNode.id);
  };

  const handleRemoveStep = (nodeId: string) => {
    if (emailNodes.length <= 1) return;
    const remaining = nodes.filter((node) => node.id !== nodeId);
    const relinked = relinkSequenceNodes(remaining);
    onChange(relinked);

    if (selectedStepId === nodeId) {
      const nextSelected = relinked.find((n) => n.type === 'email')?.id ?? null;
      onSelectStep(nextSelected);
    }
  };

  const handleToggleBranchPreset = (preset: BranchSplitPreset) => {
    const exists = branchNodes.some(
      (b) => b.condition === preset.condition && b.action === preset.action
    );

    const nextBranches = exists
      ? branchNodes.filter(
          (b) => !(b.condition === preset.condition && b.action === preset.action)
        )
      : [
          ...branchNodes,
          {
            id: preset.id,
            type: 'branch' as const,
            condition: preset.condition,
            action: preset.action,
            minOpenCount: preset.minOpenCount,
            label: `${preset.conditionLabel}: ${preset.actionLabel}`,
          },
        ];

    const nonBranches = nodes.filter((n) => n.type !== 'branch');
    const relinked = relinkSequenceNodes([...nonBranches, ...nextBranches]);
    onChange(relinked);
  };

  const handleEnableDefaultBranches = () => {
    const nonBranches = nodes.filter((n) => n.type !== 'branch');
    const relinked = relinkSequenceNodes([
      ...nonBranches,
      ...createDefaultSequenceBranchNodes(),
    ]);
    onChange(relinked);
  };

  const motionTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <section
      aria-label="Visual sequence flowchart builder"
      className={`rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 text-[var(--ink-primary)] space-y-5 ${className}`}
    >
      {/* Header Bar */}
      <div className="flex flex-col gap-3 border-b border-[var(--surface-hairline)] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)]">
              <GitBranch size={15} aria-hidden="true" />
            </div>
            {onSequenceNameChange ? (
              <input
                type="text"
                aria-label="Sequence name"
                value={sequenceName ?? ''}
                onChange={(e) => onSequenceNameChange(e.target.value)}
                placeholder="Untitled outbound sequence"
                className={`min-w-[220px] rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1.5 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            ) : (
              <h2 className="text-lg font-medium tracking-tight text-[var(--ink-primary)]">
                {sequenceName || 'Visual Sequence Flowchart'}
              </h2>
            )}

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-1 text-xs font-mono text-[var(--ink-secondary)]">
              <Shuffle size={12} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <span>{totalVariants.toLocaleString()} Spintax combinations</span>
            </span>
          </div>
          <p className="text-sm text-[var(--ink-secondary)]">
            Configure enrollment delays, Spintax steps, and automated engagement routing branches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-mono ${
              validation.valid
                ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 text-[var(--signal-emerald)]'
                : 'border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/12 text-[var(--signal-amber)]'
            }`}
          >
            {validation.valid ? (
              <CheckCircle2 size={13} aria-hidden="true" />
            ) : (
              <AlertTriangle size={13} aria-hidden="true" />
            )}
            <span>
              {validation.valid
                ? 'Graph valid'
                : `${validation.errors.length} ${validation.errors.length === 1 ? 'issue' : 'issues'}`}
            </span>
          </span>

          <button
            type="button"
            onClick={() => handleAddStep()}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3.5 text-xs font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:border-[var(--signal-emerald)]/50 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            <Plus size={14} aria-hidden="true" />
            <span>Add Email Step</span>
          </button>

          <button
            type="button"
            onClick={() => void onSaveSequence()}
            disabled={saving}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Save size={14} aria-hidden="true" />
            )}
            <span>{saving ? 'Saving...' : 'Save Sequence'}</span>
          </button>
        </div>
      </div>

      {/* Validation Issue List (if any) */}
      {!validation.valid && validation.errors.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[16px] border border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/10 px-4 py-3 text-xs text-[var(--ink-primary)] space-y-1"
        >
          <div className="font-medium text-[var(--signal-amber)] flex items-center gap-1.5">
            <AlertTriangle size={14} aria-hidden="true" />
            <span>Sequence validation checks before saving</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[var(--ink-secondary)]">
            {validation.errors.slice(0, 3).map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Flowchart Canvas */}
      <div className="rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-col items-center">
          {/* 1. Trigger Node */}
          <div className="w-full max-w-xl">
            <button
              type="button"
              onClick={() => onSelectStep(triggerNode?.id ?? null)}
              aria-pressed={Boolean(triggerNode && selectedStepId === triggerNode.id)}
              className={`w-full rounded-[16px] border p-4 text-left transition-colors duration-150 cursor-pointer ${
                triggerNode && selectedStepId === triggerNode.id
                  ? 'border-[var(--signal-emerald)] bg-[var(--surface-obsidian)]'
                  : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] hover:border-[var(--signal-emerald)]/45'
              } ${FOCUS_RING_CLASS}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]">
                    <Users size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs font-mono text-[var(--ink-secondary)]">
                      Enrollment Trigger
                    </div>
                    <div className="text-sm font-medium text-[var(--ink-primary)]">
                      {triggerNode?.label || 'Selected Audience List'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1 text-xs font-mono text-[var(--ink-primary)]">
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--signal-emerald)]"
                    aria-hidden="true"
                  />
                  <span>
                    {resolvedAudienceCount.toLocaleString()}{' '}
                    {resolvedAudienceCount === 1 ? 'prospect' : 'prospects'}
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* 2. Sequential Email Step Nodes */}
          <AnimatePresence initial={false}>
            {emailNodes.map((step, index) => {
              const isSelected = selectedStepId === step.id;
              const spintaxCount = countSpintaxVariations(`${step.subject ?? ''} ${step.body ?? ''}`);
              const aiIcebreakerEnabled = Boolean(step.metadata?.aiIcebreaker);
              const delayValue = typeof step.delayDays === 'number' ? step.delayDays : 0;

              return (
                <motion.div
                  key={step.id}
                  layout={!prefersReducedMotion}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={motionTransition}
                  className="flex w-full max-w-xl flex-col items-center"
                >
                  {/* Vertical Orthogonal Connector */}
                  <div className="relative flex h-12 w-full items-center justify-center">
                    <svg
                      width="24"
                      height="48"
                      viewBox="0 0 24 48"
                      aria-hidden="true"
                      className="overflow-visible"
                    >
                      <path
                        d="M 12 0 L 12 48"
                        fill="none"
                        stroke={isSelected ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                        strokeWidth="2"
                      />
                      <circle
                        cx="12"
                        cy="24"
                        r="3"
                        fill={isSelected ? 'var(--signal-emerald)' : 'var(--ink-tertiary)'}
                      />
                    </svg>

                    {/* Delay Badge anchored beside connector */}
                    <div className="absolute left-1/2 ml-5 inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-2.5 py-1 text-xs font-mono text-[var(--ink-secondary)]">
                      <Clock size={11} className="text-[var(--ink-tertiary)]" aria-hidden="true" />
                      <label htmlFor={`delay-${step.id}`} className="sr-only">
                        Delay days before step {index + 1}
                      </label>
                      <input
                        id={`delay-${step.id}`}
                        type="number"
                        min={0}
                        max={60}
                        value={delayValue}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const parsed = Number.parseInt(e.target.value, 10);
                          handleUpdateEmailNode(step.id, {
                            delayDays: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                          });
                        }}
                        className={`w-10 rounded bg-[var(--surface-void)] px-1 py-0.5 text-center text-xs font-mono text-[var(--ink-primary)] border border-[var(--surface-hairline)] ${FOCUS_RING_CLASS}`}
                      />
                      <span>{delayValue === 0 ? 'd immediate' : delayValue === 1 ? 'day wait' : 'days wait'}</span>
                    </div>
                  </div>

                  {/* Email Step Card */}
                  <div
                    onClick={() => onSelectStep(step.id)}
                    className={`w-full rounded-[16px] border p-4 text-left transition-[border-color,background-color] duration-150 cursor-pointer ${
                      isSelected
                        ? 'border-[var(--signal-emerald)] bg-[var(--surface-obsidian)]'
                        : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] hover:border-[var(--ink-tertiary)]'
                    }`}
                  >
                    {/* Step Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`Select email step ${index + 1}: ${step.subject || 'Untitled step'}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStep(step.id);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-mono font-medium transition-colors duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)]'
                              : 'border border-[var(--surface-hairline)] bg-[var(--surface-void)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50'
                          } ${FOCUS_RING_CLASS}`}
                        >
                          <Mail size={11} aria-hidden="true" />
                          <span>Step {index + 1}</span>
                        </button>

                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-2.5 py-0.5 text-xs font-mono text-[var(--ink-secondary)]">
                          <Shuffle size={11} className="text-[var(--signal-emerald)]" aria-hidden="true" />
                          <span>
                            {spintaxCount > 1
                              ? `${spintaxCount.toLocaleString()} variants`
                              : '1 variant'}
                          </span>
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-pressed={aiIcebreakerEnabled}
                          onClick={() => handleToggleAiIcebreaker(step)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                            aiIcebreakerEnabled
                              ? 'border-[var(--signal-emerald)]/45 bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]'
                              : 'border-[var(--surface-hairline)] bg-[var(--surface-void)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          } ${FOCUS_RING_CLASS}`}
                        >
                          <Sparkles size={11} aria-hidden="true" />
                          <span>AI Icebreaker</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveStep(step.id)}
                          disabled={emailNodes.length <= 1}
                          aria-label={`Remove email step ${index + 1}`}
                          title={
                            emailNodes.length <= 1
                              ? 'At least one email step is required'
                              : `Remove Step ${index + 1}`
                          }
                          className={`rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-1.5 text-[var(--ink-secondary)] transition-colors duration-150 hover:border-[var(--signal-crimson)]/45 hover:text-[var(--signal-crimson)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${FOCUS_RING_CLASS}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Editable Subject Input */}
                    <div
                      className="mt-3 space-y-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <label
                        htmlFor={`subject-${step.id}`}
                        className="block text-xs font-mono text-[var(--ink-tertiary)]"
                      >
                        Subject line
                      </label>
                      <input
                        id={`subject-${step.id}`}
                        type="text"
                        value={step.subject ?? ''}
                        onChange={(e) =>
                          handleUpdateEmailNode(step.id, { subject: e.target.value })
                        }
                        onFocus={() => onSelectStep(step.id)}
                        placeholder="Enter subject line with optional {Spintax|variants}..."
                        className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
                      />
                    </div>

                    {/* Body Preview Snippet */}
                    <div className="mt-2.5 flex items-center justify-between gap-3 text-xs text-[var(--ink-secondary)]">
                      <p className="truncate">
                        {step.body?.trim()
                          ? step.body.replace(/\s+/g, ' ').trim()
                          : 'Click this step to compose email body copy in the editor.'}
                      </p>
                      <span className="shrink-0 font-mono text-[var(--ink-tertiary)]">
                        {isSelected ? 'Editing' : 'Select'}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Add Step Inline Action */}
          <div className="flex flex-col items-center">
            <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true">
              <path
                d="M 12 0 L 12 28"
                fill="none"
                stroke="var(--surface-hairline)"
                strokeWidth="2"
              />
            </svg>
            <button
              type="button"
              onClick={() => handleAddStep(emailNodes[emailNodes.length - 1]?.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors duration-150 hover:border-[var(--signal-emerald)]/50 hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Insert follow-up step</span>
            </button>
          </div>

          {/* 3. SVG Orthogonal Bezier Branch Split Connectors */}
          <div className="hidden w-full md:block" aria-hidden="true">
            <svg
              viewBox="0 0 840 68"
              preserveAspectRatio="none"
              className="h-[68px] w-full"
            >
              {/* Center trunk */}
              <path
                d="M 420 0 L 420 28"
                fill="none"
                stroke="var(--surface-hairline)"
                strokeWidth="2"
              />
              {/* Left branch: If Replied -> Route to Ghost Closer */}
              <path
                d="M 420 28 C 420 48, 140 28, 140 68"
                fill="none"
                stroke="var(--signal-emerald)"
                strokeOpacity={isBranchActive(BRANCH_SPLIT_PRESETS[0]) ? 0.75 : 0.2}
                strokeWidth="2"
              />
              {/* Center branch: If Opened >= 2x -> Follow-up Angle */}
              <path
                d="M 420 28 L 420 68"
                fill="none"
                stroke="var(--signal-amber)"
                strokeOpacity={isBranchActive(BRANCH_SPLIT_PRESETS[1]) ? 0.75 : 0.2}
                strokeWidth="2"
              />
              {/* Right branch: If Bounced -> Global Suppress */}
              <path
                d="M 420 28 C 420 48, 700 28, 700 68"
                fill="none"
                stroke="var(--signal-crimson)"
                strokeOpacity={isBranchActive(BRANCH_SPLIT_PRESETS[2]) ? 0.75 : 0.2}
                strokeWidth="2"
              />
            </svg>
          </div>

          {/* Mobile vertical connector before branch grid */}
          <div className="flex md:hidden" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24">
              <path
                d="M 12 0 L 12 24"
                fill="none"
                stroke="var(--surface-hairline)"
                strokeWidth="2"
              />
            </svg>
          </div>

          {/* 4. Conditional Branch Splits Grid */}
          {branchNodes.length === 0 && (
            <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3.5 py-2 text-xs text-[var(--ink-secondary)]">
              <span>No conditional routing branches enabled in this sequence yet.</span>
              <button
                type="button"
                onClick={handleEnableDefaultBranches}
                className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--signal-emerald)]/40 bg-[var(--signal-emerald)]/12 px-3 py-1 text-xs font-medium text-[var(--signal-emerald)] transition-colors duration-150 hover:bg-[var(--signal-emerald)]/20 cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <GitBranch size={12} aria-hidden="true" />
                <span>Enable default branches</span>
              </button>
            </div>
          )}

          <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-3">
            {BRANCH_SPLIT_PRESETS.map((preset) => {
              const active = isBranchActive(preset);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleBranchPreset(preset)}
                  className={`flex flex-col justify-between rounded-[16px] border p-3.5 text-left transition-[border-color,background-color,opacity] duration-150 cursor-pointer ${getBranchToneClasses(
                    preset.tone,
                    active
                  )} ${FOCUS_RING_CLASS}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-mono font-medium ${getBranchPillClasses(
                          preset.tone,
                          active
                        )}`}
                      >
                        {preset.tone === 'crimson' ? (
                          <ShieldAlert size={11} aria-hidden="true" />
                        ) : (
                          <GitBranch size={11} aria-hidden="true" />
                        )}
                        <span>{preset.conditionLabel}</span>
                      </span>
                      <span className="text-xs font-mono text-[var(--ink-tertiary)]">
                        {active ? 'Active' : 'Off'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--ink-primary)]">
                      <CornerDownRight
                        size={14}
                        className="shrink-0 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                      <span>{preset.actionLabel}</span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
