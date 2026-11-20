// lib/infrastructure-store.ts — Lightweight Observability & Fleet State Store
import fs from 'fs';
import path from 'path';

export interface NodeTelemetry {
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
}

export interface CronJobTelemetry {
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
}

export interface InfrastructureAlert {
  id: string;
  type: 'missed_cron' | 'job_failed' | 'high_cpu' | 'high_memory' | 'node_offline' | 'rate_limit_detected';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  source: string;
  timestamp: string;
  resolved: boolean;
  resolvedAt: string | null;
}

export interface LogEventRecord {
  id: string;
  timestamp: string;
  nodeId: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
  jobId?: string | null;
  message: string;
  matchedPattern?: string | null;
}

interface InfrastructureDatabase {
  nodes: Record<string, NodeTelemetry>;
  jobs: Record<string, CronJobTelemetry>;
  alerts: InfrastructureAlert[];
  logs: LogEventRecord[];
  lastChecked: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'infrastructure-state.json');

const INITIAL_JOBS: Record<string, CronJobTelemetry> = {
  'dentist-maps-scraper': {
    jobId: 'dentist-maps-scraper',
    name: 'Google Maps Dentist Lead Scraper',
    niche: 'Dentists & Clinics',
    scheduleCron: '0 2 * * *',
    expectedIntervalSecs: 86400,
    gracePeriodSecs: 7200,
    lastRunStart: new Date(Date.now() - 3600 * 4 * 1000).toISOString(),
    lastRunEnd: new Date(Date.now() - 3600 * 4 * 1000 + 412000).toISOString(),
    lastStatus: 'success',
    lastDurationMs: 412000,
    lastExitCode: 0,
    totalRuns: 42,
    failureCount: 1,
    lastErrorSummary: null,
    lastCommand: 'python3 -m scrapers.google_maps --niche dentist --region US-CA',
  },
  'b2b-master-sync': {
    jobId: 'b2b-master-sync',
    name: '10M+ B2B Master Index Deduplication & Sync',
    niche: 'Global B2B Directory',
    scheduleCron: '0 4 * * *',
    expectedIntervalSecs: 86400,
    gracePeriodSecs: 3600,
    lastRunStart: new Date(Date.now() - 3600 * 2 * 1000).toISOString(),
    lastRunEnd: new Date(Date.now() - 3600 * 2 * 1000 + 185000).toISOString(),
    lastStatus: 'success',
    lastDurationMs: 185000,
    lastExitCode: 0,
    totalRuns: 19,
    failureCount: 0,
    lastErrorSummary: null,
    lastCommand: 'npm run sync:b2b-master-index',
  },
  'email-warmup-worker': {
    jobId: 'email-warmup-worker',
    name: 'Automated SMTP / Inbox Warmup Rotation',
    niche: 'Email Engine',
    scheduleCron: '*/30 * * * *',
    expectedIntervalSecs: 1800,
    gracePeriodSecs: 600,
    lastRunStart: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    lastRunEnd: new Date(Date.now() - 12 * 60 * 1000 + 45000).toISOString(),
    lastStatus: 'success',
    lastDurationMs: 45000,
    lastExitCode: 0,
    totalRuns: 340,
    failureCount: 3,
    lastErrorSummary: null,
    lastCommand: 'node scripts/dispatch-warmup-batch.js',
  },
  'real-estate-yelp-sync': {
    jobId: 'real-estate-yelp-sync',
    name: 'Real Estate Brokers Commercial Scrape',
    niche: 'Commercial Real Estate',
    scheduleCron: '0 6 * * *',
    expectedIntervalSecs: 86400,
    gracePeriodSecs: 7200,
    lastRunStart: new Date(Date.now() - 3600 * 26 * 1000).toISOString(),
    lastRunEnd: new Date(Date.now() - 3600 * 26 * 1000 + 620000).toISOString(),
    lastStatus: 'missed',
    lastDurationMs: 620000,
    lastExitCode: 0,
    totalRuns: 14,
    failureCount: 0,
    lastErrorSummary: 'Deadman switch alert: Expected run interval exceeded by 2 hours',
    lastCommand: 'python3 -m scrapers.yelp --category real-estate',
  },
};

