'use client';

import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Plus,
  Calendar,
  Edit3,
  Loader2,
  Check,
  X,
  ExternalLink,
  User,
  Star,
  Globe,
  Tag,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { LeadRecord } from '@/lib/store';
import { calculateLeadScore } from '@/lib/scoring';

export interface StageConfig {
  key: LeadRecord['stage'];
  label: string;
  dotColor: string;
  badgeBg: string;
}

export const PIPELINE_STAGES: StageConfig[] = [
  { key: 'new', label: 'Discovery', dotColor: '#34d399', badgeBg: 'rgba(52,211,153,0.1)' },
  { key: 'contacted', label: 'Contacted', dotColor: '#60a5fa', badgeBg: 'rgba(96,165,250,0.1)' },
  { key: 'engaged', label: 'Engaged', dotColor: '#818cf8', badgeBg: 'rgba(129,140,248,0.1)' },
  { key: 'qualified', label: 'Qualified', dotColor: '#a78bfa', badgeBg: 'rgba(167,139,250,0.1)' },
  { key: 'meeting', label: 'Demo / Meeting', dotColor: '#facc15', badgeBg: 'rgba(250,204,21,0.1)' },
  { key: 'proposal', label: 'Proposal & Quote', dotColor: '#fb923c', badgeBg: 'rgba(251,146,60,0.1)' },
  { key: 'negotiation', label: 'Negotiation', dotColor: '#f472b6', badgeBg: 'rgba(244,114,182,0.1)' },
  { key: 'won', label: 'Closed Won', dotColor: '#22c55e', badgeBg: 'rgba(34,197,94,0.15)' },
  { key: 'lost', label: 'Closed Lost', dotColor: '#ef4444', badgeBg: 'rgba(239,68,68,0.15)' },
];

const SOURCE_COLORS: Record<string, { label: string; color: string }> = {
  crunchbase: { label: 'Crunchbase', color: '#2dd4bf' },
  clutch: { label: 'Clutch.co', color: '#60a5fa' },
  indeed: { label: 'Indeed', color: '#818cf8' },
  google: { label: 'Google Maps', color: '#34d399' },
  google_maps: { label: 'Google Maps', color: '#34d399' },
  yelp: { label: 'Yelp', color: '#f87171' },
  yellowpages: { label: 'YellowPages', color: '#facc15' },
};

interface KanbanBoardProps {
  leads: LeadRecord[];
  onMoveLead: (lead: LeadRecord, direction: -1 | 1) => Promise<void>;
  onSetLeadStage?: (lead: LeadRecord, stage: LeadRecord['stage']) => Promise<void>;
  movingId: string | null;
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal: (lead: LeadRecord) => void;
  onOpenAddModal: (stage: LeadRecord['stage']) => void;
  onSelectCompany?: (lead: LeadRecord) => void;
  stages?: StageConfig[];
}

