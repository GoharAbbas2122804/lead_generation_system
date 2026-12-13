'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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

export default function LeadsDatabasePage() {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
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

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (selectedStage !== 'all') params.set('stage', selectedStage);
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (selectedSource !== 'all') params.set('source', selectedSource);
      if (submittedQuery) params.set('search', submittedQuery);
      const response = await fetch(`/api/leads?${params.toString()}`, { cache: 'no-store' });
      const data = (await response.json()) as { leads?: LeadRecord[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Failed to load leads.');
      setLeads(data.leads || []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Failed to load leads.');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedSource, selectedStage, submittedQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLeads();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchLeads]);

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

  const saveLead = async () => {
    if (!activeLead) return;
    setSaving(true);
    try {
      const response = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeLead.id, stage: modalStage, notes: modalNotes }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Failed to save lead.');
      setLeads((current) =>
        current.map((lead) =>
          lead.id === activeLead.id
            ? { ...lead, stage: modalStage, notes: modalNotes, updatedAt: new Date().toISOString() }
            : lead
        )
      );
      setActiveLead((current) => (current ? { ...current, stage: modalStage, notes: modalNotes } : current));
      setSaved(true);
    } catch (saveError) {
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
          <p className="eyebrow">Prospecting / Multi-Source Table</p>
          <h1>Leads Database</h1>
          <p>Every lead across Maps, Clutch, G2, Crunchbase, LinkedIn, Apollo, Indeed, and Zillow.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Link
            href="/dashboard/database"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              background: 'rgba(52, 211, 153, 0.12)',
              color: '#34d399',
              textDecoration: 'none',
              transition: 'background 0.2s ease, border-color 0.2s ease',
            }}
          >
            <Database size={13} />
            <span>Search 10M+ B2B Database &rarr;</span>
          </Link>
          <button
            type="button"
            onClick={() => setVerifyDialogOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              background: 'rgba(52, 211, 153, 0.12)',
              color: '#34d399',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Strip dummy emails, verify via SMTP/MX, and optionally generate AI lead profiles"
          >
            <ShieldCheck size={14} />
            <span>Verify &amp; Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setBatchProfilerOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(155, 135, 255, 0.35)',
              background: 'rgba(155, 135, 255, 0.12)',
              color: '#d8b4fe',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Profile leads, match services, and generate short intros with AI Gateway"
          >
            <Sparkles size={14} />
            <span>AI Gateway Profiler</span>
          </button>
          <ExportLeadsDialog leads={leads} scopeLabel={hasFilters ? 'Filtered leads' : 'All leads'} />
        </div>
      </section>

      <section className="metric-strip" data-stagger>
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
            <span className="eyebrow">Active Records</span>
            <strong>{loading ? 'Refreshing…' : `${leads.length} record${leads.length === 1 ? '' : 's'}`}</strong>
          </div>
          <span className="table-hint">Click any row to view complete contact intelligence</span>
        </div>

        {loading ? (
          <div className="loading-state">
            <Loader2 className="spin" size={22} />
            <span>Loading lead intelligence…</span>
          </div>
        ) : leads.length === 0 ? (
          <div className="empty-state">
            <Search size={24} />
            <strong>{hasFilters ? 'No leads match this view' : 'Your lead database is empty'}</strong>
            <span>
              {hasFilters
                ? 'Try widening your filters or clearing search terms.'
                : 'Run a scrape from the Scraper Hub to begin populating intelligence.'}
            </span>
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
                  <tr key={lead.id} onClick={() => openLead(lead)}>
                    <td>
                      <div className="business-cell">
                        <div className="business-avatar">{lead.businessName.slice(0, 1).toUpperCase()}</div>
                        <div>
                          <strong>{lead.businessName}</strong>
                          {lead.summary && (
                            <p
                              style={{
                                fontSize: '11px',
                                color: '#94a3b8',
                                margin: '2px 0 3px',
                                maxWidth: '300px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                fontStyle: 'italic',
                              }}
                              title={lead.summary}
                            >
                              &ldquo;{lead.summary}&rdquo;
                            </p>
                          )}
                          <span>
                            {lead.category || 'Lead record'} · <Star size={11} fill="currentColor" />{' '}
                            {lead.rating || 0} ({lead.reviewCount || 0})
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
                          <span style={{ color: '#80e2b2' }}>Website verified</span>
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
          </div>
        )}
      </section>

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
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span className="eyebrow">Lead Profile</span>
                  {getSourceBadge(activeLead.source || 'google_maps')}
                </div>
                <h2 id="lead-modal-title">{activeLead.businessName}</h2>
                <p>
                  {activeLead.category || 'Prospect'} · {activeLead.city || 'United States'}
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
                          <span style={{ color: '#34d399', fontWeight: 600 }}>100% Verified Deliverable</span>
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
                    <div style={{ marginTop: '14px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          color: '#8c95a6',
                          display: 'block',
                          marginBottom: '6px',
                          fontWeight: 500,
                        }}
                      >
                        Metadata Tags
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {activeLead.tags.map((tag) => (
                          <span
                            key={tag}
                            style={{
                              fontSize: '11px',
                              background: 'rgba(255, 255, 255, 0.05)',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              color: '#d1d5db',
                            }}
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
