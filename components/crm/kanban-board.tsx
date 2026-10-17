'use client';

import {
  ChevronLeft, ChevronRight, Sparkles, Plus,
  Calendar, Clock, AlertCircle, Edit3, Loader2, Star
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

export interface StageConfig {
  key: LeadRecord['stage'];
  label: string;
  dotColor: string;
  badgeBg: string;
}

export const PIPELINE_STAGES: StageConfig[] = [
  { key: 'new', label: 'Discovery', dotColor: '#36a495', badgeBg: 'rgba(54,164,149,0.15)' },
  { key: 'contacted', label: 'Contacted', dotColor: '#027dea', badgeBg: 'rgba(2,125,234,0.15)' },
  { key: 'meeting', label: 'Demo / Meeting', dotColor: '#e46d4c', badgeBg: 'rgba(228,109,76,0.15)' },
  { key: 'proposal', label: 'Proposal', dotColor: '#f5bb65', badgeBg: 'rgba(245,187,101,0.15)' },
  { key: 'negotiation', label: 'Negotiation', dotColor: '#663af3', badgeBg: 'rgba(102,58,243,0.2)' },
  { key: 'won', label: 'Closed Won', dotColor: '#66e0b1', badgeBg: 'rgba(102,224,177,0.15)' },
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
            className="flex flex-col shrink-0 w-80 md:w-84 rounded-2xl bg-[#090a0e]/90 border border-[#2a2833]/80 p-3 shadow-sm snap-start"
          >
            {/* Column Header (Dealflow style) */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#2a2833]/60 px-1">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: stage.dotColor }}
                />
                <h3 className="text-xs font-bold text-white tracking-tight">
                  {stage.label}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono text-[#d1cbd9] bg-white/5 border border-[#2a2833]">
                  {stageLeads.length}
                </span>
                <span className="text-[11px] font-mono text-[#9593a6] font-semibold">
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
                    className="group relative p-3.5 rounded-xl bg-[#12131b]/90 border border-[#2a2833] hover:border-[#663af3]/50 transition-all shadow-subtle hover:shadow-[0_4px_20px_rgba(0,0,0,0.5)] text-xs text-white"
                  >
                    {/* Top Row: Category, Lead Score & Priority */}
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/5 text-[#d1cbd9] truncate max-w-[130px] border border-[#2a2833]">
                        {lead.category || 'Local Business'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {lead.priority && (
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                              lead.priority === 'urgent'
                                ? 'bg-[#ff7e8d]/20 text-[#ff7e8d]'
                                : lead.priority === 'high'
                                ? 'bg-[#f5bb65]/20 text-[#f5bb65]'
                                : 'bg-white/5 text-[#9593a6]'
                            }`}
                          >
                            {lead.priority}
                          </span>
                        )}
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-[#663af3]/20 text-[#d4b8e5]">
                          {lead.leadScore}
                        </span>
                      </div>
                    </div>

                    {/* Deal / Business Title */}
                    <h4 className="text-sm font-semibold text-white tracking-tight leading-snug line-clamp-1 mb-1 group-hover:text-[#ffe7ff] transition-colors">
                      {lead.businessName}
                    </h4>

                    {/* Financial Amount & Win Probability */}
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-base font-bold text-white font-mono tracking-tight">
                        ${(lead.dealValue || 15000).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9593a6]">
                        <div className="w-12 h-1.5 rounded-full bg-[#1d1e24] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#663af3] to-[#66e0b1]"
                            style={{ width: `${lead.probability ?? 50}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-medium text-[#d1cbd9]">
                          {lead.probability ?? 50}%
                        </span>
                      </div>
                    </div>

                    {/* Scheduled Meeting Pill (if set) */}
                    {hasMeeting && (
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="w-full mb-2 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#663af3]/20 to-[#ffe7ff]/10 border border-[#663af3]/30 text-[11px] text-[#ffe7ff] hover:border-[#663af3] flex items-center justify-between gap-1 transition-all cursor-pointer"
                        title="Click to view AI Meeting Briefing or send reminder"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Calendar size={12} className="text-[#d4b8e5] shrink-0" />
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
                        <span className="text-[10px] text-[#66e0b1] font-semibold shrink-0">
                          AI Prep &rarr;
                        </span>
                      </button>
                    )}

                    {/* Meta Row: Owner & Days Idle */}
                    <div className="flex items-center justify-between pt-2 border-t border-[#2a2833]/60 text-[11px] text-[#9593a6]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-[#663af3]/30 border border-[#663af3]/50 flex items-center justify-center text-[9px] font-bold text-white uppercase">
                          {(lead.assignedTo || 'HW').slice(0, 2)}
                        </div>
                        <span className="truncate max-w-[85px] text-[#d1cbd9]">
                          {lead.assignedTo || 'Henry Wilson'}
                        </span>
                      </div>

                      {/* Idle Indicator Pill */}
                      <div
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          isStale
                            ? 'bg-[#ff7e8d]/15 text-[#ff7e8d] border border-[#ff7e8d]/30 font-semibold'
                            : idle >= 4
                            ? 'bg-[#f5bb65]/10 text-[#f5bb65]'
                            : 'text-[#9593a6]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isStale ? 'bg-[#ff7e8d] animate-ping' : idle >= 4 ? 'bg-[#f5bb65]' : 'bg-[#66e0b1]'
                          }`}
                        />
                        <span>{idle}d idle</span>
                      </div>
                    </div>

                    {/* Action Toolbar */}
                    <div className="flex items-center justify-between gap-1 mt-2.5 pt-2 border-t border-[#2a2833]/40">
                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, -1)}
                        disabled={movingId === lead.id || stageIdx === 0}
                        aria-label="Move backward"
                        className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-all"
                      >
                        <ChevronLeft size={13} />
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenMeetingModal(lead)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#663af3]/20 hover:bg-[#663af3]/40 text-[#d4b8e5] text-[10px] font-medium border border-[#663af3]/30 cursor-pointer transition-all"
                        >
                          <Sparkles size={11} />
                          <span>AI Follow-up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEditModal(lead)}
                          aria-label="Edit deal"
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white cursor-pointer transition-all"
                        >
                          <Edit3 size={12} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onMoveLead(lead, 1)}
                        disabled={movingId === lead.id || stageIdx === stages.length - 1}
                        aria-label="Move forward"
                        className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-all"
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
                <div className="py-8 text-center text-xs text-[#9593a6] border border-dashed border-[#2a2833]/60 rounded-xl">
                  No deals in this stage
                </div>
              )}
            </div>

            {/* Column Footer: Quick Add Deal */}
            <button
              type="button"
              onClick={() => onOpenAddModal(stage.key)}
              className="mt-3 w-full py-2 px-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-dashed border-[#2a2833] hover:border-[#663af3]/50 text-xs font-medium text-[#9593a6] hover:text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer"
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
