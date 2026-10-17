'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Kanban, List, Plus, Search, Filter, Sparkles, Bot,
  AlertTriangle, RefreshCw, Calendar, ArrowRight, Loader2, Users,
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

// Stage configurations for different personas
const SALES_STAGES: StageConfig[] = PIPELINE_STAGES;

const SOFTWARE_DEV_STAGES: StageConfig[] = [
  { key: 'new', label: 'Inquiry & Scope', dotColor: '#36a495', badgeBg: 'rgba(54,164,149,0.15)' },
  { key: 'contacted', label: 'Tech Discovery', dotColor: '#027dea', badgeBg: 'rgba(2,125,234,0.15)' },
  { key: 'meeting', label: 'Arch / Spec Call', dotColor: '#e46d4c', badgeBg: 'rgba(228,109,76,0.15)' },
  { key: 'proposal', label: 'Estimate & Quote', dotColor: '#f5bb65', badgeBg: 'rgba(245,187,101,0.15)' },
  { key: 'negotiation', label: 'Contract & Escrow', dotColor: '#663af3', badgeBg: 'rgba(102,58,243,0.2)' },
  { key: 'won', label: 'Shipped & Retainer', dotColor: '#66e0b1', badgeBg: 'rgba(102,224,177,0.15)' },
];

const CONSULTING_STAGES: StageConfig[] = [
  { key: 'new', label: 'Application', dotColor: '#36a495', badgeBg: 'rgba(54,164,149,0.15)' },
  { key: 'contacted', label: 'Vetting Call', dotColor: '#027dea', badgeBg: 'rgba(2,125,234,0.15)' },
  { key: 'meeting', label: 'Strategy Session', dotColor: '#e46d4c', badgeBg: 'rgba(228,109,76,0.15)' },
  { key: 'proposal', label: 'Offer Extended', dotColor: '#f5bb65', badgeBg: 'rgba(245,187,101,0.15)' },
  { key: 'negotiation', label: 'Closing Review', dotColor: '#663af3', badgeBg: 'rgba(102,58,243,0.2)' },
  { key: 'won', label: 'Client Onboarded', dotColor: '#66e0b1', badgeBg: 'rgba(102,224,177,0.15)' },
];

