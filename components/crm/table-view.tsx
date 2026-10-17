'use client';

import { useState } from 'react';
import {
  ChevronDown, ChevronRight, Sparkles, Calendar, Clock,
  Edit3, ArrowUpDown, CheckSquare, Square, Building2
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import { PIPELINE_STAGES, type StageConfig } from './kanban-board';

interface TableViewProps {
  leads: LeadRecord[];
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal: (lead: LeadRecord) => void;
  stages?: StageConfig[];
}

export function TableView({
  leads,
  onOpenMeetingModal,
  onOpenEditModal,
  stages = PIPELINE_STAGES,
}: TableViewProps) {
  // Collapsed stage states
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleCollapse = (stageKey: string) => {
    setCollapsedStages((prev) => ({ ...prev, [stageKey]: !prev[stageKey] }));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllInStage = (stageLeads: LeadRecord[]) => {
    const allSelected = stageLeads.every((l) => selectedIds.has(l.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      stageLeads.forEach((l) => {
        if (allSelected) next.delete(l.id);
        else next.add(l.id);
      });
      return next;
    });
  };

  return (
    <div className="w-full rounded-2xl bg-[#090a0e]/90 border border-[#2a2833] overflow-hidden text-xs shadow-xl">
      {/* Table Header */}
      <div className="grid grid-cols-12 gap-2 px-4 py-3 bg-[#111218] border-b border-[#2a2833] text-[11px] font-semibold text-[#9593a6] uppercase tracking-wider font-mono">
        <div className="col-span-4 flex items-center gap-2">
          <span>Deal & Company</span>
        </div>
        <div className="col-span-2">Stage & Industry</div>
        <div className="col-span-2">Owner</div>
        <div className="col-span-2">Win Probability</div>
        <div className="col-span-1 text-center">Idle Age</div>
        <div className="col-span-1 text-right">Value</div>
      </div>

      {/* Stage Groups (Meya Studio linear style) */}
      <div className="divide-y divide-[#2a2833]/60">
        {stages.map((stage) => {
          const stageLeads = leads.filter((l) => l.stage === stage.key);
          const stageTotal = stageLeads.reduce((acc, l) => acc + (l.dealValue || 15000), 0);
          const isCollapsed = collapsedStages[stage.key];

          return (
            <div key={stage.key} className="bg-transparent">
              {/* Collapsible Group Header */}
              <div
                onClick={() => toggleCollapse(stage.key)}
                className="flex items-center justify-between px-4 py-2.5 bg-[#0f1016]/90 hover:bg-[#151620] cursor-pointer transition-colors border-b border-[#2a2833]/40 select-none"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectAllInStage(stageLeads);
                    }}
                    className="text-[#9593a6] hover:text-white"
                  >
                    {stageLeads.length > 0 && stageLeads.every((l) => selectedIds.has(l.id)) ? (
                      <CheckSquare size={13} className="text-[#663af3]" />
                    ) : (
                      <Square size={13} />
                    )}
                  </button>

                  <span className="text-[#9593a6]">
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  </span>

                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: stage.dotColor }}
                  />
                  <span className="font-bold text-white tracking-tight">
                    {stage.label}
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono text-[#9593a6] bg-white/5 border border-[#2a2833]">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="font-mono font-bold text-white text-xs">
                  ${(stageTotal / 1000).toFixed(1)}K
                </div>
              </div>

              {/* Group Rows */}
              {!isCollapsed && (
                <div className="divide-y divide-[#2a2833]/40">
                  {stageLeads.map((lead) => {
                    const isSelected = selectedIds.has(lead.id);
                    const idle = lead.idleDays ?? 2;
                    const isStale = idle >= 7 && stage.key !== 'won';

                    return (
                      <div
                        key={lead.id}
                        className={`grid grid-cols-12 gap-2 items-center px-4 py-3 hover:bg-[#14151f]/80 transition-colors ${
                          isSelected ? 'bg-[#663af3]/10' : ''
                        }`}
                      >
                        {/* Col 1: Name & Company (4 cols) */}
                        <div className="col-span-4 flex items-center gap-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleSelect(lead.id)}
                            className="text-[#9593a6] hover:text-white"
                          >
                            {isSelected ? (
                              <CheckSquare size={13} className="text-[#663af3]" />
                            ) : (
                              <Square size={13} />
                            )}
                          </button>

                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#663af3]/30 to-[#ffe7ff]/10 border border-[#2a2833] flex items-center justify-center text-xs font-bold text-white shrink-0">
                            {lead.businessName.slice(0, 1)}
                          </div>

                          <div className="truncate">
                            <div className="font-semibold text-white truncate flex items-center gap-1.5">
                              <span>{lead.businessName}</span>
                              {lead.priority === 'urgent' && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#ff7e8d]/20 text-[#ff7e8d] uppercase">
                                  Urgent
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9593a6] truncate">
                              {lead.city || 'Remote'} · {lead.category}
                            </div>
                          </div>
                        </div>

                        {/* Col 2: Stage & Industry (2 cols) */}
                        <div className="col-span-2 space-y-1">
                          <span
                            className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase"
                            style={{ backgroundColor: stage.badgeBg, color: stage.dotColor }}
                          >
                            {stage.label}
                          </span>
                          <div className="text-[10px] text-[#9593a6] truncate">
                            {lead.pipelineType === 'software'
                              ? '💻 Dev Studio'
                              : lead.pipelineType === 'consulting'
                              ? '🚀 Consulting'
                              : '💼 Sales'}
                          </div>
                        </div>

                        {/* Col 3: Owner (2 cols) */}
                        <div className="col-span-2 flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-[#663af3]/20 border border-[#663af3]/40 flex items-center justify-center text-[9px] font-bold text-white uppercase shrink-0">
                            {(lead.assignedTo || 'HW').slice(0, 2)}
                          </div>
                          <span className="text-[#d1cbd9] truncate">
                            {lead.assignedTo || 'Henry Wilson'}
                          </span>
                        </div>

                        {/* Col 4: Probability & Meeting (2 cols) */}
                        <div className="col-span-2 space-y-1">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-[#1d1e24] overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#663af3] to-[#66e0b1]"
                                style={{ width: `${lead.probability ?? 50}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] text-white">
                              {lead.probability ?? 50}%
                            </span>
                          </div>
                          {lead.meetingTime ? (
                            <button
                              type="button"
                              onClick={() => onOpenMeetingModal(lead)}
                              className="text-[10px] text-[#d4b8e5] hover:text-white flex items-center gap-1 cursor-pointer truncate"
                            >
                              <Calendar size={10} />
                              <span className="truncate">
                                {new Date(lead.meetingTime).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#9593a6]">No meeting set</span>
                          )}
                        </div>

                        {/* Col 5: Idle Age (1 col) */}
                        <div className="col-span-1 text-center">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono ${
                              isStale
                                ? 'bg-[#ff7e8d]/20 text-[#ff7e8d] font-bold'
                                : idle >= 4
                                ? 'bg-[#f5bb65]/20 text-[#f5bb65]'
                                : 'text-[#9593a6]'
                            }`}
                          >
                            {idle}d
                          </span>
                        </div>

                        {/* Col 6: Value & Action (1 col) */}
                        <div className="col-span-1 text-right flex items-center justify-end gap-2">
                          <span className="font-mono font-bold text-white">
                            ${((lead.dealValue || 15000) / 1000).toFixed(0)}k
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenMeetingModal(lead)}
                            className="p-1 rounded bg-[#663af3]/20 hover:bg-[#663af3]/40 text-[#d4b8e5] transition-all cursor-pointer"
                            title="AI Meeting Briefing & Follow-up"
                          >
                            <Sparkles size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(lead)}
                            className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white transition-all cursor-pointer"
                            title="Edit Deal"
                          >
                            <Edit3 size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {stageLeads.length === 0 && (
                    <div className="py-3 px-4 text-xs text-[#9593a6] italic">
                      No records in {stage.label}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
