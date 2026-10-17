'use client';

import {
  ChevronLeft, ChevronRight, Sparkles, Plus,
  Calendar, Clock, AlertCircle, Edit3, Loader2
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

export interface StageConfig {
  key: LeadRecord['stage'];
  label: string;
  dotColor: string;
  badgeBg: string;
}

export const PIPELINE_STAGES: StageConfig[] = [
  { key: 'new', label: 'Discovery', dotColor: '#ffffff', badgeBg: 'rgba(255,255,255,0.1)' },
  { key: 'contacted', label: 'Contacted', dotColor: '#d4d6db', badgeBg: 'rgba(212,214,219,0.1)' },
  { key: 'meeting', label: 'Demo / Meeting', dotColor: '#a3a6af', badgeBg: 'rgba(163,166,175,0.1)' },
  { key: 'proposal', label: 'Proposal', dotColor: '#777b86', badgeBg: 'rgba(119,123,134,0.1)' },
  { key: 'negotiation', label: 'Negotiation', dotColor: '#f2f2f3', badgeBg: 'rgba(242,242,243,0.1)' },
  { key: 'won', label: 'Closed Won', dotColor: '#ffffff', badgeBg: 'rgba(255,255,255,0.15)' },
];

interface KanbanBoardProps {
  leads: LeadRecord[];
  onMoveLead: (lead: LeadRecord, direction: -1 | 1) => Promise<void>;
  movingId: string | null;
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal: (lead: LeadRecord) => void;
  onOpenAddModal: (stage: LeadRecord['stage']) => void;
  stages?: StageConfig[];
}

export function KanbanBoard({
  leads,
  onMoveLead,
  movingId,
  onOpenMeetingModal,
  onOpenEditModal,
  onOpenAddModal,
  stages = PIPELINE_STAGES,
}: KanbanBoardProps) {
  // Group leads by stage
  const groups = stages.reduce((acc, stage) => {
    acc[stage.key] = leads.filter((l) => l.stage === stage.key);
    return acc;
  }, {} as Record<string, LeadRecord[]>);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 pt-1 snap-x scrollbar-thin">
      {stages.map((stage, stageIdx) => {
        const stageLeads = groups[stage.key] || [];
        const stageTotal = stageLeads.reduce((sum, l) => sum + (l.dealValue || 15000), 0);

        return (
          <div
            key={stage.key}
            className="flex flex-col shrink-0 w-80 md:w-84 rounded-[24px] bg-[#121316] border border-white/10 p-3.5 shadow-sm snap-start"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.08] px-1">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0 bg-white"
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
                <span className="text-[11px] font-mono text-[#979799] font-medium">
                  ${(stageTotal / 1000).toFixed(1)}K
                </span>
              </div>
            </div>

            {/* Cards Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[calc(100vh-320px)] pr-1">
              {stageLeads.map((lead) => {
                const idle = lead.idleDays ?? 2;
                const isStale = idle >= 7 && stage.key !== 'won';
                const hasMeeting = Boolean(lead.meetingTime);

                return (
                  <div
                    key={lead.id}
                    className="group relative p-4 rounded-[18px] bg-[#17191d] border border-white/[0.08] hover:border-white/30 transition-all shadow-subtle text-xs text-white"
                  >
                    {/* Top Row: Category, Lead Score & Priority */}
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.06] text-[#979799] truncate max-w-[130px] border border-white/10">
                        {lead.category || 'Local Business'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {lead.priority && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-white/10 text-white border border-white/20"
                          >
                            {lead.priority}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-white text-[#17191c]">
                          {lead.leadScore}
                        </span>
                      </div>
                    </div>

                    {/* Deal / Business Title */}
                    <h4 className="text-sm font-semibold text-white tracking-tight leading-snug line-clamp-1 mb-1 group-hover:text-[#ffffff] transition-colors">
                      {lead.businessName}
                    </h4>

                    {/* Financial Amount & Win Probability */}
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-base font-bold text-white font-mono tracking-tight">
                        ${(lead.dealValue || 15000).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#979799]">
                        <div className="w-12 h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-white"
                            style={{ width: `${lead.probability ?? 50}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-medium text-[#d4d6db]">
                          {lead.probability ?? 50}%
                        </span>
                      </div>
                    </div>

                    {/* Scheduled Meeting Pill (if set) */}
                    {hasMeeting && (
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="w-full mb-2.5 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] text-white hover:border-white/40 flex items-center justify-between gap-1 transition-all cursor-pointer"
                        title="Click to view AI Meeting Briefing"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Calendar size={12} className="text-white shrink-0" />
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
                        <span className="text-[10px] text-white font-mono underline shrink-0">
                          AI Prep &rarr;
                        </span>
                      </button>
                    )}

                    {/* Meta Row: Owner & Days Idle */}
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px] text-[#979799]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-white text-[#17191c] flex items-center justify-center text-[9px] font-bold uppercase">
                          {(lead.assignedTo || 'HW').slice(0, 2)}
                        </div>
                        <span className="truncate max-w-[85px] text-[#d4d6db]">
                          {lead.assignedTo || 'Henry Wilson'}
                        </span>
                      </div>

                      {/* Idle Indicator Pill */}
                      <div
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.04] border border-white/10 text-[#979799]"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isStale ? 'bg-white animate-ping' : 'bg-white/40'
                          }`}
                        />
                        <span>{idle}d idle</span>
                      </div>
                    </div>

                    {/* Action Toolbar */}
                    <div className="flex items-center justify-between gap-1 mt-2.5 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, -1)}
                        disabled={movingId === lead.id || stageIdx === 0}
                        aria-label="Move backward"
                        className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-[#979799] hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-all"
                      >
                        <ChevronLeft size={13} />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenMeetingModal(lead)}
                          className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10px] font-mono border border-white/20 cursor-pointer transition-all"
                        >
                          <Sparkles size={11} />
                          <span>AI Follow-up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEditModal(lead)}
                          aria-label="Edit deal"
                          className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-[#979799] hover:text-white cursor-pointer transition-all"
                        >
                          <Edit3 size={12} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, 1)}
                        disabled={movingId === lead.id || stageIdx === stages.length - 1}
                        aria-label="Move forward"
                        className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-[#979799] hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-all"
                      >
                        {movingId === lead.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <ChevronRight size={13} />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}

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
              className="mt-3 w-full py-2 px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-dashed border-white/15 hover:border-white/40 text-xs font-mono text-[#979799] hover:text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer"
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
