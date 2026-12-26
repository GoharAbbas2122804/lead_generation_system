'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useDebounce } from '@/lib/hooks/use-debounce';
import { EmptyState } from '@/components/ui/empty-state';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  ExternalLink,
  Filter,
  Loader2,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  X,
  Building2,
  Briefcase,
  Phone,
  Tag,
  Sparkles,
  Database,
} from 'lucide-react';
import { ExportLeadsDialog } from '@/components/export-leads-dialog';
import { AIGatewayCard } from '@/components/ai-gateway-card';
import { BatchAiProfilerDialog } from '@/components/batch-ai-profiler-dialog';
import { LeadVerifyDialog } from '@/components/crm/lead-verify-dialog';
import { PearlButton } from '@/components/ui/pearl-button';
import type { LeadRecord } from '@/lib/store';

type Stage = LeadRecord['stage'];
const STAGES: Stage[] = [
  'new',
  'contacted',
  'engaged',
  'qualified',
  'meeting',
  'proposal',
  'negotiation',
  'won',
  'lost',
];

const stageLabel = (stage: string) => stage.replace(/_/g, ' ');
const normalizeWebsite = (website: string) => (website.startsWith('http') ? website : `https://${website}`);
const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

const SOURCE_LABELS: Record<string, { label: string; color: string }> = {
  google: { label: 'Google Maps', color: '#34d399' },
  google_maps: { label: 'Google Maps', color: '#34d399' },
  clutch: { label: 'Clutch.co', color: '#60a5fa' },
  g2: { label: 'G2.com', color: '#fb923c' },
  crunchbase: { label: 'Crunchbase', color: '#2dd4bf' },
  linkedin: { label: 'LinkedIn', color: '#38bdf8' },
  apollo: { label: 'Apollo.io', color: '#a78bfa' },
  indeed: { label: 'Indeed', color: '#818cf8' },
  zillow: { label: 'Zillow', color: '#f59e0b' },
  yelp: { label: 'Yelp', color: '#f87171' },
  yellowpages: { label: 'YellowPages', color: '#facc15' },
};

