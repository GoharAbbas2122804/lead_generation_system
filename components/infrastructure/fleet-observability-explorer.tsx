'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  Flame,
  HardDrive,
  Layers,
  Play,
  RefreshCw,
  Server,
  Shield,
  ShieldAlert,
  Terminal,
  Zap,
  Copy,
  Check,
  XCircle,
} from 'lucide-react';

interface FleetOverview {
  fleet: {
    totalNodes: number;
    onlineNodes: number;
    warningNodes: number;
    offlineNodes: number;
    avgCpu: number;
    totalMemUsedMb: number;
    totalMemAllocMb: number;
  };
  jobsSummary: {
    totalJobs: number;
    healthyJobs: number;
    runningJobs: number;
    failedJobs: number;
    successRatePct: number;
  };
  nodes: Array<{
    nodeId: string;
    hostname: string;
    ipAddress?: string;
    status: 'online' | 'warning' | 'offline';
    cpuUsagePct: number;
    memoryUsedMb: number;
    totalMemoryMb: number;
    processCount: number;
    uptimeSeconds: number;
    agentVersion: string;
    lastSeen: string;
  }>;
  jobs: Array<{
    jobId: string;
    name: string;
    niche?: string;
    scheduleCron: string;
    expectedIntervalSecs: number;
    gracePeriodSecs: number;
    lastRunStart: string | null;
    lastRunEnd: string | null;
    lastStatus: 'idle' | 'running' | 'success' | 'failed' | 'missed';
    lastDurationMs: number | null;
    lastExitCode: number | null;
    totalRuns: number;
    failureCount: number;
    lastErrorSummary: string | null;
    lastCommand?: string | null;
  }>;
  alerts: Array<{
    id: string;
    type: string;
    severity: 'info' | 'warning' | 'critical';
    title: string;
    description: string;
    source: string;
    timestamp: string;
    resolved: boolean;
  }>;
  recentLogs: Array<{
    id: string;
    timestamp: string;
    nodeId: string;
    level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
    jobId?: string | null;
    message: string;
    matchedPattern?: string | null;
  }>;
  lastChecked: string;
}

