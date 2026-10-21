// components/personalized-leads-drawer.tsx — Deep Review & Personalization Drawer for Cold Email Brain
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
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 md:p-6 animate-fadeIn">
      <div className="surface-card w-full max-w-6xl h-[92vh] flex flex-col border border-purple-500/40 shadow-2xl overflow-hidden rounded-2xl bg-[#090b14]/95">
        
        {/* Header Ribbon */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-purple-500/20 bg-gradient-to-r from-purple-950/40 via-purple-900/10 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center">
              <Brain size={18} className="text-purple-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white">Cold Email Brain • 1-of-1 Personalization Studio</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/20 text-purple-200 border border-purple-500/30">
                  {completedCount}/{totalLeads} Personalized
                </span>
              </div>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Every prospect receives an individually crafted email tailored to their ratings, city, and vulnerabilities.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGenerateBatch}
              disabled={isGeneratingBatch}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs font-semibold text-white flex items-center gap-2 shadow-lg shadow-purple-900/20 disabled:opacity-50 cursor-pointer transition-all"
            >
              {isGeneratingBatch ? (
                <>
                  <Loader2 size={13} className="spin" />
                  <span>Synthesizing All Leads…</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>Generate All with Brain</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--color-fog-veil)] hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Body: Left sidebar (leads list) + Right view (personalized draft) */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          
          {/* Left Column: Leads selector (4 cols) */}
          <div className="md:col-span-4 border-r border-[var(--color-glass-edge)] flex flex-col bg-black/40 min-h-0">
            <div className="p-3 border-b border-[var(--color-glass-edge)] flex items-center justify-between text-xs text-[var(--color-fog-veil)]">
              <span>Target Prospects ({totalLeads})</span>
              <span>Select to inspect copy</span>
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
                        ? 'bg-purple-950/40 border-purple-400/60 shadow-md ring-1 ring-purple-500/30'
                        : 'bg-white/[0.02] border-[var(--color-glass-edge)] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white truncate max-w-[190px]">
                        {idx + 1}. {lead.businessName}
                      </span>
                      {draft ? (
                        <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                          <CheckCircle2 size={12} />
                          {draft.deliverabilityScore}%
                        </span>
                      ) : isCurrentGenerating ? (
                        <Loader2 size={12} className="spin text-purple-400" />
                      ) : (
                        <span className="text-[10px] text-[var(--color-fog-veil)]">Pending</span>
                      )}
                    </div>

                    <div className="text-[11px] text-[var(--color-fog-veil)] mt-1 truncate">
                      {lead.city || 'Local area'} · {lead.category || 'Business'} {lead.rating ? `(${lead.rating}★)` : ''}
                    </div>

                    {draft && (
                      <div className="mt-1.5 text-[10px] text-purple-300/80 truncate font-mono">
                        &quot;{draft.subject}&quot;
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Personalized Draft Inspector & Editor (8 cols) */}
          <div className="md:col-span-8 flex flex-col min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5 bg-gradient-to-b from-transparent to-black/30">
            {activeLead ? (
              <>
                {/* Lead Context Card */}
                <div className="surface-card p-4 border border-[var(--color-glass-edge)] bg-white/[0.02] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{activeLead.businessName}</h3>
                      {activeLead.rating && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 text-xs font-mono">
                          ★ {activeLead.rating} ({activeLead.reviewCount || 0} reviews)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--color-fog-veil)] mt-0.5">
                      {activeLead.city || 'Local'} · {activeLead.category || 'Business'} · {activeLead.email || 'No email on record'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onGenerateSingle(activeLead.id)}
                      disabled={generatingSingleId === activeLead.id}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-purple-200 border border-purple-500/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
                    >
                      {generatingSingleId === activeLead.id ? (
                        <Loader2 size={12} className="spin" />
                      ) : (
                        <RefreshCw size={12} />
                      )}
                      <span>{activeDraft ? 'Regenerate Lead' : 'Personalize Lead'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={currentIdx <= 0}
                        onClick={() => setSelectedLeadId(leads[currentIdx - 1]?.id)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--color-fog-veil)] hover:text-white disabled:opacity-20 cursor-pointer"
                        title="Previous Lead"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        disabled={currentIdx >= totalLeads - 1}
                        onClick={() => setSelectedLeadId(leads[currentIdx + 1]?.id)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--color-fog-veil)] hover:text-white disabled:opacity-20 cursor-pointer"
                        title="Next Lead"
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
                      <div className="p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/30 space-y-1">
                        <span className="text-[10px] font-semibold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles size={11} />
                          Personalization Hook Detected
                        </span>
                        <p className="text-purple-100 text-xs leading-relaxed">
                          {activeDraft.opportunityDetected}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-500/30 space-y-1">
                        <span className="text-[10px] font-semibold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                          <ShieldCheck size={11} />
                          Angle Justification & Brain Fit
                        </span>
                        <p className="text-indigo-100 text-xs leading-relaxed">
                          {activeDraft.angleReasoning}
                        </p>
                      </div>
                    </div>

                    {/* Subject Line Selection & Variants */}
                    <div className="surface-card p-4 rounded-xl border border-[var(--color-glass-edge)] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-white">Subject Line (Click variant to apply)</label>
                        <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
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
                        className="w-full bg-black/60 border border-[var(--color-glass-edge)] rounded-lg px-3 py-2 text-xs text-white font-mono focus:border-purple-400 focus:outline-none"
                      />

                      {/* Variant Pills */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft(activeLead.id, { subject: activeDraft.subjectVariants.curiosity })
                          }
                          className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-purple-500/20 text-[11px] text-purple-200 border border-[var(--color-glass-edge)] hover:border-purple-500/40 cursor-pointer transition-colors"
                        >
                          Curiosity: &quot;{activeDraft.subjectVariants.curiosity}&quot;
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft(activeLead.id, { subject: activeDraft.subjectVariants.direct })
                          }
                          className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-purple-500/20 text-[11px] text-purple-200 border border-[var(--color-glass-edge)] hover:border-purple-500/40 cursor-pointer transition-colors"
                        >
                          Direct: &quot;{activeDraft.subjectVariants.direct}&quot;
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft(activeLead.id, { subject: activeDraft.subjectVariants.socialProof })
                          }
                          className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-purple-500/20 text-[11px] text-purple-200 border border-[var(--color-glass-edge)] hover:border-purple-500/40 cursor-pointer transition-colors"
                        >
                          Proof: &quot;{activeDraft.subjectVariants.socialProof}&quot;
                        </button>
                      </div>
                    </div>

                    {/* Email Body Editor */}
                    <div className="surface-card p-4 rounded-xl border border-[var(--color-glass-edge)] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-white">Personalized Email Copy</label>
                          <span className="text-[10px] text-[var(--color-fog-veil)]">
                            ({activeDraft.body.trim().split(/\s+/).length} words)
                          </span>
                        </div>
                        <span className="text-[10px] text-purple-300 font-mono">
                          {activeDraft.modelUsed}
                        </span>
                      </div>

                      <textarea
                        rows={11}
                        value={activeDraft.body}
                        onChange={(e) =>
                          onUpdateDraft(activeLead.id, { body: e.target.value })
                        }
                        className="w-full bg-black/60 border border-[var(--color-glass-edge)] rounded-xl p-3.5 text-xs text-purple-50 leading-relaxed font-sans focus:border-purple-400 focus:outline-none"
                      />

                      {/* Spam warnings if any */}
                      {activeDraft.spamWarnings.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <AlertTriangle size={13} />
                            <span>Deliverability Advice</span>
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
                    <div className="p-3.5 rounded-xl bg-white/[0.02] border border-[var(--color-glass-edge)] text-xs flex items-start gap-3">
                      <Clock size={16} className="text-indigo-400 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-semibold text-white">
                          Recommended Follow-Up (Day {activeDraft.suggestedFollowUp.dayDelay}): {activeDraft.suggestedFollowUp.angle}
                        </span>
                        <p className="text-[11px] text-[var(--color-fog-veil)] mt-0.5">
                          &quot;{activeDraft.suggestedFollowUp.sampleHook}&quot;
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Empty state when this lead hasn't been synthesized yet */
                  <div className="surface-card p-12 text-center rounded-2xl border border-[var(--color-glass-edge)] space-y-3">
                    <Sparkles size={32} className="mx-auto text-purple-400 opacity-60" />
                    <h4 className="text-sm font-semibold text-white">This lead is awaiting personalization</h4>
                    <p className="text-xs text-[var(--color-fog-veil)] max-w-md mx-auto">
                      Click below to let the Cold Email Brain inspect {activeLead.businessName}&apos;s profile and write a high-converting, personalized draft.
                    </p>
                    <button
                      type="button"
                      onClick={() => onGenerateSingle(activeLead.id)}
                      disabled={generatingSingleId === activeLead.id}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-all"
                    >
                      {generatingSingleId === activeLead.id ? (
                        <>
                          <Loader2 size={13} className="spin" />
                          <span>Generating…</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={13} />
                          <span>Personalize {activeLead.businessName}</span>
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
        <div className="p-4 border-t border-[var(--color-glass-edge)] bg-black/50 flex items-center justify-between">
          <div className="text-xs text-[var(--color-fog-veil)]">
            Approved personalized drafts will be automatically dispatched during the campaign sequence.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white cursor-pointer transition-all shadow-lg shadow-purple-900/30"
          >
            Done & Apply to Campaign
          </button>
        </div>

      </div>
    </div>
  );
}
