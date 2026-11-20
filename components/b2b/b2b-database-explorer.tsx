'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Filter,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Download,
  Building2,
  Mail,
  Phone,
  Globe,
  Plus,
  ShieldCheck,
  Zap,
  RotateCcw,
  Layers,
  ChevronDown,
  Loader2,
  Stethoscope,
  Car,
  Home,
  Scale,
  Flame,
  Code,
  Utensils,
  Share2,
} from 'lucide-react';
import type { GlobalLeadRecord, B2BFacets } from '@/lib/b2b/types';
import { LeadScoreGauge } from '@/components/crm/lead-score-gauge';
import { AgentThoughtDrawer } from '@/components/agents/agent-thought-drawer';

const INDUSTRY_ICONS: Record<string, typeof Building2> = {
  Healthcare: Stethoscope,
  Automotive: Car,
  'Real Estate': Home,
  'Legal & Finance': Scale,
  'Home Services': Flame,
  Technology: Code,
  Hospitality: Utensils,
};

const COMMON_TECH_PILLS = [
  { id: 'meta_pixel', label: 'Meta Pixel', color: '#1877F2' },
  { id: 'ga4', label: 'Google Analytics 4', color: '#F9AB00' },
  { id: 'wordpress', label: 'WordPress', color: '#21759B' },
  { id: 'shopify', label: 'Shopify', color: '#96BF48' },
  { id: 'nextjs', label: 'Next.js', color: '#FFFFFF' },
  { id: 'webflow', label: 'Webflow', color: '#4353FF' },
  { id: 'hubspot', label: 'HubSpot', color: '#FF7A59' },
];

