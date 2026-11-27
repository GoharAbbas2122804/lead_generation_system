'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  FileText,
  Loader2,
  Plus,
  Shuffle,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { LeadRecord, SequenceRecord } from '@/lib/store';
import type { SecondBrainProfile } from '@/lib/brain-types';
import type { ColdEmailBrainResult } from '@/lib/ai/cold-email-brain';
import type { SequenceNode } from '@/lib/email/sequence-types';
import { GHOST_AUDIT_CARD_TOKEN } from '@/lib/email/audit-card';
import { countSpintaxVariations } from '@/lib/email/spintax';
import { SequenceFlowchartBuilder } from '@/components/email/sequence-flowchart-builder';
import { DynamicPersonalizationPreview } from '@/components/email/dynamic-personalization-preview';
import { SpintaxPlayground } from '@/components/email/spintax-playground';

export interface CampaignSequenceStepProps {
  sequences: SequenceRecord[];
  activeSequenceId: string | null;
  onSelectSavedSequence: (sequenceId: string) => void;
  onCreateNewSequence: () => void;
  sequenceName: string;
  onSequenceNameChange: (name: string) => void;
  sequenceNodes: SequenceNode[];
  onSequenceNodesChange: (nodes: SequenceNode[]) => void;
  selectedStepId: string | null;
  onSelectStepId: (stepId: string | null) => void;
  onSaveSequence: () => void | Promise<void>;
  savingSequence: boolean;
  audienceCount: number;
  brain: SecondBrainProfile | null;
  selectedServiceId: string;
  onSelectService: (serviceId: string) => void;
  servicePitch: string;
  onServicePitchChange: (pitch: string) => void;
  autonomousBrainMode: boolean;
  onAutonomousBrainModeChange: (enabled: boolean) => void;
  personalizedDrafts: Record<string, ColdEmailBrainResult>;
  onOpenPersonalizeDrawer: () => void;
  onGenerateBrainDraft: () => void | Promise<void>;
  generatingAiCopy: boolean;
  showSpintaxStudio: boolean;
  onToggleSpintaxStudio: () => void;
  sampleLead: LeadRecord | null;
  onBack: () => void;
  onContinue: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export function CampaignSequenceStep({
  sequences,
  activeSequenceId,
  onSelectSavedSequence,
  onCreateNewSequence,
  sequenceName,
  onSequenceNameChange,
  sequenceNodes,
  onSequenceNodesChange,
  selectedStepId,
  onSelectStepId,
  onSaveSequence,
  savingSequence,
  audienceCount,
  brain,
  selectedServiceId,
  onSelectService,
  servicePitch,
  onServicePitchChange,
  autonomousBrainMode,
  onAutonomousBrainModeChange,
  personalizedDrafts,
  onOpenPersonalizeDrawer,
  onGenerateBrainDraft,
  generatingAiCopy,
  showSpintaxStudio,
  onToggleSpintaxStudio,
  sampleLead,
  onBack,
  onContinue,
}: CampaignSequenceStepProps) {
  const emailNodes = sequenceNodes
    .filter((node) => node.type === 'email')
    .sort((a, b) => (a.stepNumber ?? 0) - (b.stepNumber ?? 0));

  const activeStep =
    emailNodes.find((node) => node.id === selectedStepId) ?? emailNodes[0] ?? null;

  const updateActiveStep = (patch: Partial<SequenceNode>) => {
    if (!activeStep) return;
    onSequenceNodesChange(
      sequenceNodes.map((node) =>
        node.id === activeStep.id ? { ...node, ...patch } : node
      )
    );
  };

  const handleInsertAuditSnippet = (snippet: string) => {
    if (!activeStep) return;
    const currentBody = activeStep.body ?? '';
    if (snippet === GHOST_AUDIT_CARD_TOKEN && currentBody.includes(GHOST_AUDIT_CARD_TOKEN)) {
      return;
    }
    const separator = currentBody.trim().length > 0 ? '\n\n' : '';
    updateActiveStep({ body: `${currentBody}${separator}${snippet}` });
  };

  const activeStepVariants = activeStep
    ? countSpintaxVariations(`${activeStep.subject ?? ''} ${activeStep.body ?? ''}`)
    : 1;

  return (
    <div className="space-y-6">
      {/* Saved Sequences & Second Brain Offer Bar */}
      <section
        aria-label="Sequence and Second Brain controls"
        className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 space-y-4"
      >
        <div className="flex flex-col gap-3 border-b border-[var(--surface-hairline)] pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-medium text-[var(--ink-primary)] flex items-center gap-2">
              <Brain size={17} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <span>Step 2: Sequence Flowchart &amp; Personalization</span>
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Load or build a multi-step sequence, connect your Second Brain offer, and verify live Spintax + audit personalization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="saved-sequence-select" className="sr-only">
              Load saved sequence
            </label>
            <select
              id="saved-sequence-select"
              value={activeSequenceId ?? ''}
              onChange={(e) => {
                if (e.target.value) onSelectSavedSequence(e.target.value);
              }}
              className={`rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1.5 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
            >
              <option value="">Current draft sequence</option>
              {sequences.map((seq) => (
                <option key={seq.id} value={seq.id}>
                  {seq.name} ({seq.status})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onCreateNewSequence}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 text-xs text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50 cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              <Plus size={13} aria-hidden="true" />
              <span>New Sequence</span>
            </button>

            <button
              type="button"
              onClick={onBack}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              <ArrowLeft size={12} aria-hidden="true" />
              <span>Back to Leads</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Commercial Offer & Pitch Hook */}
          <div className="lg:col-span-6 rounded-[18px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--ink-primary)]">
                Second Brain Commercial Offer
              </span>
              <Link
                href="/dashboard/brain"
                className={`text-xs text-[var(--signal-emerald)] hover:underline ${FOCUS_RING_CLASS}`}
              >
                Edit in Brain Studio
              </Link>
            </div>

            {brain && brain.services.length > 0 ? (
              <select
                aria-label="Select commercial offer"
                value={selectedServiceId}
                onChange={(e) => onSelectService(e.target.value)}
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
              >
                {brain.services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.title} ({service.pricing})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-[var(--signal-amber)]">
                No services configured in Second Brain yet.
              </p>
            )}

            <div>
              <label
                htmlFor="service-pitch-input"
                className="block text-xs text-[var(--ink-secondary)] mb-1"
              >
                Pitch Hook (injected into copy)
              </label>
              <textarea
                id="service-pitch-input"
                rows={2}
                value={servicePitch}
                onChange={(e) => onServicePitchChange(e.target.value)}
                placeholder="Describe the conversion gap or core outcome..."
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
          </div>

          {/* AI Personalization Strategy */}
          <div className="lg:col-span-6 rounded-[18px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-3">
            <span className="block text-xs font-medium text-[var(--ink-primary)]">
              Personalization Engine Mode
            </span>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={autonomousBrainMode}
                onClick={() => onAutonomousBrainModeChange(true)}
                className={`rounded-[14px] border p-3 text-left transition-colors duration-150 cursor-pointer ${
                  autonomousBrainMode
                    ? 'border-[var(--signal-emerald)] bg-[var(--surface-obsidian)]'
                    : 'border-[var(--surface-hairline)] bg-[var(--surface-carbon)] opacity-75'
                } ${FOCUS_RING_CLASS}`}
              >
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
                  <Sparkles size={13} className="text-[var(--signal-emerald)]" aria-hidden="true" />
                  <span>Autonomous 1-of-1 AI</span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                  Tailors Step 1 copy per business using Second Brain telemetry.
                </p>
              </button>

              <button
                type="button"
                aria-pressed={!autonomousBrainMode}
                onClick={() => onAutonomousBrainModeChange(false)}
                className={`rounded-[14px] border p-3 text-left transition-colors duration-150 cursor-pointer ${
                  !autonomousBrainMode
                    ? 'border-[var(--signal-emerald)] bg-[var(--surface-obsidian)]'
                    : 'border-[var(--surface-hairline)] bg-[var(--surface-carbon)] opacity-75'
                } ${FOCUS_RING_CLASS}`}
              >
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
                  <Shuffle size={13} className="text-[var(--signal-emerald)]" aria-hidden="true" />
                  <span>Spintax Template Mode</span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                  Interpolates lead variables and Spintax permutations deterministically.
                </p>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {autonomousBrainMode && (
                <button
                  type="button"
                  onClick={onOpenPersonalizeDrawer}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-3.5 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <Sliders size={12} aria-hidden="true" />
                  <span>
                    Review 1-of-1 Drafts ({Object.keys(personalizedDrafts).length}/{audienceCount})
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void onGenerateBrainDraft()}
                disabled={generatingAiCopy}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3.5 text-xs text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                {generatingAiCopy ? (
                  <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={12} className="text-[var(--signal-emerald)]" aria-hidden="true" />
                )}
                <span>{generatingAiCopy ? 'Generating...' : 'Auto-Draft Step 1'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Sequence Flowchart Builder */}
      <SequenceFlowchartBuilder
        nodes={sequenceNodes}
        onChange={onSequenceNodesChange}
        selectedStepId={activeStep?.id ?? null}
        onSelectStep={onSelectStepId}
        onSaveSequence={onSaveSequence}
        saving={savingSequence}
        audienceCount={audienceCount}
        sequenceName={sequenceName}
        onSequenceNameChange={onSequenceNameChange}
      />

      {/* Selected Step Body Editor & Spintax Studio */}
      {activeStep && (
        <section
          aria-label="Selected step copy editor"
          className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <FileText size={15} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <h3 className="text-sm font-medium text-[var(--ink-primary)]">
                Editing Step {activeStep.stepNumber ?? 1} Message Body
              </h3>
              <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 text-xs font-mono text-[var(--ink-secondary)]">
                {activeStepVariants.toLocaleString()} variants
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleSpintaxStudio}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 text-xs font-mono text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50 cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              <Shuffle size={12} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <span>{showSpintaxStudio ? 'Hide Spintax Studio' : 'Open Spintax Studio'}</span>
            </button>
          </div>

          <textarea
            aria-label={`Email body for Step ${activeStep.stepNumber ?? 1}`}
            rows={6}
            value={activeStep.body ?? ''}
            onChange={(e) => updateActiveStep({ body: e.target.value })}
            placeholder="Write your sequence step copy using {{businessName}}, {{city}}, and {Spintax|variants}..."
            className={`w-full rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3.5 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
          />

          {showSpintaxStudio && (
            <SpintaxPlayground
              onInsertTemplate={(template) => {
                updateActiveStep({ body: template });
                onToggleSpintaxStudio();
              }}
            />
          )}
        </section>
      )}

      {/* Dynamic Personalization & Audit Card Preview */}
      <DynamicPersonalizationPreview
        lead={sampleLead}
        subjectTemplate={activeStep?.subject ?? ''}
        bodyTemplate={activeStep?.body ?? ''}
        onInsertAuditSnippet={handleInsertAuditSnippet}
      />

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-5 py-4">
        <button
          type="button"
          onClick={onBack}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
        >
          <ArrowLeft size={13} aria-hidden="true" />
          <span>Back to Audience</span>
        </button>

        <button
          type="button"
          onClick={onContinue}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-5 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 cursor-pointer ${FOCUS_RING_CLASS}`}
        >
          <span>Continue to Pre-Flight &amp; Dispatch</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
