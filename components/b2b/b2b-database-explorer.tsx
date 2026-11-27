'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Search,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Download,
  Building2,
  Mail,
  Phone,
  Plus,
  Zap,
  RotateCcw,
  Loader2,
  Stethoscope,
  Car,
  Home,
  Scale,
  Flame,
  Code,
  Utensils,
  AlertTriangle,
  ShieldCheck,
  Command,
  ArrowRight,
  X,
} from 'lucide-react';
import type { GlobalLeadRecord, B2BFacets } from '@/lib/b2b/types';
import type { LeadRecord } from '@/lib/store';
import { LeadScoreGauge } from '@/components/crm/lead-score-gauge';
import { AgentThoughtDrawer } from '@/components/agents/agent-thought-drawer';
import { CompanyInspectorDrawer } from '@/components/crm/company-inspector-drawer';
import {
  CommandSearchModal,
  type CommandFilterAction,
  type CommandSearchActiveFilters,
} from '@/components/b2b/command-search-modal';

const INDUSTRY_ICONS: Record<string, typeof Building2> = {
  Healthcare: Stethoscope,
  Automotive: Car,
  'Real Estate': Home,
  'Legal & Finance': Scale,
  'Home Services': Flame,
  Technology: Code,
  Hospitality: Utensils,
};

const COMMON_TECH_PILLS: ReadonlyArray<{
  id: string;
  label: string;
  indicatorClass: string;
}> = [
  { id: 'meta_pixel', label: 'Meta Pixel', indicatorClass: 'bg-[var(--signal-emerald)]' },
  { id: 'ga4', label: 'Google Analytics 4', indicatorClass: 'bg-[var(--signal-amber)]' },
  { id: 'wordpress', label: 'WordPress', indicatorClass: 'bg-[var(--ink-primary)]' },
  { id: 'shopify', label: 'Shopify', indicatorClass: 'bg-[var(--signal-emerald)]' },
  { id: 'nextjs', label: 'Next.js', indicatorClass: 'bg-[var(--ink-primary)]' },
  { id: 'webflow', label: 'Webflow', indicatorClass: 'bg-[var(--ink-secondary)]' },
  { id: 'hubspot', label: 'HubSpot', indicatorClass: 'bg-[var(--signal-amber)]' },
];

const MISSING_PIXEL_GAPS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'meta_pixel', label: 'Missing Meta Pixel' },
  { id: 'ga4', label: 'Missing GA4' },
  { id: 'google_ads', label: 'Missing Google Ads' },
  { id: 'hubspot', label: 'Missing HubSpot' },
];

const TECH_DISPLAY_NAMES: Record<string, string> = {
  meta_pixel: 'Meta Pixel',
  ga4: 'GA4',
  google_ads: 'Google Ads',
  wordpress: 'WordPress',
  shopify: 'Shopify',
  nextjs: 'Next.js',
  webflow: 'Webflow',
  hubspot: 'HubSpot',
};

function adaptGlobalLeadToRecord(lead: GlobalLeadRecord, icpOverride?: boolean): LeadRecord {
  const derivedDomain =
    lead.domain ||
    (lead.website ? lead.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : '');

  return {
    id: lead.id,
    businessName: lead.businessName,
    summary: lead.summary,
    category: lead.categoryDisplayName || lead.parentIndustry,
    address: lead.address || `${lead.city}, ${lead.stateCode}`,
    city: lead.city,
    state: lead.stateCode,
    country: lead.countryCode,
    phone: lead.phone || '',
    website: lead.website || (derivedDomain ? `https://${derivedDomain}` : ''),
    email: lead.email || '',
    emails: lead.emails || [],
    rating: lead.rating ?? 0,
    reviewCount: lead.reviewCount ?? 0,
    mapsUrl: '',
    latitude: lead.latitude,
    longitude: lead.longitude,
    stage: 'new',
    tags: [lead.parentIndustry, ...lead.techStack],
    notes: lead.summary || `${lead.categoryDisplayName} in ${lead.city}, ${lead.stateCode}.`,
    leadScore: lead.leadScore,
    source: lead.source,
    isEmailVerified: lead.isEmailVerified,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    linkedin: lead.linkedin,
    icp: icpOverride ?? lead.leadScore >= 75,
    domain: derivedDomain,
    customFields: {
      nicheSlug: lead.nicheSlug,
      techStackList: lead.techStack,
    },
  };
}

