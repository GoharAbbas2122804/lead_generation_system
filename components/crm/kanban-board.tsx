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
  { key: 'new', label: 'Discovery', dotColor: '#059669', badgeBg: 'rgba(5,150,105,0.1)' },
  { key: 'contacted', label: 'Contacted', dotColor: '#2563eb', badgeBg: 'rgba(37,99,235,0.1)' },
  { key: 'engaged', label: 'Engaged', dotColor: '#4f46e5', badgeBg: 'rgba(79,70,229,0.1)' },
  { key: 'qualified', label: 'Qualified', dotColor: '#7c3aed', badgeBg: 'rgba(124,58,237,0.1)' },
  { key: 'meeting', label: 'Demo / meeting', dotColor: '#ca8a04', badgeBg: 'rgba(202,138,4,0.1)' },
  { key: 'proposal', label: 'Proposal & quote', dotColor: '#ea580c', badgeBg: 'rgba(234,88,12,0.1)' },
  { key: 'negotiation', label: 'Negotiation', dotColor: '#db2777', badgeBg: 'rgba(219,39,119,0.1)' },
  { key: 'won', label: 'Closed won', dotColor: '#16a34a', badgeBg: 'rgba(22,163,74,0.12)' },
  { key: 'lost', label: 'Closed lost', dotColor: '#dc2626', badgeBg: 'rgba(220,38,38,0.12)' },
];

const SOURCE_COLORS: Record<string, { label: string; color: string }> = {
  crunchbase: { label: 'Crunchbase', color: '#0f766e' },
  clutch: { label: 'Clutch.co', color: '#1d4ed8' },
  indeed: { label: 'Indeed', color: '#4338ca' },
  google: { label: 'Google Maps', color: '#047857' },
  google_maps: { label: 'Google Maps', color: '#047857' },
  yelp: { label: 'Yelp', color: '#b91c1c' },
  yellowpages: { label: 'YellowPages', color: '#a16207' },
};

