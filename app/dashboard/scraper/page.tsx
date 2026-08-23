'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CheckCircle2, CircleAlert, Loader2, MapPinned, Play, RotateCcw, SlidersHorizontal, Square, Terminal } from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
import type { ScrapeJobRecord } from '@/lib/store';

type Job = ScrapeJobRecord;
const statusCopy: Record<Job['status'], string> = {
  pending: 'Queued',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export default function ScraperHubPage() {
  const [businessType, setBusinessType] = useState('dentists');
  const [location, setLocation] = useState('Manhattan, NY');
  const [radius, setRadius] = useState(5);
  const [maxResults, setMaxResults] = useState(25);
  const [hasWebsite, setHasWebsite] = useState(false);
  const [hasEmail, setHasEmail] = useState(false);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const fetchJob = useCallback(async () => {
    try {
      const response = await fetch('/api/scraper/jobs', { cache: 'no-store' });
      const data = (await response.json()) as { jobs?: Job[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to read scrape jobs.');
      const job = data.jobs?.[0] || null;
      if (job) {
        setActiveJob(job);
        const logResponse = await fetch(`/api/scraper/jobs?jobId=${encodeURIComponent(job.id)}`, { cache: 'no-store' });
        const logData = (await logResponse.json()) as { logs?: string[] };
        setLogs(logData.logs || (job.progressMessage ? [job.progressMessage] : []));
      }
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to read scrape jobs.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchJob();
    }, 0);
    const interval = window.setInterval(() => {
      void fetchJob();
    }, activeJob?.status === 'running' ? 2500 : 12000);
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
  const jobStatus = useMemo(() => (activeJob ? statusCopy[activeJob.status] : 'Standby'), [activeJob]);

  const startScrape = async (event: FormEvent) => {
    event.preventDefault();
    if (!businessType.trim() || !location.trim() || isRunning) return;
    setLoading(true);
    setError('');
    setNotice('');
    setLogs(['Initializing Maps discovery session…']);
    try {
      const response = await fetch('/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessType: businessType.trim(),
          location: location.trim(),
          radius: `${radius}km`,
          maxResults,
          filters: { hasWebsite, hasEmail },
        }),
      });
      const data = (await response.json()) as { job?: Job; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error || 'Unable to start scrape.');
      setActiveJob(data.job);
      setNotice('Scrape queued. This panel will update as results arrive.');
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Unable to start scrape.');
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

  return (
    <div className="page-stack">
      <section className="page-heading" data-reveal="title">
        <div>
          <p className="eyebrow" data-reveal="eyebrow">
            Discovery / Google Maps
          </p>
          <h1>Find the signal.</h1>
          <p data-reveal="body">
            Search a market, enrich the businesses that matter, and send clean records into your pipeline.
          </p>
        </div>
        <div className="live-badge" data-reveal="actions">
          <span className="status-dot" />
          {jobStatus}
        </div>
      </section>

      {(notice || error) && <div className={error ? 'alert-error' : 'notice-banner'}>{error || notice}</div>}

      <section className="scraper-layout" data-scroll-reveal>
        <form className="surface-card scraper-form" onSubmit={startScrape}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">Search brief</p>
              <h2>Set your territory</h2>
            </div>
            <SlidersHorizontal size={17} className="text-[#ffe7ff]" />
          </div>

          <label className="field-label" htmlFor="businessType">
            Business type
          </label>
          <input
            id="businessType"
            value={businessType}
            onChange={(event) => setBusinessType(event.target.value)}
            disabled={isRunning}
            placeholder="e.g. dentists, boutique hotels"
          />

          <label className="field-label" htmlFor="location">
            Location
          </label>
          <input
            id="location"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            disabled={isRunning}
            placeholder="e.g. Manhattan, NY"
          />

          <div className="range-head">
            <label className="field-label" htmlFor="radius">
              Radius
            </label>
            <strong>{radius} km</strong>
          </div>
          <input
            id="radius"
            type="range"
            min="1"
            max="50"
            value={radius}
            onChange={(event) => setRadius(Number(event.target.value))}
            disabled={isRunning}
          />

          <label className="field-label" htmlFor="maxResults">
            Result cap
          </label>
          <select
            id="maxResults"
            value={maxResults}
            onChange={(event) => setMaxResults(Number(event.target.value))}
            disabled={isRunning}
          >
            <option value={10}>10 listings</option>
            <option value={25}>25 listings</option>
            <option value={50}>50 listings</option>
            <option value={100}>100 listings</option>
          </select>

          <div className="filter-checks">
            <label>
              <input
                type="checkbox"
                checked={hasWebsite}
                onChange={(event) => setHasWebsite(event.target.checked)}
                disabled={isRunning}
              />
              Only businesses with websites
            </label>
            <label>
              <input
                type="checkbox"
                checked={hasEmail}
                onChange={(event) => setHasEmail(event.target.checked)}
                disabled={isRunning}
              />
              Only businesses with discovered email
            </label>
          </div>

          {isRunning ? (
            <PearlButton
              type="button"
              variant="danger"
              size="md"
              onClick={() => void cancelScrape()}
              icon={<Square size={14} fill="currentColor" />}
              label="Stop active scrape"
            />
          ) : (
            <PearlButton
              type="submit"
              variant="primary"
              size="md"
              disabled={loading || !businessType.trim() || !location.trim()}
              icon={loading ? <Loader2 className="spin" size={15} /> : <Play size={15} fill="currentColor" />}
              label={loading ? 'Starting discovery…' : 'Run Maps discovery'}
            />
          )}
        </form>

        <div className="scraper-console">
          <div className="surface-card job-card">
            <div>
              <p className="eyebrow">Latest job</p>
              <h2>{activeJob ? activeJob.query : 'No scrape has run yet'}</h2>
              <span className="table-hint">
                {activeJob ? new Date(activeJob.createdAt).toLocaleString() : 'Configure a search brief to begin.'}
              </span>
            </div>
            <div className="job-stat">
              <span className={`stage-pill stage-${activeJob?.status || 'pending'}`}>{jobStatus}</span>
              <strong>{activeJob?.resultsCount || 0}</strong>
              <small>records seen</small>
            </div>
          </div>

          <div className="terminal-card">
            <div className="terminal-header">
              <span>
                <Terminal size={14} /> discovery stream
              </span>
              <span className="terminal-lights">
                <i />
                <i />
                <i />
              </span>
            </div>
            <div className="progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>
            <div className="terminal-log">
              {logs.length ? (
                logs.map((log, index) => (
                  <div key={`${log}-${index}`} className="terminal-line">
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    {log}
                  </div>
                ))
              ) : (
                <div className="terminal-empty">
                  <Activity size={18} />
                  <span>Waiting for a search session.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="scraper-points" data-stagger>
        <div>
          <MapPinned size={16} />
          <b>Location aware</b>
          <span>Coordinate-led search boundary</span>
        </div>
        <div>
          <CheckCircle2 size={16} />
          <b>Deduplicated</b>
          <span>Stable listing identity checks</span>
        </div>
        <div>
          <CircleAlert size={16} />
          <b>Honest data</b>
          <span>No fake fallback contacts</span>
        </div>
        <div>
          <RotateCcw size={16} />
          <b>Recoverable</b>
          <span>Cancel or rerun without residue</span>
        </div>
      </section>
    </div>
  );
}
