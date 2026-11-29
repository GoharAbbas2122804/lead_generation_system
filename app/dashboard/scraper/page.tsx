'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Loader2, Play, X } from 'lucide-react';
import { findLocationPreset, LOCATION_PRESETS } from '@/lib/location-presets';
import type { BackendHealthResponse } from '@/lib/backend-client';
import type { ScrapeJobRecord } from '@/lib/store';
import type { DataSourceType, ScrapeFilters } from '@/lib/scraper/types';
import { SOURCE_DETAILS, WaterfallSourceMatrix } from '@/components/scraper/waterfall-source-matrix';
import { LiveTelemetryPanel } from '@/components/scraper/live-telemetry-panel';
import { LinkedInAccountCard } from '@/components/integrations/linkedin-account-card';

type Job = ScrapeJobRecord;

const DEFAULT_LOCATION = LOCATION_PRESETS[0];
const DEFAULT_FILTERS: ScrapeFilters = { minRating: 0, minReviews: 0, hasPhone: false, hasEmail: false, hasWebsite: false };
const STATUS_COPY: Record<Job['status'], string> = { pending: 'Queued', running: 'Running', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled' };
const STEP_TITLES: ReadonlyArray<{ step: 1 | 2 | 3 | 4; title: string; desc: string }> = [
  { step: 1, title: 'Engine', desc: 'Select platform source' },
  { step: 2, title: 'Target', desc: 'Define niche and market' },
  { step: 3, title: 'Filters', desc: 'Set quality constraints' },
  { step: 4, title: 'Execute', desc: 'Launch autonomous discovery' },
];
const CONTACT_TOGGLES: ReadonlyArray<{ key: 'hasEmail' | 'hasPhone' | 'hasWebsite'; title: string; subtitle: string }> = [
  { key: 'hasEmail', title: 'Must Have Email', subtitle: 'Require valid inbox' },
  { key: 'hasPhone', title: 'Must Have Phone', subtitle: 'Direct telephone dial' },
  { key: 'hasWebsite', title: 'Must Have Website', subtitle: 'Require active domain' },
];
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

function RangeControl(props: { id: string; label: string; valueLabel: string; value: number; min: number; max: number; step: number; ticks: [string, string, string]; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex justify-between mb-2">
        <label htmlFor={props.id} className="text-[var(--ink-secondary)]">{props.label}</label>
        <span className="text-[var(--ink-primary)] font-bold">{props.valueLabel}</span>
      </div>
      <input id={props.id} type="range" min={props.min} max={props.max} step={props.step} value={props.value} onChange={(e) => props.onChange(Number(e.target.value))} className={`w-full accent-[var(--signal-emerald)] cursor-pointer ${FOCUS_RING}`} />
      <div className="flex justify-between text-[11px] text-[var(--ink-tertiary)] mt-1">{props.ticks.map((t) => <span key={t}>{t}</span>)}</div>
    </div>
  );
}

const StepHeader = ({ title, subtitle }: { title: string; subtitle: string }) => (
  <div>
    <h2 className="text-xl font-serif font-normal text-[var(--ink-primary)]">{title}</h2>
    <p className="text-xs text-[var(--ink-secondary)] font-mono mt-0.5">{subtitle}</p>
  </div>
);

const StepNavFooter = ({ onBack, onNext, nextLabel }: { onBack: () => void; onNext: () => void; nextLabel: string }) => (
  <div className="flex justify-between pt-4 border-t border-[var(--surface-hairline)]">
    <button type="button" onClick={onBack} className={`button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2 ${FOCUS_RING}`}><ChevronLeft size={14} /><span>Back</span></button>
    <button type="button" onClick={onNext} className={`button-primary text-xs font-mono px-6 py-2.5 flex items-center gap-2 ${FOCUS_RING}`}><span>{nextLabel}</span><ChevronRight size={14} /></button>
  </div>
);

function QueryField(props: { id: string; label: string; value: string; placeholder: string; chipPrefix: string; chips: Array<{ key: string; label: string }>; onChange: (v: string) => void; onChipClick: (key: string) => void }) {
  return (
    <div className="space-y-3">
      <label htmlFor={props.id} className="block text-xs font-mono text-[var(--ink-secondary)] font-semibold">{props.label}</label>
      <input id={props.id} type="text" value={props.value} onChange={(e) => props.onChange(e.target.value)} placeholder={props.placeholder} className={`w-full px-4 py-3 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] text-xs font-mono focus:border-[var(--ink-primary)] ${FOCUS_RING}`} />
      <div className="flex items-center gap-1.5 flex-wrap pt-1 font-mono text-[11px]">
        <span className="text-[var(--ink-tertiary)]">{props.chipPrefix}</span>
        {props.chips.map((c) => (
          <button key={c.key} type="button" onClick={() => props.onChipClick(c.key)} className={`px-2.5 py-0.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:border-[var(--ink-secondary)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer ${FOCUS_RING}`}>{c.label}</button>
        ))}
      </div>
    </div>
  );
}

export default function ScraperHubPage() {
  const shouldReduceMotion = useReducedMotion();
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [sourceCategory, setSourceCategory] = useState<string>('all');
  const [dataSource, setDataSource] = useState<DataSourceType>('google');
  const [businessType, setBusinessType] = useState('Dentists');
  const [location, setLocation] = useState(DEFAULT_LOCATION.label);
  const [target, setTarget] = useState({ lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng, label: DEFAULT_LOCATION.label });
  const [radiusKm, setRadiusKm] = useState(15);
  const [maxResults, setMaxResults] = useState(25);
  const [filters, setFilters] = useState<ScrapeFilters>(DEFAULT_FILTERS);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [jobLogs, setJobLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.scrape-stagger', { y: 16, opacity: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out' });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const checkHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await fetch('/api/backend-health', { cache: 'no-store' });
      setBackendHealth((await res.json()) as BackendHealthResponse);
    } catch {
      setBackendHealth({ online: false, url: 'http://localhost:4000', mode: 'standalone_backend' });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void checkHealth(), 0);
    const interval = window.setInterval(() => void checkHealth(), 10000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [checkHealth]);

  const activeSourceMeta = SOURCE_DETAILS[dataSource] || SOURCE_DETAILS.google;

  const handleSourceSelect = (newSource: DataSourceType) => {
    setDataSource(newSource);
    const meta = SOURCE_DETAILS[newSource];
    if (meta?.suggestions?.length) setBusinessType(meta.suggestions[0]);
  };

  const fetchJob = useCallback(async () => {
    try {
      const response = await fetch('/api/scraper/jobs', { cache: 'no-store' });
      const data = (await response.json()) as { jobs?: Job[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to read scrape jobs.');
      const job = data.jobs?.[0] || null;
      if (job) {
        setActiveJob(job);
        const logRes = await fetch(`/api/scraper/jobs?jobId=${encodeURIComponent(job.id)}`, { cache: 'no-store' });
        const logData = (await logRes.json()) as { logs?: string[] };
        if (logData.logs?.length) {
          setJobLogs((current) => (current.length > logData.logs!.length ? current : logData.logs!));
        }
      }
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to read scrape jobs.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchJob(), 0);
    const interval = window.setInterval(() => void fetchJob(), activeJob?.status === 'running' ? 2000 : 10000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [activeJob?.status, fetchJob]);

  const isRunning = activeJob?.status === 'running';
  const progress = activeJob
    ? activeJob.status === 'completed'
      ? 100
      : Math.min(98, Math.round((activeJob.resultsCount / Math.max(maxResults, 1)) * 100))
    : 0;
  const jobStatus = useMemo(() => (activeJob ? STATUS_COPY[activeJob.status] : 'Standby'), [activeJob]);

  const selectPresetLocation = (label: string) => {
    setLocation(label);
    const preset = findLocationPreset(label);
    if (preset) setTarget({ lat: preset.lat, lng: preset.lng, label: preset.label });
  };

  const updateFilter = <K extends keyof ScrapeFilters>(key: K, value: ScrapeFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const startScrape = async (event: FormEvent) => {
    event.preventDefault();
    if (!businessType.trim() || !location.trim() || isRunning) return;
    setLoading(true);
    setError('');
    setNotice('');
    setJobLogs([`Connecting to discovery engine for ${activeSourceMeta.label}...`]);

    try {
      const response = await fetch('/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataSource, businessType: businessType.trim(), location: location.trim(),
          radius: radiusKm, maxResults, targetLat: target.lat, targetLng: target.lng,
          filters: {
            ...filters,
            apolloApiKey: typeof window !== 'undefined' ? localStorage.getItem('APOLLO_API_KEY') || '' : '',
          },
        }),
      });
      const data = (await response.json()) as { job?: Job; error?: string; fromDatabase?: boolean; count?: number };
      if (!response.ok) throw new Error(data.error || 'Unable to process lead request.');

      if (data.fromDatabase) {
        setNotice(`Retrieved ${data.count} existing leads matching all filters directly from verified database cache.`);
        if (data.job) setActiveJob(data.job);
        setJobLogs([
          `[DATABASE-CACHE] Matched ${data.count} leads for "${businessType.trim()}" in "${location.trim()}".`,
          '[VERIFIED] Quality and contact requirements 100% satisfied.',
          '[COMPLETE] Leads available immediately in Leads and Pipeline portals.',
        ]);
        return;
      }

      if (data.job) {
        setActiveJob(data.job);
        setNotice(`Hunter dispatched: Scraping live listings from ${activeSourceMeta.label}...`);
      }
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Unable to start discovery session.');
    } finally {
      setLoading(false);
    }
  };

  const cancelScrape = async () => {
    if (!activeJob) return;
    try {
      const response = await fetch('/api/scraper/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: activeJob.id }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to cancel scrape.');
      setNotice('Cancellation requested.');
      void fetchJob();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Unable to cancel scrape.');
    }
  };

  const motionProps = shouldReduceMotion
    ? { initial: false as const, animate: { opacity: 1, x: 0 }, exit: { opacity: 1, x: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, x: 8 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -8 }, transition: { duration: 0.2 } };

  const backendOnline = Boolean(backendHealth?.online);
  const summaryCards = [
    { label: 'Platform Engine', value: activeSourceMeta.label },
    { label: 'Query', value: businessType },
    { label: 'Market Location', value: location },
    { label: 'Batch Quota', value: `${maxResults} leads` },
  ];

  return (
    <div ref={containerRef} className="space-y-8 pb-24 font-sans text-[var(--ink-primary)] max-w-[1200px] mx-auto">
      <section className="scrape-stagger flex flex-col md:flex-row md:items-end justify-between gap-6 pb-4 border-b border-[var(--surface-hairline)]">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-5xl font-serif font-normal tracking-tight text-[var(--ink-primary)] leading-tight">
            Scraper Studio.
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] max-w-xl font-normal leading-relaxed">
            Extract high-intent accounts, decision makers, and verified emails across 10 live web sources.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs font-mono text-[var(--ink-primary)]">
            <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? 'bg-[var(--signal-emerald)]' : healthLoading && !backendHealth ? 'bg-[var(--signal-amber)]' : 'bg-[var(--signal-crimson)]'}`} />
            <span>{backendOnline ? 'Cluster Active' : healthLoading && !backendHealth ? 'Checking Engine' : 'Backend Offline'}</span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs font-mono text-[var(--ink-secondary)]">
            <span className="text-[var(--ink-tertiary)]">Status:</span>
            <span className="font-semibold text-[var(--ink-primary)]">{jobStatus}</span>
          </div>
        </div>
      </section>

      {(notice || error) && (
        <div
          role={error ? 'alert' : 'status'}
          className={`scrape-stagger p-4 rounded-[18px] border text-xs font-mono text-[var(--ink-primary)] flex items-center justify-between gap-4 ${
            error ? 'bg-[var(--signal-crimson)]/10 border-[var(--signal-crimson)]/40' : 'bg-[var(--signal-emerald)]/10 border-[var(--signal-emerald)]/40'
          }`}
        >
          <span>{error || notice}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => { setError(''); setNotice(''); }} className={`p-1 rounded-full hover:bg-[var(--surface-obsidian)] transition-colors cursor-pointer ${FOCUS_RING}`}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="scrape-stagger p-6 sm:p-8 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-[var(--surface-hairline)] pb-6">
          {STEP_TITLES.map((s) => {
            const isCurrent = currentStep === s.step;
            const isDone = currentStep > s.step;
            return (
              <button
                key={s.step} type="button" onClick={() => !isRunning && setCurrentStep(s.step)} disabled={isRunning}
                className={`p-3.5 rounded-[18px] text-left transition-colors flex items-center gap-3 border cursor-pointer disabled:cursor-not-allowed ${FOCUS_RING} ${
                  isCurrent ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] border-[var(--ink-primary)] font-semibold'
                    : isDone ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border-[var(--surface-hairline)]'
                    : 'bg-[var(--surface-void)] text-[var(--ink-tertiary)] border-[var(--surface-hairline)] hover:border-[var(--ink-secondary)]/40'
                }`}
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                  isCurrent ? 'bg-[var(--surface-void)] text-[var(--ink-primary)]'
                    : isDone ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)]'
                    : 'bg-[var(--surface-obsidian)] text-[var(--ink-tertiary)]'
                }`}>
                  {isDone ? <Check size={12} strokeWidth={3} /> : s.step}
                </div>
                <div className="truncate font-mono">
                  <div className="text-xs truncate">{s.title}</div>
                  <div className={`text-[11px] truncate ${isCurrent ? 'text-[var(--surface-void)]/75' : 'text-[var(--ink-tertiary)]'}`}>{s.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div key="step-1" {...motionProps}>
              <WaterfallSourceMatrix
                selectedSource={dataSource} onSelectSource={handleSourceSelect}
                sourceCategory={sourceCategory} onSelectCategory={setSourceCategory}
                backendHealth={backendHealth} healthLoading={healthLoading}
                onRetryHealth={() => void checkHealth()} onContinue={() => setCurrentStep(2)}
              />
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div key="step-2" {...motionProps} className="space-y-6">
              <StepHeader title="Step 2: Define Target Niche & Geography" subtitle={`Specify the search queries and geographic radius for ${activeSourceMeta.label}.`} />
              {dataSource === 'linkedin' && <LinkedInAccountCard />}
              <div className="grid md:grid-cols-2 gap-6">
                <QueryField
                  id="scraper-niche" label="Target Query / Business Niche" value={businessType}
                  placeholder={activeSourceMeta.placeholder} chipPrefix="Suggestions:"
                  chips={activeSourceMeta.suggestions.slice(0, 4).map((s) => ({ key: s, label: s }))}
                  onChange={setBusinessType} onChipClick={setBusinessType}
                />
                <QueryField
                  id="scraper-location" label="Target City / Region" value={location}
                  placeholder="e.g. Austin, TX or London, UK" chipPrefix="Presets:"
                  chips={LOCATION_PRESETS.slice(0, 5).map((p) => ({ key: p.label, label: p.label.split(',')[0] }))}
                  onChange={setLocation} onChipClick={selectPresetLocation}
                />
              </div>
              <div className="grid md:grid-cols-2 gap-6 p-5 rounded-[20px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] font-mono text-xs">
                <RangeControl id="scraper-radius" label="Geographic Search Radius" valueLabel={`${radiusKm} km`} value={radiusKm} min={5} max={100} step={5} ticks={['5 km (Local Core)', '50 km', '100 km (Metro)']} onChange={setRadiusKm} />
                <RangeControl id="scraper-max-results" label="Accounts to Extract" valueLabel={`${maxResults} leads`} value={maxResults} min={10} max={100} step={5} ticks={['10', '50', '100 leads']} onChange={setMaxResults} />
              </div>
              <StepNavFooter onBack={() => setCurrentStep(1)} onNext={() => setCurrentStep(3)} nextLabel="Continue to Quality Filters" />
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div key="step-3" {...motionProps} className="space-y-6">
              <StepHeader title="Step 3: Quality Constraints & Contact Requirements" subtitle="Eliminate dead-ends before scraping. Filter for verified emails, direct dials, and reputation thresholds." />
              <div className="grid md:grid-cols-3 gap-4 font-mono text-xs">
                {CONTACT_TOGGLES.map((item) => {
                  const active = Boolean(filters[item.key]);
                  return (
                    <button
                      key={item.key} type="button" aria-pressed={active} onClick={() => updateFilter(item.key, !active)}
                      className={`p-4 rounded-[18px] border text-left transition-colors cursor-pointer flex items-center justify-between ${FOCUS_RING} ${
                        active ? 'bg-[var(--surface-obsidian)] border-[var(--ink-primary)] text-[var(--ink-primary)]' : 'bg-[var(--surface-void)] border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:border-[var(--ink-secondary)]/50'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-[var(--ink-primary)]">{item.title}</div>
                        <div className="text-[11px] text-[var(--ink-tertiary)]">{item.subtitle}</div>
                      </div>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${active ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] border-[var(--signal-emerald)]' : 'border-[var(--surface-hairline)]'}`}>
                        {active && <Check size={12} strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="p-5 rounded-[20px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] grid md:grid-cols-2 gap-6 font-mono text-xs">
                <RangeControl id="scraper-min-rating" label="Minimum Star Rating" valueLabel={(filters.minRating ?? 0) > 0 ? `${filters.minRating} stars` : 'Any'} value={filters.minRating ?? 0} min={0} max={5} step={0.5} ticks={['Any Rating', '3.0 stars', '4.5+ stars']} onChange={(v) => updateFilter('minRating', v)} />
                <RangeControl id="scraper-min-reviews" label="Minimum Reviews Count" valueLabel={(filters.minReviews ?? 0) > 0 ? `${filters.minReviews}+` : 'Any'} value={filters.minReviews ?? 0} min={0} max={100} step={10} ticks={['0', '50', '100+ Reviews']} onChange={(v) => updateFilter('minReviews', v)} />
              </div>
              <StepNavFooter onBack={() => setCurrentStep(2)} onNext={() => setCurrentStep(4)} nextLabel="Review & Run Scraper" />
            </motion.div>
          )}

          {currentStep === 4 && (
            <motion.div key="step-4" {...motionProps} className="space-y-6">
              <StepHeader title="Step 4: Launch Discovery Session" subtitle="Confirm target configuration and stream live engine logs." />
              <div className="p-5 rounded-[20px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
                {summaryCards.map((item) => (
                  <div key={item.label}>
                    <span className="text-[11px] text-[var(--ink-tertiary)] block">{item.label}</span>
                    <span className="text-[var(--ink-primary)] font-semibold text-sm">{item.value}</span>
                  </div>
                ))}
              </div>
              <LiveTelemetryPanel
                jobLogs={jobLogs} jobStatus={jobStatus} isRunning={isRunning} progress={progress}
                sourceLabel={activeSourceMeta.label} backendOnline={backendOnline} onRetryHealth={() => void checkHealth()}
              />
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[var(--surface-hairline)]">
                <button type="button" onClick={() => setCurrentStep(3)} disabled={isRunning} className={`button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2 disabled:opacity-40 ${FOCUS_RING}`}>
                  <ChevronLeft size={14} /><span>Back to Filters</span>
                </button>
                <div className="flex items-center gap-3 flex-wrap">
                  {isRunning ? (
                    <button type="button" onClick={() => void cancelScrape()} className={`button-danger text-xs font-mono px-5 py-2.5 ${FOCUS_RING}`}>Cancel Scrape</button>
                  ) : (
                    <button type="button" onClick={(e) => void startScrape(e)} disabled={loading} className={`button-primary text-xs font-mono px-7 py-3 flex items-center gap-2 ${FOCUS_RING}`}>
                      {loading ? <><Loader2 size={14} className={shouldReduceMotion ? '' : 'animate-spin'} /><span>Dispatching Hunter…</span></>
                        : <><Play size={13} className="fill-current" /><span>Launch Autonomous Scrape</span></>}
                    </button>
                  )}
                  {activeJob?.status === 'completed' && (
                    <Link href="/dashboard/leads" className={`button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-1.5 ${FOCUS_RING}`}>
                      <span>View Verified Leads</span><ArrowRight size={13} />
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