export function LeadsWorkspace({ mode = 'list' }: { mode?: 'list' | 'verify' }) {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [totalLeads, setTotalLeads] = useState<number>(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 280);
  const [submittedQuery, setSubmittedQuery] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSource, setSelectedSource] = useState('all');
  const [activeLead, setActiveLead] = useState<LeadRecord | null>(null);
  const [modalStage, setModalStage] = useState<Stage>('new');
  const [modalNotes, setModalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [batchProfilerOpen, setBatchProfilerOpen] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);

  useEffect(() => {
    setSubmittedQuery(debouncedQuery.trim());
  }, [debouncedQuery]);

  const fetchLeads = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (selectedStage !== 'all') params.set('stage', selectedStage);
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (selectedSource !== 'all') params.set('source', selectedSource);
      if (submittedQuery) params.set('search', submittedQuery);
      const response = await fetch(`/api/leads?${params.toString()}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      const data = (await response.json()) as {
        leads?: LeadRecord[];
        nextCursor?: string | null;
        total?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || 'Failed to load leads.');
      setLeads(data.leads || []);
      setNextCursor(data.nextCursor ?? null);
      setTotalLeads(typeof data.total === 'number' ? data.total : (data.leads?.length ?? 0));
    } catch (fetchError) {
      if (fetchError instanceof DOMException && fetchError.name === 'AbortError') return;
      setError(fetchError instanceof Error ? fetchError.message : 'Failed to load leads.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [selectedCategory, selectedSource, selectedStage, submittedQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLeads();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [fetchLeads]);

  useEffect(() => {
    if (!activeLead) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveLead(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeLead]);

  const categories = useMemo(
    () => Array.from(new Set(leads.map((lead) => lead.category).filter(Boolean))).sort(),
    [leads]
  );
  const sources = useMemo(
    () => Array.from(new Set(leads.map((lead) => lead.source).filter(Boolean))).sort(),
    [leads]
  );

  const wonCount = leads.filter((lead) => lead.stage === 'won').length;
  const verifiedCount = leads.filter((lead) => lead.isEmailVerified).length;
  const averageScore = leads.length
    ? Math.round(leads.reduce((sum, lead) => sum + (lead.leadScore || 0), 0) / leads.length)
    : 0;
  const hasFilters = Boolean(
    submittedQuery || selectedStage !== 'all' || selectedCategory !== 'all' || selectedSource !== 'all'
  );

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  };

  const openLead = (lead: LeadRecord) => {
    setActiveLead(lead);
    setModalStage(lead.stage);
    setModalNotes(lead.notes || '');
    setSaved(false);
  };

  const loadMoreLeads = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ limit: '50', cursor: nextCursor });
      if (selectedStage !== 'all') params.set('stage', selectedStage);
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (selectedSource !== 'all') params.set('source', selectedSource);
      if (submittedQuery) params.set('search', submittedQuery);
      const response = await fetch(`/api/leads?${params.toString()}`, { cache: 'no-store' });
      const data = (await response.json()) as {
        leads?: LeadRecord[];
        nextCursor?: string | null;
        total?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || 'Failed to load more leads.');
      setLeads((current) => [...current, ...(data.leads || [])]);
      setNextCursor(data.nextCursor ?? null);
      if (typeof data.total === 'number') setTotalLeads(data.total);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load more leads.');
    } finally {
      setLoadingMore(false);
    }
  };

  const saveLead = async () => {
    if (!activeLead) return;
    const prevLead = activeLead;
    const optimisticPatch = {
      stage: modalStage,
      notes: modalNotes,
      updatedAt: new Date().toISOString(),
    };

    // Optimistic UI update immediately; rolls back if API fails
    setSaving(true);
    setError('');
    setLeads((current) =>
      current.map((lead) => (lead.id === prevLead.id ? { ...lead, ...optimisticPatch } : lead))
    );
    setActiveLead((current) => (current ? { ...current, ...optimisticPatch } : current));

    try {
      const response = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: prevLead.id, stage: modalStage, notes: modalNotes }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Failed to save lead.');
      setSaved(true);
    } catch (saveError) {
      // Roll back optimistic state cleanly
      setLeads((current) =>
        current.map((lead) => (lead.id === prevLead.id ? prevLead : lead))
      );
      setActiveLead(prevLead);
      setSaved(false);
      setError(saveError instanceof Error ? saveError.message : 'Failed to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const getSourceBadge = (source: string) => {
    const info = SOURCE_LABELS[source.toLowerCase()] || { label: source, color: '#94a3b8' };
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: '10px',
          fontWeight: 600,
          textTransform: 'uppercase',
          padding: '2px 7px',
          borderRadius: '999px',
          background: 'rgba(255, 255, 255, 0.06)',
          color: info.color,
          border: `1px solid ${info.color}33`,
        }}
      >
        <span
          style={{
            width: '5px',
            height: '5px',
            borderRadius: '50%',
            background: info.color,
          }}
        />
        {info.label}
      </span>
    );
  };

  return (
    <div className="page-stack">
      <BatchAiProfilerDialog
        leads={leads}
        isOpen={batchProfilerOpen}
        onClose={() => setBatchProfilerOpen(false)}
        onComplete={() => void fetchLeads()}
      />
      <LeadVerifyDialog
        leads={leads}
        isOpen={verifyDialogOpen}
        onClose={() => setVerifyDialogOpen(false)}
        onComplete={() => void fetchLeads()}
      />
      <section className="page-heading" data-reveal="title">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            {mode === 'verify' ? 'Verify & profile' : 'Leads CRM'}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {mode === 'verify'
              ? 'Clean invalid emails and enrich profiles.'
              : 'All saved prospects in one searchable list.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/database"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] transition-colors no-underline"
          >
            <Database size={13} className="text-[var(--ink-secondary)]" />
            <span>B2B Database</span>
            <ArrowUpRight size={13} className="text-[var(--ink-tertiary)]" />
          </Link>
          <button
            type="button"
            onClick={() => setVerifyDialogOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--signal-emerald)] bg-[var(--signal-emerald)] px-3.5 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 cursor-pointer transition-colors"
            title="Strip dummy emails, verify via SMTP/MX, and optionally generate AI lead profiles"
          >
            <ShieldCheck size={14} />
            <span>Verify &amp; Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setBatchProfilerOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] cursor-pointer transition-colors"
            title="Profile leads, match services, and generate short intros with AI Gateway"
          >
            <Sparkles size={14} className="text-[var(--ink-secondary)]" />
            <span>AI Gateway Profiler</span>
          </button>
          <ExportLeadsDialog leads={leads} scopeLabel={hasFilters ? 'Filtered leads' : 'All leads'} />
        </div>
      </section>

      {mode === 'verify' && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5">
            <div>
              <h2 className="font-serif text-lg font-normal text-[var(--ink-primary)]">Email verification</h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Check MX, SPF, and SMTP deliverability across {leads.length} loaded leads ({verifiedCount} verified).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVerifyDialogOpen(true)}
              className="mt-4 inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-4 py-2 text-xs font-medium text-[var(--signal-emerald-ink)]"
            >
              <ShieldCheck size={14} /> Run verifier
            </button>
          </div>
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5">
            <div>
              <h2 className="font-serif text-lg font-normal text-[var(--ink-primary)]">Batch profiler</h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Score leads (avg {averageScore}/100) and generate short outreach briefs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBatchProfilerOpen(true)}
              className="mt-4 inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-carbon)]"
            >
              <Sparkles size={14} /> Run profiler
            </button>
          </div>
        </section>
      )}

      {mode === 'list' && (
      <>
      <section className="flex flex-wrap items-center gap-2 font-mono text-xs">
        <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-1 tabular-nums text-[var(--ink-primary)]">
          {leads.length}{totalLeads > leads.length ? ` / ${totalLeads}` : ''} leads
        </span>
        <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-1 tabular-nums text-[var(--ink-secondary)]">
          {verifiedCount} verified
        </span>
        <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-1 tabular-nums text-[var(--ink-secondary)]">
          Avg {averageScore}
        </span>
        <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3 py-1 tabular-nums text-emerald-700">
          {wonCount} won
        </span>
      </section>

      <section className="hidden" aria-hidden="true">
        <div className="metric-card">
          <span>Total records</span>
          <strong>{leads.length}</strong>
          <small>In current view</small>
        </div>
        <div className="metric-card">
          <span>Avg. lead score</span>
          <strong>{averageScore}</strong>
          <small>Quality signal</small>
        </div>
        <div className="metric-card">
          <span>Verified contacts</span>
          <strong>{verifiedCount}</strong>
          <small>Verified deliverable</small>
        </div>
        <div className="metric-card">
          <span>Won deals</span>
          <strong>{wonCount}</strong>
          <small>Closed conversions</small>
        </div>
      </section>

      <section className="toolbar-panel" data-scroll-reveal>
        <form onSubmit={submitSearch} className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search business, role, city, email, phone, or source"
            aria-label="Search leads"
          />
          <button type="submit" className="search-submit">
            Search
          </button>
        </form>

        <div className="filter-row">
          <span className="filter-label">
            <Filter size={14} />
            Filters
          </span>

          {/* Source Filter */}
          <select
            value={selectedSource}
            onChange={(event) => setSelectedSource(event.target.value)}
            aria-label="Filter by data source"
          >
            <option value="all">All Sources</option>
            <option value="google">Google Maps</option>
            <option value="clutch">Clutch.co (Agencies)</option>
            <option value="g2">G2.com (SaaS)</option>
            <option value="crunchbase">AngelList / Crunchbase</option>
            <option value="linkedin">LinkedIn</option>
            <option value="apollo">Apollo.io</option>
            <option value="indeed">Indeed (Hiring)</option>
            <option value="zillow">Zillow / Realtor</option>
            <option value="yelp">Yelp</option>
            {sources
              .filter(
                (s) =>
                  ![
                    'google',
                    'google_maps',
                    'clutch',
                    'g2',
                    'crunchbase',
                    'linkedin',
                    'apollo',
                    'indeed',
                    'zillow',
                    'yelp',
                  ].includes(s.toLowerCase())
              )
              .map((s) => (
                <option key={s} value={s}>
                  {s.toUpperCase()}
                </option>
              ))}
          </select>

          {/* Stage Filter */}
          <select
            value={selectedStage}
            onChange={(event) => setSelectedStage(event.target.value)}
            aria-label="Filter by pipeline stage"
          >
            <option value="all">All stages</option>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stageLabel(stage)}
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              className="clear-filter"
              onClick={() => {
                setQuery('');
                setSubmittedQuery('');
                setSelectedStage('all');
                setSelectedCategory('all');
                setSelectedSource('all');
              }}
            >
              Clear filters <X size={13} />
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="data-card" data-scroll-reveal>
        <div className="table-meta">
          <div>
            <strong>
              {loading
                ? 'Refreshing…'
                : `${leads.length}${totalLeads > leads.length ? ` of ${totalLeads}` : ''} record${leads.length === 1 ? '' : 's'}`}
            </strong>
          </div>
          <span className="table-hint">Click any row to view complete contact intelligence</span>
        </div>

        {loading ? (
          <div className="p-4">
            <TableRowsSkeleton rows={6} />
          </div>
        ) : leads.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={hasFilters ? Search : MapPin}
              title={hasFilters ? 'No leads match this view' : 'Your lead database is empty'}
              description={
                hasFilters
                  ? 'Try widening your filters or clearing search terms to see more leads.'
                  : 'Run a scrape from the Scraper Hub to begin populating intelligence.'
              }
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSubmittedQuery('');
                      setSelectedStage('all');
                      setSelectedCategory('all');
                      setSelectedSource('all');
                    }}
                    className="cursor-pointer rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-carbon)]"
                  >
                    Clear filters
                  </button>
                ) : (
                  <Link
                    href="/dashboard/scraper"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-4 py-1.5 text-xs font-medium text-[var(--signal-emerald-ink)]"
                  >
                    Open Scraper Hub <ArrowUpRight size={13} />
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Lead / Business</th>
                  <th>Source</th>
                  <th>Location</th>
                  <th>Contact</th>
                  <th>Signal</th>
                  <th>Stage</th>
                  <th>Added</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    tabIndex={0}
                    role="button"
                    className="cursor-pointer transition-colors"
                    onClick={() => openLead(lead)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openLead(lead);
                      }
                    }}
                  >
                    <td>
                      <div className="business-cell">
                        <div className="business-avatar">{lead.businessName.slice(0, 1).toUpperCase()}</div>
                        <div>
                          <strong>{lead.businessName}</strong>
                          {lead.summary && (
                            <p
                              className="text-[11px] text-[var(--ink-secondary)] mt-0.5 mb-0.5 max-w-[300px] overflow-hidden text-ellipsis whitespace-nowrap italic"
                              title={lead.summary}
                            >
                              &ldquo;{lead.summary}&rdquo;
                            </p>
                          )}
                          <span className="inline-flex items-center gap-2">
                            <span>{lead.category || 'Lead record'}</span>
                            <span className="inline-flex items-center gap-1">
                              <Star size={11} fill="currentColor" />
                              {lead.rating || 0} ({lead.reviewCount || 0})
                            </span>
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>{getSourceBadge(lead.source || 'google_maps')}</td>
                    <td>
                      <span className="cell-primary">{lead.city || lead.state || 'United States'}</span>
                      <span className="cell-secondary">{lead.address || 'Address on file'}</span>
                    </td>
                    <td>
                      <span className="cell-primary">{lead.email || lead.phone || 'Contact pending'}</span>
                      <span className="cell-secondary">
                        {lead.website ? (
                          <span className="text-[var(--signal-emerald)]">Website verified</span>
                        ) : (
                          'No domain captured'
                        )}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`score-pill ${
                          lead.leadScore >= 85 ? 'high' : lead.leadScore >= 60 ? 'medium' : ''
                        }`}
                      >
                        {lead.leadScore}
                        <small>/100</small>
                      </span>
                    </td>
                    <td>
                      <span className={`stage-pill stage-${lead.stage}`}>{stageLabel(lead.stage)}</span>
                    </td>
                    <td>
                      <span className="cell-secondary">{formatDate(lead.createdAt)}</span>
                    </td>
                    <td>
                      <ChevronRight size={16} className="row-arrow" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {nextCursor && (
              <div className="flex items-center justify-center border-t border-[var(--surface-hairline)] py-4">
                <button
                  type="button"
                  onClick={loadMoreLeads}
                  disabled={loadingMore}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-carbon)] disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {loadingMore ? 'Loading more…' : `Load more (${Math.max(0, totalLeads - leads.length)} remaining)`}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      </>
      )}

      {/* ── Lead Detail Modal ── */}
      {activeLead && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActiveLead(null);
          }}
        >
          <section
            className="lead-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lead-modal-title"
            style={{
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'min(90vh, 850px)',
              height: 'auto',
              overflow: 'hidden',
            }}
          >
            <header className="lead-modal-header">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {getSourceBadge(activeLead.source || 'google_maps')}
                </div>
                <h2 id="lead-modal-title">{activeLead.businessName}</h2>
                <p className="flex flex-wrap items-center gap-x-2">
                  <span>{activeLead.category || 'Prospect'}</span>
                  <span className="text-[var(--ink-tertiary)]">/</span>
                  <span>{activeLead.city || 'United States'}</span>
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setActiveLead(null)}
                aria-label="Close lead profile"
              >
                <X size={18} />
              </button>
            </header>

            <div
              className="lead-modal-body"
              style={{
                flex: '1 1 auto',
                minHeight: 0,
                overflowY: 'auto',
              }}
            >
              {/* AI Gateway Intelligence & Offered Services */}
              <div style={{ marginBottom: '18px' }}>
                <AIGatewayCard
                  lead={activeLead}
                  onUpdateLead={(updated) => {
                    setActiveLead(updated);
                    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
                  }}
                />
              </div>

              <div className="profile-signal">
                <div>
                  <span>Lead Score</span>
                  <strong>{activeLead.leadScore}</strong>
                  <small>Conversion signal</small>
                </div>
                <div>
                  <span>Reputation</span>
                  <strong>
                    <Star size={17} fill="currentColor" />
                    {activeLead.rating || 0}
                  </strong>
                  <small>{activeLead.reviewCount || 0} reviews</small>
                </div>
              </div>

              <div className="profile-grid">
                <div className="profile-section">
                  <p className="section-label">Contact Intelligence</p>
                  <div className="detail-list">
                    <div>
                      <MapPin size={15} />
                      <span>
                        <b>Address</b>
                        {activeLead.address || 'Not captured'}
                      </span>
                    </div>
                    <div>
                      <Phone size={15} />
                      <span>
                        <b>Direct Phone</b>
                        {activeLead.phone || 'Not captured'}
                      </span>
                    </div>
                    <div>
                      <Mail size={15} />
                      <span>
                        <b>Primary Email</b>
                        {activeLead.email || 'Not discovered'}
                      </span>
                    </div>
                    <div>
                      <ShieldCheck size={15} />
                      <span>
                        <b>Verification</b>
                        {activeLead.isEmailVerified ? (
                          <span className="text-[var(--signal-emerald)] font-semibold">SMTP verified</span>
                        ) : (
                          'Standard format'
                        )}
                      </span>
                    </div>
                    <div>
                      <ExternalLink size={15} />
                      <span>
                        <b>Website / Profile</b>
                        {activeLead.website ? (
                          <a href={normalizeWebsite(activeLead.website)} target="_blank" rel="noreferrer">
                            Open Website <ArrowUpRight size={13} />
                          </a>
                        ) : activeLead.mapsUrl ? (
                          <a href={activeLead.mapsUrl} target="_blank" rel="noreferrer">
                            Open Profile Listing <ArrowUpRight size={13} />
                          </a>
                        ) : (
                          'Not captured'
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Tags */}
                  {activeLead.tags && activeLead.tags.length > 0 && (
                    <div className="mt-3.5">
                      <span className="text-[11px] text-[var(--ink-secondary)] block mb-1.5 font-medium">
                        Metadata Tags
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {activeLead.tags.map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] bg-[var(--surface-obsidian)] px-2 py-0.5 rounded border border-[var(--surface-hairline)] text-[var(--ink-secondary)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="profile-section">
                  <p className="section-label">Pipeline Control</p>
                  <label className="field-label" htmlFor="stage">
                    Stage
                  </label>
                  <select
                    id="stage"
                    value={modalStage}
                    onChange={(event) => setModalStage(event.target.value as Stage)}
                  >
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {stageLabel(stage)}
                      </option>
                    ))}
                  </select>

                  <label className="field-label" htmlFor="notes">
                    Context Notes
                  </label>
                  <textarea
                    id="notes"
                    value={modalNotes}
                    onChange={(event) => setModalNotes(event.target.value)}
                    rows={6}
                    placeholder="Add context for next outbound pitch…"
                  />
                </div>
              </div>
            </div>

            <footer className="lead-modal-footer">
              <span className="save-status">
                {saved && (
                  <>
                    <Check size={14} />
                    Changes saved
                  </>
                )}
              </span>
              <div>
                <PearlButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveLead(null)}
                  label="Close"
                />
                <PearlButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={saveLead}
                  disabled={saving}
                  icon={saving ? <Loader2 className="spin" size={14} /> : undefined}
                  label="Save changes"
                />
              </div>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
