'use client';

import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import {
  Activity,
  ArrowUpRight,
  ArrowRight,
  Calendar,
  CheckCircle2,
  DollarSign,
  Mail,
  MapPinned,
  Play,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RustTelemetryOrbit } from '@/components/motion/rust-telemetry-orbit';

type Metrics = {
  totalLeads: number;
  emailsSent: number;
  openRatePercent: number;
  replyRatePercent: number;
  meetingsBooked: number;
  qualifiedLeads: number;
  pipelineValue: number;
  monthlyRevenue: number;
  dealsWon: number;
};

type ActivityRecord = {
  id: string;
  type: string;
  description: string;
  createdAt: string;
};

export default function OverviewPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/stats', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to load dashboard.');
      setMetrics(data.metrics);
      setStageCounts(data.stageCounts || {});
      setActivities(data.recentActivities || []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStats]);

  // GSAP subtle entrance animation on mount
  useEffect(() => {
    if (!containerRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.dash-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power2.out',
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const chartData = useMemo(() => {
    return Object.entries(stageCounts).map(([name, leads]) => ({
      name: name.replace(/_/g, ' '),
      leads,
    }));
  }, [stageCounts]);

  const kpis = [
    {
      label: 'Leads in Orbit',
      value: metrics?.totalLeads ?? 0,
      note: 'Current active workspace',
      icon: Users,
    },
    {
      label: 'Qualified Accounts',
      value: metrics?.qualifiedLeads ?? 0,
      note: 'Ready for outbound priority',
      icon: TrendingUp,
    },
    {
      label: 'Meetings Scheduled',
      value: metrics?.meetingsBooked ?? 0,
      note: `${metrics?.replyRatePercent ?? 0}% cold response rate`,
      icon: Calendar,
    },
    {
      label: 'Open Pipeline Value',
      value: `$${((metrics?.pipelineValue ?? 0) / 1000).toFixed(0)}k`,
      note: 'Prob-adjusted opportunities',
      icon: DollarSign,
    },
  ];

  return (
    <div ref={containerRef} className="space-y-8 pb-20 font-sans text-[var(--ink-primary)]">
      {/* ── Page Header (Obsidian Command-Center) ── */}
      <section className="dash-stagger flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-[var(--surface-hairline)]">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-5xl font-serif font-normal tracking-tight text-[var(--ink-primary)] leading-tight">
            Overview &amp; Telemetry
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] max-w-xl font-normal leading-relaxed">
            Command center for tracking lead discovery, conversion velocity, and outbound momentum.
          </p>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void fetchStats()}
            aria-label="Refresh dashboard metrics"
            className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] transition-colors cursor-pointer"
            title="Refresh metrics"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-[var(--ink-primary)]' : ''} />
          </button>

          <Link
            href="/dashboard/scraper"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 transition-colors"
          >
            <Play size={13} className="fill-current" />
            <span>Launch Scraper</span>
          </Link>
        </div>
      </section>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-[18px] bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-xs font-mono text-[var(--ink-primary)] flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ── 4 Executive KPI Cards ── */}
      <section className="dash-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, note, icon: Icon }) => (
          <motion.div
            key={label}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="p-5 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm flex flex-col justify-between space-y-4"
          >
            <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
              <span className="font-medium text-[var(--ink-primary)]">{label}</span>
              <div className="w-8 h-8 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex items-center justify-center text-[var(--ink-primary)]">
                <Icon size={14} />
              </div>
            </div>

            <div>
              <div className="text-3xl font-mono font-bold tracking-tight text-[var(--ink-primary)]">
                {loading && !metrics ? '—' : value}
              </div>
              <p className="text-[11px] font-mono text-[var(--ink-tertiary)] mt-1">{note}</p>
            </div>
          </motion.div>
        ))}
      </section>

      {/* ── Middle Grid: Pipeline Velocity Chart + Focus Queue ── */}
      <section className="dash-stagger grid lg:grid-cols-12 gap-6">
        {/* Pipeline Health Bar Chart (7 Cols) */}
        <div className="lg:col-span-7 p-6 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-4">
            <h2 className="text-lg font-serif font-normal text-[var(--ink-primary)] tracking-tight">
              Pipeline Stage Velocity
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-[var(--ink-secondary)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)]">
              Live
            </span>
          </div>

          <div className="h-64 w-full">
            {loading && !chartData.length ? (
              <div
                className="h-full flex items-end gap-3 px-4 pb-6 pt-4"
                aria-busy="true"
                aria-label="Loading pipeline velocity"
              >
                {[38, 64, 48, 82, 56, 70].map((height, idx) => (
                  <div
                    key={idx}
                    className="flex-1 rounded-t-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] animate-pulse"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
            ) : chartData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -24, bottom: 5 }}>
                  <CartesianGrid stroke="var(--surface-hairline)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--ink-tertiary)', fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: 'var(--ink-tertiary)', fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(243, 244, 246, 0.04)' }}
                    contentStyle={{
                      backgroundColor: 'var(--surface-obsidian)',
                      border: '1px solid var(--surface-hairline)',
                      borderRadius: '16px',
                      color: 'var(--ink-primary)',
                      fontSize: '12px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <Bar dataKey="leads" fill="var(--ink-primary)" radius={[8, 8, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-xs text-[var(--ink-tertiary)] space-y-2 font-mono">
                <Activity size={24} className="text-[var(--ink-secondary)]" />
                <span>Run a scrape to populate pipeline velocity.</span>
              </div>
            )}
          </div>
        </div>

        {/* Focus Queue (5 Cols) */}
        <div className="lg:col-span-5 p-6 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-4">
            <h2 className="text-lg font-serif font-normal text-[var(--ink-primary)] tracking-tight">
              Priority Focus Queue
            </h2>
            <Link href="/dashboard/pipeline" className="text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center gap-1 transition-colors">
              <span>View all</span>
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="space-y-3 font-mono">
            <Link
              href="/dashboard/scraper"
              className="group p-4 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] flex items-center justify-center font-bold">
                  <MapPinned size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">
                    Discover New Accounts
                  </div>
                  <div className="text-[10px] text-[var(--ink-tertiary)]">
                    Deploy multi-source web scraper
                  </div>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-[var(--ink-tertiary)] group-hover:text-[var(--ink-primary)] transition-colors" />
            </Link>

            <Link
              href="/dashboard/leads"
              className="group p-4 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center justify-center text-[var(--ink-primary)]">
                  <Users size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">
                    Review Verified Leads
                  </div>
                  <div className="text-[10px] text-[var(--ink-tertiary)]">
                    {metrics?.totalLeads ?? 0} records in active book
                  </div>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-[var(--ink-tertiary)] group-hover:text-[var(--ink-primary)] transition-colors" />
            </Link>

            <Link
              href="/dashboard/email"
              className="group p-4 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center justify-center text-[var(--ink-primary)]">
                  <Mail size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">
                    Dispatch Outbound Email
                  </div>
                  <div className="text-[10px] text-[var(--ink-tertiary)]">
                    {metrics?.emailsSent ?? 0} messages dispatched
                  </div>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-[var(--ink-tertiary)] group-hover:text-[var(--ink-primary)] transition-colors" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Systems Backbone: Interactive Rust & Queue Orbit ── */}
      <section className="dash-stagger">
        <RustTelemetryOrbit />
      </section>

      {/* ── Bottom Section: Audit Trail & Recent Activity ── */}
      <section className="dash-stagger p-6 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-4">
          <h2 className="text-lg font-serif font-normal text-[var(--ink-primary)] tracking-tight">
            Workspace Activity &amp; Audit Trail
          </h2>
          <span className="text-xs font-mono text-[var(--ink-tertiary)]">
            {activities.length} recent events
          </span>
        </div>

        {loading && !activities.length ? (
          <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading recent activity">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-10 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] animate-pulse" />
            ))}
          </div>
        ) : activities.length ? (
          <div className="divide-y divide-[var(--surface-hairline)] font-mono text-xs">
            {activities.slice(0, 6).map((activity) => (
              <div key={activity.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 truncate">
                  <div className="w-7 h-7 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex items-center justify-center text-[var(--ink-primary)] shrink-0">
                    {activity.type.includes('email') ? <Mail size={12} /> : <CheckCircle2 size={12} />}
                  </div>
                  <span className="text-[var(--ink-primary)] truncate">{activity.description}</span>
                </div>
                <span className="text-[11px] text-[var(--ink-tertiary)] shrink-0">
                  {new Date(activity.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center text-xs font-mono text-[var(--ink-tertiary)] space-y-2">
            <CheckCircle2 size={24} className="mx-auto text-[var(--ink-secondary)] opacity-50" />
            <p>No workspace activity recorded yet. Run your first scrape to start the audit trail.</p>
          </div>
        )}
      </section>
    </div>
  );
}
