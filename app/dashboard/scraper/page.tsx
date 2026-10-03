'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CheckCircle2, CircleAlert, Filter, Loader2, MapPinned, Play, RotateCcw, Search, SlidersHorizontal, Square, Terminal } from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
import { TargetingGlobe } from '@/components/targeting-globe';
import { findLocationPreset, LOCATION_PRESETS } from '@/lib/location-presets';
import type { ScrapeJobRecord } from '@/lib/store';

type Job = ScrapeJobRecord;
type FilterState = { nameQuery: string; locationQuery: string; summaryQuery: string; minRating: number; minReviews: number; hasPhone: boolean; hasEmail: boolean; hasWebsite: boolean };
const DEFAULT_LOCATION = LOCATION_PRESETS[0];
const DEFAULT_FILTERS: FilterState = { nameQuery: '', locationQuery: '', summaryQuery: '', minRating: 0, minReviews: 0, hasPhone: false, hasEmail: false, hasWebsite: false };
const statusCopy: Record<Job['status'], string> = { pending: 'Queued', running: 'Running', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled' };

export default function ScraperHubPage() {
  const [businessType, setBusinessType] = useState('dentists');
  const [location, setLocation] = useState(DEFAULT_LOCATION.label);
  const [target, setTarget] = useState({ lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng, label: DEFAULT_LOCATION.label });
  const [locationMode, setLocationMode] = useState<'preset' | 'globe'>('preset');
  const [dataSource, setDataSource] = useState<'google' | 'yelp' | 'tripadvisor' | 'yellowpages' | 'linkedin' | 'linkedin_jobs'>('google');
  const [radiusKm, setRadiusKm] = useState(15);
  const [maxResults, setMaxResults] = useState(25);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const fetchJob = useCallback(async () => {
    try {
      const response = await fetch('/api/scraper/jobs', { cache: 'no-store' });
      const data = await response.json() as { jobs?: Job[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to read scrape jobs.');
      const job = data.jobs?.[0] || null;
      if (job) {
        setActiveJob(job);
        const logResponse = await fetch(`/api/scraper/jobs?jobId=${encodeURIComponent(job.id)}`, { cache: 'no-store' });
        const logData = await logResponse.json() as { logs?: string[] };
        setLogs(logData.logs || (job.progressMessage ? [job.progressMessage] : []));
      }
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to read scrape jobs.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchJob(); }, 0);
    const interval = window.setInterval(() => { void fetchJob(); }, activeJob?.status === 'running' ? 2500 : 12000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, [activeJob?.status, fetchJob]);

  const isRunning = activeJob?.status === 'running';
  const progress = activeJob ? activeJob.status === 'completed' ? 100 : Math.min(98, Math.round((activeJob.resultsCount / Math.max(maxResults, 1)) * 100)) : 0;
  const jobStatus = useMemo(() => activeJob ? statusCopy[activeJob.status] : 'Standby', [activeJob]);
  const activeFilterCount = [filters.nameQuery, filters.locationQuery, filters.summaryQuery, filters.minRating > 0, filters.minReviews > 0, filters.hasPhone, filters.hasEmail, filters.hasWebsite].filter(Boolean).length;

  const selectLocation = (value: string) => {
    setLocation(value);
    const preset = findLocationPreset(value);
    if (preset) { setTarget({ lat: preset.lat, lng: preset.lng, label: preset.label }); setLocationMode('preset'); }
    else setLocationMode('globe');
  };
  const pickGlobe = (lat: number, lng: number) => { const label = `Custom pin ${lat.toFixed(2)}°, ${lng.toFixed(2)}°`; setTarget({ lat, lng, label }); setLocation(label); setLocationMode('globe'); };
  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => setFilters((current) => ({ ...current, [key]: value }));

  const startScrape = async (event: FormEvent) => {
    event.preventDefault();
    if (!businessType.trim() || !location.trim() || isRunning) return;
    setLoading(true); setError(''); setNotice(''); setLogs(['Initializing Maps discovery session…']);
    const isCustomText = locationMode === 'globe' && location !== target.label;
    try {
      const response = await fetch('/api/scraper/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataSource, businessType: businessType.trim(), location: location.trim(), radius: radiusKm, maxResults, targetLat: isCustomText ? undefined : target.lat, targetLng: isCustomText ? undefined : target.lng, filters }) });
      const data = await response.json() as { job?: Job; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error || 'Unable to start scrape.');
      setActiveJob(data.job); setNotice(`Target locked: ${isCustomText ? location : target.label} · ${radiusKm} km radius.`);
    } catch (startError) { setError(startError instanceof Error ? startError.message : 'Unable to start scrape.'); }
    finally { setLoading(false); }
  };

  const cancelScrape = async () => {
    if (!activeJob) return;
    try {
      const response = await fetch('/api/scraper/jobs', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jobId: activeJob.id }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to cancel scrape.');
      setNotice('Cancellation requested.'); void fetchJob();
    } catch (cancelError) { setError(cancelError instanceof Error ? cancelError.message : 'Unable to cancel scrape.'); }
  };

  return <div className="page-stack scraper-page"><section className="page-heading" data-reveal="title"><div><p className="eyebrow" data-reveal="eyebrow">Discovery / global targeting</p><h1>Find the signal.</h1><p data-reveal="body">Choose a market on the globe, shape the exact lead profile, and let the discovery engine work inside your boundary.</p></div><div className="live-badge" data-reveal="actions"><span className="status-dot" />{jobStatus}</div></section>{(notice || error) && <div className={error ? 'alert-error' : 'notice-banner'}>{error || notice}</div>}<section className="targeting-shell" data-scroll-reveal><div className="targeting-globe-panel surface-card"><div className="targeting-globe-head"><div><p className="eyebrow">Targeting canvas</p><h2>Where should we look?</h2></div><span className="globe-live"><i />Live map</span></div><TargetingGlobe lat={target.lat} lng={target.lng} label={target.label} radiusKm={radiusKm} locationMode={locationMode} onPick={pickGlobe} /><div className="targeting-readout"><div><span className="readout-icon"><MapPinned size={15} /></span><span><small>Selected area</small><strong>{locationMode === 'preset' || location === target.label ? target.label : `${location} (Resolving coordinates on run)`}</strong></span></div><div><span><small>Search boundary</small><strong>{radiusKm} km radius</strong></span></div><div><span><small>Lead profile</small><strong>{activeFilterCount ? `${activeFilterCount} filters active` : 'Open market'}</strong></span></div></div></div><form className="surface-card targeting-controls" onSubmit={startScrape}><div className="card-heading"><div><p className="eyebrow">Search brief</p><h2>Define the opportunity</h2></div><SlidersHorizontal size={17} className="text-[#d8ecf8]" /></div>
<label className="field-label" htmlFor="dataSource">Data Source</label>
<select id="dataSource" value={dataSource} onChange={(event) => setDataSource(event.target.value as 'google'|'yelp'|'tripadvisor'|'yellowpages'|'linkedin'|'linkedin_jobs')} disabled={isRunning}>
  <option value="google">Google Maps (Local Businesses)</option>
  <option value="yelp">Yelp (Restaurants & Services)</option>
  <option value="tripadvisor">TripAdvisor (Hotels, Dining & Attractions)</option>
  <option value="yellowpages">YellowPages (Local Directory & Businesses)</option>
  <option value="linkedin">LinkedIn Profiles (Professionals & Leads)</option>
  <option value="linkedin_jobs">LinkedIn Jobs (Hiring Companies & Open Roles)</option>
</select>
<label className="field-label" htmlFor="businessType">Business type</label><div className="input-with-icon"><Search size={14} /><input id="businessType" value={businessType} onChange={(event) => setBusinessType(event.target.value)} disabled={isRunning} placeholder="Dentists, hotels, studios…" /></div><label className="field-label" htmlFor="location">Location selection</label><select id="location" value={findLocationPreset(location)?.id || ''} onChange={(event) => { const preset = LOCATION_PRESETS.find((item) => item.id === event.target.value); if (preset) selectLocation(preset.label); }} disabled={isRunning}><option value="">Use the globe or choose a market</option>{LOCATION_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label} · {preset.country}</option>)}</select><div className="location-manual"><input value={location} onChange={(event) => selectLocation(event.target.value)} disabled={isRunning} placeholder="Or type a location, then pin it on the globe" /><span className={locationMode === 'globe' ? 'pin-state active' : 'pin-state'}>{locationMode === 'globe' ? 'Pinned' : 'Preset'}</span></div><div className="radius-control"><div className="range-head"><label className="field-label" htmlFor="radius">Search radius</label><strong>{radiusKm} km</strong></div><input id="radius" type="range" min="1" max="100" step="1" value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} disabled={isRunning} /><div className="range-scale"><span>1 km</span><span>City-wide</span><span>100 km</span></div></div><div className="result-row"><div><label className="field-label" htmlFor="maxResults">Result cap</label><select id="maxResults" value={maxResults} onChange={(event) => setMaxResults(Number(event.target.value))} disabled={isRunning}><option value={10}>10 listings</option><option value={25}>25 listings</option><option value={50}>50 listings</option><option value={100}>100 listings</option></select></div><div className="target-coordinates"><span>Target coordinates</span><b>{locationMode === 'preset' || location === target.label ? `${target.lat.toFixed(3)}°, ${target.lng.toFixed(3)}°` : 'Pending execution'}</b></div></div><div className="filter-toggle-row"><div><span className="filter-title"><Filter size={14} />Lead profile filters</span><small>{activeFilterCount ? `${activeFilterCount} active` : 'No constraints applied'}</small></div><div style={{ display: 'flex', gap: '6px' }}>{activeFilterCount > 0 && <button type="button" className="ghost-pill" onClick={() => setFilters(DEFAULT_FILTERS)}>Reset</button>}<button type="button" className="ghost-pill" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen}>{filtersOpen ? 'Collapse' : 'Expand'}</button></div></div>{filtersOpen && <div className="filter-grid"><div className="filter-field full"><label className="field-label" htmlFor="nameQuery">Business name contains</label><input id="nameQuery" value={filters.nameQuery} onChange={(event) => updateFilter('nameQuery', event.target.value)} placeholder="e.g. dental, studio, group" /></div><div className="filter-field full"><label className="field-label" htmlFor="locationQuery">Address / city contains</label><input id="locationQuery" value={filters.locationQuery} onChange={(event) => updateFilter('locationQuery', event.target.value)} placeholder="e.g. Manhattan, Austin, Main St" /></div><div className="filter-field full"><label className="field-label" htmlFor="summaryQuery">Business summary contains</label><input id="summaryQuery" value={filters.summaryQuery} onChange={(event) => updateFilter('summaryQuery', event.target.value)} placeholder="e.g. cosmetic, family, emergency" /></div><div className="filter-field"><label className="field-label" htmlFor="minRating">Minimum Google rating</label><select id="minRating" value={filters.minRating} onChange={(event) => updateFilter('minRating', Number(event.target.value))}><option value={0}>Any rating</option><option value={3}>3.0+</option><option value={3.5}>3.5+</option><option value={4}>4.0+</option><option value={4.5}>4.5+</option><option value={4.8}>4.8+</option></select></div><div className="filter-field"><label className="field-label" htmlFor="minReviews">Minimum Google reviews</label><select id="minReviews" value={filters.minReviews} onChange={(event) => updateFilter('minReviews', Number(event.target.value))}><option value={0}>Any volume</option><option value={10}>10+</option><option value={25}>25+</option><option value={50}>50+</option><option value={100}>100+</option><option value={250}>250+</option></select></div><div className="filter-check-grid"><label><input type="checkbox" checked={filters.hasPhone} onChange={(event) => updateFilter('hasPhone', event.target.checked)} />Has phone</label><label><input type="checkbox" checked={filters.hasEmail} onChange={(event) => updateFilter('hasEmail', event.target.checked)} />Has email</label><label><input type="checkbox" checked={filters.hasWebsite} onChange={(event) => updateFilter('hasWebsite', event.target.checked)} />Has website</label></div></div>}{isRunning ? <PearlButton type="button" variant="danger" size="md" onClick={() => void cancelScrape()} icon={<Square size={14} fill="currentColor" />} label="Stop active scrape" /> : <PearlButton type="submit" variant="primary" size="md" disabled={loading || !businessType.trim() || !location.trim()} icon={loading ? <Loader2 className="spin" size={15} /> : <Play size={15} fill="currentColor" />} label={loading ? 'Starting discovery…' : 'Run Maps discovery'} />}</form></section><section className="scraper-console" data-scroll-reveal><div className="surface-card job-card"><div><p className="eyebrow">Latest job</p><h2>{activeJob ? activeJob.query : 'No scrape has run yet'}</h2><span className="table-hint">{activeJob ? new Date(activeJob.createdAt).toLocaleString() : 'Configure a target to begin.'}</span></div><div className="job-stat"><span className={`stage-pill stage-${activeJob?.status || 'pending'}`}>{jobStatus}</span><strong>{activeJob?.resultsCount || 0}</strong><small>records seen</small></div></div><div className="terminal-card"><div className="terminal-header"><span><Terminal size={14} /> discovery stream</span><span className="terminal-lights"><i /><i /><i /></span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="terminal-log">{logs.length ? logs.map((log, index) => <div key={`${log}-${index}`} className="terminal-line"><span>{String(index + 1).padStart(2, '0')}</span>{log}</div>) : <div className="terminal-empty"><Activity size={18} /><span>Waiting for a search session.</span></div>}</div></div></section><section className="scraper-points" data-stagger><div><MapPinned size={16} /><b>Pin the market</b><span>Use presets or click anywhere on the globe</span></div><div><CheckCircle2 size={16} /><b>Filter the fit</b><span>Phone, email, summary, rating, and reviews</span></div><div><CircleAlert size={16} /><b>Honest data</b><span>No fabricated fallback contacts</span></div><div><RotateCcw size={16} /><b>Recoverable</b><span>Cancel or rerun without residue</span></div></section></div>;
}