export function B2BDatabaseExplorer() {
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const initialUrlQuery = searchParams.get('q') ?? '';
  const initialExcludeTech = useMemo(() => {
    const raw = searchParams.get('excludeTech');
    if (!raw) return [];
    return raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
  }, [searchParams]);

  const [leads, setLeads] = useState<GlobalLeadRecord[]>([]);
  const [facets, setFacets] = useState<B2BFacets | null>(null);
  const [loading, setLoading] = useState(true);
  const [executionTimeMs, setExecutionTimeMs] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);

  // Search & Filter State (hydrated synchronously from URL ?q= to prevent unfiltered flash)
  const [searchQuery, setSearchQuery] = useState<string>(() => initialUrlQuery);
  const [selectedIndustry, setSelectedIndustry] = useState('all');
  const [selectedNiche, setSelectedNiche] = useState('all');
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [excludeTech, setExcludeTech] = useState<string[]>(() => initialExcludeTech);
  const [minScore, setMinScore] = useState<number>(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'score_desc' | 'rating_desc' | 'newest'>('score_desc');

  // Overlays & Selection
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [inspectedLead, setInspectedLead] = useState<GlobalLeadRecord | null>(null);
  const [icpOverrides, setIcpOverrides] = useState<Record<string, boolean>>({});
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [claimedLeadIds, setClaimedLeadIds] = useState<Set<string>>(new Set());
  const [claiming, setClaiming] = useState(false);
  const [claimSuccessMsg, setClaimSuccessMsg] = useState<string | null>(null);
  const [claimErrorMsg, setClaimErrorMsg] = useState<string | null>(null);
  const [targetCrmStage, setTargetCrmStage] = useState('new');
  const [scoutTarget, setScoutTarget] = useState<{
    companyName: string;
    website: string;
    niche?: string;
    id?: string;
  } | null>(null);

  const lastUrlQueryRef = useRef(initialUrlQuery);
  const lastUrlExcludeTechRef = useRef(searchParams.get('excludeTech') ?? '');
  const hasMountedSearchRef = useRef(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const nextUrlQuery = searchParams.get('q') ?? '';
    if (nextUrlQuery !== lastUrlQueryRef.current) {
      lastUrlQueryRef.current = nextUrlQuery;
      setSearchQuery(nextUrlQuery);
    }

    const nextExcludeParam = searchParams.get('excludeTech') ?? '';
    if (nextExcludeParam !== lastUrlExcludeTechRef.current) {
      lastUrlExcludeTechRef.current = nextExcludeParam;
      const parsed = nextExcludeParam
        ? nextExcludeParam
            .split(',')
            .map((item) => item.trim().toLowerCase())
            .filter(Boolean)
        : [];
      setExcludeTech(parsed);
    }
  }, [searchParams]);

  // Fetch initial aggregate facets cleanly from /api/b2b-database/facets
  useEffect(() => {
    const controller = new AbortController();

    async function loadFacets() {
      try {
        const res = await fetch('/api/b2b-database/facets', {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { success?: boolean; facets?: B2BFacets };
        if (data.success && data.facets) {
          setFacets(data.facets);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Failed to fetch B2B facets:', err);
      }
    }

    loadFacets();
    return () => controller.abort();
  }, []);

  const fetchResults = useCallback(async () => {
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedIndustry !== 'all') params.set('industry', selectedIndustry);
      if (selectedNiche !== 'all') params.set('niche', selectedNiche);
      if (selectedCountry !== 'all') params.set('country', selectedCountry);
      if (selectedState !== 'all') params.set('state', selectedState);
      if (selectedTech.length > 0) params.set('tech', selectedTech.join(','));
      if (excludeTech.length > 0) params.set('excludeTech', excludeTech.join(','));
      if (minScore > 0) params.set('minScore', minScore.toString());
      if (verifiedOnly) params.set('verifiedOnly', 'true');
      params.set('sortBy', sortBy);
      params.set('limit', '50');

      const res = await fetch(`/api/b2b-database/search?${params.toString()}`, {
        signal: controller.signal,
      });
      const data = await res.json();

      if (data.success) {
        setLeads(data.leads || []);
        setTotalCount(data.total || 0);
        setExecutionTimeMs(data.executionTimeMs || 0);
        if (data.facets) setFacets(data.facets);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('Failed to query B2B database:', err);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [
    searchQuery,
    selectedIndustry,
    selectedNiche,
    selectedCountry,
    selectedState,
    selectedTech,
    excludeTech,
    minScore,
    verifiedOnly,
    sortBy,
  ]);

  // Execute immediately on initial mount to prevent unfiltered flash, debounce subsequent updates
  useEffect(() => {
    if (!hasMountedSearchRef.current) {
      hasMountedSearchRef.current = true;
      void fetchResults();
      return () => {
        searchAbortRef.current?.abort();
      };
    }

    const timer = window.setTimeout(() => {
      void fetchResults();
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchResults]);

  // Global Cmd+K / Ctrl+K toggle and Escape handler (ignoring plain typing in inputs)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTypingTarget = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if (isTypingTarget) {
        return;
      }

      if (e.key === 'Escape') {
        if (isCommandOpen) {
          e.preventDefault();
          setIsCommandOpen(false);
        } else if (scoutTarget) {
          e.preventDefault();
          setScoutTarget(null);
        } else if (inspectedLead) {
          e.preventDefault();
          setInspectedLead(null);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isCommandOpen, scoutTarget, inspectedLead]);

  const toggleTech = (techId: string) => {
    setExcludeTech((prev) => prev.filter((t) => t !== techId));
    setSelectedTech((prev) =>
      prev.includes(techId) ? prev.filter((t) => t !== techId) : [...prev, techId]
    );
  };

  const toggleExcludeTech = (techId: string) => {
    setSelectedTech((prev) => prev.filter((t) => t !== techId));
    setExcludeTech((prev) =>
      prev.includes(techId) ? prev.filter((t) => t !== techId) : [...prev, techId]
    );
  };

  const toggleSelectLead = (id: string) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedLeadIds.size === leads.length) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(leads.map((l) => l.id)));
    }
  };

  const claimSingleLead = async (
    lead: GlobalLeadRecord,
    options?: { throwOnError?: boolean }
  ) => {
    setClaiming(true);
    setClaimErrorMsg(null);
    try {
      const res = await fetch('/api/b2b-database/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadIds: [lead.id], targetStage: 'new' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !data.success) {
        const message =
          data.error || `Failed to claim ${lead.businessName} (HTTP ${res.status})`;
        if (options?.throwOnError) {
          throw new Error(message);
        }
        setClaimErrorMsg(message);
        window.setTimeout(() => setClaimErrorMsg(null), 6000);
        return;
      }
      setClaimedLeadIds((prev) => new Set(prev).add(lead.id));
      setClaimSuccessMsg(`Claimed ${lead.businessName} to your CRM!`);
      window.setTimeout(() => setClaimSuccessMsg(null), 5000);
    } catch (err) {
      if (options?.throwOnError) {
        throw err instanceof Error
          ? err
          : new Error(`Failed to claim ${lead.businessName}`);
      }
      const message =
        err instanceof Error ? err.message : `Failed to claim ${lead.businessName}`;
      console.error('Failed to claim lead:', err);
      setClaimErrorMsg(message);
      window.setTimeout(() => setClaimErrorMsg(null), 6000);
    } finally {
      setClaiming(false);
    }
  };

  const handleClaimSelected = async () => {
    if (selectedLeadIds.size === 0) return;
    setClaiming(true);
    setClaimSuccessMsg(null);
    setClaimErrorMsg(null);
    try {
      const idsToClaim = Array.from(selectedLeadIds);
      const res = await fetch('/api/b2b-database/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: idsToClaim,
          targetStage: targetCrmStage,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        claimedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.success) {
        const message = data.error || `Failed to claim selected leads (HTTP ${res.status})`;
        setClaimErrorMsg(message);
        window.setTimeout(() => setClaimErrorMsg(null), 6000);
        return;
      }
      setClaimedLeadIds((prev) => {
        const next = new Set(prev);
        for (const id of idsToClaim) next.add(id);
        return next;
      });
      setClaimSuccessMsg(
        `Successfully claimed ${data.claimedCount ?? idsToClaim.length} leads into your CRM (${targetCrmStage.toUpperCase()} stage)!`
      );
      setSelectedLeadIds(new Set());
      void fetchResults();
      window.setTimeout(() => setClaimSuccessMsg(null), 6000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to claim selected leads';
      console.error('Failed to claim leads:', err);
      setClaimErrorMsg(message);
      window.setTimeout(() => setClaimErrorMsg(null), 6000);
    } finally {
      setClaiming(false);
    }
  };

  const exportSelectedCsv = () => {
    const targetLeads = leads.filter((l) => selectedLeadIds.has(l.id));
    if (targetLeads.length === 0) return;

    const headers = [
      'Business Name',
      'Niche',
      'Industry',
      'City',
      'State',
      'Country',
      'Email',
      'Phone',
      'Website',
      'Rating',
      'Lead Score',
      'Tech Stack',
    ];

    const rows = targetLeads.map((l) => [
      `"${l.businessName.replace(/"/g, '""')}"`,
      `"${l.categoryDisplayName}"`,
      `"${l.parentIndustry}"`,
      `"${l.city}"`,
      `"${l.stateCode}"`,
      `"${l.countryCode}"`,
      `"${l.email || ''}"`,
      `"${l.phone || ''}"`,
      `"${l.website || ''}"`,
      l.rating || '',
      l.leadScore,
      `"${l.techStack.join(', ')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `b2b_leads_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedIndustry('all');
    setSelectedNiche('all');
    setSelectedCountry('all');
    setSelectedState('all');
    setSelectedTech([]);
    setExcludeTech([]);
    setMinScore(0);
    setVerifiedOnly(false);
    setSortBy('score_desc');
  };

  const handleCommandFilter = (action: CommandFilterAction) => {
    switch (action.type) {
      case 'set_query':
        setSearchQuery(action.value);
        break;
      case 'set_industry':
        setSelectedIndustry(action.value);
        setSelectedNiche('all');
        break;
      case 'set_country':
        setSelectedCountry(action.value);
        setSelectedState('all');
        break;
      case 'toggle_tech':
        toggleTech(action.value);
        break;
      case 'toggle_exclude_tech':
        toggleExcludeTech(action.value);
        break;
      case 'toggle_verified_only':
        setVerifiedOnly((prev) => !prev);
        break;
      case 'set_min_score':
        setMinScore(action.value);
        break;
      case 'reset_all':
        resetFilters();
        break;
    }
  };

  const techCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of facets?.techStack ?? []) {
      map.set(item.value.toLowerCase(), item.count);
    }
    return map;
  }, [facets]);

  const commandActiveFilters: CommandSearchActiveFilters = useMemo(
    () => ({
      query: searchQuery,
      industry: selectedIndustry,
      country: selectedCountry,
      techStack: selectedTech,
      excludeTechStack: excludeTech,
      verifiedOnly,
      minScore,
    }),
    [
      searchQuery,
      selectedIndustry,
      selectedCountry,
      selectedTech,
      excludeTech,
      verifiedOnly,
      minScore,
    ]
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedIndustry !== 'all' ||
      selectedNiche !== 'all' ||
      selectedCountry !== 'all' ||
      selectedState !== 'all' ||
      selectedTech.length > 0 ||
      excludeTech.length > 0 ||
      minScore > 0 ||
      verifiedOnly
  );

  const inspectedLeadRecord = useMemo(() => {
    if (!inspectedLead) return null;
    return adaptGlobalLeadToRecord(inspectedLead, icpOverrides[inspectedLead.id]);
  }, [inspectedLead, icpOverrides]);

  return (
    <div className="space-y-6">
      {/* 1. Header Command Cockpit */}
      <div className="p-6 rounded-[var(--radius-cards)] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-[var(--shadow-subtle)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/25">
                Master directory (10M+ pool)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs text-[var(--ink-secondary)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)]">
                CQRS separated
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] flex flex-wrap items-center gap-3">
              <span>B2B Market Database & Prospector</span>
              <span className="text-xs font-mono font-normal text-[var(--signal-emerald)] bg-[var(--signal-emerald)]/10 px-2.5 py-1 rounded-full border border-[var(--signal-emerald)]/25 inline-flex items-center gap-1.5">
                <Zap size={11} />
                <span>{executionTimeMs} ms</span>
              </span>
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1 max-w-2xl">
              Query multi-million verified B2B entities across Dentists, Car Rentals, Real Estate,
              and 12+ industry ontologies with sub-10ms inverted index filtering.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="px-3.5 py-2 rounded-full text-xs font-medium text-[var(--ink-primary)] bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] transition-colors duration-150 inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <Command size={13} className="text-[var(--signal-emerald)]" />
              <span>Command Filter</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-void)] border border-[var(--surface-hairline)] font-mono text-[var(--ink-secondary)]">
                Ctrl+K
              </kbd>
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-2 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] transition-colors duration-150 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <RotateCcw size={13} />
              <span>Reset Filters</span>
            </button>
            <button
              type="button"
              onClick={() => void fetchResults()}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 transition-opacity duration-150 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <Zap size={14} />
              <span>Refresh Pool</span>
            </button>
          </div>
        </div>

        {/* Real-time Diagnostics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-[var(--surface-hairline)] text-xs">
          <div className="p-3 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
            <span className="text-xs text-[var(--ink-secondary)] block">Matching results</span>
            <span className="text-base font-bold text-[var(--ink-primary)] font-mono">
              {totalCount.toLocaleString()}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
            <span className="text-xs text-[var(--ink-secondary)] block">Search latency</span>
            <span className="text-base font-bold text-[var(--signal-emerald)] font-mono">
              {executionTimeMs} ms
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
            <span className="text-xs text-[var(--ink-secondary)] block">Verified emails in pool</span>
            <span className="text-base font-bold text-[var(--ink-primary)] font-mono">
              {(facets?.verifiedEmailsCount ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
            <span className="text-xs text-[var(--ink-secondary)] block">Average fit score</span>
            <span className="text-base font-bold text-[var(--signal-amber)] font-mono">
              {facets?.avgLeadScore ?? 0}/100
            </span>
          </div>
        </div>
      </div>

      {/* Success & Error Notifications */}
      <AnimatePresence>
        {claimSuccessMsg && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="p-3.5 rounded-2xl bg-[var(--signal-emerald)]/10 border border-[var(--signal-emerald)]/25 text-[var(--signal-emerald)] text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} />
              <span>{claimSuccessMsg}</span>
            </div>
            <a
              href="/dashboard/pipeline"
              className="inline-flex items-center gap-1 underline font-semibold text-[var(--ink-primary)] hover:text-[var(--signal-emerald)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] rounded"
            >
              <span>Open Pipeline CRM</span>
              <ArrowRight size={12} />
            </a>
          </motion.div>
        )}
        {claimErrorMsg && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="p-3.5 rounded-2xl bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-[var(--signal-crimson)] text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} />
              <span>{claimErrorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setClaimErrorMsg(null)}
              aria-label="Dismiss claim error"
              className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] rounded"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Apollo-Style Multi-Faceted Filter Rail */}
      <div className="p-5 rounded-[var(--radius-cards)] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* A. Search Input */}
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)] pointer-events-none"
            />
            <input
              type="text"
              aria-label="Search company, domain, or city"
              placeholder="Search company, domain, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-14 text-xs rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            />
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              aria-label="Open command search modal"
              className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              ⌘K
            </button>
          </div>

          {/* B. Industry Selector */}
          <div>
            <select
              aria-label="Filter by industry"
              value={selectedIndustry}
              onChange={(e) => {
                setSelectedIndustry(e.target.value);
                setSelectedNiche('all');
              }}
              className="w-full h-9 px-3 text-xs rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--signal-emerald)]/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <option value="all">All Industries</option>
              {facets?.industries.map((ind) => (
                <option key={ind.value} value={ind.value}>
                  {ind.label} ({ind.count})
                </option>
              ))}
            </select>
          </div>

          {/* C. Region (Country / State) */}
          <div className="flex gap-2">
            <select
              aria-label="Filter by country"
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value);
                setSelectedState('all');
              }}
              className="w-1/2 h-9 px-3 text-xs rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--signal-emerald)]/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <option value="all">All countries</option>
              <option value="US">United States</option>
              <option value="GB">United Kingdom</option>
              <option value="CA">Canada</option>
            </select>

            <select
              aria-label="Filter by state"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-1/2 h-9 px-3 text-xs rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--signal-emerald)]/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <option value="all">All states</option>
              {facets?.states.map((st) => (
                <option key={st.value} value={st.value.split(':')[1]}>
                  {st.value} ({st.count})
                </option>
              ))}
            </select>
          </div>

          {/* D. Sort By */}
          <div>
            <select
              aria-label="Sort results"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'score_desc' | 'rating_desc' | 'newest')}
              className="w-full h-9 px-3 text-xs rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--signal-emerald)]/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <option value="score_desc">Highest fit score</option>
              <option value="rating_desc">Highest review rating</option>
              <option value="newest">Recently ingested</option>
            </select>
          </div>
        </div>

        {/* Horizontal Instant Facet Pill Strip (Live Industries, Verified, Missing Pixel Gaps) */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--surface-hairline)]">
          <span className="text-xs font-medium text-[var(--ink-secondary)] mr-1">
            Instant facets:
          </span>

          {(facets?.industries ?? []).slice(0, 6).map((ind) => {
            const active = selectedIndustry === ind.value;
            return (
              <button
                key={ind.value}
                type="button"
                onClick={() => {
                  setSelectedIndustry(active ? 'all' : ind.value);
                  setSelectedNiche('all');
                }}
                className={`px-3 py-1.5 rounded-full text-xs transition-colors duration-150 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                  active
                    ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/40 font-medium'
                    : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
                }`}
              >
                <span>{ind.label}</span>
                <span className="font-mono text-[var(--ink-tertiary)]">
                  {ind.count.toLocaleString()}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setVerifiedOnly((prev) => !prev)}
            className={`px-3 py-1.5 rounded-full text-xs transition-colors duration-150 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
              verifiedOnly
                ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/40 font-medium'
                : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
            }`}
          >
            <ShieldCheck size={12} className="text-[var(--signal-emerald)]" />
            <span>Verified Email</span>
            {facets && (
              <span className="font-mono text-[var(--ink-tertiary)]">
                {facets.verifiedEmailsCount.toLocaleString()}
              </span>
            )}
          </button>
        </div>

        {/* Missing Pixel Gap Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--surface-hairline)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--ink-secondary)] mr-1">
              Missing pixel gaps:
            </span>
            {MISSING_PIXEL_GAPS.map((gap) => {
              const active = excludeTech.includes(gap.id);
              const presentCount = techCountMap.get(gap.id) ?? 0;
              const gapCount = facets ? Math.max(0, facets.totalLeads - presentCount) : null;
              return (
                <button
                  key={gap.id}
                  type="button"
                  onClick={() => toggleExcludeTech(gap.id)}
                  className={`px-3 py-1.5 rounded-full text-xs transition-colors duration-150 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                    active
                      ? 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border border-[var(--signal-amber)]/40 font-medium'
                      : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
                  }`}
                >
                  <AlertTriangle size={12} className="text-[var(--signal-amber)]" />
                  <span>{gap.label}</span>
                  {gapCount !== null && (
                    <span className="font-mono text-[var(--ink-tertiary)]">
                      {gapCount.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-mono text-[var(--ink-secondary)]">
            {executionTimeMs} ms index query
          </span>
        </div>

        {/* Tech Stack Inclusions & Score Slider */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--surface-hairline)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-[var(--ink-secondary)] mr-1">Tech stack:</span>
            {COMMON_TECH_PILLS.map((pill) => {
              const active = selectedTech.includes(pill.id);
              const count = techCountMap.get(pill.id);
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => toggleTech(pill.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-mono transition-colors duration-150 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                    active
                      ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/40'
                      : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${pill.indicatorClass}`} />
                  <span>{pill.label}</span>
                  {count !== undefined && (
                    <span className="text-[var(--ink-tertiary)]">{count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-[var(--ink-secondary)]">Min fit:</span>
              <input
                type="range"
                aria-label="Minimum lead score"
                min="0"
                max="90"
                step="10"
                value={minScore}
                onChange={(e) => setMinScore(parseInt(e.target.value, 10))}
                className="w-24 accent-[var(--signal-emerald)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              />
              <span className="text-xs font-mono text-[var(--signal-emerald)] font-bold min-w-[28px]">
                {minScore}+
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer hover:text-[var(--ink-primary)] transition-colors duration-150">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="rounded border-[var(--surface-hairline)] bg-[var(--surface-void)] accent-[var(--signal-emerald)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              />
              <span>Verified Email Only</span>
            </label>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--surface-hairline)]">
            <span className="text-xs text-[var(--ink-tertiary)]">Active filters:</span>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Query: &quot;{searchQuery.trim()}&quot;</span>
                <X size={11} className="text-[var(--ink-secondary)]" />
              </button>
            )}
            {selectedIndustry !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIndustry('all');
                  setSelectedNiche('all');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Industry: {selectedIndustry}</span>
                <X size={11} className="text-[var(--ink-secondary)]" />
              </button>
            )}
            {selectedNiche !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedNiche('all')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Niche: {selectedNiche}</span>
                <X size={11} className="text-[var(--ink-secondary)]" />
              </button>
            )}
            {selectedCountry !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCountry('all');
                  setSelectedState('all');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Country: {selectedCountry}</span>
                <X size={11} className="text-[var(--ink-secondary)]" />
              </button>
            )}
            {selectedState !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedState('all')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>State: {selectedState}</span>
                <X size={11} className="text-[var(--ink-secondary)]" />
              </button>
            )}
            {minScore > 0 && (
              <button
                type="button"
                onClick={() => setMinScore(0)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Min fit: {minScore}+</span>
                <X size={11} className="text-[var(--ink-secondary)]" />
              </button>
            )}
            {verifiedOnly && (
              <button
                type="button"
                onClick={() => setVerifiedOnly(false)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--signal-emerald)]/15 border border-[var(--signal-emerald)]/40 text-[var(--signal-emerald)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Verified Email</span>
                <X size={11} />
              </button>
            )}
            {excludeTech.map((techId) => (
              <button
                key={`active-gap-${techId}`}
                type="button"
                onClick={() => toggleExcludeTech(techId)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--signal-amber)]/15 border border-[var(--signal-amber)]/40 text-[var(--signal-amber)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Missing {TECH_DISPLAY_NAMES[techId] || techId}</span>
                <X size={11} />
              </button>
            ))}
            {selectedTech.map((techId) => (
              <button
                key={`active-tech-${techId}`}
                type="button"
                onClick={() => toggleTech(techId)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[var(--signal-emerald)]/15 border border-[var(--signal-emerald)]/40 text-[var(--signal-emerald)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <span>Uses {TECH_DISPLAY_NAMES[techId] || techId}</span>
                <X size={11} />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] underline ml-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] rounded"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* 3. Results Table */}
      <div className="rounded-[var(--radius-cards)] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] overflow-hidden">
        {/* Table Top Actions Bar */}
        <div className="p-4 border-b border-[var(--surface-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[var(--ink-primary)] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={leads.length > 0 && selectedLeadIds.size === leads.length}
                onChange={toggleSelectAll}
                className="rounded border-[var(--surface-hairline)] bg-[var(--surface-void)] accent-[var(--signal-emerald)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              />
              <span>
                Select All ({selectedLeadIds.size} of {leads.length} selected)
              </span>
            </label>
            <span className="text-xs font-mono text-[var(--ink-tertiary)]">
              Click any row to open Verification Dossier
            </span>
          </div>

          {selectedLeadIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Target CRM stage"
                value={targetCrmStage}
                onChange={(e) => setTargetCrmStage(e.target.value)}
                className="h-9 px-3 text-xs rounded-full bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <option value="new">Stage: New Opportunity</option>
                <option value="contacted">Stage: Contacted</option>
                <option value="qualified">Stage: Qualified</option>
                <option value="meeting">Stage: Meeting Ready</option>
              </select>

              <button
                type="button"
                onClick={handleClaimSelected}
                disabled={claiming}
                className="h-9 px-4 rounded-full text-xs font-semibold bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 transition-opacity duration-150 flex items-center gap-1.5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                {claiming ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                <span>Claim {selectedLeadIds.size} Leads to CRM</span>
              </button>

              <button
                type="button"
                onClick={exportSelectedCsv}
                className="h-9 px-3.5 rounded-full text-xs font-medium text-[var(--ink-primary)] bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] transition-colors duration-150 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                <Download size={13} />
                <span>Export CSV</span>
              </button>
            </div>
          )}
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <Loader2 size={28} className="animate-spin text-[var(--signal-emerald)] mb-3" />
            <span className="text-sm font-medium text-[var(--ink-primary)]">
              Querying Inverted Index
            </span>
            <span className="text-xs text-[var(--ink-secondary)] font-mono mt-1">
              Scanning multi-million lead partitions
            </span>
          </div>
        ) : leads.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <Building2 size={36} className="mx-auto text-[var(--ink-tertiary)] mb-2" />
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              No Matching Leads Found
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
              Try broadening your filters or resetting the niche/location selector to inspect other
              market segments.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 px-4 py-2 rounded-full text-xs font-medium bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] hover:border-[var(--signal-emerald)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--surface-hairline)] text-xs font-medium text-[var(--ink-secondary)] bg-[var(--surface-void)]">
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4">Company & Identity</th>
                  <th className="py-3 px-4">Niche & Industry</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4">Digital Fit</th>
                  <th className="py-3 px-4">Tech Signals</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-hairline)] font-sans">
                {leads.map((lead) => {
                  const isSelected = selectedLeadIds.has(lead.id);
                  const isInspected = inspectedLead?.id === lead.id;
                  const IndIcon = INDUSTRY_ICONS[lead.parentIndustry] || Building2;

                  return (
                    <tr
                      key={lead.id}
                      tabIndex={0}
                      onClick={() => setInspectedLead(lead)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedLead(lead);
                        }
                      }}
                      className={`cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--signal-emerald)] ${
                        isInspected
                          ? 'bg-[var(--signal-emerald)]/10'
                          : isSelected
                            ? 'bg-[var(--signal-emerald)]/[0.05]'
                            : 'hover:bg-[var(--surface-obsidian)]'
                      }`}
                    >
                      {/* Checkbox */}
                      <td
                        className="py-3.5 px-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.businessName}`}
                          checked={isSelected}
                          onChange={() => toggleSelectLead(lead.id)}
                          className="rounded border-[var(--surface-hairline)] bg-[var(--surface-void)] accent-[var(--signal-emerald)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
                        />
                      </td>

                      {/* Company Info */}
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                          <span>{lead.businessName}</span>
                          {lead.website && (
                            <a
                              href={lead.website}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Open ${lead.businessName} website`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] rounded"
                            >
                              <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-[var(--ink-secondary)]">
                          {lead.email ? (
                            <span className="flex items-center gap-1 text-[var(--signal-emerald)] font-mono">
                              <Mail size={11} />
                              <span>{lead.email}</span>
                            </span>
                          ) : (
                            <span className="text-[var(--ink-tertiary)] font-mono">
                              No direct email
                            </span>
                          )}
                          {lead.phone && (
                            <span className="flex items-center gap-1 font-mono">
                              <Phone size={11} />
                              <span>{lead.phone}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Niche & Industry */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <IndIcon
                            size={13}
                            className="text-[var(--signal-emerald)] shrink-0"
                          />
                          <span className="text-[var(--ink-primary)] font-medium">
                            {lead.categoryDisplayName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] mt-0.5">
                          <span>{lead.parentIndustry}</span>
                          <span className="text-[var(--ink-tertiary)]">/</span>
                          <span>{lead.subCategory}</span>
                        </div>
                      </td>

                      {/* Region */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-[var(--ink-primary)] font-medium">{lead.city}</span>
                        <div className="flex items-center gap-2 text-xs font-mono text-[var(--ink-secondary)] mt-0.5">
                          <span className="px-1.5 py-0.5 rounded bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)]">
                            {lead.countryCode}:{lead.stateCode}
                          </span>
                          {lead.rating && (
                            <span className="text-[var(--signal-amber)] font-semibold">
                              ★ {lead.rating.toFixed(1)} ({lead.reviewCount})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Digital Fit & Score */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <LeadScoreGauge score={lead.leadScore} size={42} strokeWidth={4} />
                          <div>
                            <span className="text-xs font-mono font-bold text-[var(--ink-primary)] block">
                              {lead.leadScore}/100
                            </span>
                            <span className="text-xs text-[var(--ink-secondary)]">
                              {lead.leadScore >= 80
                                ? 'Tier 1 Hot'
                                : lead.leadScore >= 60
                                  ? 'Tier 2 Warm'
                                  : 'Tier 3 Fair'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Tech Signals */}
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="flex flex-wrap gap-1.5">
                          {lead.techStack.length > 0 ? (
                            lead.techStack.map((tech) => (
                              <span
                                key={tech}
                                className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)]"
                              >
                                {TECH_DISPLAY_NAMES[tech] || tech.replace(/_/g, ' ')}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs font-mono text-[var(--ink-tertiary)]">
                              None detected
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setScoutTarget({
                                companyName: lead.businessName,
                                website:
                                  lead.website ||
                                  `https://${lead.businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
                                niche: lead.categoryDisplayName || lead.parentIndustry,
                                id: lead.id,
                              })
                            }
                            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--signal-emerald)]/10 hover:bg-[var(--signal-emerald)]/20 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30 transition-colors duration-150 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
                            title="Autonomous Deep Research & Enrichment Agent"
                          >
                            <Sparkles size={11} />
                            <span>Scout</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void claimSingleLead(lead)}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--surface-obsidian)] hover:bg-[var(--signal-emerald)] hover:text-[var(--signal-emerald-ink)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] transition-colors duration-150 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
                          >
                            <Plus size={11} />
                            <span>Save</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cmd+K Command Search Palette */}
      <CommandSearchModal
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        facets={facets}
        activeFilters={commandActiveFilters}
        onApplyFilter={handleCommandFilter}
      />

      {/* Split-Pane Verification Dossier */}
      <CompanyInspectorDrawer
        lead={inspectedLeadRecord}
        isOpen={!!inspectedLead}
        escapeDisabled={isCommandOpen || Boolean(scoutTarget)}
        onClose={() => setInspectedLead(null)}
        onOpenMeetingModal={() => {
          if (!inspectedLead) return;
          setScoutTarget({
            companyName: inspectedLead.businessName,
            website:
              inspectedLead.website ||
              `https://${inspectedLead.businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
            niche: inspectedLead.categoryDisplayName || inspectedLead.parentIndustry,
            id: inspectedLead.id,
          });
          setInspectedLead(null);
        }}
        onClaimLead={async (id) => {
          const target = leads.find((item) => item.id === id) || inspectedLead;
          if (target && target.id === id) {
            await claimSingleLead(target, { throwOnError: true });
          }
        }}
        isClaimingLead={claiming}
        isLeadClaimed={Boolean(
          inspectedLead &&
            (claimedLeadIds.has(inspectedLead.id) ||
              inspectedLead.claimedByUserIds.includes('usr_default_agent'))
        )}
        onToggleICP={async (record) => {
          setIcpOverrides((prev) => ({
            ...prev,
            [record.id]: !(prev[record.id] ?? record.icp ?? false),
          }));
        }}
      />

      {/* Autonomous Scout Agent Drawer */}
      <AgentThoughtDrawer
        isOpen={!!scoutTarget}
        onClose={() => setScoutTarget(null)}
        targetCompany={scoutTarget?.companyName || ''}
        targetWebsite={scoutTarget?.website || ''}
        targetNiche={scoutTarget?.niche}
        leadId={scoutTarget?.id}
        onEnriched={() => {
          void fetchResults();
        }}
      />
    </div>
  );
}
