'use me';
'use client';

import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Compass,
  Sliders,
  Play,
  XCircle,
  Loader,
  Terminal,
  Activity,
  CheckCircle,
  AlertTriangle,
  Info,
} from 'lucide-react';

interface ScrapeJob {
  id: string;
  query: string;
  location: string;
  radiusKm: number;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  resultsCount: number;
  createdAt: string;
}

export default function ScraperHubPage() {
  // Form parameters
  const [query, setQuery] = useState('dentists');
  const [location, setLocation] = useState('Manhattan, NY');
  const [radius, setRadius] = useState(5);
  
  // Job Status Polling
  const [activeJob, setActiveJob] = useState<ScrapeJob | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const fetchActiveJob = async () => {
    try {
      const res = await fetch('/api/scraper/jobs');
      const data = await res.json();
      if (data.jobs && data.jobs.length > 0) {
        const runningJob = data.jobs.find((j: ScrapeJob) => j.status === 'running');
        if (runningJob) {
          setActiveJob(runningJob);
          // Fetch logs for the running job
          const logRes = await fetch(`/api/scraper/jobs?jobId=${runningJob.id}`);
          const logData = await logRes.json();
          if (logData.logs) {
            setLogs(logData.logs);
          }
        } else {
          // If no running job, show the most recent job as active
          setActiveJob(data.jobs[0]);
          const logRes = await fetch(`/api/scraper/jobs?jobId=${data.jobs[0].id}`);
          const logData = await logRes.json();
          if (logData.logs) {
            setLogs(logData.logs);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load scraper status:', err);
    }
  };

  useEffect(() => {
    fetchActiveJob();
    // Poll every 3 seconds if active job is running
    const interval = setInterval(() => {
      fetchActiveJob();
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const handleStartScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || !location.trim()) return;

    setLoading(true);
    setStatusMsg('');
    setLogs(['Initiating scraping handshake...']);

    try {
      const res = await fetch('/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim(),
          location: location.trim(),
          radiusKm: Number(radius),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setActiveJob(data.job);
        setStatusMsg('Scraping task scheduler activated.');
      } else {
        setStatusMsg(data.error || 'Failed to trigger scraper.');
      }
    } catch (err: any) {
      setStatusMsg(err.message || 'Scraper start request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelScrape = async () => {
    if (!activeJob) return;
    try {
      const res = await fetch('/api/scraper/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: activeJob.id }),
      });
      if (res.ok) {
        setStatusMsg('Job cancellation requested.');
        fetchActiveJob();
      }
    } catch (err) {
      console.error('Failed to cancel job:', err);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-800">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Scraper Hub
        </h1>
        <p className="text-slate-500 text-sm mt-1 font-medium">
          Trigger parallel headless crawling, coordinate geocoding, and double-enrichment email discovery.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left Form: Crawler Setup */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleStartScrape} className="glass-panel rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Sliders className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Scraper Parameters</h2>
            </div>

            {statusMsg && (
              <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs flex gap-2 font-medium">
                <Info className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Target Niche */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Target Business Niche (Query)
              </label>
              <div className="relative">
                <Compass className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. dentists, boutique hotels, spas"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={activeJob?.status === 'running'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all disabled:opacity-50 font-medium"
                  required
                />
              </div>
            </div>

            {/* Location */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                City / Location Boundary
              </label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. Manhattan, NY or Chicago, IL"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={activeJob?.status === 'running'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all disabled:opacity-50 font-medium"
                  required
                />
              </div>
            </div>

            {/* Search Radius */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs text-slate-700 font-bold uppercase tracking-wider">
                <span>Search Radius</span>
                <span className="text-blue-600">{radius} km</span>
              </div>
              <input
                type="range"
                min="1"
                max="25"
                step="1"
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                disabled={activeJob?.status === 'running'}
                className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
              />
              <span className="text-[10px] text-slate-400 block leading-tight">
                Controls Playwright geocoding boundaries and Maps zoom scaling.
              </span>
            </div>

            {/* Submit Button */}
            {activeJob?.status === 'running' ? (
              <button
                type="button"
                onClick={handleCancelScrape}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-50 text-red-650 border border-red-200 hover:bg-red-100 font-bold text-sm transition-all hover:scale-[1.02] active:scale-98"
              >
                <XCircle className="w-4.5 h-4.5" />
                <span>Cancel Active Scrape Job</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading || !query.trim() || !location.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm shadow-md shadow-blue-500/10 hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader className="w-4.5 h-4.5 animate-spin" />
                    <span>Spinning crawler engine...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Run Automated Scraper</span>
                  </>
                )}
              </button>
            )}
          </form>
        </div>

        {/* Right Console: Live Monitoring logs */}
        <div className="lg:col-span-3 space-y-6">
          {/* Active Job Stats Card */}
          {activeJob && (
            <div className="glass-panel rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center md:text-left">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                  Active Crawler Task
                </span>
                <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1 leading-snug">
                  Query: {activeJob.query} in {activeJob.location}
                </h3>
                <span className="text-[10px] text-slate-500 block">
                  Created at: {new Date(activeJob.createdAt).toLocaleString()}
                </span>
              </div>

              {/* Progress Indicator */}
              <div className="flex flex-col items-center md:items-end gap-1.5 shrink-0">
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                    activeJob.status === 'running'
                      ? 'bg-blue-50 text-blue-700 border-blue-200/80 animate-pulse'
                      : activeJob.status === 'completed'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}>
                    {activeJob.status}
                  </span>
                  <span className="text-xs font-bold text-slate-750">
                    {activeJob.progress}%
                  </span>
                </div>
                {/* Bar */}
                <div className="w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${activeJob.progress}%` }}
                  ></div>
                </div>
                <span className="text-[10px] text-slate-500 font-semibold mt-0.5">
                  Extracted Leads: {activeJob.resultsCount}
                </span>
              </div>
            </div>
          )}

          {/* Terminal Logs box */}
          <div className="glass-panel rounded-2xl p-6 flex flex-col h-96 relative overflow-hidden bg-slate-900 border border-slate-800 shadow-xl">
            {/* Terminal Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-800 mb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <Terminal className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-slate-200 font-mono">
                  stdout_console_stream
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500/80"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-green-500/80"></span>
              </div>
            </div>

            {/* Logs List */}
            <div className="flex-1 overflow-y-auto font-mono text-[11px] space-y-2 pr-2 text-indigo-200">
              {logs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Activity className="w-5 h-5 animate-pulse text-slate-600" />
                  <span>No active console stream logs standard output.</span>
                </div>
              ) : (
                logs.map((log, index) => {
                  let isSuccess = log.includes('Success') || log.includes('Done') || log.includes('finished');
                  let isWarning = log.includes('Warning') || log.includes('SSRF') || log.includes('fallback');
                  let isError = log.includes('Error') || log.includes('Failed') || log.includes('exception');
                  
                  return (
                    <div
                      key={index}
                      className={`leading-relaxed border-l-2 pl-2 ${
                        isSuccess
                          ? 'border-emerald-500 text-emerald-300 bg-emerald-500/5'
                          : isWarning
                          ? 'border-amber-500 text-amber-350 bg-amber-500/5'
                          : isError
                          ? 'border-red-500 text-red-300 bg-red-500/5'
                          : 'border-slate-750 text-slate-300'
                      }`}
                    >
                      <span className="text-[9px] text-slate-500 select-none mr-2">
                        [{new Date().toLocaleTimeString()}]
                      </span>
                      {log}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