export default function PipelinePage() {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [movingId, setMovingId] = useState<string | null>(null);

  // View state: 'companies' (Twenty CRM) | 'board' (Dealflow Kanban) | 'list' (Meya Studio Table)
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
        body: JSON.stringify({ action: 'pipeline_optimization' }),
      });
      const data = await res.json();
      if (res.ok && data.optimization) {
        setOptimization(data.optimization);
      }
    } catch {
      // ignore
    } finally {
      setIsOptimizing(false);
    }
  };

  // Determine active stage configuration based on selected persona
  const activeStages = useMemo(() => {
    if (persona === 'software') return SOFTWARE_DEV_STAGES;
    if (persona === 'consulting') return CONSULTING_STAGES;
    return SALES_STAGES;
  }, [persona]);

  // Move lead between stages
  const handleMoveLead = async (lead: LeadRecord, direction: -1 | 1) => {
    const stageKeys = activeStages.map((s) => s.key);
    const currentIndex = stageKeys.indexOf(lead.stage);
    const nextStage = stageKeys[currentIndex + direction];
    if (!nextStage) return;

    setMovingId(lead.id);
    setError('');

    // Optimistic UI update
    setLeads((prev) =>
      prev.map((item) => (item.id === lead.id ? { ...item, stage: nextStage } : item))
    );

    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, stage: nextStage }),
      });
      if (!res.ok) throw new Error('Stage transition failed.');
    } catch (err) {
      // Rollback
      setLeads((prev) => prev.map((item) => (item.id === lead.id ? lead : item)));
      setError(err instanceof Error ? err.message : 'Stage transition failed.');
    } finally {
      setMovingId(null);
    }
  };

  // Toggle ICP
  const handleToggleICP = async (lead: LeadRecord) => {
    const nextICP = !lead.icp;
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, icp: nextICP } : l))
    );
    if (selectedCompanyForDrawer?.id === lead.id) {
      setSelectedCompanyForDrawer((prev) => (prev ? { ...prev, icp: nextICP } : null));
    }
    try {
      await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, icp: nextICP }),
      });
    } catch {
      // Rollback
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, icp: lead.icp } : l))
      );
    }
  };

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      // Persona filter
      if (persona !== 'all') {
        if (persona === 'software' && lead.pipelineType !== 'software') return false;
        if (persona === 'consulting' && lead.pipelineType !== 'consulting') return false;
        if (persona === 'sales' && lead.pipelineType && lead.pipelineType !== 'sales') return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matches =
          lead.businessName.toLowerCase().includes(query) ||
          lead.category?.toLowerCase().includes(query) ||
          lead.city?.toLowerCase().includes(query) ||
          lead.assignedTo?.toLowerCase().includes(query) ||
          lead.domain?.toLowerCase().includes(query) ||
          lead.notes?.toLowerCase().includes(query);
        if (!matches) return false;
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
    <div className="space-y-6 pb-20 animate-fadeIn">
      {/* ── Top Header & Title Bar ── */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#663af3]/20 text-[#d4b8e5] border border-[#663af3]/30 font-mono">
              Enterprise CRM & Pipeline v3.5
            </span>
            <span className="text-xs text-[#9593a6]">· {leads.length} accounts · Powered by Twenty & Dealflow</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white font-display">
            Pipeline & Accounts.
          </h1>
          <p className="text-xs md:text-sm text-[#9593a6] mt-0.5 max-w-2xl">
            Unified workspace for Companies, Dealflow Kanban, and high-density tabular records with AI ICP scoring and meeting follow-up automation.
          </p>
        </div>

        {/* Global Action Toolbar */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Notifications Popover */}
          <NotificationsPopover
            leads={leads}
            onOpenMeetingModal={handleOpenMeetingModal}
          />

          {/* AI Copilot Trigger */}
          <button
            type="button"
            onClick={() => setIsCopilotOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111218] border border-[#2a2833] text-xs font-semibold text-[#d4b8e5] hover:text-white hover:border-[#663af3] shadow-sm transition-all cursor-pointer"
          >
            <Bot size={14} className="text-[#663af3]" />
            <span>Ask Copilot</span>
          </button>

          {/* Refresh Leads */}
          <button
            type="button"
            onClick={() => void fetchLeads()}
            aria-label="Refresh pipeline data"
            className="p-2 rounded-xl bg-[#111218] border border-[#2a2833] text-[#9593a6] hover:text-white hover:border-[#ffe7ff]/20 transition-all cursor-pointer"
            title="Refresh pipeline"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {/* Add Deal Button */}
          <button
            type="button"
            onClick={() => handleOpenAddModal('new')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] hover:from-[#7645ff] hover:to-[#9268ff] text-white text-xs font-bold shadow-md shadow-[#663af3]/25 transition-all cursor-pointer"
          >
            <Plus size={15} />
            <span>+ New Record</span>
          </button>
        </div>
      </section>

      {/* ── Executive Metrics Ribbon (Dealflow style) ── */}
      <PipelineMetrics
        leads={leads}
        timeframe={timeframe}
        setTimeframe={setTimeframe}
        staleCount={staleCount}
        onFilterAtRisk={() => setOnlyAtRisk(!onlyAtRisk)}
        isFilteringAtRisk={onlyAtRisk}
      />

      {/* ── AI Smart Advice Banner (Semona style) ── */}
      <AIAdviceBanner
        optimization={optimization}
        onRunOptimization={handleRunOptimization}
        isOptimizing={isOptimizing}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        staleCount={staleCount}
      />

      {/* ── Stale Deals Alert Bar ── */}
      {staleCount > 0 && !onlyAtRisk && (
        <div className="flex items-center justify-between p-3 rounded-xl bg-[#191014] border border-[#ff7e8d]/30 text-xs text-[#ff7e8d] animate-fadeIn">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-[#ff7e8d]" />
            <span>
              <strong>{staleCount} deals</strong> are sitting idle longer than usual (&gt;7 days).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyAtRisk(true)}
            className="text-[11px] font-semibold underline hover:text-white cursor-pointer"
          >
            View At-Risk Deals &rarr;
          </button>
        </div>
      )}

      {/* ── Filter, Persona & View Mode Controls Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#0b0c10]/90 border border-[#2a2833] text-xs">
        {/* Left: Persona Workflow Switcher */}
        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-[#9593a6] px-2 hidden sm:inline">
            Workflow:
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
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                persona === id
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm font-semibold'
                  : 'text-[#9593a6] hover:text-white hover:bg-white/5'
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
            <Search size={13} className="absolute left-2.5 top-2.5 text-[#9593a6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search companies, domain, owner…"
              className="pl-8 pr-3 py-1.5 rounded-xl bg-[#12131b] border border-[#2a2833] text-white text-xs placeholder-[#9593a6] focus:outline-none focus:border-[#663af3] w-48 sm:w-56"
            />
          </div>

          {/* Owner Filter */}
          <select
            value={filterOwner}
            onChange={(e) => setFilterOwner(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#12131b] border border-[#2a2833] text-white text-xs focus:outline-none focus:border-[#663af3]"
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
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
              onlyMeetings
                ? 'bg-[#663af3]/20 border-[#663af3] text-[#d4b8e5] font-semibold'
                : 'bg-[#12131b] border-[#2a2833] text-[#9593a6] hover:text-white'
            }`}
          >
            <Calendar size={12} />
            <span>Meetings</span>
          </button>

          {/* Triple View Mode Switcher: Companies Grid | Kanban Board | Deals List */}
          <div className="flex items-center p-0.5 rounded-xl bg-[#12131b] border border-[#2a2833]">
            <button
              type="button"
              onClick={() => setViewMode('companies')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'companies'
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm'
                  : 'text-[#9593a6] hover:text-white'
              }`}
              title="Twenty CRM Companies Grid"
            >
              <Building2 size={13} />
              <span className="hidden sm:inline">Companies</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm'
                  : 'text-[#9593a6] hover:text-white'
              }`}
              title="Dealflow Stage Kanban Board"
            >
              <Kanban size={13} />
              <span className="hidden sm:inline">Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm'
                  : 'text-[#9593a6] hover:text-white'
              }`}
              title="Meya Studio Grouped List"
            >
              <List size={13} />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Error Banner ── */}
      {error && (
        <div className="p-3 rounded-xl bg-[#ff7e8d]/10 border border-[#ff7e8d]/30 text-xs text-[#ff7e8d] flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ── Main View (Companies Grid vs. Stage Board vs. Table List) ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3">
          <Loader2 size={28} className="animate-spin text-[#d4b8e5]" />
          <span className="text-xs text-[#9593a6]">Loading enterprise CRM workspace…</span>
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

      {/* ── Company Inspector Drawer (Twenty style) ── */}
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
