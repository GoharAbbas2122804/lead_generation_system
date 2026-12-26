'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDebounce } from '@/lib/hooks/use-debounce';
import {
  Kanban,
  List,
  Plus,
  Search,
  Bot,
  AlertTriangle,
  RefreshCw,
  Calendar,
  Loader2,
  Users,
  Briefcase,
  Code,
  Compass,
  Building2,
  FolderKanban,
  Layers,
  ChevronDown,
  X,
  Filter,
  CheckCircle2,
  TrendingUp,
  Sliders,
  Sparkles,
  MessageSquare,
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
import { InboundReplySimulator } from '@/components/crm/inbound-reply-simulator';
import { LeadScoreSimulator } from '@/components/crm/lead-score-simulator';
import type { PipelineOptimizationResult } from '@/lib/ai/crm-engine';

// Extended Stage Configurations (Full Odoo & Twenty CRM Stage Flow)
const SALES_STAGES: StageConfig[] = PIPELINE_STAGES;

const SOFTWARE_DEV_STAGES: StageConfig[] = [
  { key: 'new', label: 'Inquiry & Scope', dotColor: '#34d399', badgeBg: 'rgba(52,211,153,0.1)' },
  { key: 'contacted', label: 'Tech Discovery', dotColor: '#60a5fa', badgeBg: 'rgba(96,165,250,0.1)' },
  { key: 'engaged', label: 'Requirements Deep Dive', dotColor: '#818cf8', badgeBg: 'rgba(129,140,248,0.1)' },
  { key: 'meeting', label: 'Arch / Spec Call', dotColor: '#facc15', badgeBg: 'rgba(250,204,21,0.1)' },
  { key: 'proposal', label: 'Estimate & Quote', dotColor: '#fb923c', badgeBg: 'rgba(251,146,60,0.1)' },
  { key: 'negotiation', label: 'Contract & Escrow', dotColor: '#f472b6', badgeBg: 'rgba(244,114,182,0.1)' },
  { key: 'won', label: 'Shipped & Retainer', dotColor: '#22c55e', badgeBg: 'rgba(34,197,94,0.15)' },
  { key: 'lost', label: 'Project Cancelled', dotColor: '#ef4444', badgeBg: 'rgba(239,68,68,0.15)' },
];

const CONSULTING_STAGES: StageConfig[] = [
  { key: 'new', label: 'Application', dotColor: '#34d399', badgeBg: 'rgba(52,211,153,0.1)' },
  { key: 'contacted', label: 'Vetting Call', dotColor: '#60a5fa', badgeBg: 'rgba(96,165,250,0.1)' },
  { key: 'engaged', label: 'Audit & Analysis', dotColor: '#818cf8', badgeBg: 'rgba(129,140,248,0.1)' },
  { key: 'meeting', label: 'Strategy Session', dotColor: '#facc15', badgeBg: 'rgba(250,204,21,0.1)' },
  { key: 'proposal', label: 'Advisory Offer', dotColor: '#fb923c', badgeBg: 'rgba(251,146,60,0.1)' },
  { key: 'negotiation', label: 'Engagement Agreement', dotColor: '#f472b6', badgeBg: 'rgba(244,114,182,0.1)' },
  { key: 'won', label: 'Client Onboarded', dotColor: '#22c55e', badgeBg: 'rgba(34,197,94,0.15)' },
  { key: 'lost', label: 'Unresponsive', dotColor: '#ef4444', badgeBg: 'rgba(239,68,68,0.15)' },
];

export interface LeadBatchOption {
  key: string;
  title: string;
  dateStr: string;
  count: number;
  totalValue: number;
  source: string;
}

export type PipelineSection = 'board' | 'companies' | 'table' | 'tools';

const SECTION_META: Record<PipelineSection, { title: string; subtitle: string }> = {
  board: { title: 'Pipeline board', subtitle: 'Move deals across stages.' },
  companies: { title: 'Companies', subtitle: 'Accounts sorted by value and fit.' },
  table: { title: 'Deals table', subtitle: 'Compact list view of all records.' },
  tools: { title: 'Pipeline tools', subtitle: 'Forecasts, advice, and simulators.' },
};

export function PipelineWorkspace({ section = 'board' }: { section?: PipelineSection }) {
  const initialView = section === 'table' ? 'list' : section === 'companies' ? 'companies' : 'board';
  const meta = SECTION_META[section];
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [movingId, setMovingId] = useState<string | null>(null);

  // View state: 'companies' (Twenty CRM) | 'board' (Dealflow Kanban) | 'list' (Table)
  const [viewMode] = useState<'companies' | 'board' | 'list'>(initialView);
  const [persona, setPersona] = useState<'all' | 'sales' | 'software' | 'consulting'>('all');
  const [timeframe, setTimeframe] = useState('This Quarter');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 200);
  const [filterOwner, setFilterOwner] = useState('all');
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);
  const [onlyMeetings, setOnlyMeetings] = useState(false);

  // Title & Date Filter State (Odoo & Twenty CRM Batch Segmentation)
  const [selectedBatchKey, setSelectedBatchKey] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('all');

  // Modals state
  const [selectedLeadForMeeting, setSelectedLeadForMeeting] = useState<LeadRecord | null>(null);
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [selectedLeadForEdit, setSelectedLeadForEdit] = useState<LeadRecord | null>(null);
  const [isDealModalOpen, setIsDealModalOpen] = useState(false);
  const [defaultNewDealStage, setDefaultNewDealStage] = useState<LeadRecord['stage']>('new');
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [isReplySimulatorOpen, setIsReplySimulatorOpen] = useState(false);
  const [isScoreSimulatorOpen, setIsScoreSimulatorOpen] = useState(false);

  // Twenty Drawer state
  const [selectedCompanyForDrawer, setSelectedCompanyForDrawer] = useState<LeadRecord | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // AI Optimization state
  const [optimization, setOptimization] = useState<PipelineOptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Fetch leads from real database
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

  // Listen for meeting open actions triggered from global Header notification bell
  useEffect(() => {
    const handleOpenMeeting = (e: Event) => {
      const customEvent = e as CustomEvent<LeadRecord>;
      if (customEvent.detail) {
        setSelectedLeadForMeeting(customEvent.detail);
        setIsMeetingModalOpen(true);
      }
    };
    window.addEventListener('open-meeting-modal', handleOpenMeeting);
    return () => window.removeEventListener('open-meeting-modal', handleOpenMeeting);
  }, []);

  // Check URL query parameter if navigated with ?openMeeting=<id>
  useEffect(() => {
    if (typeof window !== 'undefined' && leads.length > 0) {
      const urlParams = new URLSearchParams(window.location.search);
      const meetingLeadId = urlParams.get('openMeeting');
      if (meetingLeadId) {
        const found = leads.find((l) => l.id === meetingLeadId);
        if (found) {
          setSelectedLeadForMeeting(found);
          setIsMeetingModalOpen(true);
        }
      }
    }
  }, [leads]);

  // Extract Title & Date batches from loaded leads
  const batchOptions = useMemo<LeadBatchOption[]>(() => {
    const map = new Map<
      string,
      { title: string; dateStr: string; leads: LeadRecord[]; source: string }
    >();

    for (const lead of leads) {
      const d = lead.createdAt ? new Date(lead.createdAt) : new Date();
      const dateFormatted = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      // Extract a clean batch title from category, query in notes, or source
      let batchTitle = lead.category || 'General Leads';
      if (lead.notes && lead.notes.includes('query job')) {
        const queryMatch = lead.notes.match(/query job ([^from]+)/i);
        if (queryMatch) batchTitle = queryMatch[1].trim();
      }
      if (batchTitle.includes(' · ')) {
        const parts = batchTitle.split(' · ');
        batchTitle = parts[1] || parts[0];
      }

      const key = `${batchTitle.toLowerCase().trim()}_${dateFormatted}`;

      if (!map.has(key)) {
        map.set(key, {
          title: batchTitle,
          dateStr: dateFormatted,
          leads: [],
          source: lead.source || 'google_maps',
        });
      }
      map.get(key)!.leads.push(lead);
    }

    return Array.from(map.entries()).map(([key, data]) => ({
      key,
      title: data.title,
      dateStr: data.dateStr,
      count: data.leads.length,
      totalValue: data.leads.reduce((sum, l) => sum + (l.dealValue || 25000), 0),
      source: data.source,
    }));
  }, [leads]);

  // Unique list of owners for the Owner filter
  const ownerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const lead of leads) {
      if (lead.assignedTo && lead.assignedTo.trim()) {
        set.add(lead.assignedTo.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  // Unique list of dates for the Date filter
  const dateOptions = useMemo(() => {
    const set = new Set<string>();
    for (const lead of leads) {
      if (lead.createdAt) {
        set.add(
          new Date(lead.createdAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        );
      }
    }
    return Array.from(set).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  }, [leads]);

  // Current active batch info (if selected)
  const activeBatch = useMemo(() => {
    if (selectedBatchKey === 'all') return null;
    return batchOptions.find((b) => b.key === selectedBatchKey) || null;
  }, [batchOptions, selectedBatchKey]);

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
      setError(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setIsOptimizing(false);
    }
  };

  // Move lead stage step-by-step
  const handleMoveLead = async (lead: LeadRecord, direction: -1 | 1) => {
    const activeStageList =
      persona === 'software'
        ? SOFTWARE_DEV_STAGES
        : persona === 'consulting'
        ? CONSULTING_STAGES
        : SALES_STAGES;

    const currentIdx = activeStageList.findIndex((s) => s.key === lead.stage);
    if (currentIdx === -1) return;
    const newIdx = currentIdx + direction;
    if (newIdx < 0 || newIdx >= activeStageList.length) return;

    const nextStage = activeStageList[newIdx].key;
    await handleSetLeadStage(lead, nextStage);
  };

  // Set lead stage directly (Odoo & Twenty CRM Stage Jump)
  const handleSetLeadStage = async (lead: LeadRecord, nextStage: LeadRecord['stage']) => {
    if (lead.stage === nextStage) return;
    setMovingId(lead.id);

    // Optimistic UI update
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, stage: nextStage } : l))
    );

    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, stage: nextStage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update deal stage.');
    } catch (err) {
      // Revert if error
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, stage: lead.stage } : l))
      );
      setError(err instanceof Error ? err.message : 'Failed to advance stage');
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
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, icp: nextVal }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update ICP fit.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ICP fit.');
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

  // Filtered leads based on Title & Date, search, owner, priority, etc.
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const d = lead.createdAt ? new Date(lead.createdAt) : new Date();
      const dateFormatted = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      // 1. Batch / Title & Date Filter
      if (selectedBatchKey !== 'all') {
        let batchTitle = lead.category || 'General Leads';
        if (lead.notes && lead.notes.includes('query job')) {
          const queryMatch = lead.notes.match(/query job ([^from]+)/i);
          if (queryMatch) batchTitle = queryMatch[1].trim();
        }
        if (batchTitle.includes(' · ')) {
          const parts = batchTitle.split(' · ');
          batchTitle = parts[1] || parts[0];
        }
        const leadBatchKey = `${batchTitle.toLowerCase().trim()}_${dateFormatted}`;
        if (leadBatchKey !== selectedBatchKey) return false;
      }

      // 2. Specific Date Filter
      if (selectedDate !== 'all' && dateFormatted !== selectedDate) {
        return false;
      }

      // 3. Persona filter
      if (persona !== 'all') {
        const pType = lead.pipelineType || 'sales';
        if (persona === 'sales' && pType !== 'sales' && pType !== 'general') return false;
        if (persona === 'software' && pType !== 'software') return false;
        if (persona === 'consulting' && pType !== 'consulting') return false;
      }

      // 4. Debounced search
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase();
        const matchesName = lead.businessName.toLowerCase().includes(q);
        const matchesCategory = (lead.category || '').toLowerCase().includes(q);
        const matchesOwner = (lead.assignedTo || '').toLowerCase().includes(q);
        const matchesDomain = (lead.domain || lead.website || '').toLowerCase().includes(q);
        const matchesPerson = (lead.contactPerson || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCategory && !matchesOwner && !matchesDomain && !matchesPerson) {
          return false;
        }
      }

      // 5. Owner filter
      if (filterOwner !== 'all' && lead.assignedTo !== filterOwner) {
        return false;
      }

      // 6. At-risk only filter
      if (
        onlyAtRisk &&
        ((lead.idleDays ?? 0) < 5 || lead.stage === 'won' || lead.stage === 'lost')
      ) {
        return false;
      }

      // 7. Only meetings
      if (onlyMeetings && !lead.meetingTime) {
        return false;
      }

      return true;
    });
  }, [
    leads,
    selectedBatchKey,
    selectedDate,
    persona,
    debouncedSearch,
    filterOwner,
    onlyAtRisk,
    onlyMeetings,
  ]);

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
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            {meta.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{meta.subtitle}</p>
        </div>

        {/* Global Action Toolbar */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setIsCopilotOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--surface-hairline)] text-xs font-mono text-[var(--ink-primary)] hover:border-[var(--ink-secondary)] shadow-sm transition-colors cursor-pointer"
          >
            <Bot size={14} className="text-[var(--signal-emerald)]" />
            <span>AI Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchLeads()}
            aria-label="Refresh pipeline data"
            className="p-2 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-secondary)] transition-colors cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[var(--signal-emerald)]' : ''} />
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddModal('new')}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--ink-primary)] hover:opacity-90 text-[var(--surface-void)] text-xs font-mono font-medium shadow-sm transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>New Deal</span>
          </button>
        </div>
      </section>

      {/* ── Title & Date Dropdown Selector Bar (Odoo / Twenty CRM Inspired) ── */}
      <section className="p-4 rounded-[20px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-lg flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0 flex-wrap">
          <div className="flex items-center gap-2 text-[var(--ink-secondary)] font-mono text-xs shrink-0">
            <FolderKanban size={16} className="text-[var(--signal-emerald)]" />
            <span className="font-semibold text-[var(--ink-primary)]">Batch / Dataset:</span>
          </div>

          {/* Primary Dropdown: Title & Date Selector */}
          <div className="relative min-w-[280px] max-w-md flex-1">
            <select
              value={selectedBatchKey}
              onChange={(e) => setSelectedBatchKey(e.target.value)}
              className="w-full appearance-none px-3.5 py-2 pr-9 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs font-mono focus:outline-none focus:border-[var(--signal-emerald)] cursor-pointer"
            >
              <option value="all">
                All Datasets &amp; Batches ({leads.length} accounts · ${(
                  leads.reduce((sum, l) => sum + (l.dealValue || 25000), 0) / 1000
                ).toFixed(0)}k)
              </option>
              {batchOptions.map((batch) => (
                <option key={batch.key} value={batch.key}>
                  {batch.title} · {batch.dateStr} ({batch.count} leads · ${(batch.totalValue / 1000).toFixed(0)}k · {batch.source})
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)] pointer-events-none"
            />
          </div>

          {/* Date Quick Filter Dropdown */}
          <div className="relative shrink-0">
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="appearance-none px-3.5 py-2 pr-8 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] text-xs font-mono focus:outline-none focus:border-[var(--signal-emerald)] cursor-pointer"
            >
              <option value="all">All Dates</option>
              {dateOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)] pointer-events-none"
            />
          </div>
        </div>

        {/* Clear Filters / View Summary */}
        <div className="flex items-center gap-2 shrink-0">
          {(selectedBatchKey !== 'all' || selectedDate !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedBatchKey('all');
                setSelectedDate('all');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:border-[var(--ink-secondary)] text-[var(--ink-primary)] text-xs font-mono transition-colors cursor-pointer"
            >
              <X size={13} />
              <span>Reset to All</span>
            </button>
          )}

          <span className="text-[11px] font-mono text-[var(--ink-tertiary)] px-2 py-1 rounded-md bg-[var(--surface-void)]">
            Showing <strong className="text-[var(--ink-primary)]">{filteredLeads.length}</strong> of{' '}
            {leads.length} records
          </span>
        </div>
      </section>

      {/* ── Active Title & Date Banner (when batch selected) ── */}
      {activeBatch && (
        <div className="p-3.5 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--signal-emerald)]/30 text-xs flex items-center justify-between gap-3 text-[var(--ink-primary)] animate-fadeIn font-mono">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] font-bold uppercase text-[10px] border border-[var(--signal-emerald)]/30">
              Active Batch
            </span>
            <span>
              <strong>{activeBatch.title}</strong>
            </span>
            <span className="text-[var(--ink-tertiary)]">· Date: {activeBatch.dateStr}</span>
            <span className="text-[var(--signal-emerald)]">· {activeBatch.count} leads</span>
            <span className="text-[var(--ink-secondary)]">
              · Pipeline Value: ${(activeBatch.totalValue / 1000).toFixed(1)}k
            </span>
            <span className="text-[var(--ink-tertiary)]">· Source: {activeBatch.source}</span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedBatchKey('all')}
            className="text-[11px] text-[var(--signal-emerald)] hover:text-[var(--ink-primary)] underline cursor-pointer transition-colors"
          >
            Show All Batches
          </button>
        </div>
      )}

      {/* ── Metrics & Advice live on Tools sub-route (keeps Board clean) ── */}
      {section === 'tools' && (
        <div className="space-y-4">
          <PipelineMetrics
            leads={filteredLeads}
            timeframe={timeframe}
            setTimeframe={setTimeframe}
            staleCount={staleCount}
            onFilterAtRisk={() => setOnlyAtRisk(!onlyAtRisk)}
            isFilteringAtRisk={onlyAtRisk}
          />
          <AIAdviceBanner
            optimization={optimization}
            onRunOptimization={handleRunOptimization}
            isOptimizing={isOptimizing}
            onOpenCopilot={() => setIsCopilotOpen(true)}
            staleCount={staleCount}
          />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <LeadScoreSimulator />
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5">
              <div>
                <h2 className="font-serif text-lg font-normal text-[var(--ink-primary)]">Reply triage sandbox</h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">Test webhook intent classification and stage moves.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsReplySimulatorOpen(true)}
                className="mt-4 inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-4 py-2 text-xs font-medium text-[var(--signal-emerald-ink)]"
              >
                <MessageSquare size={14} /> Open triage sandbox
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Stale Deals Alert Bar ── */}
      {staleCount > 0 && !onlyAtRisk && (
        <div className="flex items-center justify-between p-3.5 rounded-[18px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] animate-fadeIn font-mono">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-[var(--ink-primary)]" />
            <span>
              <strong>{staleCount} deals</strong> are sitting idle longer than usual (&gt;7 days).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyAtRisk(true)}
            className="text-[11px] underline text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer transition-colors"
          >
            View At-Risk Deals
          </button>
        </div>
      )}

      {/* ── Filter & Persona Controls Bar (hidden on Tools) ── */}
      {section !== 'tools' && (
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[20px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs font-mono">
        {/* Left: Persona Switcher */}
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[var(--ink-tertiary)] px-2 hidden sm:inline">Track:</span>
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
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                persona === id
                  ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-semibold shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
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
            <Search size={13} className="absolute left-3 top-2.5 text-[var(--ink-tertiary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search companies, domain, exec…"
              className="pl-8 pr-3 py-1.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs placeholder-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)] w-44 sm:w-52"
            />
          </div>

          {/* Owner Filter (Odoo / Twenty Sales Rep Isolation) */}
          <select
            value={filterOwner}
            onChange={(e) => setFilterOwner(e.target.value)}
            className="px-3 py-1.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs focus:outline-none focus:border-[var(--signal-emerald)] cursor-pointer"
          >
            <option value="all">All Sales Reps</option>
            {ownerOptions.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>

          {/* Quick Toggle: Upcoming Meetings */}
          <button
            type="button"
            onClick={() => setOnlyMeetings(!onlyMeetings)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-colors cursor-pointer ${
              onlyMeetings
                ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] border-[var(--ink-primary)] font-semibold'
                : 'bg-[var(--surface-obsidian)] border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Calendar size={12} />
            <span>Meetings</span>
          </button>

        </div>
      </div>
      )}

      {/* ── Error Banner ── */}
      {error && (
        <div className="p-3.5 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] font-mono flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="underline cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors">
            Dismiss
          </button>
        </div>
      )}

      {/* ── Main View (Stage Board vs. Companies Grid vs. Table List) ── */}
      {section === 'tools' ? null : loading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3 font-mono">
          <Loader2 size={28} className="animate-spin text-[var(--signal-emerald)]" />
          <span className="text-xs text-[var(--ink-secondary)]">Loading real database leads…</span>
        </div>
      ) : viewMode === 'board' ? (
        <KanbanBoard
          leads={filteredLeads}
          onMoveLead={handleMoveLead}
          onSetLeadStage={handleSetLeadStage}
          movingId={movingId}
          onOpenMeetingModal={handleOpenMeetingModal}
          onOpenEditModal={handleOpenEditModal}
          onOpenAddModal={handleOpenAddModal}
          onSelectCompany={(lead) => {
            setSelectedCompanyForDrawer(lead);
            setIsDrawerOpen(true);
          }}
          stages={activeStages}
        />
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

      {/* ── Autonomous Inbound Reply & Triage Sandbox ── */}
      <InboundReplySimulator
        isOpen={isReplySimulatorOpen}
        onClose={() => setIsReplySimulatorOpen(false)}
        onLeadStageUpdated={fetchLeads}
      />

      {/* ── Interactive ICP Lead Scoring Simulator Modal ── */}
      {isScoreSimulatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171717]/45 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsScoreSimulatorOpen(false)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:bg-[#e8e4dc] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
            <LeadScoreSimulator onClose={() => setIsScoreSimulatorOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