const SCORE_TIER_STYLES: Record<string, { className: string; label: string }> = {
  hot: {
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    label: 'Tier 1: High fit',
  },
  warm: {
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    label: 'Tier 2: Qualified',
  },
  developing: {
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    label: 'Tier 3: Developing',
  },
  cold: {
    className: 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]',
    label: 'Cold / incomplete',
  },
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
            className="flex flex-col shrink-0 w-80 md:w-88 rounded-[24px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] p-3.5 shadow-sm snap-start"
          >
            {/* Column header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--surface-hairline)] px-1">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: stage.dotColor }}
                />
                <h3 className="text-xs font-semibold text-[var(--ink-primary)] tracking-tight">
                  {stage.label}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono text-[var(--ink-secondary)] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)]">
                  {stageLeads.length}
                </span>
                <span className="text-[11px] font-mono text-[var(--ink-primary)] font-medium">
                  ${(stageTotal / 1000).toFixed(1)}k
                </span>
              </div>
            </div>

            {/* Cards stream */}
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[calc(100vh-290px)] pr-1">
              <AnimatePresence mode="popLayout">
                {stageLeads.map((lead) => {
                  const idle = lead.idleDays ?? 2;
                  const isStale = idle >= 7 && stage.key !== 'won' && stage.key !== 'lost';
                  const hasMeeting = Boolean(lead.meetingTime);
                  const sourceBadge =
                    SOURCE_COLORS[lead.source?.toLowerCase()] || {
                      label: lead.source || 'Direct',
                      color: '#5c5852',
                    };

                  const evaluated = calculateLeadScore(lead);
                  const score = lead.leadScore || evaluated.score;
                  const tierStyle = SCORE_TIER_STYLES[evaluated.tier] || SCORE_TIER_STYLES.cold;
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
                      className="group relative p-4 rounded-[18px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/25 transition-[border-color,background-color] duration-150 shadow-subtle text-xs text-[var(--ink-primary)]"
                    >
                    {/* Top row: category, source, and lead score */}
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <div className="flex items-center gap-1.5 shrink-0 overflow-hidden">
                        <span
                          className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase truncate"
                          style={{
                            color: sourceBadge.color,
                            backgroundColor: `${sourceBadge.color}12`,
                            border: `1px solid ${sourceBadge.color}30`,
                          }}
                        >
                          {sourceBadge.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] truncate max-w-[120px] border border-[var(--surface-hairline)]">
                          {lead.category || 'Lead'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {lead.priority && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                              lead.priority === 'urgent'
                                ? 'bg-red-50 text-[var(--signal-crimson)] border border-red-200'
                                : lead.priority === 'high'
                                ? 'bg-amber-50 text-[var(--signal-amber)] border border-amber-200'
                                : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]'
                            }`}
                          >
                            {lead.priority}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${tierStyle.className}`}
                          title={`Lead score: ${score}/100 (${tierStyle.label})`}
                        >
                          {score}
                        </span>
                      </div>
                    </div>

                    {/* Tech stack and inbound intent badges */}
                    {(detectedCms || lead.tags?.some((t) => ['meeting-ready', 'ooo', 'unsubscribed'].includes(t))) && (
                      <div className="flex flex-wrap items-center gap-1 mb-2">
                        {detectedCms && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)]">
                            {detectedCms}
                          </span>
                        )}
                        {lead.tags?.includes('meeting-ready') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold animate-pulse">
                            Meeting ready
                          </span>
                        )}
                        {lead.tags?.includes('ooo') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                            OOO
                          </span>
                        )}
                        {lead.tags?.includes('unsubscribed') && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-red-50 border border-red-200 text-[var(--signal-crimson)] font-semibold">
                            Opt-out
                          </span>
                        )}
                      </div>
                    )}

                    {/* Deal / business title (clickable) */}
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4
                        onClick={() => onSelectCompany?.(lead)}
                        className="text-sm font-semibold text-[var(--ink-primary)] tracking-tight leading-snug line-clamp-1 cursor-pointer hover:text-[var(--signal-emerald)] transition-colors"
                        title={lead.businessName}
                      >
                        {lead.businessName}
                      </h4>
                      {lead.website && (
                        <a
                          href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] transition-colors p-0.5 shrink-0"
                          title="Open company website"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>

                    {/* Contact person and job title */}
                    {lead.contactPerson && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)] mb-2">
                        <User size={11} className="text-[var(--ink-tertiary)] shrink-0" />
                        <span className="truncate">
                          <strong>{lead.contactPerson}</strong>
                          {lead.contactRole ? ` · ${lead.contactRole}` : ''}
                        </span>
                      </div>
                    )}

                    {/* Financial amount and win probability */}
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-base font-bold text-[var(--ink-primary)] font-mono tracking-tight">
                        ${(lead.dealValue || 25000).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-tertiary)]">
                        <div className="w-12 h-1 rounded-full bg-[var(--surface-obsidian)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--signal-emerald)]"
                            style={{ width: `${lead.probability ?? 25}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-medium text-[var(--ink-secondary)]">
                          {lead.probability ?? 25}%
                        </span>
                      </div>
                    </div>

                    {/* Scheduled meeting pill (if set) */}
                    {hasMeeting && (
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="w-full mb-2.5 px-3 py-1.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[11px] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/25 flex items-center justify-between gap-1 transition-colors cursor-pointer"
                        title="View meeting briefing"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Calendar size={12} className="text-[var(--signal-amber)] shrink-0" />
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
                        <span className="text-[10px] text-[var(--signal-emerald)] font-mono underline shrink-0">
                          Prep &rarr;
                        </span>
                      </button>
                    )}

                    {/* Meta row: owner and stage selector */}
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--surface-hairline)] text-[11px] text-[var(--ink-tertiary)] gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-5 h-5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center text-[9px] font-bold uppercase shrink-0">
                          {(lead.assignedTo || 'HW').slice(0, 2)}
                        </div>
                        <span className="truncate max-w-[80px] text-[var(--ink-secondary)]">
                          {lead.assignedTo || 'Henry Wilson'}
                        </span>
                      </div>

                      {/* Direct stage selector dropdown */}
                      <select
                        value={lead.stage}
                        onChange={(e) => onSetLeadStage?.(lead, e.target.value as LeadRecord['stage'])}
                        disabled={movingId === lead.id}
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--signal-emerald)] cursor-pointer"
                        title="Move to stage"
                      >
                        {stages.map((s) => (
                          <option key={s.key} value={s.key} className="bg-[var(--surface-carbon)] text-[var(--ink-primary)]">
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Action toolbar: back, meet, edit, won, lost, forward */}
                    <div className="flex items-center justify-between gap-1 mt-2.5 pt-2 border-t border-[var(--surface-hairline)]">
                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, -1)}
                        disabled={movingId === lead.id || stageIdx === 0}
                        aria-label="Move backward"
                        className="p-1 rounded-full bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
                        title="Move to previous stage"
                      >
                        <ChevronLeft size={13} />
                      </button>

                      <div className="flex items-center gap-1">
                        {/* Quick mark won */}
                        {lead.stage !== 'won' && (
                          <button
                            type="button"
                            onClick={() => onSetLeadStage?.(lead, 'won')}
                            title="Mark as closed won"
                            className="p-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 hover:border-emerald-300 transition-colors cursor-pointer"
                          >
                            <Check size={11} strokeWidth={2.5} />
                          </button>
                        )}

                        {/* Quick mark lost */}
                        {lead.stage !== 'lost' && (
                          <button
                            type="button"
                            onClick={() => onSetLeadStage?.(lead, 'lost')}
                            title="Mark as closed lost"
                            className="p-1 rounded-full bg-red-50 hover:bg-red-100 text-[var(--signal-crimson)] border border-red-200 hover:border-red-300 transition-colors cursor-pointer"
                          >
                            <X size={11} strokeWidth={2.5} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenMeetingModal(lead)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-[10px] font-mono border border-transparent cursor-pointer transition-opacity"
                          title="Schedule meeting or follow-up"
                        >
                          <Sparkles size={10} />
                          <span>Meet</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenEditModal(lead)}
                          aria-label="Edit deal"
                          className="p-1 rounded-full bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer transition-colors"
                          title="Edit deal"
                        >
                          <Edit3 size={11} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, 1)}
                        disabled={movingId === lead.id || stageIdx === stages.length - 1}
                        aria-label="Move forward"
                        className="p-1 rounded-full bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors"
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
                <div className="py-8 text-center text-xs text-[var(--ink-tertiary)] border border-dashed border-[var(--surface-hairline)] rounded-[18px]">
                  No deals in this stage
                </div>
              )}
            </div>

            {/* Column footer: quick add deal */}
            <button
              type="button"
              onClick={() => onOpenAddModal(stage.key)}
              className="mt-3 w-full py-2 px-3 rounded-full bg-[var(--surface-carbon)] hover:bg-[var(--surface-void)] border border-dashed border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center justify-center gap-1.5 transition-[border-color,background-color,color] duration-150 cursor-pointer"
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
