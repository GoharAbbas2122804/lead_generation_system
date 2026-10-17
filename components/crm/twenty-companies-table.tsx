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
    <div className="rounded-[24px] bg-[#121316] border border-white/10 overflow-hidden shadow-sm text-xs text-white">
      {/* ── Top Table Action Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#17191d] border-b border-white/[0.08]">
        {/* Saved View Dropdown */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={activeView}
              onChange={(e) => setActiveView(e.target.value as typeof activeView)}
              className="appearance-none pl-4 pr-9 py-2 rounded-full bg-[#121316] border border-white/15 text-white font-medium text-xs focus:outline-none focus:border-white cursor-pointer"
            >
              <option value="all">All Companies ({leads.length})</option>
              <option value="icp">Ideal Customer Profile ({leads.filter((l) => l.icp).length})</option>
              <option value="high_value">High-Value Enterprise (&gt;$40K)</option>
              <option value="meetings">With Scheduled Meetings</option>
            </select>
            <ChevronDown size={13} className="absolute right-3.5 top-3 text-[#979799] pointer-events-none" />
          </div>

          <span className="text-[11px] font-mono text-[#979799] hidden sm:inline">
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
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/15 text-[11px] font-mono text-[#d4d6db] hover:text-white hover:border-white/40 transition-all cursor-pointer"
          >
            <ArrowUpDown size={12} className="text-[#979799]" />
            <span>Sort: Value ({sortOrder})</span>
          </button>

          {/* Add Column trigger */}
          <button
            type="button"
            onClick={() => setIsAddingColumn(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/15 text-[11px] font-mono text-[#d4d6db] hover:text-white hover:border-white/40 transition-all cursor-pointer"
          >
            <Plus size={12} />
            <span>Add Field</span>
          </button>

          {/* New Record Primary (White Pill) */}
          <button
            type="button"
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer"
          >
            <Plus size={13} />
            <span>New Record</span>
          </button>
        </div>
      </div>

      {/* Column Add Form Overlay */}
      {isAddingColumn && (
        <form
          onSubmit={handleAddColumn}
          className="flex items-center gap-2.5 p-3.5 bg-[#17191d] border-b border-white/15 text-xs"
        >
          <span className="text-white font-mono font-medium">New Field Name:</span>
          <input
            type="text"
            required
            autoFocus
            value={newColumnName}
            onChange={(e) => setNewColumnName(e.target.value)}
            placeholder="e.g. ARR, Tech Stack, SLA Tier"
            className="px-3.5 py-1.5 rounded-full bg-[#121316] border border-white/20 text-white text-xs focus:outline-none focus:border-white"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-full bg-white text-[#17191c] text-xs font-mono font-medium hover:bg-[#f2f2f3] cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setIsAddingColumn(false)}
            className="px-3 py-1.5 text-[#979799] hover:text-white text-xs font-mono cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* ── Table Container ── */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.08] bg-[#17191d] text-[11px] font-mono font-medium text-[#979799] uppercase tracking-wider">
              <th className="p-3.5 w-10 text-center">
                <button type="button" onClick={toggleSelectAll} className="hover:text-white cursor-pointer">
                  {selectedIds.size === filteredLeads.length && filteredLeads.length > 0 ? (
                    <CheckSquare size={14} className="text-white" />
                  ) : (
                    <Square size={14} />
                  )}
                </button>
              </th>
              <th className="p-3.5 font-semibold text-white min-w-[200px]">
                <div className="flex items-center gap-1.5">
                  <Building2 size={13} className="text-white" />
                  <span>Company</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[140px]">
                <div className="flex items-center gap-1.5">
                  <Globe size={13} className="text-white" />
                  <span>Website</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[130px]">
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-white" />
                  <span>Created By</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[160px]">
                <div className="flex items-center gap-1.5">
                  <MapPin size={13} className="text-white" />
                  <span>Address</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[140px]">
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-white" />
                  <span>Owner</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[90px]">
                <div className="flex items-center gap-1.5">
                  <Target size={13} className="text-white" />
                  <span>ICP Fit</span>
                </div>
              </th>
              <th className="p-3.5 min-w-[100px] text-right">Deal Value</th>
              <th className="p-3.5 min-w-[100px]">Stage</th>

              {/* Dynamic Custom Columns */}
              {customColumns.map((col) => (
                <th key={col} className="p-3.5 min-w-[120px] text-[#979799]">
                  {col}
                </th>
              ))}

              <th className="p-3.5 w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {filteredLeads.map((lead) => {
              const isSelected = selectedIds.has(lead.id);
              const domain =
                lead.domain ||
                (lead.website ? lead.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : 'domain.com');

              return (
                <tr
                  key={lead.id}
                  onClick={() => onSelectCompany(lead)}
                  className={`hover:bg-white/[0.04] transition-colors cursor-pointer group ${
                    isSelected ? 'bg-white/[0.06]' : ''
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="p-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleSelect(lead.id)}
                      className="text-[#979799] hover:text-white cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare size={13} className="text-white" />
                      ) : (
                        <Square size={13} />
                      )}
                    </button>
                  </td>

                  {/* Company Name & Icon */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold text-xs shrink-0">
                        {lead.businessName.slice(0, 1)}
                      </div>
                      <div className="truncate">
                        <div className="font-semibold text-white group-hover:text-white transition-colors truncate">
                          {lead.businessName}
                        </div>
                        <div className="text-[11px] text-[#979799] truncate font-mono">{lead.category}</div>
                      </div>
                    </div>
                  </td>

                  {/* Url Domain Chip */}
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-mono bg-white/[0.04] border border-white/10 text-[#d4d6db]">
                      {domain}
                    </span>
                  </td>

                  {/* Created By */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5 text-[#d4d6db]">
                      <div className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center text-[9px] text-white">
                        {lead.source?.slice(0, 1).toUpperCase() || 'S'}
                      </div>
                      <span className="truncate max-w-[100px] text-[11px] font-mono">
                        {lead.source === 'google_maps'
                          ? 'Google Scraper'
                          : lead.source === 'Twenty CRM'
                          ? 'Twenty System'
                          : lead.source || 'Direct API'}
                      </span>
                    </div>
                  </td>

                  {/* Address */}
                  <td className="p-3.5 text-[#979799] truncate max-w-[180px] font-mono">
                    {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                  </td>

                  {/* Account Owner */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-white text-[#17191c] flex items-center justify-center text-[9px] font-bold uppercase">
                        {(lead.assignedTo || 'HW').slice(0, 2)}
                      </div>
                      <span className="text-[#d4d6db] truncate max-w-[95px]">
                        {lead.assignedTo || 'Henry Wilson'}
                      </span>
                    </div>
                  </td>

                  {/* ICP Fit Flag (Clickable Pill) */}
                  <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => void onToggleICP(lead)}
                      title="Click to toggle ICP fit"
                      className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                        lead.icp
                          ? 'bg-white text-[#17191c]'
                          : 'bg-transparent text-[#979799] border border-white/20 hover:text-white'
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
                  <td className="p-3.5 text-right font-mono font-bold text-white">
                    ${(lead.dealValue || 15000).toLocaleString()}
                  </td>

                  {/* Stage Pill */}
                  <td className="p-3.5">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-white/10 text-white border border-white/20">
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
                        : '—');
                    return (
                      <td key={col} className="p-3.5 text-[#d4d6db] text-[11px] font-mono">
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
                        className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                        title="AI Meeting Prep & Follow-up"
                      >
                        <Sparkles size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(lead)}
                        className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-[#979799] hover:text-white transition-all cursor-pointer"
                        title="Edit Record"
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
                <td colSpan={10 + customColumns.length} className="text-center py-12 text-[#979799] font-mono">
                  No company records match this filter view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Bottom Formula Summary Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 bg-[#17191d] border-t border-white/[0.08] text-[11px] font-mono text-[#979799]">
        <div className="flex items-center gap-6">
          <span>
            Total Records: <strong className="text-white">{filteredLeads.length}</strong>
          </span>
          <span>
            ICP Fit: <strong className="text-white">{icpCount}</strong> ({icpRate}%)
          </span>
          <span>
            Avg Deal: <strong className="text-white">${avgDeal.toLocaleString()}</strong>
          </span>
        </div>
        <div>
          Total Pipeline Volume: <strong className="text-white text-xs">${totalVolume.toLocaleString()}</strong>
        </div>
      </div>
    </div>
  );
}