export function B2BDatabaseExplorer() {
  const [leads, setLeads] = useState<GlobalLeadRecord[]>([]);
  const [facets, setFacets] = useState<B2BFacets | null>(null);
  const [loading, setLoading] = useState(true);
  const [executionTimeMs, setExecutionTimeMs] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState('all');
  const [selectedNiche, setSelectedNiche] = useState('all');
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [minScore, setMinScore] = useState<number>(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'score_desc' | 'rating_desc' | 'newest'>('score_desc');

  // Multi-Selection & Claiming
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [claiming, setClaiming] = useState(false);
  const [claimSuccessMsg, setClaimSuccessMsg] = useState<string | null>(null);
  const [targetCrmStage, setTargetCrmStage] = useState('new');
  const [scoutTarget, setScoutTarget] = useState<{ companyName: string; website: string; niche?: string; id?: string } | null>(null);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedIndustry !== 'all') params.set('industry', selectedIndustry);
      if (selectedNiche !== 'all') params.set('niche', selectedNiche);
      if (selectedCountry !== 'all') params.set('country', selectedCountry);
      if (selectedState !== 'all') params.set('state', selectedState);
      if (selectedTech.length > 0) params.set('tech', selectedTech.join(','));
      if (minScore > 0) params.set('minScore', minScore.toString());
      if (verifiedOnly) params.set('verifiedOnly', 'true');
      params.set('sortBy', sortBy);
      params.set('limit', '50');

      const res = await fetch(`/api/b2b-database/search?${params.toString()}`);
      const data = await res.json();

      if (data.success) {
        setLeads(data.leads || []);
        setTotalCount(data.total || 0);
        setExecutionTimeMs(data.executionTimeMs || 0);
        if (data.facets) setFacets(data.facets);
      }
    } catch (err) {
      console.error('Failed to query B2B database:', err);
    } finally {
      setLoading(false);
    }
  }, [
    searchQuery,
    selectedIndustry,
    selectedNiche,
    selectedCountry,
    selectedState,
    selectedTech,
    minScore,
    verifiedOnly,
    sortBy,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchResults();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchResults]);

  const toggleTech = (techId: string) => {
    setSelectedTech((prev) =>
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

  const handleClaimSelected = async () => {
    if (selectedLeadIds.size === 0) return;
    setClaiming(true);
    setClaimSuccessMsg(null);
    try {
      const res = await fetch('/api/b2b-database/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: Array.from(selectedLeadIds),
          targetStage: targetCrmStage,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setClaimSuccessMsg(
          `Successfully claimed ${data.claimedCount} leads into your CRM (${targetCrmStage.toUpperCase()} stage)!`
        );
        setSelectedLeadIds(new Set());
        fetchResults();
        setTimeout(() => setClaimSuccessMsg(null), 6000);
      }
    } catch (err) {
      console.error('Failed to claim leads:', err);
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
    setMinScore(0);
    setVerifiedOnly(false);
    setSortBy('score_desc');
  };

  return (
    <div className="space-y-6">
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER COMMAND COCKPIT
          ───────────────────────────────────────────────────────────── */}
      <div className="surface-card p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-emerald-500/10 via-blue-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 rounded text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Master directory (10M+ pool)
              </span>
              <span className="px-2 py-0.5 rounded text-xs text-[#979799] bg-white/5 border border-white/10">
                CQRS separated
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <span>B2B Market Database & Prospector</span>
              <span className="text-xs font-normal text-emerald-400 bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-800/40 inline-flex items-center gap-1">
                <Zap size={11} />
                <span>{executionTimeMs}ms query latency</span>
              </span>
            </h1>
            <p className="text-sm text-[#979799] mt-1 max-w-2xl">
              Query multi-million verified B2B entities across Dentists, Car Rentals, Real Estate,
              and 12+ industry ontologies with sub-10ms inverted index filtering.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={resetFilters}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#979799] hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center gap-1.5"
            >
              <RotateCcw size={13} />
              Reset Filters
            </button>
            <button
              onClick={fetchResults}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-black transition-colors flex items-center gap-1.5 shadow-[0_0_15px_rgba(52,211,153,0.3)]"
            >
              <Zap size={14} />
              Refresh Pool
            </button>
          </div>
        </div>

        {/* Real-time Diagnostics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/5 text-xs">
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
            <span className="text-xs text-[#979799] block">Matching results</span>
            <span className="text-base font-bold text-white">{totalCount.toLocaleString()}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
            <span className="text-xs text-[#979799] block">Search latency</span>
            <span className="text-base font-bold text-emerald-400 font-mono">{executionTimeMs} ms</span>
          </div>
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
            <span className="text-xs text-[#979799] block">Verified emails in pool</span>
            <span className="text-base font-bold text-blue-400 font-mono">
              {facets?.verifiedEmailsCount || 0}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
            <span className="text-xs text-[#979799] block">Average fit score</span>
            <span className="text-base font-bold text-purple-400 font-mono">{facets?.avgLeadScore || 0}/100</span>
          </div>
        </div>
      </div>

      {/* Success Notification */}
      <AnimatePresence>
        {claimSuccessMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} />
              <span>{claimSuccessMsg}</span>
            </div>
            <a
              href="/dashboard/pipeline"
              className="text-[11px] underline font-semibold text-emerald-300 hover:text-white"
            >
              Open Pipeline CRM &rarr;
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────────
          2. MULTI-FACETED FILTER MATRIX
          ───────────────────────────────────────────────────────────── */}
      <div className="surface-card p-5 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* A. Search Input */}
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#979799]"
            />
            <input
              type="text"
              placeholder="Search company, domain, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-black/40 border border-white/10 text-white placeholder-[#979799] focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          {/* B. Industry / Niche Selector */}
          <div>
            <select
              value={selectedIndustry}
              onChange={(e) => {
                setSelectedIndustry(e.target.value);
                setSelectedNiche('all');
              }}
              className="w-full px-3 py-2 text-xs rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-emerald-500/50 cursor-pointer"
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
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value);
                setSelectedState('all');
              }}
              className="w-1/2 px-3 py-2 text-xs rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-emerald-500/50 cursor-pointer"
            >
              <option value="all">All countries</option>
              <option value="US">United States</option>
              <option value="GB">United Kingdom</option>
              <option value="CA">Canada</option>
            </select>

            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-1/2 px-3 py-2 text-xs rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-emerald-500/50 cursor-pointer"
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
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-emerald-500/50 cursor-pointer"
            >
              <option value="score_desc">Highest fit score</option>
              <option value="rating_desc">Highest review rating</option>
              <option value="newest">Recently ingested</option>
            </select>
          </div>
        </div>

        {/* Tech Stack Pills & Score Slider */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/5">
          {/* Tech Stack Multi-Select Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono text-[#979799] mr-1">Tech Stack:</span>
            {COMMON_TECH_PILLS.map((pill) => {
              const active = selectedTech.includes(pill.id);
              return (
                <button
                  key={pill.id}
                  onClick={() => toggleTech(pill.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-white/5 text-[#979799] hover:text-white border border-white/10'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: pill.color }}
                  />
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Quick Filter Toggles */}
          <div className="flex items-center gap-4">
            {/* Min Score Slider */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[#979799]">Min Fit:</span>
              <input
                type="range"
                min="0"
                max="90"
                step="10"
                value={minScore}
                onChange={(e) => setMinScore(parseInt(e.target.value, 10))}
                className="w-24 accent-emerald-500 cursor-pointer"
              />
              <span className="text-xs font-mono text-emerald-400 font-bold min-w-[20px]">
                {minScore}+
              </span>
            </div>

            {/* Verified Email Toggle */}
            <label className="flex items-center gap-2 text-xs text-[#979799] cursor-pointer hover:text-white transition-colors">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
              />
              <span>Verified Email Only</span>
            </label>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. RESULTS TABLE
          ───────────────────────────────────────────────────────────── */}
      <div className="surface-card rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] overflow-hidden">
        {/* Table Top Actions Bar */}
        <div className="p-4 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-white font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={leads.length > 0 && selectedLeadIds.size === leads.length}
                onChange={toggleSelectAll}
                className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
              />
              <span>
                Select All ({selectedLeadIds.size} of {leads.length} selected)
              </span>
            </label>
          </div>

          {selectedLeadIds.size > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={targetCrmStage}
                onChange={(e) => setTargetCrmStage(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none"
              >
                <option value="new">Stage: New Opportunity</option>
                <option value="contacted">Stage: Contacted</option>
                <option value="qualified">Stage: Qualified</option>
                <option value="meeting">Stage: Meeting Ready</option>
              </select>

              <button
                onClick={handleClaimSelected}
                disabled={claiming}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-black transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {claiming ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                Claim {selectedLeadIds.size} Leads to CRM
              </button>

              <button
                onClick={exportSelectedCsv}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/10 transition-colors flex items-center gap-1.5"
              >
                <Download size={13} />
                Export CSV
              </button>
            </div>
          )}
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <Loader2 size={28} className="animate-spin text-emerald-400 mb-3" />
            <span className="text-sm font-medium text-white">Querying Inverted Index...</span>
            <span className="text-xs text-[#979799] font-mono mt-1">
              Scanning multi-million lead partitions
            </span>
          </div>
        ) : leads.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <Building2 size={36} className="mx-auto text-zinc-600 mb-2" />
            <h3 className="text-sm font-semibold text-white">No Matching Leads Found</h3>
            <p className="text-xs text-[#979799] max-w-sm mx-auto">
              Try broadening your filters or resetting the niche/location selector to inspect other
              market segments.
            </p>
            <button
              onClick={resetFilters}
              className="mt-3 px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/10 text-white hover:bg-white/15"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/5 text-[11px] font-mono uppercase tracking-wider text-[#979799] bg-black/20">
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4">Company & Identity</th>
                  <th className="py-3 px-4">Niche & Industry</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4">Digital Fit</th>
                  <th className="py-3 px-4">Tech Signals</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-sans">
                {leads.map((lead) => {
                  const isSelected = selectedLeadIds.has(lead.id);
                  const IndIcon = INDUSTRY_ICONS[lead.parentIndustry] || Building2;

                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-white/[0.02] transition-colors ${
                        isSelected ? 'bg-emerald-500/[0.04]' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectLead(lead.id)}
                          className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                        />
                      </td>

                      {/* Company Info */}
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <span>{lead.businessName}</span>
                          {lead.website && (
                            <a
                              href={lead.website}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#979799] hover:text-white transition-colors"
                            >
                              <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-[#979799]">
                          {lead.email ? (
                            <span className="flex items-center gap-1 text-emerald-400 font-mono">
                              <Mail size={11} />
                              {lead.email}
                            </span>
                          ) : (
                            <span className="text-zinc-500 font-mono">No direct email</span>
                          )}
                          {lead.phone && (
                            <span className="flex items-center gap-1 font-mono">
                              <Phone size={11} />
                              {lead.phone}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Niche & Industry */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <IndIcon size={13} className="text-emerald-400 shrink-0" />
                          <span className="text-white font-medium">
                            {lead.categoryDisplayName}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[#979799] block mt-0.5">
                          {lead.parentIndustry} &bull; {lead.subCategory}
                        </span>
                      </td>

                      {/* Region */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-white font-medium">{lead.city}</span>
                        <div className="flex items-center gap-1 text-[10px] font-mono text-[#979799] mt-0.5">
                          <span className="px-1.5 py-0.2 rounded bg-white/5 text-zinc-300">
                            {lead.countryCode}:{lead.stateCode}
                          </span>
                          {lead.rating && (
                            <span className="text-amber-400 font-semibold">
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
                            <span className="text-[11px] font-mono font-bold text-white block">
                              {lead.leadScore}/100
                            </span>
                            <span className="text-[9px] font-mono text-[#979799] uppercase">
                              {lead.leadScore >= 80 ? 'Tier 1 Hot' : lead.leadScore >= 60 ? 'Tier 2 Warm' : 'Tier 3 Fair'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Tech Signals */}
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="flex flex-wrap gap-1">
                          {lead.techStack.length > 0 ? (
                            lead.techStack.map((tech) => (
                              <span
                                key={tech}
                                className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-white/5 border border-white/10 text-zinc-300 uppercase"
                              >
                                {tech.replace('_', ' ')}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] font-mono text-zinc-500">None detected</span>
                          )}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setScoutTarget({
                                companyName: lead.businessName,
                                website: lead.website || `https://${lead.businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
                                niche: lead.categoryDisplayName || lead.parentIndustry,
                                id: lead.id,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/40 transition-colors inline-flex items-center gap-1"
                            title="Autonomous Deep Research & Enrichment Agent"
                          >
                            <Sparkles size={11} className="text-emerald-400" />
                            Scout
                          </button>

                          <button
                            onClick={async () => {
                              setClaiming(true);
                              try {
                                const res = await fetch('/api/b2b-database/claim', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ leadIds: [lead.id], targetStage: 'new' }),
                                });
                                const data = await res.json();
                                if (data.success) {
                                  setClaimSuccessMsg(`Claimed ${lead.businessName} to your CRM!`);
                                  setTimeout(() => setClaimSuccessMsg(null), 5000);
                                }
                              } finally {
                                setClaiming(false);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-emerald-500 hover:text-black text-white border border-white/10 transition-colors inline-flex items-center gap-1"
                          >
                            <Plus size={11} />
                            Save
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

      {/* Autonomous Scout Agent Drawer */}
      <AgentThoughtDrawer
        isOpen={!!scoutTarget}
        onClose={() => setScoutTarget(null)}
        targetCompany={scoutTarget?.companyName || ''}
        targetWebsite={scoutTarget?.website || ''}
        targetNiche={scoutTarget?.niche}
        leadId={scoutTarget?.id}
        onEnriched={() => {
          fetchResults();
        }}
      />
    </div>
  );
}
