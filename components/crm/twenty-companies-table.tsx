'use client';

import { useState, useMemo } from 'react';
import {
  Building2, Globe, User, MapPin, Target, Check, X,
  Plus, ArrowUpDown, CheckSquare, Square, Sparkles, ChevronDown
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface TwentyCompaniesTableProps {
  leads: LeadRecord[];
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal: (lead: LeadRecord) => void;
  onOpenAddModal: () => void;
  onSelectCompany: (lead: LeadRecord) => void;
  onToggleICP: (lead: LeadRecord) => Promise<void>;
}

export function TwentyCompaniesTable({
  leads,
  onOpenMeetingModal,
  onOpenEditModal,
  onOpenAddModal,
  onSelectCompany,
  onToggleICP,
}: TwentyCompaniesTableProps) {
  const [activeView, setActiveView] = useState<'all' | 'icp' | 'high_value' | 'meetings'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [customColumns, setCustomColumns] = useState<string[]>(['Tech Stack', 'Contract Type']);
  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [sortField, setSortField] = useState<'name' | 'value' | 'icp' | 'rating'>('value');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Filter based on Twenty saved views
  const filteredLeads = useMemo(() => {
    let list = [...leads];

    if (activeView === 'icp') {
      list = list.filter((l) => l.icp);
    } else if (activeView === 'high_value') {
      list = list.filter((l) => (l.dealValue || 15000) >= 40000);
    } else if (activeView === 'meetings') {
      list = list.filter((l) => Boolean(l.meetingTime));
    }

    list.sort((a, b) => {
      if (sortField === 'value') {
        const valA = a.dealValue || 15000;
        const valB = b.dealValue || 15000;
        return sortOrder === 'desc' ? valB - valA : valA - valB;
      }
      if (sortField === 'name') {
        return sortOrder === 'desc'
          ? b.businessName.localeCompare(a.businessName)
          : a.businessName.localeCompare(b.businessName);
      }
      if (sortField === 'icp') {
        return sortOrder === 'desc'
          ? (b.icp ? 1 : 0) - (a.icp ? 1 : 0)
          : (a.icp ? 1 : 0) - (b.icp ? 1 : 0);
      }
      return 0;
    });

    return list;
  }, [leads, activeView, sortField, sortOrder]);

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredLeads.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLeads.map((l) => l.id)));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (newColumnName.trim() && !customColumns.includes(newColumnName.trim())) {
      setCustomColumns([...customColumns, newColumnName.trim()]);
      setNewColumnName('');
      setIsAddingColumn(false);
    }
  };

  // Calculations for bottom formula bar
  const totalVolume = filteredLeads.reduce((acc, l) => acc + (l.dealValue || 15000), 0);
  const icpCount = filteredLeads.filter((l) => l.icp).length;
  const icpRate = filteredLeads.length > 0 ? Math.round((icpCount / filteredLeads.length) * 100) : 0;
  const avgDeal = filteredLeads.length > 0 ? Math.round(totalVolume / filteredLeads.length) : 0;

  return (
    <div className="rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] overflow-hidden shadow-sm text-xs text-[var(--ink-primary)]">
      {/* Top table action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[var(--surface-obsidian)] border-b border-[var(--surface-hairline)]">
        {/* Saved View Dropdown */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={activeView}
              onChange={(e) => setActiveView(e.target.value as typeof activeView)}
              className="appearance-none pl-4 pr-9 py-2 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-medium text-xs focus:outline-none focus:border-[var(--ink-primary)] cursor-pointer"
            >
              <option value="all">All companies ({leads.length})</option>
              <option value="icp">Ideal customer profile ({leads.filter((l) => l.icp).length})</option>
              <option value="high_value">High value (&gt;$40K)</option>
              <option value="meetings">Meetings scheduled</option>
            </select>
            <ChevronDown size={13} className="absolute right-3.5 top-3 text-[var(--ink-tertiary)] pointer-events-none" />
          </div>

          <span className="text-[11px] font-mono text-[var(--ink-tertiary)] hidden sm:inline">
            {selectedIds.size > 0 ? `${selectedIds.size} selected` : `${filteredLeads.length} records`}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Sort Menu */}
          <button
            type="button"
            onClick={() => {
              if (sortField === 'value') setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
              else {
                setSortField('value');
                setSortOrder('desc');
              }
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/40 transition-all cursor-pointer"
          >
            <ArrowUpDown size={12} className="text-[var(--ink-tertiary)]" />
            <span>Sort: value ({sortOrder})</span>
          </button>

          {/* Add Column trigger */}
          <button
            type="button"
            onClick={() => setIsAddingColumn(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/40 transition-all cursor-pointer"
          >
            <Plus size={12} />
            <span>Add field</span>
          </button>

          {/* New Record Primary */}
          <button
            type="button"
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer"
          >
            <Plus size={13} />
            <span>New record</span>
          </button>
        </div>
      </div>

      {/* Column Add Form Overlay */}
      {isAddingColumn && (
        <form
          onSubmit={handleAddColumn}
          className="flex items-center gap-2.5 p-3.5 bg-[var(--surface-obsidian)] border-b border-[var(--surface-hairline)] text-xs"
        >
          <span className="text-[var(--ink-primary)] font-mono font-medium">Field name:</span>
          <input
            type="text"
            required
            autoFocus
            value={newColumnName}
            onChange={(e) => setNewColumnName(e.target.value)}
            placeholder="e.g. ARR, tech stack, SLA tier"
            className="px-3.5 py-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] text-xs focus:outline-none focus:border-[var(--ink-primary)]"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] text-xs font-mono font-medium hover:opacity-90 cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setIsAddingColumn(false)}
            className="px-3 py-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-xs font-mono cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Table container */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[11px] font-mono font-medium text-[var(--ink-tertiary)] uppercase tracking-wider">
              <th className="p-3.5 w-10 text-center">
                <button type="button" onClick={toggleSelectAll} className="hover:text-[var(--ink-primary)] cursor-pointer">
                  {selectedIds.size === filteredLeads.length && filteredLeads.length > 0 ? (
                    <CheckSquare size={14} className="text-[var(--ink-primary)]" />
                  ) : (
                    <Square size={14} />
                  )}
                </button>
              </th>
              <th className="p-3.5 font-semibold text-[var(--ink-primary)] min-w-[200px]">
                <div className="flex items-center gap-1.5">
                  <Building2 size={13} className="text-[var(--ink-secondary)]" />
                  <span>Company</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[140px]">
                <div className="flex items-center gap-1.5">
                  <Globe size={13} className="text-[var(--ink-secondary)]" />
                  <span>Website</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[130px]">
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-[var(--ink-secondary)]" />
                  <span>Created by</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[160px]">
                <div className="flex items-center gap-1.5">
                  <MapPin size={13} className="text-[var(--ink-secondary)]" />
                  <span>Address</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[140px]">
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-[var(--ink-secondary)]" />
                  <span>Owner</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[90px]">
                <div className="flex items-center gap-1.5">
                  <Target size={13} className="text-[var(--ink-secondary)]" />
                  <span>ICP fit</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[100px] text-right">Deal value</th>
              <th className="p-3.5 min-w-[100px]">Stage</th>

              {/* Dynamic Custom Columns */}
              {customColumns.map((col) => (
                <th key={col} className="p-3.5 min-w-[120px] text-[var(--ink-tertiary)]">
                  {col}
                </th>
              ))}

              <th className="p-3.5 w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--surface-hairline)]">
            {filteredLeads.map((lead) => {
              const isSelected = selectedIds.has(lead.id);
              const domain =
                lead.domain ||
                (lead.website ? lead.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : 'domain.com');

              return (
                <tr
                  key={lead.id}
                  onClick={() => onSelectCompany(lead)}
                  className={`hover:bg-[var(--surface-obsidian)]/60 transition-colors cursor-pointer group ${
                    isSelected ? 'bg-[var(--surface-obsidian)]' : ''
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleSelect(lead.id)}
                      className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare size={13} className="text-[var(--ink-primary)]" />
                      ) : (
                        <Square size={13} />
                      )}
                    </button>
                  </td>

                  {/* Company Name & Icon */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] flex items-center justify-center font-bold text-xs shrink-0">
                        {lead.businessName.slice(0, 1)}
                      </div>
                      <div className="truncate">
                        <div className="font-semibold text-[var(--ink-primary)] transition-colors truncate">
                          {lead.businessName}
                        </div>
                        <div className="text-[11px] text-[var(--ink-tertiary)] truncate font-mono">{lead.category}</div>
                      </div>
                    </div>
                  </td>

                  {/* Url Domain Chip */}
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)]">
                      {domain}
                    </span>
                  </td>

                  {/* Created By */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                      <div className="w-4 h-4 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex items-center justify-center text-[9px] text-[var(--ink-primary)]">
                        {lead.source?.slice(0, 1).toUpperCase() || 'S'}
                      </div>
                      <span className="truncate max-w-[100px] text-[11px] font-mono">
                        {lead.source === 'google_maps'
                          ? 'Google scraper'
                          : lead.source === 'Twenty CRM'
                          ? 'Twenty system'
                          : lead.source || 'Direct API'}
                      </span>
                    </div>
                  </td>

                  {/* Address */}
                  <td className="p-3.5 text-[var(--ink-tertiary)] truncate max-w-[180px] font-mono">
                    {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                  </td>

                  {/* Account Owner */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] flex items-center justify-center text-[9px] font-bold uppercase">
                        {(lead.assignedTo || 'HW').slice(0, 2)}
                      </div>
                      <span className="text-[var(--ink-secondary)] truncate max-w-[95px]">
                        {lead.assignedTo || 'Henry Wilson'}
                      </span>
                    </div>
                  </td>

                  {/* ICP Fit Flag (Clickable Pill) */}
                  <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => void onToggleICP(lead)}
                      title="Toggle ICP fit"
                      className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                        lead.icp
                          ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)]'
                          : 'bg-transparent text-[var(--ink-tertiary)] border border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {lead.icp ? (
                        <>
                          <Check size={11} />
                          <span>True</span>
                        </>
                      ) : (
                        <>
                          <X size={11} />
                          <span>False</span>
                        </>
                      )}
                    </button>
                  </td>

                  {/* Deal Value */}
                  <td className="p-3.5 text-right font-mono font-bold text-[var(--ink-primary)]">
                    ${(lead.dealValue || 15000).toLocaleString()}
                  </td>

                  {/* Stage Pill */}
                  <td className="p-3.5">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)]">
                      {lead.stage}
                    </span>
                  </td>

                  {/* Custom columns */}
                  {customColumns.map((col) => {
                    const val =
                      lead.customFields?.[col] ||
                      (col === 'Tech Stack'
                        ? lead.tags?.[0] || 'Next.js'
                        : col === 'Contract Type'
                        ? 'Annual SLA'
                        : '-');
                    return (
                      <td key={col} className="p-3.5 text-[var(--ink-secondary)] text-[11px] font-mono">
                        {String(val)}
                      </td>
                    );
                  })}

                  {/* Action buttons */}
                  <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="p-1.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:bg-[var(--signal-emerald)]/15 text-[var(--ink-primary)] transition-all cursor-pointer"
                        title="Meeting prep and follow-up"
                      >
                        <Sparkles size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(lead)}
                        className="p-1.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:bg-[var(--ink-primary)]/10 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-all cursor-pointer"
                        title="Edit record"
                      >
                        <Building2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {filteredLeads.length === 0 && (
              <tr>
                <td colSpan={10 + customColumns.length} className="text-center py-12 text-[var(--ink-tertiary)] font-mono">
                  No companies match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom formula summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 bg-[var(--surface-obsidian)] border-t border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--ink-tertiary)]">
        <div className="flex items-center gap-6">
          <span>
            Records: <strong className="text-[var(--ink-primary)]">{filteredLeads.length}</strong>
          </span>
          <span>
            ICP fit: <strong className="text-[var(--ink-primary)]">{icpCount}</strong> ({icpRate}%)
          </span>
          <span>
            Average deal: <strong className="text-[var(--ink-primary)]">${avgDeal.toLocaleString()}</strong>
          </span>
        </div>
        <div>
          Pipeline total: <strong className="text-[var(--ink-primary)] text-xs">${totalVolume.toLocaleString()}</strong>
        </div>
      </div>
    </div>
  );
}
