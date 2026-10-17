'use client';

import { useState, useMemo } from 'react';
import {
  Building2, Globe, User, MapPin, Target, Check, X,
  Plus, Filter, ArrowUpDown, MoreHorizontal, CheckSquare,
  Square, Sparkles, ChevronDown, Calendar, DollarSign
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
    <div className="rounded-2xl bg-[#090a0f] border border-[#2a2833] overflow-hidden shadow-2xl text-xs text-white">
      {/* ── Top Twenty Table Action Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0f1016] border-b border-[#2a2833]">
        {/* Saved View Dropdown */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={activeView}
              onChange={(e) => setActiveView(e.target.value as typeof activeView)}
              className="appearance-none pl-3 pr-8 py-1.5 rounded-xl bg-[#161722] border border-[#2a2833] text-white font-semibold text-xs focus:outline-none focus:border-[#663af3] cursor-pointer"
            >
              <option value="all">🏢 All Companies ({leads.length})</option>
              <option value="icp">🎯 Ideal Customer Profile ({leads.filter((l) => l.icp).length})</option>
              <option value="high_value">💎 High-Value Enterprise (&gt;$40K)</option>
              <option value="meetings">📅 With Scheduled Meetings</option>
            </select>
            <ChevronDown size={13} className="absolute right-2.5 top-2.5 text-[#9593a6] pointer-events-none" />
          </div>

          <span className="text-[11px] text-[#9593a6] hidden sm:inline">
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[#2a2833] text-[11px] font-medium text-[#d1cbd9] hover:text-white transition-all cursor-pointer"
          >
            <ArrowUpDown size={12} className="text-[#9593a6]" />
            <span>Sort: Value ({sortOrder})</span>
          </button>

          {/* Add Column trigger */}
          <button
            type="button"
            onClick={() => setIsAddingColumn(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[#2a2833] text-[11px] font-medium text-[#d1cbd9] hover:text-white transition-all cursor-pointer"
          >
            <Plus size={12} />
            <span>Add Field</span>
          </button>

          {/* New Record Primary */}
          <button
            type="button"
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] hover:from-[#7645ff] hover:to-[#9268ff] text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            <Plus size={13} />
            <span>+ New Record</span>
          </button>
        </div>
      </div>

      {/* Column Add Modal Overlay */}
      {isAddingColumn && (
        <form
          onSubmit={handleAddColumn}
          className="flex items-center gap-2 p-3 bg-[#13141f] border-b border-[#663af3]/40 text-xs animate-fadeIn"
        >
          <span className="text-[#d4b8e5] font-semibold">New Custom Field:</span>
          <input
            type="text"
            required
            autoFocus
            value={newColumnName}
            onChange={(e) => setNewColumnName(e.target.value)}
            placeholder="e.g. ARR, Tech Stack, Funding Stage, SLA Tier"
            className="px-3 py-1 rounded-lg bg-[#08080c] border border-[#2a2833] text-white text-xs focus:outline-none focus:border-[#663af3]"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-[#663af3] text-white text-xs font-semibold hover:bg-[#784aff] cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setIsAddingColumn(false)}
            className="px-2 py-1 text-[#9593a6] hover:text-white text-xs cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* ── Table Container ── */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#2a2833] bg-[#0c0d12] text-[11px] font-mono font-medium text-[#9593a6] uppercase tracking-wider">
              <th className="p-3 w-8 text-center">
                <button type="button" onClick={toggleSelectAll} className="hover:text-white cursor-pointer">
                  {selectedIds.size === filteredLeads.length && filteredLeads.length > 0 ? (
                    <CheckSquare size={14} className="text-[#663af3]" />
                  ) : (
                    <Square size={14} />
                  )}
                </button>
              </th>
              <th className="p-3 font-semibold text-white min-w-[200px]">
                <div className="flex items-center gap-1.5">
                  <Building2 size={13} className="text-[#d4b8e5]" />
                  <span>Companies</span>
                </div>
              </th>
              <th className="p-3 min-w-[140px]">
                <div className="flex items-center gap-1.5">
                  <Globe size={13} className="text-[#36a495]" />
                  <span>Url</span>
                </div>
              </th>
              <th className="p-3 min-w-[130px]">
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-[#027dea]" />
                  <span>Created By</span>
                </div>
              </th>
              <th className="p-3 min-w-[160px]">
                <div className="flex items-center gap-1.5">
                  <MapPin size={13} className="text-[#e46d4c]" />
                  <span>Address</span>
                </div>
              </th>
              <th className="p-3 min-w-[140px]">
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-[#f5bb65]" />
                  <span>Account Owner</span>
                </div>
              </th>
              <th className="p-3 min-w-[90px]">
                <div className="flex items-center gap-1.5">
                  <Target size={13} className="text-[#66e0b1]" />
                  <span>ICP Fit</span>
                </div>
              </th>
              <th className="p-3 min-w-[100px] text-right">Deal Value</th>
              <th className="p-3 min-w-[100px]">Stage</th>

              {/* Dynamic Custom Columns (Twenty feature) */}
              {customColumns.map((col) => (
                <th key={col} className="p-3 min-w-[120px] text-[#9593a6]">
                  {col}
                </th>
              ))}

              <th className="p-3 w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2833]/50">
            {filteredLeads.map((lead) => {
              const isSelected = selectedIds.has(lead.id);
              const domain =
                lead.domain ||
                (lead.website ? lead.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : 'domain.com');

              return (
                <tr
                  key={lead.id}
                  onClick={() => onSelectCompany(lead)}
                  className={`hover:bg-[#12131d]/90 transition-colors cursor-pointer group ${
                    isSelected ? 'bg-[#663af3]/10' : ''
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleSelect(lead.id)}
                      className="text-[#9593a6] hover:text-white cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare size={13} className="text-[#663af3]" />
                      ) : (
                        <Square size={13} />
                      )}
                    </button>
                  </td>

                  {/* Company Name & Icon */}
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#663af3]/30 to-[#ffe7ff]/10 border border-[#2a2833] flex items-center justify-center font-bold text-xs text-white shrink-0 group-hover:border-[#663af3] transition-colors">
                        {lead.businessName.slice(0, 1)}
                      </div>
                      <div className="truncate">
                        <div className="font-semibold text-white group-hover:text-[#ffe7ff] transition-colors truncate">
                          {lead.businessName}
                        </div>
                        <div className="text-[11px] text-[#9593a6] truncate">{lead.category}</div>
                      </div>
                    </div>
                  </td>

                  {/* Url Domain Chip */}
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-white/5 border border-[#2a2833] text-[#d1cbd9] group-hover:border-[#663af3]/40 transition-colors">
                      {domain}
                    </span>
                  </td>

                  {/* Created By */}
                  <td className="p-3">
                    <div className="flex items-center gap-1.5 text-[#d1cbd9]">
                      <div className="w-4 h-4 rounded-full bg-[#1e202c] flex items-center justify-center text-[9px] text-[#9593a6]">
                        {lead.source?.slice(0, 1).toUpperCase() || 'S'}
                      </div>
                      <span className="truncate max-w-[100px] text-[11px]">
                        {lead.source === 'google_maps'
                          ? 'Google Scraper'
                          : lead.source === 'Twenty CRM'
                          ? 'Twenty System'
                          : lead.source || 'Direct API'}
                      </span>
                    </div>
                  </td>

                  {/* Address */}
                  <td className="p-3 text-[#9593a6] truncate max-w-[180px]">
                    {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                  </td>

                  {/* Account Owner */}
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-[#663af3]/25 border border-[#663af3]/50 flex items-center justify-center text-[9px] font-bold text-white uppercase">
                        {(lead.assignedTo || 'HW').slice(0, 2)}
                      </div>
                      <span className="text-[#d1cbd9] truncate max-w-[95px]">
                        {lead.assignedTo || 'Henry Wilson'}
                      </span>
                    </div>
                  </td>

                  {/* Twenty ICP Fit Flag (Clickable to toggle!) */}
                  <td className="p-3" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => void onToggleICP(lead)}
                      title="Click to toggle ICP (Ideal Customer Profile) flag"
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold transition-all cursor-pointer ${
                        lead.icp
                          ? 'bg-[#66e0b1]/15 text-[#66e0b1] border border-[#66e0b1]/30 hover:bg-[#66e0b1]/25'
                          : 'bg-white/5 text-[#9593a6] border border-[#2a2833] hover:text-white'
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
                  <td className="p-3 text-right font-mono font-bold text-white">
                    ${(lead.dealValue || 15000).toLocaleString()}
                  </td>

                  {/* Stage Pill */}
                  <td className="p-3">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#663af3]/15 text-[#d4b8e5] border border-[#663af3]/30">
                      {lead.stage}
                    </span>
                  </td>

                  {/* Custom columns */}
                  {customColumns.map((col) => {
                    const val =
                      lead.customFields?.[col] ||
                      (col === 'Tech Stack'
                        ? lead.tags?.[0] || 'Next.js 16'
                        : col === 'Contract Type'
                        ? 'Annual SLA'
                        : '—');
                    return (
                      <td key={col} className="p-3 text-[#d1cbd9] text-[11px] font-mono">
                        {String(val)}
                      </td>
                    );
                  })}

                  {/* Action buttons */}
                  <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenMeetingModal(lead)}
                        className="p-1.5 rounded-lg bg-[#663af3]/20 hover:bg-[#663af3]/40 text-[#ffe7ff] transition-all cursor-pointer"
                        title="AI Meeting Prep & Follow-up"
                      >
                        <Sparkles size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(lead)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white transition-all cursor-pointer"
                        title="Edit Record"
                      >
                        <MoreHorizontal size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Twenty Spreadsheet Calculate Bar (Footer) ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 bg-[#0a0b10] border-t border-[#2a2833] text-xs font-mono text-[#9593a6]">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <span className="text-[#663af3]">Σ</span> Calculate:
          </span>
          <span>Count: <strong className="text-white">{filteredLeads.length}</strong></span>
          <span>·</span>
          <span>ICP Fit Rate: <strong className="text-[#66e0b1]">{icpRate}%</strong></span>
        </div>

        <div className="flex items-center gap-4">
          <span>Avg Deal: <strong className="text-white">${avgDeal.toLocaleString()}</strong></span>
          <span>·</span>
          <span className="text-white font-bold">
            Total Pipeline: <span className="text-[#66e0b1]">${(totalVolume / 1000).toFixed(1)}K</span>
          </span>
        </div>
      </div>
    </div>
  );
}
