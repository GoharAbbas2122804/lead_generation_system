'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Kanban, List, Plus, Search, Bot,
  AlertTriangle, RefreshCw, Calendar, Loader2, Users,
  Briefcase, Code, Compass, Building2
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import { PipelineMetrics } from '@/components/crm/pipeline-metrics';
import { AIAdviceBanner } from '@/components/crm/ai-advice-banner';
import { KanbanBoard, PIPELINE_STAGES, type StageConfig } from '@/components/crm/kanban-board';
import { TableView } from '@/components/crm/table-view';
import { TwentyCompaniesTable } from '@/components/crm/twenty-companies-table';
import { CompanyInspectorDrawer } from '@/components/crm/company-inspector-drawer';
import { TwentyAIBuilderWidget } from '@/components/crm/twenty-ai-builder-widget';
import { MeetingFollowupModal } from '@/components/crm/meeting-followup-modal';
import { DealModal } from '@/components/crm/deal-modal';
import { AICopilotDrawer } from '@/components/crm/ai-copilot-drawer';
import { NotificationsPopover } from '@/components/crm/notifications-popover';
import type { PipelineOptimizationResult } from '@/lib/ai/crm-engine';

// Stage configurations for different personas (Pure Monochrome)
const SALES_STAGES: StageConfig[] = PIPELINE_STAGES;

const SOFTWARE_DEV_STAGES: StageConfig[] = [
  { key: 'new', label: 'Inquiry & Scope', dotColor: '#ffffff', badgeBg: 'rgba(255,255,255,0.1)' },
  { key: 'contacted', label: 'Tech Discovery', dotColor: '#d4d6db', badgeBg: 'rgba(212,214,219,0.1)' },
  { key: 'meeting', label: 'Arch / Spec Call', dotColor: '#a3a6af', badgeBg: 'rgba(163,166,175,0.1)' },
  { key: 'proposal', label: 'Estimate & Quote', dotColor: '#777b86', badgeBg: 'rgba(119,123,134,0.1)' },
  { key: 'negotiation', label: 'Contract & Escrow', dotColor: '#f2f2f3', badgeBg: 'rgba(242,242,243,0.1)' },
  { key: 'won', label: 'Shipped & Retainer', dotColor: '#ffffff', badgeBg: 'rgba(255,255,255,0.15)' },
];

const CONSULTING_STAGES: StageConfig[] = [
  { key: 'new', label: 'Application', dotColor: '#ffffff', badgeBg: 'rgba(255,255,255,0.1)' },
  { key: 'contacted', label: 'Vetting Call', dotColor: '#d4d6db', badgeBg: 'rgba(212,214,219,0.1)' },
  { key: 'meeting', label: 'Strategy Session', dotColor: '#a3a6af', badgeBg: 'rgba(163,166,175,0.1)' },
  { key: 'proposal', label: 'Offer Extended', dotColor: '#777b86', badgeBg: 'rgba(119,123,134,0.1)' },
  { key: 'negotiation', label: 'Closing Review', dotColor: '#f2f2f3', badgeBg: 'rgba(242,242,243,0.1)' },
  { key: 'won', label: 'Client Onboarded', dotColor: '#ffffff', badgeBg: 'rgba(255,255,255,0.15)' },
];

