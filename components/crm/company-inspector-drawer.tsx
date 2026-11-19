'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Globe, Mail, Phone, MapPin, User,
  Calendar, Target, Sparkles, Send,
  Clock, Edit3, Cpu, CheckCircle2, AlertTriangle,
  Copy, Check, Loader2, ShieldCheck, Activity,
  Sliders, Info, LayoutDashboard
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import { AIGatewayCard } from '@/components/ai-gateway-card';
import { calculateLeadScore } from '@/lib/scoring';
import type { TechStackReport } from '@/lib/scraper/tech-detector';
import { LeadScoreGauge } from './lead-score-gauge';
import { LeadScoreSimulator } from './lead-score-simulator';

interface CompanyInspectorDrawerProps {
  lead: LeadRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal: (lead: LeadRecord) => void;
  onToggleICP: (lead: LeadRecord) => Promise<void>;
  onUpdateLeadScore?: (leadId: string, newScore: number) => void;
}

type DrawerTab = 'overview' | 'tech' | 'icp';

export function CompanyInspectorDrawer({
  lead,
  isOpen,
  onClose,
  onOpenMeetingModal,
  onOpenEditModal,
  onToggleICP,
  onUpdateLeadScore,
}: CompanyInspectorDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const [isScanningTech, setIsScanningTech] = useState(false);
  const [liveTechStack, setLiveTechStack] = useState<TechStackReport | null>(null);
  const [copiedHook, setCopiedHook] = useState(false);

  if (!isOpen || !lead) return null;

  const domain =
    lead.domain ||
    (lead.website ? lead.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : 'domain.com');

  const customFields = (lead.customFields || {}) as Record<string, unknown>;
  const activeTechStack = liveTechStack || (customFields.techStack as TechStackReport | undefined);
  const scoreBreakdown = calculateLeadScore(lead);
  const effectiveScore = lead.leadScore || scoreBreakdown.score;

  const handleScanTech = async () => {
    if (!lead.website && !lead.id) return;
    setIsScanningTech(true);
    try {
      const res = await fetch('/api/leads/detect-tech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          url: lead.website,
        }),
      });
      const data = (await res.json()) as { success?: boolean; report?: TechStackReport };
      if (data.success && data.report) {
        setLiveTechStack(data.report);
      }
    } catch {
      // Graceful fallback
    } finally {
      setIsScanningTech(false);
    }
  };

  const handleCopyHook = (hookText: string) => {
    void navigator.clipboard.writeText(hookText);
    setCopiedHook(true);
    setTimeout(() => setCopiedHook(false), 2000);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 350 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl h-full bg-[#121316] border-l border-white/10 shadow-2xl flex flex-col text-white overflow-y-auto"
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-white/[0.08] flex items-start justify-between bg-[#17191d] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold text-base shadow-sm">
                  {lead.businessName.slice(0, 1)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-white tracking-tight">
                      {lead.businessName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => void onToggleICP(lead)}
                      title="Click to toggle ICP fit"
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold flex items-center gap-1 cursor-pointer transition-colors duration-150 ${
                        lead.icp
                          ? 'bg-white text-[#17191c]'
                          : 'bg-transparent text-[#979799] border border-white/20 hover:text-white'
                      }`}
                    >
                      <Target size={10} />
                      <span>ICP: {lead.icp ? 'True' : 'False'}</span>
                    </button>
                  </div>
                  <p className="text-xs font-mono text-[#979799] mt-0.5">{lead.category}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenEditModal(lead)}
                  className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-colors duration-150 cursor-pointer"
                  title="Edit Deal"
                >
                  <Edit3 size={15} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-colors duration-150 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Quick Metrics & Tab Bar */}
            <div className="px-5 pt-4 pb-2 border-b border-white/[0.06] bg-[#141619] space-y-3 shrink-0">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[9px] uppercase font-mono text-[#979799]">Deal Value</span>
                  <div className="text-xs font-bold text-white font-mono mt-0.5">
                    ${(lead.dealValue || 15000).toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[9px] uppercase font-mono text-[#979799]">Win Prob</span>
                  <div className="text-xs font-bold text-white font-mono mt-0.5">
                    {lead.probability ?? 50}%
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[9px] uppercase font-mono text-[#979799]">Stage</span>
                  <div className="text-xs font-bold text-white font-mono uppercase mt-0.5 truncate">
                    {lead.stage}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[9px] uppercase font-mono text-[#979799]">Score</span>
                  <div className={`text-xs font-bold font-mono uppercase mt-0.5 px-1 py-0.2 rounded border inline-block ${scoreBreakdown.badgeColor}`}>
                    {effectiveScore}
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                    activeTab === 'overview'
                      ? 'bg-white text-[#17191c] font-semibold'
                      : 'text-[#979799] hover:text-white'
                  }`}
                >
                  <LayoutDashboard size={12} />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tech')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                    activeTab === 'tech'
                      ? 'bg-white text-[#17191c] font-semibold'
                      : 'text-[#979799] hover:text-white'
                  }`}
                >
                  <Cpu size={12} />
                  <span>Tech & Pixels</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('icp')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                    activeTab === 'icp'
                      ? 'bg-white text-[#17191c] font-semibold'
                      : 'text-[#979799] hover:text-white'
                  }`}
                >
                  <Target size={12} />
                  <span>ICP Matrix & Sim</span>
                </button>
              </div>
            </div>

            {/* Drawer Body Content */}
            <div className="p-5 space-y-5 text-xs flex-1">
              {activeTab === 'overview' && (
                <div className="space-y-5">
                  {/* AI ICP & Fit Assessment */}
                  <div className="p-4 rounded-[20px] bg-[#17191d] border border-white/10 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                      <Sparkles size={13} className="text-white" />
                      <span>AI Deal Qualification Assessment</span>
                    </div>
                    <p className="text-[11px] text-[#d4d6db] leading-relaxed">
                      {lead.icp
                        ? `High ICP alignment: Deal value $${(lead.dealValue || 0).toLocaleString()} meets enterprise tier with verified decision-maker access (${lead.contactPerson || 'Executive'}). High closing velocity recommended.`
                        : `Secondary fit: Outside core ICP revenue threshold. AI suggests qualifying technical requirements before committing dedicated sprint time.`}
                    </p>
                  </div>

                  {/* AI Gateway Profile & Services Intelligence */}
                  <AIGatewayCard lead={lead} compact />

                  {/* Inbound Reply / Activity Highlights */}
                  {lead.tags?.some((t) => ['meeting-ready', 'ooo', 'unsubscribed'].includes(t)) && (
                    <div className="p-3.5 rounded-[20px] bg-[#17191d] border border-white/10 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                        <Activity size={13} className="text-blue-400" />
                        <span>Inbound Reply Status</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {lead.tags?.includes('meeting-ready') && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold">
                            Meeting Requested by Prospect
                          </span>
                        )}
                        {lead.tags?.includes('ooo') && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold">
                            Prospect Out of Office
                          </span>
                        )}
                        {lead.tags?.includes('unsubscribed') && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold">
                            Suppressed / Unsubscribed
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Contact & Company Details */}
                  <div className="space-y-2.5">
                    <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
                      Account Overview
                    </h4>
                    <div className="space-y-2.5 rounded-[20px] bg-[#17191d] border border-white/10 p-4 text-xs font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-[#979799] flex items-center gap-1.5">
                          <Globe size={13} /> Domain
                        </span>
                        <a
                          href={`https://${domain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-white underline"
                        >
                          {domain}
                        </a>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#979799] flex items-center gap-1.5">
                          <User size={13} /> Account Owner
                        </span>
                        <span className="text-white font-medium">{lead.assignedTo || 'Henry Wilson'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#979799] flex items-center gap-1.5">
                          <MapPin size={13} /> Location
                        </span>
                        <span className="text-[#d4d6db] text-right truncate max-w-[200px]">
                          {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#979799] flex items-center gap-1.5">
                          <Clock size={13} /> Idle Time
                        </span>
                        <span className="text-white">{lead.idleDays ?? 2} days</span>
                      </div>
                    </div>
                  </div>

                  {/* Key Decision Maker */}
                  <div className="space-y-2.5">
                    <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
                      Key Contact Person
                    </h4>
                    <div className="space-y-2.5 rounded-[20px] bg-[#17191d] border border-white/10 p-4 text-xs font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-[#979799]">Full Name</span>
                        <span className="text-white font-semibold">
                          {lead.contactPerson || 'Key Decision Maker'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#979799]">Role / Title</span>
                        <span className="text-white">
                          {lead.contactRole || 'Founder / CTO'}
                        </span>
                      </div>
                      {lead.email && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#979799]">Direct Email</span>
                          <a
                            href={`mailto:${lead.email}`}
                            className="text-white underline truncate max-w-[200px]"
                          >
                            {lead.email}
                          </a>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#979799]">Phone</span>
                          <a href={`tel:${lead.phone}`} className="text-white hover:underline">
                            {lead.phone}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Scheduled Meeting Section */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
                        Meeting Schedule
                      </h4>
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="text-[11px] font-mono text-white underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={11} />
                        <span>AI Meeting Prep</span>
                      </button>
                    </div>
                    <div className="p-4 rounded-[20px] bg-[#17191d] border border-white/10 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Calendar size={15} className="text-white" />
                        <div>
                          <div className="font-semibold text-white">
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
                          <div className="text-[10px] text-[#979799] font-mono">
                            {lead.meetingTime ? 'Calendar slot confirmed' : 'Click to book call'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="px-4 py-1.5 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm cursor-pointer transition-colors duration-150"
                      >
                        {lead.meetingTime ? 'Briefing' : 'Schedule'}
                      </button>
                    </div>
                  </div>

                  {/* Strategic Scope & AI Notes */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
                      Deal Notes & Strategic Scope
                    </h4>
                    <div className="p-4 rounded-[20px] bg-[#0d0e10] border border-white/10 text-xs text-[#d4d6db] leading-relaxed whitespace-pre-wrap font-mono">
                      {lead.aiNotes || lead.notes || 'No custom notes recorded for this deal.'}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'tech' && (
                <div className="space-y-4">
                  {/* Website Tech Stack & Conversion Detector */}
                  <div className="p-4 rounded-[20px] bg-[#17191d] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                        <Cpu size={13} className="text-indigo-400" />
                        <span>Website Tech & Conversion Signals</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleScanTech()}
                        disabled={isScanningTech || !lead.website}
                        className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-mono text-white flex items-center gap-1 disabled:opacity-40 transition-colors duration-150 cursor-pointer"
                        title="Detect live website CMS, analytics pixels, and conversion gaps"
                      >
                        {isScanningTech ? (
                          <>
                            <Loader2 size={10} className="animate-spin" />
                            <span>Scanning...</span>
                          </>
                        ) : (
                          <>
                            <Globe size={10} />
                            <span>{activeTechStack ? 'Re-scan Tech' : 'Scan Tech Stack'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {activeTechStack ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                          <span className="px-2.5 py-1 rounded-md bg-white/10 text-white border border-white/15 font-semibold">
                            CMS: {activeTechStack.cms}
                          </span>
                          {activeTechStack.analytics.map((px, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                            >
                              {px}
                            </span>
                          ))}
                          {activeTechStack.hasSsl && (
                            <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                              <ShieldCheck size={10} /> SSL Active
                            </span>
                          )}
                        </div>

                        {/* Conversion Pain Points */}
                        {activeTechStack.detectedPainPoints.length > 0 && (
                          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] space-y-1.5">
                            <span className="text-amber-300 font-semibold flex items-center gap-1">
                              <AlertTriangle size={12} /> Identified Conversion Deficiencies:
                            </span>
                            <ul className="list-disc list-inside space-y-1 text-[#d4d6db] pl-1 font-mono">
                              {activeTechStack.detectedPainPoints.map((pt, idx) => (
                                <li key={idx}>{pt}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Opportunity Pitch Hook */}
                        {activeTechStack.opportunityPitchHook && (
                          <div className="p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-700/40 space-y-2">
                            <div className="flex items-center justify-between text-indigo-300 font-semibold text-[11px]">
                              <span className="flex items-center gap-1">
                                <Sparkles size={12} /> Tailored Outbound Pitch Angle:
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyHook(activeTechStack.opportunityPitchHook)}
                                className="text-[10px] font-mono underline hover:text-white flex items-center gap-1 cursor-pointer"
                              >
                                {copiedHook ? <Check size={10} /> : <Copy size={10} />}
                                <span>{copiedHook ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <p className="text-[11px] text-[#e2e8f0] italic leading-relaxed font-mono">
                              &quot;{activeTechStack.opportunityPitchHook}&quot;
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 rounded-xl bg-white/[0.02] border border-dashed border-white/10 text-center text-[#979799]">
                        Click <strong className="text-white">Scan Tech Stack</strong> to analyze {domain}&apos;s CMS, marketing pixels, and cold email pitch hooks.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'icp' && (
                <div className="space-y-5">
                  {/* Gauge & Factor Matrix */}
                  <div className="p-5 rounded-[20px] bg-[#17191d] border border-white/10 flex flex-col items-center justify-center space-y-4">
                    <LeadScoreGauge
                      score={effectiveScore}
                      tierLabel={scoreBreakdown.tierLabel}
                      size={120}
                      strokeWidth={10}
                    />

                    <div className="w-full space-y-2 pt-2 border-t border-white/[0.08]">
                      {scoreBreakdown.factors.map((factor, idx) => {
                        const pct = Math.round((factor.points / factor.maxPoints) * 100);
                        return (
                          <div key={idx} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="text-white font-medium">{factor.category}</span>
                              <span className="text-emerald-400 font-semibold">
                                {factor.points}/{factor.maxPoints} pts
                              </span>
                            </div>
                            <span className="text-[10px] text-[#979799] block font-mono truncate">
                              {factor.reason}
                            </span>
                            <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                              <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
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

            {/* Drawer Footer Actions */}
            <div className="p-4 border-t border-white/[0.08] bg-[#17191d] flex items-center justify-between gap-3 shrink-0">
              <a
                href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(
                  `Partnership discussion — ${lead.businessName}`
                )}`}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 hover:border-white/50 text-xs font-mono text-white transition-colors duration-150 cursor-pointer"
              >
                <Send size={13} />
                <span>Compose Email</span>
              </a>

              <button
                type="button"
                onClick={() => onOpenMeetingModal(lead)}
                className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm transition-colors duration-150 cursor-pointer"
              >
                <Sparkles size={14} />
                <span>AI Actions</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
