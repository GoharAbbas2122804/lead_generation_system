'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Filter,
  LayoutGrid,
  Loader2,
  MapPin,
  Play,
  RefreshCw,
  Search,
  Square,
  X,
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
import {
  SOURCE_DETAILS,
  SOURCE_ICONS,
  WaterfallSourceMatrix,
} from '@/components/scraper/waterfall-source-matrix';

type Job = ScrapeJobRecord;

type FilterState = {
  minRating: number;
  minReviews: number;
  hasPhone: boolean;
  hasEmail: boolean;
  hasWebsite: boolean;
  hourlyRate: string;
  minProjectSize: string;
  jobTitle: string;
  fundingStage: string;
  hiringRole: string;
  propertyType: string;
};

type RunMeta = {
  jobId: string;
  quota: number;
  existingDbCount: number;
  neededCount: number;
  fromDatabase: boolean;
};

const DEFAULT_LOCATION = LOCATION_PRESETS[0];

const DEFAULT_FILTERS: FilterState = {
  minRating: 0,
  minReviews: 0,
  hasPhone: false,
  hasEmail: false,
  hasWebsite: false,
  hourlyRate: '',
  minProjectSize: '',
  jobTitle: '',
  fundingStage: '',
  hiringRole: '',
  propertyType: '',
};