export function FleetObservabilityExplorer() {
  const [data, setData] = useState<FleetOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'crons' | 'nodes' | 'alerts' | 'logs' | 'agent'>('crons');
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/infrastructure/overview');
      if (!res.ok) throw new Error('Failed to fetch infrastructure telemetry');
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(fetchOverview, 10000); // Polling every 10s
    return () => clearInterval(interval);
  }, [fetchOverview]);

  const handleResolveAlert = async (alertId: string) => {
    try {
      setResolvingId(alertId);
      const res = await fetch('/api/infrastructure/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId, action: 'resolve' }),
      });
      if (res.ok) {
        await fetchOverview();
      }
    } catch {
      // ignore
    } finally {
      setResolvingId(null);
    }
  };

  const handleSimulateHeartbeat = async () => {
    try {
      setSimulating(true);
      await fetch('/api/infrastructure/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'job_finish',
          job_id: 'dentist-maps-scraper',
          node_id: 'scraper-vps-fra-01',
          status: 'success',
          duration_ms: Math.floor(Math.random() * 20000) + 180000,
          exit_code: 0,
        }),
      });
      await fetchOverview();
    } catch {
      // ignore
    } finally {
      setSimulating(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const formatRelativeTime = (isoString: string | null) => {
    if (!isoString) return 'Never';
    const deltaSecs = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
    if (deltaSecs < 60) return `${deltaSecs}s ago`;
    const deltaMins = Math.floor(deltaSecs / 60);
    if (deltaMins < 60) return `${deltaMins}m ago`;
    const deltaHours = Math.floor(deltaMins / 60);
    if (deltaHours < 24) return `${deltaHours}h ago`;
    return `${Math.floor(deltaHours / 24)}d ago`;
  };

  const formatDuration = (ms: number | null) => {
    if (ms === null || ms === undefined) return '—';
    if (ms < 1000) return `${ms}ms`;
    const secs = Math.floor(ms / 1000);
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins}m ${remSecs}s`;
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--surface-hairline)] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-emerald)] animate-pulse" />
              ghost-sentry Rust Daemon v0.1.0
            </span>
            <span className="text-xs text-[var(--ink-tertiary)]">Zero-overhead Agent</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">Fleet Observability & Cron Guard</h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1 max-w-2xl">
            Real-time deadman heartbeat monitoring, background scraper health, and error anomaly detection powered by zero-dependency Rust binaries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSimulateHeartbeat}
            disabled={simulating}
            className="px-3 py-1.5 rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] transition-colors flex items-center gap-1.5"
          >
            <Play size={13} className={simulating ? 'animate-spin' : ''} />
            <span>Simulate Heartbeat</span>
          </button>
          <button
            type="button"
            onClick={() => fetchOverview()}
            disabled={loading}
            className="p-1.5 rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            title="Refresh Fleet Status"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-[var(--signal-crimson)] text-sm flex items-center gap-3">
          <AlertTriangle size={18} className="text-[var(--signal-crimson)] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Key Metric Telemetry Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Nodes */}
        <div className="p-4 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-secondary)] text-xs">
            <span className="flex items-center gap-1.5">
              <Server size={14} className="text-[var(--signal-emerald)]" />
              Scraper Nodes
            </span>
            <span className="font-mono text-[var(--signal-emerald)]">
              {data?.fleet.onlineNodes || 0}/{data?.fleet.totalNodes || 0} Online
            </span>
          </div>
          <div className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">
            {data?.fleet.onlineNodes || 0}{' '}
            <span className="text-xs font-normal text-[var(--ink-tertiary)]">active workers</span>
          </div>
          <div className="text-xs text-[var(--ink-secondary)]">
            {data?.fleet.offlineNodes ? (
              <span className="text-[var(--signal-crimson)] font-medium">{data.fleet.offlineNodes} offline node(s)</span>
            ) : (
              <span className="text-[var(--ink-tertiary)]">All fleet nodes reporting normally</span>
            )}
          </div>
        </div>

        {/* Card 2: Monitored Crons */}
        <div className="p-4 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-secondary)] text-xs">
            <span className="flex items-center gap-1.5">
              <Clock size={14} className="text-[var(--ink-secondary)]" />
              Monitored Jobs
            </span>
            <span className="font-mono text-[var(--ink-secondary)]">{data?.jobsSummary.successRatePct || 100}% SLA</span>
          </div>
          <div className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">
            {data?.jobsSummary.totalJobs || 0}{' '}
            <span className="text-xs font-normal text-[var(--ink-tertiary)]">scheduled pipelines</span>
          </div>
          <div className="text-xs text-[var(--ink-secondary)]">
            {data?.jobsSummary.failedJobs ? (
              <span className="text-[var(--signal-amber)] font-medium">{data.jobsSummary.failedJobs} incident / missed</span>
            ) : (
              <span className="text-[var(--ink-tertiary)]">Zero silent execution failures</span>
            )}
          </div>
        </div>

        {/* Card 3: Deadman Switch Alerts */}
        <div className="p-4 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-secondary)] text-xs">
            <span className="flex items-center gap-1.5">
              <ShieldAlert size={14} className={data?.alerts.length ? 'text-[var(--signal-amber)]' : 'text-[var(--signal-emerald)]'} />
              Deadman Guard
            </span>
            <span className={`font-mono ${data?.alerts.length ? 'text-[var(--signal-amber)]' : 'text-[var(--signal-emerald)]'}`}>
              {data?.alerts.length ? `${data.alerts.length} Pending` : 'All Clear'}
            </span>
          </div>
          <div className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">
            {data?.alerts.length || 0}{' '}
            <span className="text-xs font-normal text-[var(--ink-tertiary)]">active alerts</span>
          </div>
          <div className="text-xs text-[var(--ink-secondary)]">
            {data?.alerts.length ? (
              <span className="text-[var(--signal-amber)]">Deadman watchdog tripped</span>
            ) : (
              <span className="text-[var(--ink-tertiary)]">Automatic Slack & email dispatch armed</span>
            )}
          </div>
        </div>

        {/* Card 4: Fleet Resource Footprint */}
        <div className="p-4 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-secondary)] text-xs">
            <span className="flex items-center gap-1.5">
              <Cpu size={14} className="text-[var(--ink-secondary)]" />
              Fleet CPU / RAM
            </span>
            <span className="font-mono text-[var(--ink-secondary)]">{data?.fleet.avgCpu || 0}% CPU</span>
          </div>
          <div className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">
            {data?.fleet.totalMemUsedMb ? Math.round(data.fleet.totalMemUsedMb) : 0}{' '}
            <span className="text-xs font-normal text-[var(--ink-tertiary)]">
              / {data?.fleet.totalMemAllocMb ? Math.round(data.fleet.totalMemAllocMb) : 0} MB
            </span>
          </div>
          <div className="text-xs text-[var(--ink-tertiary)]">
            Rust agent RAM: <strong className="text-[var(--ink-primary)] font-mono">&lt; 8 MB</strong> per VPS
          </div>
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-[var(--surface-hairline)]">
        {[
          { key: 'crons', label: 'Cron & Scraper Heartbeats', count: data?.jobs.length },
          { key: 'nodes', label: 'Fleet Nodes', count: data?.nodes.length },
          { key: 'alerts', label: 'Deadman Alerts', count: data?.alerts.length, highlight: (data?.alerts.length || 0) > 0 },
          { key: 'logs', label: 'Live Log Stream', count: data?.recentLogs.length },
          { key: 'agent', label: 'Rust Agent Setup' },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as any)}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                isActive
                  ? 'border-[var(--ink-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    tab.highlight
                      ? 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border border-[var(--signal-amber)]/35'
                      : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: Cron & Scraper Heartbeats ── */}
      {activeTab === 'crons' && (
        <div className="rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] overflow-hidden">
          <div className="p-4 border-b border-[var(--surface-hairline)] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Monitored Background Pipelines</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Jobs wrapped with <code className="text-[var(--ink-primary)] font-mono">ghost-sentry exec</code> auto-ping this dashboard on start, exit, or timeout.
              </p>
            </div>
            <span className="text-xs text-[var(--ink-tertiary)] font-mono">Deadman switch: Auto-alert on missed cadence</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[var(--ink-secondary)]">
              <thead className="bg-[var(--surface-obsidian)] text-[var(--ink-tertiary)] font-medium uppercase text-[10px] tracking-wider border-b border-[var(--surface-hairline)]">
                <tr>
                  <th className="py-3 px-4">Pipeline / Job ID</th>
                  <th className="py-3 px-4">Cadence</th>
                  <th className="py-3 px-4">Last Run</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Exit Code</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">SLA / Runs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-hairline)]">
                {data?.jobs.map((job) => {
                  const isSuccess = job.lastStatus === 'success';
                  const isRunning = job.lastStatus === 'running';
                  const isMissed = job.lastStatus === 'missed';
                  const isFailed = job.lastStatus === 'failed';

                  return (
                    <tr key={job.jobId} className="hover:bg-[var(--surface-obsidian)]/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[var(--ink-primary)]">{job.name}</div>
                        <div className="text-[11px] text-[var(--ink-tertiary)] font-mono">{job.jobId}</div>
                        {job.lastCommand && (
                          <div className="text-[10px] text-[var(--ink-tertiary)] font-mono mt-0.5 truncate max-w-xs">
                            {job.lastCommand}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[var(--ink-secondary)]">
                        {job.scheduleCron}
                        <div className="text-[10px] text-[var(--ink-tertiary)]">
                          {Math.round(job.expectedIntervalSecs / 60)}m interval
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div>{formatRelativeTime(job.lastRunStart)}</div>
                        {job.lastRunStart && (
                          <div className="text-[10px] text-[var(--ink-tertiary)]">
                            {new Date(job.lastRunStart).toLocaleTimeString()}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono">{formatDuration(job.lastDurationMs)}</td>
                      <td className="py-3.5 px-4 font-mono">
                        {job.lastExitCode !== null ? (
                          <span
                            className={
                              job.lastExitCode === 0 ? 'text-[var(--signal-emerald)] font-medium' : 'text-[var(--signal-crimson)] font-medium'
                            }
                          >
                            code {job.lastExitCode}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {isSuccess && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30">
                            <CheckCircle2 size={11} /> Healthy
                          </span>
                        )}
                        {isRunning && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] animate-pulse">
                            <Activity size={11} /> Running
                          </span>
                        )}
                        {isMissed && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--signal-amber)]/10 text-[var(--signal-amber)] border border-[var(--signal-amber)]/35">
                            <AlertTriangle size={11} /> Missed Deadman
                          </span>
                        )}
                        {isFailed && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)] border border-[var(--signal-crimson)]/30">
                            <XCircle size={11} /> Failed
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        <div>{job.totalRuns} runs</div>
                        {job.failureCount > 0 && (
                          <div className="text-[var(--signal-crimson)]">{job.failureCount} failed</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 2: Fleet Nodes ── */}
      {activeTab === 'nodes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.nodes.map((node) => {
            const isOnline = node.status === 'online';
            const isWarning = node.status === 'warning';
            const memPct = Math.round((node.memoryUsedMb / (node.totalMemoryMb || 1)) * 100);

            return (
              <div
                key={node.nodeId}
                className="p-5 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] space-y-4 hover:border-[var(--ink-tertiary)] transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--ink-primary)] text-sm">{node.nodeId}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                          isOnline
                            ? 'bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30'
                            : isWarning
                            ? 'bg-[var(--signal-amber)]/10 text-[var(--signal-amber)] border border-[var(--signal-amber)]/35'
                            : 'bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)] border border-[var(--signal-crimson)]/30'
                        }`}
                      >
                        <span
                          className={`w-1 h-1 rounded-full ${
                            isOnline ? 'bg-[var(--signal-emerald)]' : isWarning ? 'bg-[var(--signal-amber)]' : 'bg-[var(--signal-crimson)]'
                          }`}
                        />
                        {node.status}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ink-tertiary)] font-mono mt-0.5">
                      {node.hostname} {node.ipAddress ? `• ${node.ipAddress}` : ''}
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--ink-tertiary)] font-mono">
                    Last ping {formatRelativeTime(node.lastSeen)}
                  </span>
                </div>

                {/* Progress bars: CPU and RAM */}
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[var(--ink-secondary)] flex items-center gap-1">
                        <Cpu size={12} /> CPU Utilization
                      </span>
                      <span className="font-mono text-[var(--ink-primary)]">{node.cpuUsagePct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--surface-obsidian)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          node.cpuUsagePct > 80 ? 'bg-[var(--signal-crimson)]' : node.cpuUsagePct > 50 ? 'bg-[var(--signal-amber)]' : 'bg-[var(--signal-emerald)]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(2, node.cpuUsagePct))}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[var(--ink-secondary)] flex items-center gap-1">
                        <HardDrive size={12} /> Memory Footprint
                      </span>
                      <span className="font-mono text-[var(--ink-primary)]">
                        {node.memoryUsedMb} / {node.totalMemoryMb} MB ({memPct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--surface-obsidian)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          memPct > 85 ? 'bg-[var(--signal-crimson)]' : memPct > 65 ? 'bg-[var(--signal-amber)]' : 'bg-[var(--ink-primary)]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(2, memPct))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--surface-hairline)] flex items-center justify-between text-[11px] text-[var(--ink-tertiary)]">
                  <span>Procs: {node.processCount}</span>
                  <span>Uptime: {Math.round(node.uptimeSeconds / 3600)}h</span>
                  <span className="font-mono text-[var(--ink-secondary)]">{node.agentVersion}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── TAB 3: Deadman Alerts ── */}
      {activeTab === 'alerts' && (
        <div className="rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Active Deadman & Resource Incidents</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Triggered automatically when a scheduled background job exceeds its grace window or a scraper node halts.
              </p>
            </div>
            <span className="text-xs text-[var(--ink-tertiary)] font-mono">
              {data?.alerts.length || 0} unresolved incident(s)
            </span>
          </div>

          {data?.alerts.length === 0 ? (
            <div className="py-12 text-center text-[var(--ink-tertiary)] space-y-2">
              <CheckCircle2 size={32} className="mx-auto text-[var(--signal-emerald)] opacity-70" />
              <p className="text-sm text-[var(--ink-primary)] font-medium">All systems nominal</p>
              <p className="text-xs">No active deadman switch triggers or scraper rate-limit warnings.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data?.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="p-4 rounded-xl border border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle size={18} className="text-[var(--signal-amber)] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold text-[var(--ink-primary)]">{alert.title}</div>
                      <div className="text-xs text-[var(--ink-secondary)] mt-0.5">{alert.description}</div>
                      <div className="flex items-center gap-3 text-[10px] text-[var(--ink-tertiary)] mt-2 font-mono">
                        <span>Source: {alert.source}</span>
                        <span>•</span>
                        <span>Triggered: {formatRelativeTime(alert.timestamp)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleResolveAlert(alert.id)}
                    disabled={resolvingId === alert.id}
                    className="px-3 py-1.5 rounded-lg border border-[var(--signal-amber)]/40 bg-[var(--surface-carbon)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-colors shrink-0"
                  >
                    {resolvingId === alert.id ? 'Resolving...' : 'Acknowledge & Resolve'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: Live Log Stream ── */}
      {activeTab === 'logs' && (
        <div className="rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] overflow-hidden">
          <div className="p-4 border-b border-[var(--surface-hairline)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal size={15} className="text-[var(--signal-emerald)]" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Live Telemetry & Anomaly Stream</h2>
            </div>
            <span className="text-xs text-[var(--ink-tertiary)] font-mono">Auto-scanned for 429s, CAPTCHAs, and OOM</span>
          </div>

          <div className="p-3 font-mono text-xs max-h-96 overflow-y-auto space-y-1.5 bg-[var(--surface-obsidian)] text-[var(--ink-primary)]">
            {data?.recentLogs.map((log) => {
              const isError = log.level === 'ERROR' || log.level === 'FATAL';
              const isWarn = log.level === 'WARN';

              return (
                <div
                  key={log.id}
                  className={`p-2 rounded flex items-start gap-3 text-[11px] ${
                    isError
                      ? 'bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)] border-l-2 border-[var(--signal-crimson)]'
                      : isWarn
                      ? 'bg-[var(--signal-amber)]/10 text-[var(--signal-amber)] border-l-2 border-[var(--signal-amber)]'
                      : 'hover:bg-[var(--surface-carbon)] text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="text-[var(--ink-tertiary)] shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span
                    className={`font-semibold shrink-0 text-[10px] px-1 rounded ${
                      isError ? 'bg-[var(--signal-crimson)]/15 text-[var(--signal-crimson)]' : isWarn ? 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)]' : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {log.level}
                  </span>
                  <span className="text-[var(--ink-secondary)] shrink-0 font-medium">[{log.nodeId}]</span>
                  <span className="flex-1 break-all">{log.message}</span>
                  {log.matchedPattern && (
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border border-[var(--signal-amber)]/35">
                      {log.matchedPattern}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 5: Rust Agent Setup Guide ── */}
      {activeTab === 'agent' && (
        <div className="rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">Install & Run ghost-sentry on Any VPS Node</h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-1">
              The Rust binary compiles to a single, zero-dependency static binary taking less than 8 MB RAM.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)] flex items-center justify-between">
                <span>1. Wrap Any Scraper Cron Job (Automatic Duration & Exit Telemetry)</span>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(
                      'ghost-sentry exec --job-id "dentist-scraper-daily" -- python3 main.py --niche dentist'
                    )
                  }
                  className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center gap-1 text-[11px]"
                >
                  {copiedSnippet ? <Check size={12} className="text-[var(--signal-emerald)]" /> : <Copy size={12} />}
                  <span>{copiedSnippet ? 'Copied!' : 'Copy'}</span>
                </button>
              </span>
              <pre className="p-3 rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono text-xs overflow-x-auto">
                ghost-sentry exec --job-id &quot;dentist-scraper-daily&quot; -- python3 main.py --niche dentist
              </pre>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)] flex items-center justify-between">
                <span>2. Run Continuous Observability Daemon (CPU/RAM + Scraper Log Watcher)</span>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard('ghost-sentry daemon --interval-secs 10 --watch-log /var/log/scrapers.log')
                  }
                  className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center gap-1 text-[11px]"
                >
                  <Copy size={12} />
                  <span>Copy</span>
                </button>
              </span>
              <pre className="p-3 rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono text-xs overflow-x-auto">
                ghost-sentry daemon --interval-secs 10 --watch-log /var/log/scrapers.log
              </pre>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                3. Inspect Node Status Directly from CLI
              </span>
              <pre className="p-3 rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono text-xs overflow-x-auto">
                ghost-sentry status
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