export function KanbanBoard({
  leads,
  onMoveLead,
  onSetLeadStage,
  movingId,
  onOpenMeetingModal,
  onOpenEditModal,
  onOpenAddModal,
  onSelectCompany,
  stages = PIPELINE_STAGES,
}: KanbanBoardProps) {
  // Group leads by stage
  const groups = stages.reduce((acc, stage) => {
    acc[stage.key] = leads.filter((l) => l.stage === stage.key);
    return acc;
  }, {} as Record<string, LeadRecord[]>);

  return (
    <div className="flex gap-4 overflow-x-auto pb-6 pt-1 snap-x scrollbar-thin">
      {stages.map((stage, stageIdx) => {
        const stageLeads = groups[stage.key] || [];
        const stageTotal = stageLeads.reduce((sum, l) => sum + (l.dealValue || 25000), 0);

        return (
          <div
            key={stage.key}
            className="flex flex-col shrink-0 w-80 md:w-88 rounded-[24px] bg-[#121316] border border-white/10 p-3.5 shadow-sm snap-start"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.08] px-1">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: stage.dotColor }}
                />
                <h3 className="text-xs font-semibold text-white tracking-tight">
                  {stage.label}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono text-[#d4d6db] bg-white/[0.06] border border-white/10">
                  {stageLeads.length}
                </span>
                <span className="text-[11px] font-mono text-[#38bdf8] font-medium">
                  ${(stageTotal / 1000).toFixed(1)}k
                </span>
              </div>
            </div>

            {/* Cards Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[calc(100vh-290px)] pr-1">
              <AnimatePresence mode="popLayout">
                {stageLeads.map((lead) => {
                  const idle = lead.idleDays ?? 2;
                  const isStale = idle >= 7 && stage.key !== 'won' && stage.key !== 'lost';
                  const hasMeeting = Boolean(lead.meetingTime);
                  const sourceBadge =
                    SOURCE_COLORS[lead.source?.toLowerCase()] || {
                      label: lead.source || 'Direct',
                      color: '#94a3b8',
                    };

                  const evaluated = calculateLeadScore(lead);
                  const score = lead.leadScore || evaluated.score;
                  const customFields = (lead.customFields || {}) as Record<string, unknown>;
                  const detectedCms = (customFields.techStack as { cms?: string })?.cms;

                  return (
                    <motion.div
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      key={lead.id}
                      className="group relative p-4 rounded-[18px] bg-[#17191d] border border-white/[0.08] hover:border-white/30 transition-[border-color,background-color] duration-150 shadow-subtle text-xs text-white"
                    >
                    {/* Top Row: Category, Source & Dynamic Lead Score */}
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <div className="flex items-center gap-1.5 shrink-0 overflow-hidden">
                        <span
                          className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase truncate"
                          style={{
                            color: sourceBadge.color,
                            backgroundColor: `${sourceBadge.color}15`,
                            border: `1px solid ${sourceBadge.color}30`,
                          }}
                        >
                          {sourceBadge.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.06] text-[#979799] truncate max-w-[120px] border border-white/10">
                          {lead.category || 'Lead'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {lead.priority && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                              lead.priority === 'urgent'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : lead.priority === 'high'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-white/10 text-white border border-white/20'
                            }`}
                          >
                            {lead.priority}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${evaluated.badgeColor}`}
                          title={`Lead Quality Score: ${score}/100 (${evaluated.tierLabel})`}
                        >
                          {score}
                        </span>
                      </div>
                    </div>

                    {/* Tech Stack & Inbound Intent Badges */}
                    {(detectedCms || lead.tags?.some((t) => ['meeting-ready', 'ooo', 'unsubscribed'].includes(t))) && (
                      <div className="flex flex-wrap items-center gap-1 mb-2">
                        {detectedCms && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-white/[0.06] border border-white/15 text-zinc-300">
                            {detectedCms}
                          </span>
                        )}
                        {lead.tags?.includes('meeting-ready') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold animate-pulse">
                            Meeting Ready
                          </span>
                        )}
                        {lead.tags?.includes('ooo') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
                            OOO
                          </span>
                        )}
                        {lead.tags?.includes('unsubscribed') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold">
                            Opt-Out
                          </span>
                        )}
                      </div>
                    )}

                    {/* Deal / Business Title (Clickable) */}
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4
                        onClick={() => onSelectCompany?.(lead)}
                        className="text-sm font-semibold text-white tracking-tight leading-snug line-clamp-1 cursor-pointer hover:text-[#38bdf8] transition-colors"
                        title={lead.businessName}
                      >
                        {lead.businessName}
                      </h4>
                      {lead.website && (
                        <a
                          href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#94a3b8] hover:text-white transition-colors p-0.5 shrink-0"
                          title="Open company website"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>

                    {/* Contact Person & Job Title */}
                    {lead.contactPerson && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] mb-2">
                        <User size={11} className="text-[#94a3b8] shrink-0" />
                        <span className="truncate">
                          <strong>{lead.contactPerson}</strong>
                          {lead.contactRole ? ` · ${lead.contactRole}` : ''}
                        </span>
                      </div>
                    )}

                    {/* Financial Amount & Win Probability */}
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-base font-bold text-white font-mono tracking-tight">
                        ${(lead.dealValue || 25000).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#979799]">
                        <div className="w-12 h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#34d399]"
                            style={{ width: `${lead.probability ?? 25}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-medium text-[#d4d6db]">
                          {lead.probability ?? 25}%
                        </span>
                      </div>
                    </div>

                    {/* Scheduled Meeting Pill (if set) */}
                    {hasMeeting && (
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="w-full mb-2.5 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] text-white hover:border-white/40 flex items-center justify-between gap-1 transition-colors cursor-pointer"
                        title="Click to view AI Meeting Briefing"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Calendar size={12} className="text-[#facc15] shrink-0" />
                          <span className="truncate">
                            {new Date(lead.meetingTime!).toLocaleString('en-US', {
                              weekday: 'short',
                              month: 'numeric',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                        <span className="text-[10px] text-[#38bdf8] font-mono underline shrink-0">
                          AI Prep &rarr;
                        </span>
                      </button>
                    )}

                    {/* Meta Row: Owner & Stage Selector */}
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px] text-[#979799] gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-5 h-5 rounded-full bg-white text-[#17191c] flex items-center justify-center text-[9px] font-bold uppercase shrink-0">
                          {(lead.assignedTo || 'HW').slice(0, 2)}
                        </div>
                        <span className="truncate max-w-[80px] text-[#d4d6db]">
                          {lead.assignedTo || 'Henry Wilson'}
                        </span>
                      </div>

                      {/* Direct Stage Selector Dropdown */}
                      <select
                        value={lead.stage}
                        onChange={(e) => onSetLeadStage?.(lead, e.target.value as LeadRecord['stage'])}
                        disabled={movingId === lead.id}
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.06] border border-white/15 text-[#f8fafc] focus:outline-none focus:border-white cursor-pointer"
                        title="Directly move to stage"
                      >
                        {stages.map((s) => (
                          <option key={s.key} value={s.key} className="bg-[#17191d] text-white">
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Action Toolbar: Back, AI Prep, Edit, Won, Lost, Forward */}
                    <div className="flex items-center justify-between gap-1 mt-2.5 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, -1)}
                        disabled={movingId === lead.id || stageIdx === 0}
                        aria-label="Move backward"
                        className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-[#979799] hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                        title="Move to previous stage"
                      >
                        <ChevronLeft size={13} />
                      </button>

                      <div className="flex items-center gap-1">
                        {/* Quick Mark Won */}
                        {lead.stage !== 'won' && (
                          <button
                            type="button"
                            onClick={() => onSetLeadStage?.(lead, 'won')}
                            title="Mark as Closed Won"
                            className="p-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/20 hover:border-emerald-500/40 transition-colors cursor-pointer"
                          >
                            <Check size={11} strokeWidth={2.5} />
                          </button>
                        )}

                        {/* Quick Mark Lost */}
                        {lead.stage !== 'lost' && (
                          <button
                            type="button"
                            onClick={() => onSetLeadStage?.(lead, 'lost')}
                            title="Mark as Lost"
                            className="p-1 rounded-full bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/20 hover:border-rose-500/40 transition-colors cursor-pointer"
                          >
                            <X size={11} strokeWidth={2.5} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenMeetingModal(lead)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10px] font-mono border border-white/20 cursor-pointer transition-colors"
                          title="Schedule meeting / AI follow-up"
                        >
                          <Sparkles size={10} />
                          <span>Meet</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenEditModal(lead)}
                          aria-label="Edit deal"
                          className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-[#979799] hover:text-white cursor-pointer transition-colors"
                          title="Edit deal attributes"
                        >
                          <Edit3 size={11} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, 1)}
                        disabled={movingId === lead.id || stageIdx === stages.length - 1}
                        aria-label="Move forward"
                        className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-[#979799] hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                        title="Move to next stage"
                      >
                        {movingId === lead.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <ChevronRight size={13} />
                        )}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

              {stageLeads.length === 0 && (
                <div className="py-8 text-center text-xs text-[#777b86] border border-dashed border-white/10 rounded-[18px]">
                  No deals in this stage
                </div>
              )}
            </div>

            {/* Column Footer: Quick Add Deal */}
            <button
              type="button"
              onClick={() => onOpenAddModal(stage.key)}
              className="mt-3 w-full py-2 px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-dashed border-white/15 hover:border-white/40 text-xs font-mono text-[#979799] hover:text-white flex items-center justify-center gap-1.5 transition-[border-color,background-color,color] duration-150 cursor-pointer"
            >
              <Plus size={13} />
              <span>Add deal</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