const STATUS_LABELS: Record<Job['status'], string> = {
  pending: 'Queued',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

const INPUT_CLASS =
  `w-full h-10 px-3 rounded-[10px] bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] transition-colors hover:border-[var(--ink-secondary)]/40 ${FOCUS_RING}`;

function formatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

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

function statusPillClasses(status: Job['status']): string {
  switch (status) {
    case 'running':
    case 'pending':
      return 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/35';
    case 'completed':
      return 'bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] border-[var(--signal-emerald)]/30';
    case 'failed':
      return 'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)] border-[var(--signal-crimson)]/35';
    case 'cancelled':
      return 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/35';
  }
}

export default function ScraperHubPage() {
  const shouldReduceMotion = useReducedMotion();

  // Workbench configuration state
  const [dataSource, setDataSource] = useState<BackendSourceType>('google');
  const [sourceCategory, setSourceCategory] = useState<string>('all');
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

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

  // Autocomplete dropdown state
  const [showBusinessDropdown, setShowBusinessDropdown] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [locationResults, setLocationResults] = useState<WorldLocationOption[]>(
    WORLD_CITIES_AND_COUNTRIES.slice(0, 12)
  );
  const [searchingLocation, setSearchingLocation] = useState(false);
  const businessDropdownRef = useRef<HTMLDivElement>(null);
  const locationDropdownRef = useRef<HTMLDivElement>(null);

  // Jobs, telemetry & health state (single poller)
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [runMetaByJobId, setRunMetaByJobId] = useState<Record<string, RunMeta>>({});
  const [selectedJobLogs, setSelectedJobLogs] = useState<string[]>([]);
  const [backendLogs, setBackendLogs] = useState<string[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pollingPaused, setPollingPaused] = useState(false);
  const [pollWarning, setPollWarning] = useState<string | null>(null);

  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const offlineFailuresRef = useRef(0);

  // Action feedback state (separate from background polling errors)
  const [launching, setLaunching] = useState(false);
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeSourceMeta = SOURCE_DETAILS[dataSource];
  const ActiveSourceIcon = SOURCE_ICONS[dataSource];

  const activeJob = useMemo(() => {
    if (!selectedJobId) return null;
    return jobs.find((item) => item.id === selectedJobId) || null;
  }, [jobs, selectedJobId]);

  const activeJobMeta = activeJob ? runMetaByJobId[activeJob.id] : undefined;
  const isRunning = activeJob?.status === 'running' || activeJob?.status === 'pending';

  // Use the job's saved quota as progress denominator instead of the live slider value
  const activeJobQuota = activeJobMeta?.quota ?? null;
  const progressPercent = useMemo(() => {
    if (!activeJob) return 0;
    if (activeJob.status === 'completed') return 100;
    if (activeJob.status === 'failed' || activeJob.status === 'cancelled') {
      if (activeJobQuota && activeJobQuota > 0) {
        return Math.min(100, Math.round((activeJob.resultsCount / activeJobQuota) * 100));
      }
      return 0;
    }
    if (activeJobQuota && activeJobQuota > 0) {
      return Math.min(98, Math.round((activeJob.resultsCount / activeJobQuota) * 100));
    }
    return activeJob.resultsCount > 0 ? Math.min(95, activeJob.resultsCount * 4) : 0;
  }, [activeJob, activeJobQuota]);

  const nicheSuggestions = useMemo(() => {
    const merged = Array.from(new Set([...activeSourceMeta.suggestions, ...BUSINESS_NICHE_CATALOG]));
    if (!businessType.trim()) return activeSourceMeta.suggestions;
    return filterPrefixFirst(merged, businessType, (item) => item, 10);
  }, [activeSourceMeta.suggestions, businessType]);

  // Outside click handlers for autocomplete dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const node = event.target as Node;
      if (businessDropdownRef.current && !businessDropdownRef.current.contains(node)) {
        setShowBusinessDropdown(false);
      }
      if (locationDropdownRef.current && !locationDropdownRef.current.contains(node)) {
        setShowLocationDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Escape key closes source matrix drawer
  useEffect(() => {
    if (!matrixOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMatrixOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [matrixOpen]);

  // Debounced world location search
  const runLocationSearch = useCallback(async (query: string) => {
    setSearchingLocation(true);
    try {
      const results = await searchWorldLocations(query);
      setLocationResults(results);
    } finally {
      setSearchingLocation(false);
    }
  }, []);

  useEffect(() => {
    if (!showLocationDropdown) return;
    const timer = window.setTimeout(() => {
      void runLocationSearch(location);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [location, showLocationDropdown, runLocationSearch]);

  // Backend health check
  const checkHealth = useCallback(async (manual = false) => {
    if (manual) {
      setHealthLoading(true);
      offlineFailuresRef.current = 0;
    }
    try {
      const res = await fetch('/api/backend-health', { cache: 'no-store' });
      const data = (await res.json()) as BackendHealthResponse;
      setBackendHealth(data);
      if (data.online) {
        offlineFailuresRef.current = 0;
      } else {
        offlineFailuresRef.current = Math.min(offlineFailuresRef.current + 1, 4);
      }
    } catch {
      setBackendHealth({ online: false, url: 'http://localhost:4000', mode: 'standalone_backend' });
      offlineFailuresRef.current = Math.min(offlineFailuresRef.current + 1, 4);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  // Single unified poller for jobs + backend logs + health (with offline backoff)
  const pollJobsAndLogs = useCallback(async (focusJobId?: string | null) => {
    const targetJobId = focusJobId !== undefined ? focusJobId : selectedJobId;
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
          // Only auto-attach if there is a currently running/pending job and user hasn't picked another
          setSelectedJobId((current) => {
            if (current) return current;
            const live = jobsData.jobs?.find((j) => j.status === 'running' || j.status === 'pending');
            return live ? live.id : null;
          });
          if (targetJobId) {
            const matched = jobsData.jobs.find((j) => j.id === targetJobId);
            if (matched?.logs && matched.logs.length > 0) {
              setSelectedJobLogs(matched.logs);
            } else if (matched?.progressMessage) {
              setSelectedJobLogs([matched.progressMessage]);
            }
          }
        }
      } else if (jobsRes.status === 'rejected') {
        setPollWarning('Job sync paused — unable to reach /api/scraper/jobs.');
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
      setPollWarning('Telemetry sync interrupted. Will retry automatically.');
    }
  }, [selectedJobId]);

  useEffect(() => {
    void checkHealth(false);
    void pollJobsAndLogs();
  }, [checkHealth, pollJobsAndLogs]);

  // Adaptive polling schedule with exponential backoff when backend is offline
  useEffect(() => {
    if (pollingPaused) return;

    const isOnline = Boolean(backendHealth?.online);
    const delayMs = isRunning
      ? 2000
      : isOnline
        ? 10000
        : Math.min(60000, 10000 * Math.pow(2, Math.max(0, offlineFailuresRef.current - 1)));

    const timer = window.setTimeout(() => {
      void pollJobsAndLogs();
      void checkHealth(false);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [backendHealth?.online, isRunning, pollingPaused, pollJobsAndLogs, checkHealth, lastSyncedAt, jobs]);

  const handleSelectSource = (nextSource: BackendSourceType) => {
    setDataSource(nextSource);
    const meta = SOURCE_DETAILS[nextSource];
    if (!businessType.trim() && meta.suggestions.length > 0) {
      setBusinessType(meta.suggestions[0]);
    }
  };

  const selectPresetLocation = (label: string) => {
    setLocation(label);
    const preset = findLocationPreset(label);
    if (preset) {
      setTarget({ lat: preset.lat, lng: preset.lng, label: preset.label });
    }
  };

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.hasEmail) count += 1;
    if (filters.hasPhone) count += 1;
    if (filters.hasWebsite) count += 1;
    if (filters.minRating > 0) count += 1;
    if (filters.minReviews > 0) count += 1;
    if (filters.hourlyRate.trim()) count += 1;
    if (filters.minProjectSize.trim()) count += 1;
    if (filters.jobTitle.trim()) count += 1;
    if (filters.fundingStage.trim()) count += 1;
    if (filters.hiringRole.trim()) count += 1;
    if (filters.propertyType.trim()) count += 1;
    return count;
  }, [filters]);

  const startScrape = async (event: FormEvent) => {
    event.preventDefault();
    if (!businessType.trim() || !location.trim() || isRunning || launching) return;

    setLaunching(true);
    setError(null);
    setNotice(null);
    setSelectedJobLogs([`Dispatching ${activeSourceMeta.label} query for "${businessType.trim()}" in "${location.trim()}"...`]);

    const submittedQuota = maxResults;

    try {
      const response = await fetch('/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataSource,
          businessType: businessType.trim(),
          location: location.trim(),
          radius: radiusKm,
          maxResults: submittedQuota,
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
        throw new Error(data.error || 'Unable to launch scrape job.');
      }

      if (data.job) {
        const job = data.job;
        setJobs((prev) => [job, ...prev.filter((item) => item.id !== job.id)]);
        setSelectedJobId(job.id);
        setRunMetaByJobId((prev) => ({
          ...prev,
          [job.id]: {
            jobId: job.id,
            quota: submittedQuota,
            existingDbCount: data.fromDatabase ? data.count || 0 : data.existingDbCount || 0,
            neededCount: data.fromDatabase ? 0 : data.neededCount ?? submittedQuota,
            fromDatabase: Boolean(data.fromDatabase),
          },
        }));
      }

      if (data.fromDatabase) {
        const hitCount = data.count ?? 0;
        setNotice(`Retrieved ${hitCount} matching leads directly from database cache.`);
        setSelectedJobLogs([
          `[DB-CACHE] Returned ${hitCount} verified matches for "${businessType.trim()}" in "${location.trim()}".`,
          '[COMPLETE] No backend crawler needed; leads are ready in Leads Portal.',
        ]);
      } else {
        const existing = data.existingDbCount ?? 0;
        const needed = data.neededCount ?? submittedQuota;
        setNotice(
          existing > 0
            ? `Found ${existing} DB matches; dispatched ${activeSourceMeta.label} for ${needed} additional leads.`
            : `Dispatched ${activeSourceMeta.label} for ${needed} leads in ${location.trim()}.`
        );
        void pollJobsAndLogs(data.job?.id);
      }
    } catch (startErr) {
      const msg = startErr instanceof Error ? startErr.message : 'Unable to start discovery session.';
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
      const response = await fetch('/api/scraper/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to cancel scrape job.');
      setNotice('Cancellation requested for active job.');
      void pollJobsAndLogs(jobId);
    } catch (cancelErr) {
      setError(cancelErr instanceof Error ? cancelErr.message : 'Unable to cancel scrape job.');
    } finally {
      setCancellingJobId(null);
    }
  };

  const handleInspectJob = (job: Job) => {
    setSelectedJobId(job.id);
    if (job.logs && job.logs.length > 0) {
      setSelectedJobLogs(job.logs);
    } else if (job.progressMessage) {
      setSelectedJobLogs([job.progressMessage]);
    } else {
      setSelectedJobLogs([]);
    }
  };

  const healthLabel = healthLoading && !backendHealth
    ? 'Checking backend...'
    : backendHealth?.online
      ? `Backend online${backendHealth.proxyPool ? ` · ${backendHealth.proxyPool.healthyCount}/${backendHealth.proxyPool.totalProxies} proxies` : ''}`
      : 'Backend offline (port 4000)';

  const backendOnline = Boolean(backendHealth?.online);
  const allSources = Object.keys(SOURCE_DETAILS) as BackendSourceType[];

  return (
    <div className="min-h-screen bg-[var(--surface-void)] text-[var(--ink-primary)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--surface-hairline)]">
          <div>
            <h1 className="font-serif font-normal text-3xl sm:text-4xl tracking-[-0.02em] text-[var(--ink-primary)]">
              Lead Discovery Workbench
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Query 12 verified sources via database-first lookup and the Obscura backend queue.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div
              role="status"
              aria-live="polite"
              className="h-9 px-3 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center gap-2 font-mono text-xs text-[var(--ink-secondary)]"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  healthLoading && !backendHealth
                    ? 'bg-[var(--ink-tertiary)]'
                    : backendOnline
                      ? 'bg-[var(--signal-emerald)]'
                      : 'bg-[var(--signal-amber)]'
                }`}
              />
              <span className="text-[var(--ink-primary)]">{healthLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => void checkHealth(true)}
              disabled={healthLoading}
              aria-label="Refresh backend health"
              className={`h-9 px-3 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-secondary)]/50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
            >
              <RefreshCw
                size={13}
                className={healthLoading ? 'animate-spin motion-reduce:animate-none' : ''}
              />
              <span>Retry</span>
            </button>
          </div>
        </header>

        {/* Explicit Severity Alerts */}
        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              key="scraper-error"
              role="alert"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="px-4 py-3 rounded-[14px] bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/40 text-sm text-[var(--signal-crimson)] flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss error alert"
                onClick={() => setError(null)}
                className={`p-1 rounded-md text-[var(--signal-crimson)] hover:bg-[var(--signal-crimson)]/15 transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <X size={15} />
              </button>
            </motion.div>
          )}

          {notice && !error && (
            <motion.div
              key="scraper-notice"
              role="status"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="px-4 py-3 rounded-[14px] bg-[var(--signal-emerald)]/10 border border-[var(--signal-emerald)]/35 text-sm text-[var(--ink-primary)] flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[var(--signal-emerald)]" />
                <span>{notice}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setNotice(null)}
                className={`p-1 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Two-Column Command Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
          {/* LEFT RAIL: Query Configuration */}
          <form
            onSubmit={startScrape}
            className="rounded-[20px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-5 space-y-5"
          >
            {/* Source Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="scraper-source-select" className="text-sm font-medium text-[var(--ink-primary)]">
                  Data Source
                </label>
                <button
                  type="button"
                  onClick={() => setMatrixOpen(true)}
                  className={`text-xs font-mono text-[var(--signal-emerald)] hover:underline flex items-center gap-1 cursor-pointer rounded ${FOCUS_RING}`}
                >
                  <LayoutGrid size={12} />
                  <span>Compare 12 engines</span>
                </button>
              </div>

              <div className="relative">
                <select
                  id="scraper-source-select"
                  value={dataSource}
                  onChange={(e) => handleSelectSource(e.target.value as BackendSourceType)}
                  className={`${INPUT_CLASS} pr-9 cursor-pointer`}
                >
                  {allSources.map((key) => (
                    <option key={key} value={key} className="bg-[var(--surface-obsidian)] text-[var(--ink-primary)]">
                      {SOURCE_DETAILS[key].label} — {SOURCE_DETAILS[key].category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2.5 pt-1 text-xs text-[var(--ink-secondary)]">
                <ActiveSourceIcon size={14} className="text-[var(--signal-emerald)] shrink-0" />
                <span className="truncate">{activeSourceMeta.targetAudience}</span>
              </div>
            </div>

            <div className="h-px bg-[var(--surface-hairline)]" />

            {/* Niche / Target Query */}
            <div className="space-y-2 relative" ref={businessDropdownRef}>
              <label htmlFor="scraper-niche-input" className="block text-sm font-medium text-[var(--ink-primary)]">
                Target Niche or Role
              </label>
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
                />
                <input
                  id="scraper-niche-input"
                  type="text"
                  value={businessType}
                  onChange={(e) => {
                    setBusinessType(e.target.value);
                    setShowBusinessDropdown(true);
                  }}
                  onFocus={() => setShowBusinessDropdown(true)}
                  placeholder={activeSourceMeta.placeholder}
                  autoComplete="off"
                  required
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>

              {showBusinessDropdown && nicheSuggestions.length > 0 && (
                <ul
                  role="listbox"
                  aria-label="Target niche suggestions"
                  className="absolute z-20 left-0 right-0 mt-1 max-h-52 overflow-y-auto rounded-[12px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] py-1 shadow-[var(--shadow-subtle-2)]"
                >
                  {nicheSuggestions.map((item) => (
                    <li key={item}>
                      <button
                        type="button"
                        onClick={() => {
                          setBusinessType(item);
                          setShowBusinessDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-carbon)] transition-colors cursor-pointer ${FOCUS_RING}`}
                      >
                        {item}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Location Input */}
            <div className="space-y-2 relative" ref={locationDropdownRef}>
              <label htmlFor="scraper-location-input" className="block text-sm font-medium text-[var(--ink-primary)]">
                Location
              </label>
              <div className="relative">
                <MapPin
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
                />
                <input
                  id="scraper-location-input"
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setShowLocationDropdown(true);
                  }}
                  onFocus={() => setShowLocationDropdown(true)}
                  placeholder="City, region, or country"
                  autoComplete="off"
                  required
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {LOCATION_PRESETS.slice(0, 4).map((preset) => {
                  const selected = location === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectPresetLocation(preset.label)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-mono border transition-colors cursor-pointer ${FOCUS_RING} ${
                        selected
                          ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] border-[var(--ink-primary)]'
                          : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {preset.label.split(',')[0]}
                    </button>
                  );
                })}
              </div>

              {showLocationDropdown && (
                <ul
                  role="listbox"
                  aria-label="Location suggestions"
                  className="absolute z-20 left-0 right-0 mt-1 max-h-52 overflow-y-auto rounded-[12px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] py-1 shadow-[var(--shadow-subtle-2)]"
                >
                  {searchingLocation ? (
                    <li className="px-3 py-2 text-xs text-[var(--ink-tertiary)] font-mono">
                      Searching locations...
                    </li>
                  ) : locationResults.length > 0 ? (
                    locationResults.map((opt) => (
                      <li key={opt.label}>
                        <button
                          type="button"
                          onClick={() => {
                            setLocation(opt.label);
                            setTarget({ lat: opt.lat, lng: opt.lng, label: opt.label });
                            setShowLocationDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-carbon)] transition-colors cursor-pointer flex items-center justify-between ${FOCUS_RING}`}
                        >
                          <span>{opt.label}</span>
                          {opt.country && (
                            <span className="text-[11px] text-[var(--ink-tertiary)]">{opt.country}</span>
                          )}
                        </button>
                      </li>
                    ))
                  ) : (
                    <li className="px-3 py-2 text-xs text-[var(--ink-tertiary)]">No matching locations</li>
                  )}
                </ul>
              )}
            </div>

            {/* LinkedIn integration card when relevant */}
            {(dataSource === 'linkedin' || dataSource === 'linkedin_jobs') && (
              <div className="pt-1">
                <LinkedInAccountCard />
              </div>
            )}

            <div className="h-px bg-[var(--surface-hairline)]" />

            {/* Quota & Radius Sliders */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="scraper-quota-range" className="text-[var(--ink-secondary)] font-medium">
                    Lead Quota
                  </label>
                  <span className="font-mono text-[var(--ink-primary)] tabular-nums">{maxResults} leads</span>
                </div>
                <input
                  id="scraper-quota-range"
                  aria-label="Maximum number of leads to retrieve"
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={maxResults}
                  onChange={(e) => setMaxResults(Number(e.target.value))}
                  className={`w-full accent-[var(--signal-emerald)] cursor-pointer ${FOCUS_RING}`}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="scraper-radius-range" className="text-[var(--ink-secondary)] font-medium">
                    Search Radius
                  </label>
                  <span className="font-mono text-[var(--ink-primary)] tabular-nums">{radiusKm} km</span>
                </div>
                <input
                  id="scraper-radius-range"
                  aria-label="Geographic search radius in kilometers"
                  type="range"
                  min={1}
                  max={100}
                  step={1}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className={`w-full accent-[var(--signal-emerald)] cursor-pointer ${FOCUS_RING}`}
                />
              </div>
            </div>

            {/* Collapsible Quality Filters */}
            <div className="border-t border-[var(--surface-hairline)] pt-4 space-y-3">
              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between text-sm font-medium text-[var(--ink-primary)] hover:text-[var(--signal-emerald)] transition-colors cursor-pointer rounded ${FOCUS_RING}`}
              >
                <span className="flex items-center gap-2">
                  <Filter size={14} className="text-[var(--ink-secondary)]" />
                  <span>Quality Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)]">
                      {activeFilterCount}
                    </span>
                  )}
                </span>
                {filtersOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              <AnimatePresence initial={false}>
                {filtersOpen && (
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="space-y-3 pt-1"
                  >
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Contact requirements">
                      {(
                        [
                          { key: 'hasEmail', label: 'Has Email' },
                          { key: 'hasPhone', label: 'Has Phone' },
                          { key: 'hasWebsite', label: 'Has Website' },
                        ] as const
                      ).map((toggle) => {
                        const pressed = filters[toggle.key];
                        return (
                          <button
                            key={toggle.key}
                            type="button"
                            aria-pressed={pressed}
                            onClick={() => updateFilter(toggle.key, !pressed)}
                            className={`px-3 py-1.5 rounded-full text-xs font-mono border transition-colors cursor-pointer ${FOCUS_RING} ${
                              pressed
                                ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/45'
                                : 'bg-[var(--surface-void)] text-[var(--ink-secondary)] border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {toggle.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="scraper-min-rating" className="text-[var(--ink-secondary)]">
                          Minimum Rating
                        </label>
                        <span className="font-mono text-[var(--ink-primary)] tabular-nums">
                          {filters.minRating > 0 ? `${filters.minRating.toFixed(1)}★` : 'Any'}
                        </span>
                      </div>
                      <input
                        id="scraper-min-rating"
                        aria-label="Minimum star rating filter"
                        type="range"
                        min={0}
                        max={5}
                        step={0.5}
                        value={filters.minRating}
                        onChange={(e) => updateFilter('minRating', Number(e.target.value))}
                        className={`w-full accent-[var(--signal-emerald)] cursor-pointer ${FOCUS_RING}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="scraper-min-reviews" className="text-[var(--ink-secondary)]">
                          Minimum Reviews
                        </label>
                        <span className="font-mono text-[var(--ink-primary)] tabular-nums">
                          {filters.minReviews > 0 ? filters.minReviews : 'Any'}
                        </span>
                      </div>
                      <input
                        id="scraper-min-reviews"
                        aria-label="Minimum review count filter"
                        type="range"
                        min={0}
                        max={200}
                        step={5}
                        value={filters.minReviews}
                        onChange={(e) => updateFilter('minReviews', Number(e.target.value))}
                        className={`w-full accent-[var(--signal-emerald)] cursor-pointer ${FOCUS_RING}`}
                      />
                    </div>

                    {dataSource === 'clutch' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          aria-label="Hourly rate filter"
                          placeholder="Hourly rate"
                          value={filters.hourlyRate}
                          onChange={(e) => updateFilter('hourlyRate', e.target.value)}
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          aria-label="Minimum project size filter"
                          placeholder="Min project"
                          value={filters.minProjectSize}
                          onChange={(e) => updateFilter('minProjectSize', e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                    )}

                    {(dataSource === 'linkedin' || dataSource === 'apollo') && (
                      <input
                        type="text"
                        aria-label="Job title filter"
                        placeholder="Filter by job title (e.g. Founder)"
                        value={filters.jobTitle}
                        onChange={(e) => updateFilter('jobTitle', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    )}

                    {dataSource === 'crunchbase' && (
                      <input
                        type="text"
                        aria-label="Funding stage filter"
                        placeholder="Funding stage (e.g. Seed, Series A)"
                        value={filters.fundingStage}
                        onChange={(e) => updateFilter('fundingStage', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    )}

                    {(dataSource === 'indeed' || dataSource === 'linkedin_jobs') && (
                      <input
                        type="text"
                        aria-label="Hiring role filter"
                        placeholder="Hiring role keyword"
                        value={filters.hiringRole}
                        onChange={(e) => updateFilter('hiringRole', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    )}

                    {dataSource === 'zillow' && (
                      <input
                        type="text"
                        aria-label="Property type filter"
                        placeholder="Property type (e.g. Commercial)"
                        value={filters.propertyType}
                        onChange={(e) => updateFilter('propertyType', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bypass DB Cache Option */}
            <label className="flex items-center gap-2.5 text-xs text-[var(--ink-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={forceScrape}
                onChange={(e) => setForceScrape(e.target.checked)}
                className={`w-4 h-4 rounded accent-[var(--signal-emerald)] cursor-pointer ${FOCUS_RING}`}
              />
              <span>Bypass database cache (force fresh backend crawl)</span>
            </label>

            {/* Primary Launch CTA (--signal-emerald / --signal-emerald-ink) */}
            <button
              type="submit"
              disabled={launching || isRunning || !businessType.trim() || !location.trim()}
              className={`w-full h-11 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] font-semibold text-sm flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${FOCUS_RING}`}
            >
              {launching || isRunning ? (
                <>
                  <Loader2 size={15} className="animate-spin motion-reduce:animate-none" />
                  <span>{isRunning ? 'Job Running...' : 'Dispatching...'}</span>
                </>
              ) : (
                <>
                  <Play size={14} fill="currentColor" />
                  <span>{activeSourceMeta.buttonLabel}</span>
                </>
              )}
            </button>
          </form>

          {/* RIGHT PANE: Active Run, Telemetry & Recent Jobs */}
          <div className="space-y-6 min-w-0">
            {/* Active Job Summary (Flat panel, hairline-divided stats) */}
            <section
              aria-label="Active scrape job status"
              className="rounded-[20px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] overflow-hidden"
            >
              <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--surface-hairline)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-base font-medium text-[var(--ink-primary)] truncate">
                      {activeJob ? activeJob.query : 'Ready to launch'}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                        activeJob
                          ? statusPillClasses(activeJob.status)
                          : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]'
                      }`}
                    >
                      {activeJob ? STATUS_LABELS[activeJob.status] : 'Standby'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] font-mono mt-1 truncate">
                    {activeJob
                      ? activeJob.progressMessage || `Started ${formatTimestamp(activeJob.startedAt || activeJob.createdAt)}`
                      : 'Configure a query on the left rail and launch to inspect live results.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isRunning && activeJob && (
                    <button
                      type="button"
                      onClick={() => void cancelScrape(activeJob.id)}
                      disabled={cancellingJobId === activeJob.id}
                      className={`h-9 px-3.5 rounded-full border border-[var(--signal-crimson)]/40 bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)] text-xs font-mono flex items-center gap-1.5 hover:bg-[var(--signal-crimson)]/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING}`}
                    >
                      {cancellingJobId === activeJob.id ? (
                        <Loader2 size={12} className="animate-spin motion-reduce:animate-none" />
                      ) : (
                        <Square size={11} fill="currentColor" />
                      )}
                      <span>{cancellingJobId === activeJob.id ? 'Cancelling' : 'Cancel Job'}</span>
                    </button>
                  )}

                  {activeJob?.status === 'completed' && (
                    <Link
                      href="/dashboard/leads"
                      className={`h-9 px-4 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity ${FOCUS_RING}`}
                    >
                      <span>View Leads</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  )}
                </div>
              </div>

              {/* Real Progress Bar */}
              <div className="h-1 w-full bg-[var(--surface-void)]">
                <div
                  className={`h-full bg-[var(--signal-emerald)] ${
                    shouldReduceMotion ? '' : 'transition-[width] duration-300'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Real Counts Strip (Zero Fabricated Metrics) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--surface-hairline)] font-mono">
                <div className="px-5 py-3.5">
                  <div className="text-[11px] text-[var(--ink-tertiary)]">Matched / Saved</div>
                  <div className="text-lg text-[var(--ink-primary)] tabular-nums mt-0.5">
                    {activeJob ? activeJob.resultsCount : 0}
                  </div>
                </div>
                <div className="px-5 py-3.5">
                  <div className="text-[11px] text-[var(--ink-tertiary)]">Job Quota</div>
                  <div className="text-lg text-[var(--ink-primary)] tabular-nums mt-0.5">
                    {activeJobQuota ?? '—'}
                  </div>
                </div>
                <div className="px-5 py-3.5">
                  <div className="text-[11px] text-[var(--ink-tertiary)] flex items-center gap-1">
                    <Database size={11} />
                    <span>DB Cache Hits</span>
                  </div>
                  <div className="text-lg text-[var(--ink-primary)] tabular-nums mt-0.5">
                    {activeJobMeta ? activeJobMeta.existingDbCount : '—'}
                  </div>
                </div>
                <div className="px-5 py-3.5">
                  <div className="text-[11px] text-[var(--ink-tertiary)]">Fresh Requested</div>
                  <div className="text-lg text-[var(--ink-primary)] tabular-nums mt-0.5">
                    {activeJobMeta ? activeJobMeta.neededCount : '—'}
                  </div>
                </div>
              </div>
            </section>

            {/* Live Telemetry Panel (Single Poller — internal polling disabled) */}
            <div className="space-y-2">
              {pollWarning && (
                <p role="status" className="text-xs font-mono text-[var(--signal-amber)] px-1">
                  {pollWarning}
                </p>
              )}
              <LiveTelemetryPanel
                jobLogs={selectedJobLogs}
                jobStatus={activeJob ? STATUS_LABELS[activeJob.status] : 'Standby'}
                isRunning={Boolean(isRunning)}
                progress={progressPercent}
                sourceLabel={activeSourceMeta.label}
                backendOnline={backendOnline}
                onRetryHealth={() => void checkHealth(true)}
                externalBackendLogs={backendLogs}
                disableInternalPolling={true}
                externalLastSyncedAt={lastSyncedAt}
                pollingPaused={pollingPaused}
                onTogglePollingPaused={() => setPollingPaused((prev) => !prev)}
              />
            </div>

            {/* Recent Jobs Ledger (Hairline-divided rows, no card-in-card) */}
            <section
              aria-label="Recent scrape jobs"
              className="rounded-[20px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-[var(--surface-hairline)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-[var(--ink-secondary)]" />
                  <h2 className="text-sm font-medium text-[var(--ink-primary)]">Recent Jobs</h2>
                </div>
                <span className="text-xs font-mono text-[var(--ink-tertiary)] tabular-nums">
                  {jobs.length} total
                </span>
              </div>

              {jobs.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs font-mono text-[var(--ink-tertiary)]">
                  No scrape jobs recorded yet. Launch a query from the workbench to populate history.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--surface-hairline)]">
                  {jobs.slice(0, 8).map((job) => {
                    const isSelected = activeJob?.id === job.id;
                    return (
                      <li key={job.id}>
                        <button
                          type="button"
                          onClick={() => handleInspectJob(job)}
                          className={`w-full px-5 py-3 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors cursor-pointer ${FOCUS_RING} ${
                            isSelected
                              ? 'bg-[var(--surface-obsidian)]'
                              : 'hover:bg-[var(--surface-obsidian)]/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm text-[var(--ink-primary)] truncate">{job.query}</div>
                            <div className="text-xs font-mono text-[var(--ink-tertiary)] mt-0.5 truncate">
                              {formatDateShort(job.createdAt)} · {job.location}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                            <span className="text-[var(--ink-secondary)] tabular-nums">
                              {job.resultsCount} leads
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] border ${statusPillClasses(job.status)}`}>
                              {STATUS_LABELS[job.status]}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Waterfall Source Matrix Modal */}
      <AnimatePresence>
        {matrixOpen && (
          <motion.div
            key="source-matrix-overlay"
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-label="Compare discovery source engines"
            className="fixed inset-0 z-50 bg-[var(--surface-void)]/85 backdrop-blur-sm flex items-start justify-center p-4 sm:p-6 overflow-y-auto"
            onClick={() => setMatrixOpen(false)}
          >
            <div
              className="w-full max-w-5xl rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-5 sm:p-6 shadow-[var(--shadow-subtle-3)] relative my-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close source matrix"
                onClick={() => setMatrixOpen(false)}
                className={`absolute right-4 top-4 w-9 h-9 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <X size={16} />
              </button>

              <WaterfallSourceMatrix
                selectedSource={dataSource}
                onSelectSource={(source) => {
                  handleSelectSource(source);
                  setMatrixOpen(false);
                }}
                sourceCategory={sourceCategory}
                onSelectCategory={setSourceCategory}
                backendHealth={backendHealth}
                healthLoading={healthLoading}
                onRetryHealth={() => void checkHealth(true)}
                title="Compare 12 Discovery Engines"
                subtitle="Select any crawler to load its recommended niche prompts and schema fields."
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
