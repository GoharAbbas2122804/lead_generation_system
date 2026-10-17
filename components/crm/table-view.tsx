'use client';

import { useState } from 'react';
import {
  ChevronDown, ChevronRight, Sparkles, Calendar,
  Edit3, CheckSquare, Square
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
    <div className="w-full rounded-[24px] bg-[#121316] border border-white/10 overflow-hidden text-xs shadow-sm font-mono">
      {/* Table Header */}
      <div className="grid grid-cols-12 gap-2 px-5 py-3.5 bg-[#17191d] border-b border-white/[0.08] text-[11px] font-medium text-[#979799] uppercase tracking-wider">
        <div className="col-span-4 flex items-center gap-2">
          <span>Company & Deal</span>
        </div>
        <div className="col-span-2">Stage & Track</div>
        <div className="col-span-2">Owner</div>
        <div className="col-span-2">Win Probability</div>
        <div className="col-span-1 text-center">Idle Age</div>
        <div className="col-span-1 text-right">Value</div>
      </div>

      {/* Stage Groups */}
      <div className="divide-y divide-white/[0.06]">
        {stages.map((stage) => {
          const stageLeads = leads.filter((l) => l.stage === stage.key);
          const stageTotal = stageLeads.reduce((acc, l) => acc + (l.dealValue || 15000), 0);
          const isCollapsed = collapsedStages[stage.key];

          return (
            <div key={stage.key} className="bg-transparent">
              {/* Collapsible Group Header */}
              <div
                onClick={() => toggleCollapse(stage.key)}
                className="flex items-center justify-between px-5 py-3 bg-[#17191d]/60 hover:bg-[#17191d] cursor-pointer transition-colors border-b border-white/[0.04] select-none"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectAllInStage(stageLeads);
                    }}
                    className="text-[#979799] hover:text-white"
                  >
                    {stageLeads.length > 0 && stageLeads.every((l) => selectedIds.has(l.id)) ? (
                      <CheckSquare size={13} className="text-white" />
                    ) : (
                      <Square size={13} />
                    )}
                  </button>

                  <span className="text-[#979799]">
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  </span>

                  <span
                    className="w-2 h-2 rounded-full bg-white"
                  />
                  <span className="font-semibold text-white tracking-tight">
                    {stage.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] text-[#979799] bg-white/[0.06] border border-white/10">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="font-mono font-bold text-white text-xs">
                  ${(stageTotal / 1000).toFixed(1)}K
                </div>
              </div>

              {/* Group Rows */}
              {!isCollapsed && (
                <div className="divide-y divide-white/[0.04]">
                  {stageLeads.map((lead) => {
                    const isSelected = selectedIds.has(lead.id);
                    const idle = lead.idleDays ?? 2;
                    const isStale = idle >= 7 && stage.key !== 'won';

                    return (
                      <div
                        key={lead.id}
                        className={`grid grid-cols-12 gap-2 items-center px-5 py-3 hover:bg-white/[0.03] transition-colors ${
                          isSelected ? 'bg-white/[0.06]' : ''
                        }`}
                      >
                        {/* Col 1: Name & Company (4 cols) */}
                        <div className="col-span-4 flex items-center gap-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleSelect(lead.id)}
                            className="text-[#979799] hover:text-white"
                          >
                            {isSelected ? (
                              <CheckSquare size={13} className="text-white" />
                            ) : (
                              <Square size={13} />
                            )}
                          </button>

                          <div className="w-7 h-7 rounded-full bg-white text-[#17191c] flex items-center justify-center text-xs font-bold shrink-0">
                            {lead.businessName.slice(0, 1)}
                          </div>

                          <div className="truncate">
                            <div className="font-semibold text-white truncate flex items-center gap-1.5 font-sans">
                              <span>{lead.businessName}</span>
                              {lead.priority === 'urgent' && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-white text-[#17191c] uppercase">
                                  Urgent
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#979799] truncate">
                              {lead.city || 'Remote'} · {lead.category}
                            </div>
                          </div>
                        </div>

                        {/* Col 2: Stage & Industry (2 cols) */}
                        <div className="col-span-2 space-y-1">
                          <span
                            className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-white/10 text-white border border-white/20"
                          >
                            {stage.label}
                          </span>
                          <div className="text-[10px] text-[#979799] truncate">
                            {lead.pipelineType === 'software'
                              ? 'Dev Studio'
                              : lead.pipelineType === 'consulting'
                              ? 'Consulting'
                              : 'Sales'}
                          </div>
                        </div>

                        {/* Col 3: Owner (2 cols) */}
                        <div className="col-span-2 flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-white text-[#17191c] flex items-center justify-center text-[9px] font-bold uppercase shrink-0">
                            {(lead.assignedTo || 'HW').slice(0, 2)}
                          </div>
                          <span className="text-[#d4d6db] truncate">
                            {lead.assignedTo || 'Henry Wilson'}
                          </span>
                        </div>

                        {/* Col 4: Probability & Meeting (2 cols) */}
                        <div className="col-span-2 space-y-1">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-white"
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
                              className="text-[10px] text-white underline hover:text-[#d4d6db] flex items-center gap-1 cursor-pointer truncate"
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
                            <span className="text-[10px] text-[#777b86]">No meeting set</span>
                          )}
                        </div>

                        {/* Col 5: Idle Age (1 col) */}
                        <div className="col-span-1 text-center">
                          <span
                            className="inline-block px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/[0.04] border border-white/10 text-white"
                          >
                            {idle}d
                          </span>
                        </div>

                        {/* Col 6: Value & Action (1 col) */}
                        <div className="col-span-1 text-right flex items-center justify-end gap-1.5">
                          <span className="font-mono font-bold text-white">
                            ${((lead.dealValue || 15000) / 1000).toFixed(0)}k
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenMeetingModal(lead)}
                            className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                            title="AI Meeting Briefing & Follow-up"
                          >
                            <Sparkles size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(lead)}
                            className="p-1 rounded-full bg-white/5 hover:bg-white/15 text-[#979799] hover:text-white transition-all cursor-pointer"
                            title="Edit Deal"
                          >
                            <Edit3 size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {stageLeads.length === 0 && (
                    <div className="py-3 px-5 text-xs text-[#777b86] italic">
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
