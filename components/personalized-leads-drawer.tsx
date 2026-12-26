// components/personalized-leads-drawer.tsx: review and personalization drawer for Cold Email Brain
'use client';

import { useState } from 'react';
import {
  Brain,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  X,
  Mail,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Edit3,
  Sliders,
  Send,
  Loader2,
  FileText,
  ThumbsUp,
  Clock
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import type { ColdEmailBrainResult } from '@/lib/ai/cold-email-brain';
import type { SecondBrainProfile } from '@/lib/brain-types';

interface PersonalizedLeadsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  leads: LeadRecord[];
  brain: SecondBrainProfile | null;
  servicePitch: string;
  drafts: Record<string, ColdEmailBrainResult>;
  onUpdateDraft: (leadId: string, updated: Partial<ColdEmailBrainResult>) => void;
  onGenerateBatch: () => Promise<void>;
  isGeneratingBatch: boolean;
  onGenerateSingle: (leadId: string) => Promise<void>;
  generatingSingleId: string | null;
}

export function PersonalizedLeadsDrawer({
  isOpen,
  onClose,
  leads,
  brain,
  servicePitch,
  drafts,
  onUpdateDraft,
  onGenerateBatch,
  isGeneratingBatch,
  onGenerateSingle,
  generatingSingleId,
}: PersonalizedLeadsDrawerProps) {
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id || '');
  const [editingBody, setEditingBody] = useState<boolean>(false);

  if (!isOpen) return null;

  const activeLead = leads.find((l) => l.id === selectedLeadId) || leads[0];
  const activeDraft = activeLead ? drafts[activeLead.id] : null;

  const currentIdx = leads.findIndex((l) => l.id === selectedLeadId);
  const totalLeads = leads.length;
  const completedCount = Object.keys(drafts).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 animate-fadeIn">
      <div className="w-full max-w-6xl h-[92vh] flex flex-col border border-[var(--surface-hairline)] shadow-2xl overflow-hidden rounded-2xl bg-[var(--surface-carbon)] text-[var(--ink-primary)]">
        
        {/* Header Ribbon */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--surface-hairline)] bg-[var(--surface-obsidian)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center justify-center">
              <Brain size={18} className="text-[var(--signal-emerald)]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">Personalized email drafts</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--surface-carbon)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                  {completedCount}/{totalLeads} drafted
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">
                Each prospect gets a separate draft based on ratings, city, and website gaps.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGenerateBatch}
              disabled={isGeneratingBatch}
              className="px-3.5 py-1.5 rounded-lg bg-[var(--signal-emerald)] hover:opacity-90 text-xs font-semibold text-[var(--signal-emerald-ink)] flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer transition-opacity"
            >
              {isGeneratingBatch ? (
                <>
                  <Loader2 size={13} className="spin" />
                  <span>Generating all drafts...</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>Generate all drafts</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-carbon)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Body: Left sidebar (leads list) + Right view (personalized draft) */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          
          {/* Left Column: Leads selector (4 cols) */}
          <div className="md:col-span-4 border-r border-[var(--surface-hairline)] flex flex-col bg-[var(--surface-void)] min-h-0">
            <div className="p-3 border-b border-[var(--surface-hairline)] flex items-center justify-between text-xs text-[var(--ink-tertiary)]">
              <span>Prospects ({totalLeads})</span>
              <span>Select to review</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 p-3 custom-scrollbar">
              {leads.map((lead, idx) => {
                const draft = drafts[lead.id];
                const isSelected = lead.id === selectedLeadId;
                const isCurrentGenerating = generatingSingleId === lead.id;

                return (
                  <div
                    key={lead.id}
                    onClick={() => setSelectedLeadId(lead.id)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[var(--surface-carbon)] border-[var(--signal-emerald)] shadow-sm ring-1 ring-[var(--signal-emerald)]/25'
                        : 'bg-[var(--surface-carbon)]/60 border-[var(--surface-hairline)] hover:bg-[var(--surface-carbon)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ink-primary)] truncate max-w-[190px]">
                        {idx + 1}. {lead.businessName}
                      </span>
                      {draft ? (
                        <span className="flex items-center gap-1 text-[10px] text-emerald-700 font-mono">
                          <CheckCircle2 size={12} />
                          {draft.deliverabilityScore}%
                        </span>
                      ) : isCurrentGenerating ? (
                        <Loader2 size={12} className="spin text-[var(--signal-emerald)]" />
                      ) : (
                        <span className="text-[10px] text-[var(--ink-tertiary)]">Pending</span>
                      )}
                    </div>

                    <div className="text-[11px] text-[var(--ink-secondary)] mt-1 truncate">
                      {lead.city || 'Local area'} · {lead.category || 'Business'} {lead.rating ? `(${lead.rating} rating)` : ''}
                    </div>

                    {draft && (
                      <div className="mt-1.5 text-[10px] text-[var(--ink-tertiary)] truncate font-mono">
                        &quot;{draft.subject}&quot;
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Personalized Draft Inspector & Editor (8 cols) */}
          <div className="md:col-span-8 flex flex-col min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5 bg-[var(--surface-carbon)]">
            {activeLead ? (
              <>
                {/* Lead Context Card */}
                <div className="p-4 border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{activeLead.businessName}</h3>
                      {activeLead.rating && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-[var(--signal-amber)] border border-amber-200 text-xs font-mono">
                          {activeLead.rating} ({activeLead.reviewCount || 0} reviews)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      {activeLead.city || 'Local'} · {activeLead.category || 'Business'} · {activeLead.email || 'No email on record'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onGenerateSingle(activeLead.id)}
                      disabled={generatingSingleId === activeLead.id}
                      className="px-3 py-1.5 rounded-lg bg-[var(--surface-carbon)] hover:bg-[var(--surface-void)] text-xs text-[var(--ink-primary)] border border-[var(--surface-hairline)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {generatingSingleId === activeLead.id ? (
                        <Loader2 size={12} className="spin" />
                      ) : (
                        <RefreshCw size={12} />
                      )}
                      <span>{activeDraft ? 'Regenerate' : 'Generate draft'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={currentIdx <= 0}
                        onClick={() => setSelectedLeadId(leads[currentIdx - 1]?.id)}
                        className="p-1.5 rounded-lg bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:bg-[var(--surface-void)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                        title="Previous lead"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        disabled={currentIdx >= totalLeads - 1}
                        onClick={() => setSelectedLeadId(leads[currentIdx + 1]?.id)}
                        className="p-1.5 rounded-lg bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:bg-[var(--surface-void)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                        title="Next lead"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {activeDraft ? (
                  <div className="space-y-4">
                    {/* Synaptic Opportunity & Reasoning Banner */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-1">
                        <span className="text-[10px] font-semibold text-[var(--signal-emerald)] uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles size={11} />
                          Personalization hook
                        </span>
                        <p className="text-[var(--ink-primary)] text-xs leading-relaxed">
                          {activeDraft.opportunityDetected}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] space-y-1">
                        <span className="text-[10px] font-semibold text-[var(--ink-secondary)] uppercase tracking-wider flex items-center gap-1.5">
                          <ShieldCheck size={11} />
                          Angle reasoning
                        </span>
                        <p className="text-[var(--ink-primary)] text-xs leading-relaxed">
                          {activeDraft.angleReasoning}
                        </p>
                      </div>
                    </div>

                    {/* Subject Line Selection & Variants */}
                    <div className="p-4 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-void)] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-[var(--ink-primary)]">Subject line (select a variant to apply)</label>
                        <span className="text-[10px] text-emerald-700 font-mono flex items-center gap-1">
                          <CheckCircle2 size={11} />
                          Deliverability: {activeDraft.deliverabilityScore}/100
                        </span>
                      </div>

                      <input
                        type="text"
                        value={activeDraft.subject}
                        onChange={(e) =>
                          onUpdateDraft(activeLead.id, { subject: e.target.value })
                        }
                        className="w-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] font-mono focus:border-[var(--signal-emerald)] focus:outline-none"
                      />

                      {/* Variant Pills */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft(activeLead.id, { subject: activeDraft.subjectVariants.curiosity })
                          }
                          className="px-2.5 py-1 rounded-full bg-[var(--surface-carbon)] hover:bg-[var(--surface-obsidian)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)] cursor-pointer transition-colors"
                        >
                          Curiosity: &quot;{activeDraft.subjectVariants.curiosity}&quot;
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft(activeLead.id, { subject: activeDraft.subjectVariants.direct })
                          }
                          className="px-2.5 py-1 rounded-full bg-[var(--surface-carbon)] hover:bg-[var(--surface-obsidian)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)] cursor-pointer transition-colors"
                        >
                          Direct: &quot;{activeDraft.subjectVariants.direct}&quot;
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft(activeLead.id, { subject: activeDraft.subjectVariants.socialProof })
                          }
                          className="px-2.5 py-1 rounded-full bg-[var(--surface-carbon)] hover:bg-[var(--surface-obsidian)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)] cursor-pointer transition-colors"
                        >
                          Proof: &quot;{activeDraft.subjectVariants.socialProof}&quot;
                        </button>
                      </div>
                    </div>

                    {/* Email Body Editor */}
                    <div className="p-4 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-void)] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-[var(--ink-primary)]">Email copy</label>
                          <span className="text-[10px] text-[var(--ink-tertiary)]">
                            ({activeDraft.body.trim().split(/\s+/).length} words)
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--ink-tertiary)] font-mono">
                          {activeDraft.modelUsed}
                        </span>
                      </div>

                      <textarea
                        rows={11}
                        value={activeDraft.body}
                        onChange={(e) =>
                          onUpdateDraft(activeLead.id, { body: e.target.value })
                        }
                        className="w-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] rounded-xl p-3.5 text-xs text-[var(--ink-primary)] leading-relaxed font-sans focus:border-[var(--signal-emerald)] focus:outline-none"
                      />

                      {/* Spam warnings if any */}
                      {activeDraft.spamWarnings.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <AlertTriangle size={13} className="text-[var(--signal-amber)]" />
                            <span>Deliverability notes</span>
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-[10px]">
                            {activeDraft.spamWarnings.map((w, wIdx) => (
                              <li key={wIdx}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Follow-up Strategy Recommendation */}
                    <div className="p-3.5 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs flex items-start gap-3">
                      <Clock size={16} className="text-[var(--ink-secondary)] mt-0.5 shrink-0" />
                      <div>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          Follow-up suggestion (day {activeDraft.suggestedFollowUp.dayDelay}): {activeDraft.suggestedFollowUp.angle}
                        </span>
                        <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                          &quot;{activeDraft.suggestedFollowUp.sampleHook}&quot;
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Empty state when this lead hasn't been synthesized yet */
                  <div className="p-12 text-center rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] space-y-3">
                    <Sparkles size={32} className="mx-auto text-[var(--signal-emerald)] opacity-70" />
                    <h4 className="text-sm font-semibold text-[var(--ink-primary)]">No draft yet</h4>
                    <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
                      Generate a draft tailored to {activeLead.businessName}.
                    </p>
                    <button
                      type="button"
                      onClick={() => onGenerateSingle(activeLead.id)}
                      disabled={generatingSingleId === activeLead.id}
                      className="px-4 py-2 rounded-xl bg-[var(--signal-emerald)] hover:opacity-90 text-xs font-semibold text-[var(--signal-emerald-ink)] inline-flex items-center gap-2 cursor-pointer transition-opacity"
                    >
                      {generatingSingleId === activeLead.id ? (
                        <>
                          <Loader2 size={13} className="spin" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={13} />
                          <span>Generate draft for {activeLead.businessName}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] flex items-center justify-between">
          <div className="text-xs text-[var(--ink-secondary)]">
            Approved drafts are queued for dispatch in the campaign sequence.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--signal-emerald)] hover:opacity-90 text-xs font-semibold text-[var(--signal-emerald-ink)] cursor-pointer transition-opacity shadow-sm"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
}