export default function PipelinePage() {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [movingId, setMovingId] = useState<string | null>(null);

  // View state: 'companies' (Twenty CRM) | 'board' (Dealflow Kanban) | 'list' (Table)
  const [viewMode, setViewMode] = useState<'companies' | 'board' | 'list'>('companies');
  const [persona, setPersona] = useState<'all' | 'sales' | 'software' | 'consulting'>('all');
  const [timeframe, setTimeframe] = useState('This Quarter');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterOwner, setFilterOwner] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);
  const [onlyMeetings, setOnlyMeetings] = useState(false);

  // Modals state
  const [selectedLeadForMeeting, setSelectedLeadForMeeting] = useState<LeadRecord | null>(null);
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [selectedLeadForEdit, setSelectedLeadForEdit] = useState<LeadRecord | null>(null);
  const [isDealModalOpen, setIsDealModalOpen] = useState(false);
  const [defaultNewDealStage, setDefaultNewDealStage] = useState<LeadRecord['stage']>('new');
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);

  // Twenty Drawer state
  const [selectedCompanyForDrawer, setSelectedCompanyForDrawer] = useState<LeadRecord | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // AI Optimization state
  const [optimization, setOptimization] = useState<PipelineOptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Fetch leads
  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/leads', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load pipeline.');
      setLeads(data.leads || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pipeline.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLeads();
  }, [fetchLeads]);

  // Run AI optimization
  const handleRunOptimization = async () => {
    setIsOptimizing(true);
    try {
      const res = await fetch('/api/ai/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'optimize_pipeline' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Optimization failed.');
      setOptimization(data);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setIsOptimizing(false);
    }
  };

  // Move lead stage
  const handleMoveLead = async (lead: LeadRecord, direction: -1 | 1) => {
    const activeStages =
      persona === 'software'
        ? SOFTWARE_DEV_STAGES
        : persona === 'consulting'
        ? CONSULTING_STAGES
        : SALES_STAGES;

    const currentIdx = activeStages.findIndex((s) => s.key === lead.stage);
    if (currentIdx === -1) return;
    const newIdx = currentIdx + direction;
    if (newIdx < 0 || newIdx >= activeStages.length) return;

    const nextStage = activeStages[newIdx].key;
    setMovingId(lead.id);

    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, stage: nextStage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to move deal.');

      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, stage: nextStage } : l))
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to advance stage');
    } finally {
      setMovingId(null);
    }
  };

  // Toggle ICP fit
  const handleToggleICP = async (lead: LeadRecord) => {
    const nextVal = !lead.icp;
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, icp: nextVal } : l))
    );

    try {
      await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, icp: nextVal }),
      });
    } catch {
      // Revert if error
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, icp: !nextVal } : l))
      );
    }
  };

  // Filtered stage configuration
  const activeStages = useMemo(() => {
    if (persona === 'software') return SOFTWARE_DEV_STAGES;
    if (persona === 'consulting') return CONSULTING_STAGES;
    return SALES_STAGES;
  }, [persona]);

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      // Persona filter
      if (persona !== 'all') {
        const pType = lead.pipelineType || 'sales';
        if (persona === 'sales' && pType !== 'sales' && pType !== 'general') return false;
        if (persona === 'software' && pType !== 'software') return false;
        if (persona === 'consulting' && pType !== 'consulting') return false;
      }

      // Instant search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = lead.businessName.toLowerCase().includes(q);
        const matchesCategory = (lead.category || '').toLowerCase().includes(q);
        const matchesOwner = (lead.assignedTo || '').toLowerCase().includes(q);
        const matchesDomain = (lead.domain || lead.website || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCategory && !matchesOwner && !matchesDomain) {
          return false;
        }
      }

      // Owner filter
      if (filterOwner !== 'all' && lead.assignedTo !== filterOwner) {
        return false;
      }

      // Priority filter
      if (filterPriority !== 'all' && lead.priority !== filterPriority) {
        return false;
      }

      // At-risk only filter
      if (onlyAtRisk && ((lead.idleDays ?? 0) < 5 || lead.stage === 'won' || lead.stage === 'lost')) {
        return false;
      }

      // Only meetings
      if (onlyMeetings && !lead.meetingTime) {
        return false;
      }

      return true;
    });
  }, [leads, persona, searchQuery, filterOwner, filterPriority, onlyAtRisk, onlyMeetings]);

  const staleCount = leads.filter(
    (l) => (l.idleDays ?? 0) >= 7 && l.stage !== 'won' && l.stage !== 'lost'
  ).length;

  // Handlers for modals
  const handleOpenMeetingModal = (lead: LeadRecord) => {
    setSelectedLeadForMeeting(lead);
    setIsMeetingModalOpen(true);
  };

  const handleOpenEditModal = (lead: LeadRecord) => {
    setSelectedLeadForEdit(lead);
    setIsDealModalOpen(true);
  };

  const handleOpenAddModal = (stage: LeadRecord['stage'] = 'new') => {
    setSelectedLeadForEdit(null);
    setDefaultNewDealStage(stage);
    setIsDealModalOpen(true);
  };

  const handleLeadSaved = (savedLead: LeadRecord) => {
    setLeads((prev) => {
      const idx = prev.findIndex((l) => l.id === savedLead.id);
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = savedLead;
        return copy;
      }
      return [savedLead, ...prev];
    });
  };

  return (
    <div className="space-y-6 pb-20 animate-fadeIn font-sans">
      {/* ── Top Header & Title Bar ── */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium uppercase tracking-wider bg-white/10 text-white border border-white/20">
              Pipeline Workspace
            </span>
            <span className="text-xs font-mono text-[#979799]">· {leads.length} accounts</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-serif font-normal tracking-tight text-white">
            Pipeline & Accounts.
          </h1>
          <p className="text-xs md:text-sm text-[#979799] mt-0.5 max-w-xl font-normal">
            Calm, high-density CRM records with autonomous ICP scoring and meeting follow-up automation.
          </p>
        </div>

        {/* Global Action Toolbar (Achromatic Pills) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <NotificationsPopover
            leads={leads}
            onOpenMeetingModal={handleOpenMeetingModal}
          />

          <button
            type="button"
            onClick={() => setIsCopilotOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 text-xs font-mono text-white hover:border-white/40 shadow-sm transition-all cursor-pointer"
          >
            <Bot size={14} className="text-white" />
            <span>Ask Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchLeads()}
            aria-label="Refresh pipeline data"
            className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-all cursor-pointer"
            title="Refresh pipeline"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddModal('new')}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer"
          >
            <Plus size={15} />
            <span>New Record</span>
          </button>
        </div>
      </section>

      {/* ── Executive Metrics Ribbon (24px Cards) ── */}
      <PipelineMetrics
        leads={leads}
        timeframe={timeframe}
        setTimeframe={setTimeframe}
        staleCount={staleCount}
        onFilterAtRisk={() => setOnlyAtRisk(!onlyAtRisk)}
        isFilteringAtRisk={onlyAtRisk}
      />

      {/* ── AI Smart Advice Banner ── */}
      <AIAdviceBanner
        optimization={optimization}
        onRunOptimization={handleRunOptimization}
        isOptimizing={isOptimizing}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        staleCount={staleCount}
      />

      {/* ── Stale Deals Alert Bar ── */}
      {staleCount > 0 && !onlyAtRisk && (
        <div className="flex items-center justify-between p-3.5 rounded-[18px] bg-[#121316] border border-white/20 text-xs text-white animate-fadeIn font-mono">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-white" />
            <span>
              <strong>{staleCount} deals</strong> are sitting idle longer than usual (&gt;7 days).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyAtRisk(true)}
            className="text-[11px] underline hover:text-[#d4d6db] cursor-pointer"
          >
            View At-Risk Deals &rarr;
          </button>
        </div>
      )}

      {/* ── Filter, Persona & View Mode Controls Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[24px] bg-[#121316] border border-white/10 text-xs font-mono">
        {/* Left: Persona Switcher */}
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[#777b86] px-2 hidden sm:inline">
            Track:
          </span>
          {[
            { id: 'all', label: 'Universal', icon: Compass },
            { id: 'sales', label: 'B2B Sales', icon: Briefcase },
            { id: 'software', label: 'Software Dev', icon: Code },
            { id: 'consulting', label: 'Consulting', icon: Users },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setPersona(id as typeof persona)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                persona === id
                  ? 'bg-white text-[#17191c] font-semibold shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
            >
              <Icon size={12} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Right: Search, Filter, & View Mode Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Instant Search */}
          <div className="relative">
            <Search size={13} className="absolute left-3 top-2.5 text-[#777b86]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search companies, domain…"
              className="pl-8 pr-3 py-1.5 rounded-full bg-[#17191d] border border-white/15 text-white text-xs placeholder-[#777b86] focus:outline-none focus:border-white w-44 sm:w-52"
            />
          </div>

          {/* Owner Filter */}
          <select
            value={filterOwner}
            onChange={(e) => setFilterOwner(e.target.value)}
            className="px-3 py-1.5 rounded-full bg-[#17191d] border border-white/15 text-white text-xs focus:outline-none focus:border-white"
          >
            <option value="all">All Owners</option>
            <option value="Henry Wilson">Henry Wilson</option>
            <option value="Emma Davis">Emma Davis</option>
            <option value="Sarah Connor">Sarah Connor</option>
            <option value="Dario Amodei">Dario Amodei</option>
            <option value="Patrick Collison">Patrick Collison</option>
            <option value="Alex Mercer">Alex Mercer</option>
          </select>

          {/* Quick Toggle: Upcoming Meetings */}
          <button
            type="button"
            onClick={() => setOnlyMeetings(!onlyMeetings)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-all cursor-pointer ${
              onlyMeetings
                ? 'bg-white text-[#17191c] border-white font-semibold'
                : 'bg-[#17191d] border-white/15 text-[#979799] hover:text-white'
            }`}
          >
            <Calendar size={12} />
            <span>Meetings</span>
          </button>

          {/* Triple View Mode Switcher */}
          <div className="flex items-center p-0.5 rounded-full bg-[#17191d] border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('companies')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'companies'
                  ? 'bg-white text-[#17191c] shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
              title="Companies Grid"
            >
              <Building2 size={13} />
              <span className="hidden sm:inline">Companies</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white text-[#17191c] shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
              title="Kanban Board"
            >
              <Kanban size={13} />
              <span className="hidden sm:inline">Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#17191c] shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
              title="Table List"
            >
              <List size={13} />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Error Banner ── */}
      {error && (
        <div className="p-3.5 rounded-[18px] bg-white/10 border border-white/20 text-xs text-white font-mono flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ── Main View (Companies Grid vs. Stage Board vs. Table List) ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3 font-mono">
          <Loader2 size={28} className="animate-spin text-white" />
          <span className="text-xs text-[#979799]">Loading CRM records…</span>
        </div>
      ) : viewMode === 'companies' ? (
        <TwentyCompaniesTable
          leads={filteredLeads}
          onOpenMeetingModal={handleOpenMeetingModal}
          onOpenEditModal={handleOpenEditModal}
          onOpenAddModal={() => handleOpenAddModal('new')}
          onSelectCompany={(lead) => {
            setSelectedCompanyForDrawer(lead);
            setIsDrawerOpen(true);
          }}
          onToggleICP={handleToggleICP}
        />
      ) : viewMode === 'board' ? (
        <KanbanBoard
          leads={filteredLeads}
          onMoveLead={handleMoveLead}
          movingId={movingId}
          onOpenMeetingModal={handleOpenMeetingModal}
          onOpenEditModal={handleOpenEditModal}
          onOpenAddModal={handleOpenAddModal}
          stages={activeStages}
        />
      ) : (
        <TableView
          leads={filteredLeads}
          onOpenMeetingModal={handleOpenMeetingModal}
          onOpenEditModal={handleOpenEditModal}
          stages={activeStages}
        />
      )}

      {/* ── Company Inspector Drawer ── */}
      <CompanyInspectorDrawer
        lead={selectedCompanyForDrawer}
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedCompanyForDrawer(null);
        }}
        onOpenMeetingModal={handleOpenMeetingModal}
        onOpenEditModal={handleOpenEditModal}
        onToggleICP={handleToggleICP}
      />

      {/* ── Meeting Intelligence & Follow-up Modal ── */}
      <MeetingFollowupModal
        lead={selectedLeadForMeeting}
        isOpen={isMeetingModalOpen}
        onClose={() => {
          setIsMeetingModalOpen(false);
          setSelectedLeadForMeeting(null);
        }}
        onLeadUpdated={handleLeadSaved}
      />

      {/* ── Deal Creation / Edit Modal ── */}
      <DealModal
        isOpen={isDealModalOpen}
        onClose={() => {
          setIsDealModalOpen(false);
          setSelectedLeadForEdit(null);
        }}
        leadToEdit={selectedLeadForEdit}
        defaultStage={defaultNewDealStage}
        onSaved={handleLeadSaved}
      />

      {/* ── Slide-over AI Copilot Drawer ── */}
      <AICopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        leads={leads}
      />

      {/* ── Floating Twenty AI Workspace Builder Widget ── */}
      <TwentyAIBuilderWidget
        leads={leads}
        onLeadAdded={handleLeadSaved}
        onRefreshLeads={fetchLeads}
      />
    </div>
  );
}
