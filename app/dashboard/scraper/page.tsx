'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Play,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';
import { findLocationPreset, LOCATION_PRESETS } from '@/lib/location-presets';
import {
  BUSINESS_NICHE_CATALOG,
  filterPrefixFirst,
  searchWorldLocations,
  WORLD_CITIES_AND_COUNTRIES,
  type WorldLocationOption,
} from '@/lib/search-suggestions';
import type { ScrapeJobRecord } from '@/lib/store';
import type { BackendHealthResponse, BackendSourceType } from '@/lib/backend-client';
import { LinkedInAccountCard } from '@/components/integrations/linkedin-account-card';
import { LiveTelemetryPanel } from '@/components/scraper/live-telemetry-panel';
import { LiveAgentActivity } from '@/components/scraper/live-agent-activity';
import {
  SOURCE_DETAILS,
  SOURCE_ICONS,
} from '@/components/scraper/waterfall-source-matrix';

type Job = ScrapeJobRecord;
type WizardStep = 1 | 2 | 3;

type FilterState = {
  minRating: number;
  minReviews: number;
  hasPhone: boolean;
  hasEmail: boolean;
  hasWebsite: boolean;
};

const DEFAULT_LOCATION = LOCATION_PRESETS[0];

const DEFAULT_FILTERS: FilterState = {
  minRating: 0,
  minReviews: 0,
  hasPhone: false,
  hasEmail: false,
  hasWebsite: false,
};

const CATEGORY_TABS = ['all', 'Local Search', 'Decision Makers', 'B2B & Tech', 'High-Intent'] as const;
const RESULT_PRESETS = [10, 25, 50, 100];

const STATUS_LABELS: Record<Job['status'], string> = {
  pending: 'Waiting',
  running: 'Searching',
  completed: 'Done',
  failed: 'Failed',
  cancelled: 'Stopped',
};

const SOURCE_NOTE: Partial<Record<BackendSourceType, string>> = {
  google: 'No API key',
  linkedin: 'X-Ray',
  linkedin_jobs: 'Fast API',
};

function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusClasses(status: Job['status']): string {
  switch (status) {
    case 'running':
    case 'pending':
      return 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)]';
    case 'completed':
      return 'border-emerald-600/25 bg-emerald-500/10 text-emerald-700';
    case 'failed':
      return 'border-[var(--signal-crimson)]/30 bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)]';
    case 'cancelled':
      return 'border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/10 text-[var(--signal-amber)]';
  }
}