const INITIAL_NODES: Record<string, NodeTelemetry> = {
  'scraper-vps-fra-01': {
    nodeId: 'scraper-vps-fra-01',
    hostname: 'fra01-scraper-node.internal',
    ipAddress: '159.65.120.44',
    status: 'online',
    cpuUsagePct: 18.4,
    memoryUsedMb: 612,
    totalMemoryMb: 2048,
    processCount: 34,
    uptimeSeconds: 842100,
    agentVersion: 'ghost-sentry v0.1.0',
    lastSeen: new Date().toISOString(),
  },
  'scraper-vps-nyc-02': {
    nodeId: 'scraper-vps-nyc-02',
    hostname: 'nyc02-outreach-worker.internal',
    ipAddress: '167.99.231.89',
    status: 'online',
    cpuUsagePct: 9.8,
    memoryUsedMb: 420,
    totalMemoryMb: 2048,
    processCount: 22,
    uptimeSeconds: 412000,
    agentVersion: 'ghost-sentry v0.1.0',
    lastSeen: new Date(Date.now() - 15000).toISOString(),
  },
};

class InfrastructureStore {
  private db: InfrastructureDatabase;

  constructor() {
    this.db = this.load();
    this.checkDeadmanSwitches();
  }

  private load(): InfrastructureDatabase {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          nodes: { ...INITIAL_NODES, ...(parsed.nodes || {}) },
          jobs: { ...INITIAL_JOBS, ...(parsed.jobs || {}) },
          alerts: parsed.alerts || [],
          logs: parsed.logs || [],
          lastChecked: parsed.lastChecked || new Date().toISOString(),
        };
      }
    } catch {
      // fallback
    }

    return {
      nodes: { ...INITIAL_NODES },
      jobs: { ...INITIAL_JOBS },
      alerts: [
        {
          id: 'alert-real-estate-missed',
          type: 'missed_cron',
          severity: 'warning',
          title: 'Real Estate Scraper Exceeded Cadence',
          description: 'Job [real-estate-yelp-sync] has not reported execution in over 26 hours (expected interval: 24h).',
          source: 'job:real-estate-yelp-sync',
          timestamp: new Date(Date.now() - 3600 * 2 * 1000).toISOString(),
          resolved: false,
          resolvedAt: null,
        },
      ],
      logs: [
        {
          id: 'log-1',
          timestamp: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
          nodeId: 'scraper-vps-nyc-02',
          level: 'INFO',
          jobId: 'email-warmup-worker',
          message: 'Email warmup dispatch completed: 25 warm emails delivered through rotated inboxes.',
        },
        {
          id: 'log-2',
          timestamp: new Date(Date.now() - 3600 * 4 * 1000).toISOString(),
          nodeId: 'scraper-vps-fra-01',
          level: 'INFO',
          jobId: 'dentist-maps-scraper',
          message: 'Scraped 480 verified dentist profiles across California. Deduplication hash matched 12 duplicates.',
        },
      ],
      lastChecked: new Date().toISOString(),
    };
  }

  private save(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STATE_FILE, JSON.stringify(this.db, null, 2), 'utf-8');
    } catch {
      // best-effort persistence
    }
  }

  public recordNodeHeartbeat(data: {
    nodeId: string;
    hostname?: string;
    ipAddress?: string;
    cpuUsagePct: number;
    memoryUsedMb: number;
    totalMemoryMb: number;
    processCount?: number;
    uptimeSeconds?: number;
    agentVersion?: string;
  }): NodeTelemetry {
    const now = new Date().toISOString();
    const existing = this.db.nodes[data.nodeId];

    let status: 'online' | 'warning' | 'offline' = 'online';
    if (data.cpuUsagePct > 90 || (data.memoryUsedMb / data.totalMemoryMb) > 0.92) {
      status = 'warning';
      this.addAlert({
        type: data.cpuUsagePct > 90 ? 'high_cpu' : 'high_memory',
        severity: 'warning',
        title: `High resource saturation on [${data.nodeId}]`,
        description: `CPU: ${data.cpuUsagePct}% | Memory: ${data.memoryUsedMb}MB / ${data.totalMemoryMb}MB`,
        source: `node:${data.nodeId}`,
      });
    }

    const node: NodeTelemetry = {
      nodeId: data.nodeId,
      hostname: data.hostname || existing?.hostname || 'unknown-host',
      ipAddress: data.ipAddress || existing?.ipAddress,
      status,
      cpuUsagePct: Math.round(data.cpuUsagePct * 10) / 10,
      memoryUsedMb: Math.round(data.memoryUsedMb),
      totalMemoryMb: Math.round(data.totalMemoryMb),
      processCount: data.processCount || existing?.processCount || 1,
      uptimeSeconds: data.uptimeSeconds || existing?.uptimeSeconds || 0,
      agentVersion: data.agentVersion || existing?.agentVersion || 'ghost-sentry v0.1.0',
      lastSeen: now,
    };

    this.db.nodes[data.nodeId] = node;
    this.save();
    return node;
  }

  public recordJobStart(data: {
    jobId: string;
    name?: string;
    command?: string;
    nodeId?: string;
  }): CronJobTelemetry {
    const now = new Date().toISOString();
    let job = this.db.jobs[data.jobId];

    if (!job) {
      job = {
        jobId: data.jobId,
        name: data.name || data.jobId,
        scheduleCron: 'custom',
        expectedIntervalSecs: 86400,
        gracePeriodSecs: 3600,
        lastRunStart: now,
        lastRunEnd: null,
        lastStatus: 'running',
        lastDurationMs: null,
        lastExitCode: null,
        totalRuns: 1,
        failureCount: 0,
        lastErrorSummary: null,
        lastCommand: data.command || null,
      };
    } else {
      job.lastRunStart = now;
      job.lastStatus = 'running';
      job.totalRuns += 1;
      if (data.command) job.lastCommand = data.command;
    }

    this.db.jobs[data.jobId] = job;

    this.addLog({
      nodeId: data.nodeId || 'unknown-node',
      level: 'INFO',
      jobId: data.jobId,
      message: `Job [${data.jobId}] started execution${data.command ? `: ${data.command}` : ''}`,
    });

    this.save();
    return job;
  }

  public recordJobFinish(data: {
    jobId: string;
    nodeId?: string;
    status: 'success' | 'failed';
    durationMs: number;
    exitCode: number;
    errorSummary?: string | null;
  }): CronJobTelemetry {
    const now = new Date().toISOString();
    let job = this.db.jobs[data.jobId];

    if (!job) {
      job = {
        jobId: data.jobId,
        name: data.jobId,
        scheduleCron: 'custom',
        expectedIntervalSecs: 86400,
        gracePeriodSecs: 3600,
        lastRunStart: new Date(Date.now() - data.durationMs).toISOString(),
        lastRunEnd: now,
        lastStatus: data.status,
        lastDurationMs: data.durationMs,
        lastExitCode: data.exitCode,
        totalRuns: 1,
        failureCount: data.status === 'failed' ? 1 : 0,
        lastErrorSummary: data.errorSummary || null,
      };
    } else {
      job.lastRunEnd = now;
      job.lastStatus = data.status;
      job.lastDurationMs = data.durationMs;
      job.lastExitCode = data.exitCode;
      if (data.status === 'failed') {
        job.failureCount += 1;
        job.lastErrorSummary = data.errorSummary || `Command exited with code ${data.exitCode}`;

        this.addAlert({
          type: 'job_failed',
          severity: 'critical',
          title: `Job [${data.jobId}] execution failed`,
          description: data.errorSummary || `Process exited with error code ${data.exitCode} after ${data.durationMs}ms`,
          source: `job:${data.jobId}`,
        });
      } else {
        job.lastErrorSummary = null;
      }
    }

    this.db.jobs[data.jobId] = job;

    this.addLog({
      nodeId: data.nodeId || 'unknown-node',
      level: data.status === 'failed' ? 'ERROR' : 'INFO',
      jobId: data.jobId,
      message: `Job [${data.jobId}] completed with status=${data.status} (exit ${data.exitCode}) in ${data.durationMs}ms`,
    });

    this.save();
    return job;
  }

  public recordLog(data: {
    nodeId: string;
    level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
    jobId?: string | null;
    message: string;
    matchedPattern?: string | null;
  }): LogEventRecord {
    const log = this.addLog(data);

    if (data.matchedPattern === 'HTTP_429' || data.message.includes('429')) {
      this.addAlert({
        type: 'rate_limit_detected',
        severity: 'warning',
        title: `Rate limit (HTTP 429) hit on [${data.nodeId}]`,
        description: data.message,
        source: data.jobId ? `job:${data.jobId}` : `node:${data.nodeId}`,
      });
    }

    this.save();
    return log;
  }

  private addLog(data: {
    nodeId: string;
    level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
    jobId?: string | null;
    message: string;
    matchedPattern?: string | null;
  }): LogEventRecord {
    const record: LogEventRecord = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      nodeId: data.nodeId,
      level: data.level,
      jobId: data.jobId || null,
      message: data.message,
      matchedPattern: data.matchedPattern || null,
    };

    this.db.logs.unshift(record);
    if (this.db.logs.length > 200) {
      this.db.logs = this.db.logs.slice(0, 200);
    }
    return record;
  }

  public addAlert(data: {
    type: InfrastructureAlert['type'];
    severity: InfrastructureAlert['severity'];
    title: string;
    description: string;
    source: string;
  }): InfrastructureAlert {
    const existing = this.db.alerts.find(
      (a) => !a.resolved && a.source === data.source && a.type === data.type
    );
    if (existing) {
      return existing;
    }

    const alert: InfrastructureAlert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: data.type,
      severity: data.severity,
      title: data.title,
      description: data.description,
      source: data.source,
      timestamp: new Date().toISOString(),
      resolved: false,
      resolvedAt: null,
    };

    this.db.alerts.unshift(alert);
    return alert;
  }

  public resolveAlert(alertId: string): boolean {
    const alert = this.db.alerts.find((a) => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      alert.resolvedAt = new Date().toISOString();
      this.save();
      return true;
    }
    return false;
  }

  public checkDeadmanSwitches(): void {
    const now = Date.now();

    // 1. Check jobs for missed cron execution intervals
    for (const job of Object.values(this.db.jobs)) {
      if (job.expectedIntervalSecs <= 0) continue;
      const lastRun = job.lastRunStart ? new Date(job.lastRunStart).getTime() : 0;
      const deadline = lastRun + (job.expectedIntervalSecs + job.gracePeriodSecs) * 1000;

      if (lastRun > 0 && now > deadline && job.lastStatus !== 'running') {
        job.lastStatus = 'missed';
        this.addAlert({
          type: 'missed_cron',
          severity: 'warning',
          title: `Deadman Alert: ${job.name} missed expected cadence`,
          description: `Job [${job.jobId}] exceeded interval (${Math.round(job.expectedIntervalSecs / 60)}m) + grace window without reporting a heartbeat.`,
          source: `job:${job.jobId}`,
        });
      }
    }

    // 2. Check nodes for offline status (>90s without heartbeat)
    for (const node of Object.values(this.db.nodes)) {
      const lastSeenTime = new Date(node.lastSeen).getTime();
      if (now - lastSeenTime > 90 * 1000 && node.status !== 'offline') {
        node.status = 'offline';
        this.addAlert({
          type: 'node_offline',
          severity: 'critical',
          title: `Scraper Node [${node.nodeId}] is unreachable`,
          description: `Node stopped reporting heartbeats. Last seen was ${Math.round((now - lastSeenTime) / 1000)}s ago.`,
          source: `node:${node.nodeId}`,
        });
      }
    }

    this.db.lastChecked = new Date().toISOString();
    this.save();
  }

  public getOverview() {
    this.checkDeadmanSwitches();

    const nodesList = Object.values(this.db.nodes);
    const jobsList = Object.values(this.db.jobs);
    const activeAlerts = this.db.alerts.filter((a) => !a.resolved);

    const totalNodes = nodesList.length;
    const onlineNodes = nodesList.filter((n) => n.status === 'online').length;
    const warningNodes = nodesList.filter((n) => n.status === 'warning').length;
    const offlineNodes = nodesList.filter((n) => n.status === 'offline').length;

    const totalJobs = jobsList.length;
    const healthyJobs = jobsList.filter((j) => j.lastStatus === 'success').length;
    const runningJobs = jobsList.filter((j) => j.lastStatus === 'running').length;
    const failedJobs = jobsList.filter((j) => j.lastStatus === 'failed' || j.lastStatus === 'missed').length;

    const avgCpu = totalNodes > 0
      ? Math.round(nodesList.reduce((acc, n) => acc + n.cpuUsagePct, 0) / totalNodes)
      : 0;

    const totalMemUsed = nodesList.reduce((acc, n) => acc + n.memoryUsedMb, 0);
    const totalMemAlloc = nodesList.reduce((acc, n) => acc + n.totalMemoryMb, 0);

    return {
      fleet: {
        totalNodes,
        onlineNodes,
        warningNodes,
        offlineNodes,
        avgCpu,
        totalMemUsedMb: totalMemUsed,
        totalMemAllocMb: totalMemAlloc,
      },
      jobsSummary: {
        totalJobs,
        healthyJobs,
        runningJobs,
        failedJobs,
        successRatePct: totalJobs > 0 ? Math.round((healthyJobs / totalJobs) * 100) : 100,
      },
      nodes: nodesList.sort((a, b) => b.lastSeen.localeCompare(a.lastSeen)),
      jobs: jobsList.sort((a, b) => (b.lastRunStart || '').localeCompare(a.lastRunStart || '')),
      alerts: activeAlerts,
      recentLogs: this.db.logs.slice(0, 30),
      lastChecked: this.db.lastChecked,
    };
  }
}

// Singleton in memory
declare global {
  var __infrastructureStore: InfrastructureStore | undefined;
}

export const infrastructureStore = globalThis.__infrastructureStore || new InfrastructureStore();
if (process.env.NODE_ENV !== 'production') {
  globalThis.__infrastructureStore = infrastructureStore;
}
