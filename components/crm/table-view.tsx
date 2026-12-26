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
    <div className="w-full rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] overflow-hidden text-xs shadow-sm font-mono">
      {/* Table Header */}
      <div className="grid grid-cols-12 gap-2 px-5 py-3.5 bg-[var(--surface-obsidian)] border-b border-[var(--surface-hairline)] text-[11px] font-medium text-[var(--ink-secondary)] uppercase tracking-wider">
        <div className="col-span-4 flex items-center gap-2">
          <span>Company &amp; deal</span>
        </div>
        <div className="col-span-2">Stage &amp; track</div>
        <div className="col-span-2">Owner</div>
        <div className="col-span-2">Win probability</div>
        <div className="col-span-1 text-center">Idle age</div>
        <div className="col-span-1 text-right">Value</div>
      </div>

      {/* Stage Groups */}
      <div className="divide-y divide-[var(--surface-hairline)]">
        {stages.map((stage) => {
          const stageLeads = leads.filter((l) => l.stage === stage.key);
          const stageTotal = stageLeads.reduce((acc, l) => acc + (l.dealValue || 15000), 0);
          const isCollapsed = collapsedStages[stage.key];

          return (
            <div key={stage.key} className="bg-transparent">
              {/* Collapsible Group Header */}
              <div
                onClick={() => toggleCollapse(stage.key)}
                className="flex items-center justify-between px-5 py-3 bg-[var(--surface-void)] hover:bg-[var(--surface-obsidian)] cursor-pointer transition-colors border-b border-[var(--surface-hairline)] select-none"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectAllInStage(stageLeads);
                    }}
                    className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]"
                  >
                    {stageLeads.length > 0 && stageLeads.every((l) => selectedIds.has(l.id)) ? (
                      <CheckSquare size={13} className="text-[var(--signal-emerald)]" />
                    ) : (
                      <Square size={13} />
                    )}
                  </button>

                  <span className="text-[var(--ink-tertiary)]">
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  </span>

                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: stage.dotColor }}
                  />
                  <span className="font-semibold text-[var(--ink-primary)] tracking-tight">
                    {stage.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] text-[var(--ink-secondary)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)]">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="font-mono font-bold text-[var(--ink-primary)] text-xs">
                  ${(stageTotal / 1000).toFixed(1)}K
                </div>
              </div>

              {/* Group Rows */}
              {!isCollapsed && (
                <div className="divide-y divide-[var(--surface-hairline)]">
                  {stageLeads.map((lead) => {
                    const isSelected = selectedIds.has(lead.id);
                    const idle = lead.idleDays ?? 2;
                    const isStale = idle >= 7 && stage.key !== 'won';

                    return (
                      <div
                        key={lead.id}
                        className={`grid grid-cols-12 gap-2 items-center px-5 py-3 hover:bg-[var(--surface-void)] transition-colors ${
                          isSelected ? 'bg-[var(--surface-obsidian)]' : ''
                        }`}
                      >
                        {/* Col 1: Name & Company (4 cols) */}
                        <div className="col-span-4 flex items-center gap-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleSelect(lead.id)}
                            className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]"
                          >
                            {isSelected ? (
                              <CheckSquare size={13} className="text-[var(--signal-emerald)]" />
                            ) : (
                              <Square size={13} />
                            )}
                          </button>

                          <div className="w-7 h-7 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center text-xs font-bold shrink-0">
                            {lead.businessName.slice(0, 1)}
                          </div>

                          <div className="truncate">
                            <div className="font-semibold text-[var(--ink-primary)] truncate flex items-center gap-1.5 font-sans">
                              <span>{lead.businessName}</span>
                              {lead.priority === 'urgent' && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-red-50 text-[var(--signal-crimson)] border border-red-200 uppercase">
                                  Urgent
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--ink-tertiary)] truncate">
                              {lead.city || 'Remote'} · {lead.category}
                            </div>
                          </div>
                        </div>

                        {/* Col 2: Stage & Industry (2 cols) */}
                        <div className="col-span-2 space-y-1">
                          <span
                            className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)]"
                          >
                            {stage.label}
                          </span>
                          <div className="text-[10px] text-[var(--ink-tertiary)] truncate">
                            {lead.pipelineType === 'software'
                              ? 'Dev studio'
                              : lead.pipelineType === 'consulting'
                              ? 'Consulting'
                              : 'Sales'}
                          </div>
                        </div>

                        {/* Col 3: Owner (2 cols) */}
                        <div className="col-span-2 flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center text-[9px] font-bold uppercase shrink-0">
                            {(lead.assignedTo || 'HW').slice(0, 2)}
                          </div>
                          <span className="text-[var(--ink-secondary)] truncate">
                            {lead.assignedTo || 'Henry Wilson'}
                          </span>
                        </div>

                        {/* Col 4: Probability & Meeting (2 cols) */}
                        <div className="col-span-2 space-y-1">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1 rounded-full bg-[var(--surface-obsidian)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--signal-emerald)]"
                                style={{ width: `${lead.probability ?? 50}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] text-[var(--ink-primary)]">
                              {lead.probability ?? 50}%
                            </span>
                          </div>
                          {lead.meetingTime ? (
                            <button
                              type="button"
                              onClick={() => onOpenMeetingModal(lead)}
                              className="text-[10px] text-[var(--signal-emerald)] underline hover:opacity-80 flex items-center gap-1 cursor-pointer truncate"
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
                            <span className="text-[10px] text-[var(--ink-tertiary)]">No meeting set</span>
                          )}
                        </div>

                        {/* Col 5: Idle Age (1 col) */}
                        <div className="col-span-1 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                              isStale
                                ? 'bg-amber-50 border-amber-200 text-[var(--signal-amber)]'
                                : 'bg-[var(--surface-obsidian)] border-[var(--surface-hairline)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {idle}d
                          </span>
                        </div>

                        {/* Col 6: Value & Action (1 col) */}
                        <div className="col-span-1 text-right flex items-center justify-end gap-1.5">
                          <span className="font-mono font-bold text-[var(--ink-primary)]">
                            ${((lead.dealValue || 15000) / 1000).toFixed(0)}k
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenMeetingModal(lead)}
                            className="p-1 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] transition-all cursor-pointer"
                            title="Meeting briefing and follow-up"
                          >
                            <Sparkles size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(lead)}
                            className="p-1 rounded-full bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-all cursor-pointer"
                            title="Edit deal"
                          >
                            <Edit3 size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {stageLeads.length === 0 && (
                    <div className="py-3 px-5 text-xs text-[var(--ink-tertiary)] italic">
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