export default function ScraperHubPage() {
  const reduced = useReducedMotion();

  // View state: null = Apollo tool cards grid; source = 3-step guided wizard
  const [selectedTool, setSelectedTool] = useState<BackendSourceType | null>(null);
  const [step, setStep] = useState<WizardStep>(1);
  const [category, setCategory] = useState<(typeof CATEGORY_TABS)[number]>('all');
  const [logsOpen, setLogsOpen] = useState(false);

  // Query state
  const [businessType, setBusinessType] = useState('');
  const [location, setLocation] = useState(DEFAULT_LOCATION.label);
  const [target, setTarget] = useState({
    lat: DEFAULT_LOCATION.lat,
    lng: DEFAULT_LOCATION.lng,
    label: DEFAULT_LOCATION.label,
  });
  const [radiusKm, setRadiusKm] = useState(15);
  const [maxResults, setMaxResults] = useState(25);
  const [forceScrape, setForceScrape] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  // Autocomplete
  const [showBizDropdown, setShowBizDropdown] = useState(false);
  const [showLocDropdown, setShowLocDropdown] = useState(false);
  const [locResults, setLocResults] = useState<WorldLocationOption[]>(
    WORLD_CITIES_AND_COUNTRIES.slice(0, 8)
  );
  const [searchingLoc, setSearchingLoc] = useState(false);

  // Jobs, logs, health
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedJobLogs, setSelectedJobLogs] = useState<string[]>([]);
  const [backendLogs, setBackendLogs] = useState<string[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pollingPaused, setPollingPaused] = useState(false);
  const [pollWarning, setPollWarning] = useState<string | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [launching, setLaunching] = useState(false);
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const offlineFailuresRef = useRef(0);
  const allSources = useMemo(() => Object.keys(SOURCE_DETAILS) as BackendSourceType[], []);

  const visibleSources = useMemo(() => {
    if (category === 'all') return allSources;
    return allSources.filter((key) => SOURCE_DETAILS[key].category === category);
  }, [allSources, category]);

  const activeMeta = selectedTool ? SOURCE_DETAILS[selectedTool] : null;
  const activeJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || jobs[0] || null,
    [jobs, selectedJobId]
  );
  const isRunning = useMemo(
    () => jobs.some((j) => j.status === 'running' || j.status === 'pending'),
    [jobs]
  );

  const bizSuggestions = useMemo(() => {
    const pool = activeMeta
      ? [...activeMeta.suggestions, ...BUSINESS_NICHE_CATALOG]
      : BUSINESS_NICHE_CATALOG;
    return filterPrefixFirst(Array.from(new Set(pool)), businessType, (item) => item, 6);
  }, [activeMeta, businessType]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.hasEmail) n += 1;
    if (filters.hasPhone) n += 1;
    if (filters.hasWebsite) n += 1;
    if (filters.minRating > 0) n += 1;
    return n;
  }, [filters]);

  const runLocationSearch = useCallback(async (query: string) => {
    setSearchingLoc(true);
    try {
      const results = await searchWorldLocations(query);
      setLocResults(results);
    } finally {
      setSearchingLoc(false);
    }
  }, []);

  useEffect(() => {
    if (!showLocDropdown) return;
    const t = window.setTimeout(() => void runLocationSearch(location), 180);
    return () => window.clearTimeout(t);
  }, [location, showLocDropdown, runLocationSearch]);

  const checkHealth = useCallback(async (manual = false) => {
    if (manual) {
      setHealthLoading(true);
      offlineFailuresRef.current = 0;
    }
    try {
      const res = await fetch('/api/backend-health', { cache: 'no-store' });
      const data = (await res.json()) as BackendHealthResponse;
      setBackendHealth(data);
      offlineFailuresRef.current = data.online
        ? 0
        : Math.min(offlineFailuresRef.current + 1, 4);
    } catch {
      setBackendHealth({ online: false, url: 'http://localhost:4000', mode: 'standalone_backend' });
      offlineFailuresRef.current = Math.min(offlineFailuresRef.current + 1, 4);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const pollJobsAndLogs = useCallback(async (focusJobId?: string | null) => {
    const targetId = focusJobId !== undefined ? focusJobId : selectedJobId;
    try {
      const [jobsRes, logsRes] = await Promise.allSettled([
        fetch('/api/scraper/jobs', { cache: 'no-store' }),
        fetch('/api/backend-logs', { cache: 'no-store' }),
      ]);

      if (jobsRes.status === 'fulfilled' && jobsRes.value.ok) {
        const jobsData = (await jobsRes.value.json()) as { jobs?: Job[] };
        if (Array.isArray(jobsData.jobs)) {
          setJobs(jobsData.jobs);
          setPollWarning(null);
          setSelectedJobId((cur) => {
            if (cur) return cur;
            const live = jobsData.jobs?.find((j) => j.status === 'running' || j.status === 'pending');
            return live ? live.id : null;
          });
          if (targetId) {
            const matched = jobsData.jobs.find((j) => j.id === targetId);
            if (matched?.logs?.length) setSelectedJobLogs(matched.logs);
            else if (matched?.progressMessage) setSelectedJobLogs([matched.progressMessage]);
          }
        }
      } else if (jobsRes.status === 'rejected') {
        setPollWarning('Unable to refresh recent searches.');
      }

      if (logsRes.status === 'fulfilled' && logsRes.value.ok) {
        const logsData = (await logsRes.value.json()) as { logs?: string[] };
        if (Array.isArray(logsData.logs)) {
          setBackendLogs(logsData.logs);
          setLastSyncedAt(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          );
        }
      }
    } catch {
      setPollWarning('Sync interrupted. Retrying automatically.');
    }
  }, [selectedJobId]);

  useEffect(() => {
    void checkHealth(false);
    void pollJobsAndLogs();
  }, [checkHealth, pollJobsAndLogs]);

  useEffect(() => {
    if (pollingPaused) return;
    const delayMs = isRunning
      ? 2000
      : backendHealth?.online
        ? 10000
        : Math.min(60000, 10000 * Math.pow(2, Math.max(0, offlineFailuresRef.current - 1)));
    const timer = window.setTimeout(() => {
      void pollJobsAndLogs();
      void checkHealth(false);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [backendHealth?.online, isRunning, pollingPaused, pollJobsAndLogs, checkHealth, lastSyncedAt, jobs]);

  const openTool = (source: BackendSourceType) => {
    setSelectedTool(source);
    setStep(1);
    setError(null);
    setNotice(null);
    const suggestion = SOURCE_DETAILS[source].suggestions[0];
    if (!businessType.trim() && suggestion) {
      setBusinessType(suggestion);
    }
  };

  const selectPresetLocation = (label: string) => {
    setLocation(label);
    const preset = findLocationPreset(label);
    if (preset) setTarget({ lat: preset.lat, lng: preset.lng, label: preset.label });
  };

  const startScrape = async (event?: FormEvent) => {
    if (event) event.preventDefault();
    if (!selectedTool || !businessType.trim() || !location.trim() || isRunning || launching) return;

    setLaunching(true);
    setError(null);
    setNotice(null);
    setSelectedJobLogs([
      `Starting ${SOURCE_DETAILS[selectedTool].label} search for "${businessType.trim()}" in "${location.trim()}"...`,
    ]);

    try {
      const response = await fetch('/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataSource: selectedTool,
          businessType: businessType.trim(),
          location: location.trim(),
          radius: radiusKm,
          maxResults,
          targetLat: target.lat,
          targetLng: target.lng,
          forceScrape,
          filters: {
            ...filters,
            apolloApiKey:
              typeof window !== 'undefined' ? localStorage.getItem('APOLLO_API_KEY') || '' : '',
          },
        }),
      });

      const data = (await response.json()) as {
        job?: Job;
        error?: string;
        fromDatabase?: boolean;
        count?: number;
        existingDbCount?: number;
        neededCount?: number;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Could not start search.');
      }

      if (data.job) {
        setJobs((prev) => [data.job!, ...prev.filter((item) => item.id !== data.job!.id)]);
        setSelectedJobId(data.job.id);
      }

      if (data.fromDatabase) {
        setNotice(`Found ${data.count ?? 0} matching leads instantly from your database.`);
      } else {
        setNotice(
          `Started ${SOURCE_DETAILS[selectedTool].label} for up to ${data.neededCount ?? maxResults} leads in ${location.trim()}.`
        );
        void pollJobsAndLogs(data.job?.id);
      }
      setSelectedTool(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start search.';
      setError(msg);
      setSelectedJobLogs([`ERROR: ${msg}`]);
    } finally {
      setLaunching(false);
    }
  };

  const cancelScrape = async (jobId: string) => {
    if (!jobId || cancellingJobId === jobId) return;
    setCancellingJobId(jobId);
    setError(null);
    try {
      const res = await fetch('/api/scraper/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to stop search.');
      setNotice('Stop requested.');
      void pollJobsAndLogs(jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to stop search.');
    } finally {
      setCancellingJobId(null);
    }
  };

  const backendOnline = Boolean(backendHealth?.online);
  const progressRatio = activeJob
    ? activeJob.status === 'completed'
      ? 1
      : activeJob.status === 'pending'
        ? 0.15
        : Math.max(0.18, Math.min(0.95, (activeJob.resultsCount ?? 0) / Math.max(1, maxResults)))
    : 0;

  return (
    <div className="space-y-8">
      {/* Clean Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--surface-hairline)] pb-6">
        <div className="max-w-xl">
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)] sm:text-4xl">
            Lead Finder
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
            Pick a source tool, enter who you want to reach, and let Ghost collect verified leads in 3 simple steps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 font-mono text-xs ${
              backendOnline
                ? 'border-emerald-600/25 bg-emerald-500/10 text-emerald-700'
                : 'border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/10 text-[var(--signal-amber)]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                backendOnline ? 'bg-emerald-600' : 'bg-[var(--signal-amber)]'
              }`}
              aria-hidden="true"
            />
            {healthLoading && !backendHealth
              ? 'Checking engine'
              : backendOnline
                ? 'Engine ready'
                : 'Engine offline'}
          </span>
          <button
            type="button"
            onClick={() => {
              void checkHealth(true);
              void pollJobsAndLogs();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      {/* Feedback notices */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--signal-crimson)]/30 bg-[var(--signal-crimson)]/10 px-4 py-3 text-sm text-[var(--signal-crimson)]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={16} aria-hidden="true" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={16} aria-hidden="true" />
            {notice}
          </span>
          <Link href="/dashboard/leads" className="shrink-0 text-xs font-medium underline">
            View leads
          </Link>
        </div>
      )}

      {/* Live animated Ghost Agent visual stage (replaces flat progress bar) */}
      {activeJob && (activeJob.status === 'running' || activeJob.status === 'pending') && (
        <LiveAgentActivity
          query={activeJob.query || 'Searching leads...'}
          sourceLabel={activeMeta?.label || 'Source'}
          status={activeJob.status}
          progressMessage={activeJob.progressMessage}
          resultsCount={activeJob.resultsCount ?? 0}
          targetCount={maxResults}
          stopping={cancellingJobId === activeJob.id}
          onStop={() => void cancelScrape(activeJob.id)}
        />
      )}

      {/* Main area: Apollo Tool Grid OR 3-Step Guided Wizard */}
      <AnimatePresence mode="wait">
        {!selectedTool ? (
          <motion.section
            key="tool-grid"
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-5"
          >
            {/* Simple category pills */}
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab;
                const count =
                  tab === 'all'
                    ? allSources.length
                    : allSources.filter((k) => SOURCE_DETAILS[k].category === tab).length;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setCategory(tab)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white'
                        : 'border-[var(--surface-hairline)] bg-[var(--surface-carbon)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {tab === 'all' ? 'All tools' : tab}
                    <span className="font-mono text-[10px] opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Separate clean Apollo-style card per scraper tool */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSources.map((sourceKey) => {
                const meta = SOURCE_DETAILS[sourceKey];
                const Icon = SOURCE_ICONS[sourceKey];
                const note = SOURCE_NOTE[sourceKey];
                return (
                  <button
                    key={sourceKey}
                    type="button"
                    onClick={() => openTool(sourceKey)}
                    className="group flex h-full flex-col justify-between rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 text-left shadow-[var(--elevation-card)] transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[var(--signal-emerald)]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] transition-colors group-hover:text-[var(--signal-emerald)]">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                            sourceKey === 'google'
                              ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)]'
                              : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {note || meta.category}
                        </span>
                      </div>

                      <h2 className="mt-4 text-base font-medium text-[var(--ink-primary)]">
                        {meta.label}
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {meta.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--surface-hairline)] pt-3.5">
                      <span className="truncate font-mono text-[11px] text-[var(--ink-tertiary)]">
                        {meta.suggestions.slice(0, 2).join(', ')}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--ink-primary)] group-hover:text-[var(--signal-emerald)]">
                        Use tool
                        <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.section>
        ) : (
          <motion.section
            key={`wizard-${selectedTool}`}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="mx-auto max-w-3xl rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 shadow-[var(--elevation-card)] sm:p-8"
          >
            {/* Wizard header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--surface-hairline)] pb-5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedTool(null)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  <ArrowLeft size={13} aria-hidden="true" />
                  All tools
                </button>
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
                    {activeMeta?.label}
                  </h2>
                  {selectedTool === 'google' && (
                    <p className="text-xs text-[var(--signal-emerald)]">
                      No Google Maps API key required
                    </p>
                  )}
                </div>
              </div>

              {/* 3-step indicator */}
              <div className="flex items-center gap-1.5" role="navigation" aria-label="Search steps">
                {([1, 2, 3] as WizardStep[]).map((num) => {
                  const labels: Record<WizardStep, string> = {
                    1: 'Target',
                    2: 'Filters',
                    3: 'Launch',
                  };
                  const current = step === num;
                  const done = step > num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setStep(num)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                        current
                          ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white'
                          : done
                            ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)]'
                            : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-tertiary)]'
                      }`}
                    >
                      {done ? <Check size={12} aria-hidden="true" /> : <span className="font-mono">{num}</span>}
                      <span>{labels[num]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={startScrape} className="mt-6 space-y-6">
              {/* Step 1: What & Where */}
              {step === 1 && (
                <div className="space-y-5">
                  <div className="relative space-y-2">
                    <label
                      htmlFor="scraper-query"
                      className="block text-sm font-medium text-[var(--ink-primary)]"
                    >
                      Who or what business are you looking for?
                    </label>
                    <div className="relative">
                      <Search
                        size={15}
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
                      />
                      <input
                        id="scraper-query"
                        type="text"
                        value={businessType}
                        onFocus={() => setShowBizDropdown(true)}
                        onBlur={() => window.setTimeout(() => setShowBizDropdown(false), 140)}
                        onChange={(e) => setBusinessType(e.target.value)}
                        placeholder={activeMeta?.placeholder || 'e.g. Dentists, SaaS founders, Roofers'}
                        className="h-11 w-full rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-void)] pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
                      />
                    </div>
                    {showBizDropdown && bizSuggestions.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-1.5 shadow-[var(--elevation-modal)]">
                        {bizSuggestions.map((item) => (
                          <button
                            key={item}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setBusinessType(item);
                              setShowBizDropdown(false);
                            }}
                            className="flex w-full items-center rounded-xl px-3 py-2 text-left text-sm text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)]"
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    )}
                    {activeMeta && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeMeta.suggestions.slice(0, 5).map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setBusinessType(s)}
                            className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 py-1 text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative space-y-2">
                    <label
                      htmlFor="scraper-location"
                      className="block text-sm font-medium text-[var(--ink-primary)]"
                    >
                      Where should we search?
                    </label>
                    <div className="relative">
                      <MapPin
                        size={15}
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
                      />
                      <input
                        id="scraper-location"
                        type="text"
                        value={location}
                        onFocus={() => setShowLocDropdown(true)}
                        onBlur={() => window.setTimeout(() => setShowLocDropdown(false), 160)}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Miami, FL or London, UK"
                        className="h-11 w-full rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-void)] pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
                      />
                    </div>
                    {showLocDropdown && (
                      <div className="absolute z-20 mt-1 w-full rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-1.5 shadow-[var(--elevation-modal)]">
                        {searchingLoc ? (
                          <p className="px-3 py-2 text-xs text-[var(--ink-tertiary)]">Searching places...</p>
                        ) : (
                          locResults.slice(0, 6).map((loc) => (
                            <button
                              key={`${loc.label}-${loc.lat}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setLocation(loc.label);
                                setTarget({ lat: loc.lat, lng: loc.lng, label: loc.label });
                                setShowLocDropdown(false);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)]"
                            >
                              <span>{loc.label}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {LOCATION_PRESETS.slice(0, 5).map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => selectPresetLocation(preset.label)}
                          className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                            location === preset.label
                              ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white'
                              : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedTool === 'linkedin' && <LinkedInAccountCard />}

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={!businessType.trim() || !location.trim()}
                      onClick={() => setStep(2)}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--ink-primary)] px-6 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                      Next: Filters
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2: Count & Filters */}
              {step === 2 && (
                <div className="space-y-6">
                  <div className="space-y-2.5">
                    <span className="block text-sm font-medium text-[var(--ink-primary)]">
                      How many leads do you want?
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {RESULT_PRESETS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setMaxResults(n)}
                          className={`h-10 rounded-full border px-5 font-mono text-sm transition-colors ${
                            maxResults === n
                              ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white'
                              : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] hover:border-[var(--ink-secondary)]'
                          }`}
                        >
                          {n} leads
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <span className="block text-sm font-medium text-[var(--ink-primary)]">
                      Only keep leads that include (optional)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { key: 'hasEmail', label: 'Must have email' },
                          { key: 'hasPhone', label: 'Must have phone' },
                          { key: 'hasWebsite', label: 'Must have website' },
                        ] as const
                      ).map(({ key, label }) => {
                        const on = filters[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setFilters((f) => ({ ...f, [key]: !f[key] }))}
                            className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${
                              on
                                ? 'border-[var(--signal-emerald)] bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)]'
                                : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {on && <Check size={14} aria-hidden="true" />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="space-y-1.5 text-sm">
                      <span className="font-medium text-[var(--ink-primary)]">Minimum rating</span>
                      <select
                        value={filters.minRating}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, minRating: Number(e.target.value) }))
                        }
                        className="h-10 w-full rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 text-sm text-[var(--ink-primary)]"
                      >
                        <option value={0}>Any rating</option>
                        <option value={3.5}>3.5 stars and up</option>
                        <option value={4}>4.0 stars and up</option>
                        <option value={4.5}>4.5 stars and up</option>
                      </select>
                    </label>

                    {selectedTool === 'google' && (
                      <label className="space-y-1.5 text-sm">
                        <span className="font-medium text-[var(--ink-primary)]">
                          Search radius ({radiusKm} km)
                        </span>
                        <input
                          type="range"
                          min={5}
                          max={50}
                          step={5}
                          value={radiusKm}
                          onChange={(e) => setRadiusKm(Number(e.target.value))}
                          className="mt-2 w-full accent-[var(--signal-emerald)]"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-5 text-sm font-medium text-[var(--ink-primary)]"
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--ink-primary)] px-6 text-sm font-medium text-white transition-opacity hover:opacity-90"
                    >
                      Next: Review
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Review & Launch */}
              {step === 3 && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-5 space-y-2">
                    <p className="text-base text-[var(--ink-primary)]">
                      Find <strong className="font-semibold">{maxResults}</strong>{' '}
                      <strong className="font-semibold">{businessType.trim()}</strong> in{' '}
                      <strong className="font-semibold">{location.trim()}</strong> using{' '}
                      <strong className="font-semibold">{activeMeta?.label}</strong>.
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {activeFilterCount > 0
                        ? `${activeFilterCount} filter${activeFilterCount > 1 ? 's' : ''} applied.`
                        : 'No extra filters applied.'}
                      {selectedTool === 'google'
                        ? ' Runs through Ghost stealth browser — no Google Maps API key needed.'
                        : ''}
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={forceScrape}
                      onChange={(e) => setForceScrape(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--signal-emerald)]"
                    />
                    Skip saved database matches and run a fresh search
                  </label>

                  {!backendOnline && (
                    <p className="rounded-xl border border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/10 px-4 py-2.5 text-xs text-[var(--ink-primary)]">
                      Scraper engine on port 4000 is currently offline. Database cache matches can still load instantly.
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-5 text-sm font-medium text-[var(--ink-primary)]"
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={launching || isRunning}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-7 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      {launching ? (
                        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Play size={14} aria-hidden="true" />
                      )}
                      {launching ? 'Starting...' : isRunning ? 'Search running...' : 'Start search'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Clean Recent Searches */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            Recent searches
          </h2>
          <Link
            href="/dashboard/leads"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            Open Leads CRM
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {pollWarning && (
          <p className="text-xs text-[var(--signal-amber)]">{pollWarning}</p>
        )}

        {jobs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-6 py-10 text-center text-sm text-[var(--ink-secondary)]">
            No searches yet. Pick any tool above to find your first batch of leads.
          </div>
        ) : (
          <div className="divide-y divide-[var(--surface-hairline)] overflow-hidden rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)]">
            {jobs.slice(0, 8).map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[var(--surface-obsidian)]/60"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[var(--ink-primary)]">
                    {job.query || job.businessType || 'Lead search'}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-tertiary)]">
                    <span>{job.location || 'Lead search'}</span>
                    <span>{formatDateShort(job.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[var(--ink-primary)]">
                    {job.resultsCount ?? 0} leads
                  </span>
                  <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${statusClasses(job.status)}`}>
                    {STATUS_LABELS[job.status]}
                  </span>
                  {job.status === 'completed' && (
                    <Link
                      href="/dashboard/leads"
                      className="text-xs font-medium text-[var(--signal-emerald)] hover:underline"
                    >
                      View
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Collapsible Developer Logs & Engine Health (hidden by default for normal users) */}
      <section className="overflow-hidden rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)]">
        <button
          type="button"
          onClick={() => setLogsOpen((open) => !open)}
          aria-expanded={logsOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[var(--surface-obsidian)]/60"
        >
          <span className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
            <Terminal size={15} className="text-[var(--ink-tertiary)]" aria-hidden="true" />
            Technical logs &amp; engine health
          </span>
          {logsOpen ? (
            <ChevronUp size={16} className="text-[var(--ink-tertiary)]" aria-hidden="true" />
          ) : (
            <ChevronDown size={16} className="text-[var(--ink-tertiary)]" aria-hidden="true" />
          )}
        </button>

        {logsOpen && (
          <div className="border-t border-[var(--surface-hairline)] p-5">
            <LiveTelemetryPanel
              jobLogs={selectedJobLogs}
              jobStatus={activeJob?.status || 'idle'}
              isRunning={isRunning}
              progress={Math.round(progressRatio * 100)}
              sourceLabel={activeMeta?.label || 'All tools'}
              backendOnline={backendOnline}
              onRetryHealth={() => void checkHealth(true)}
              externalBackendLogs={backendLogs}
              disableInternalPolling
              externalLastSyncedAt={lastSyncedAt}
              pollingPaused={pollingPaused}
              onTogglePollingPaused={() => setPollingPaused((p) => !p)}
            />
          </div>
        )}
      </section>
    </div>
  );
}
