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
  Sparkles
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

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
    <div ref={containerRef} className="space-y-8 pb-20 font-sans text-white">
      {/* ── Page Header (Steep Minimalist Editorial) ── */}
      <section className="dash-stagger flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-white/[0.08]">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-xs font-mono text-[#979799]">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span>Telemetry & Live Command</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-normal tracking-tight text-white leading-tight">
            Overview & Telemetry.
          </h1>
          <p className="text-xs sm:text-sm text-[#979799] max-w-xl font-normal leading-relaxed">
            Calm, high-fidelity command center for tracking lead discovery, conversion velocity, and outbound momentum.
          </p>
        </div>

        {/* Header Action Buttons (Achromatic Pills) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void fetchStats()}
            aria-label="Refresh dashboard metrics"
            className="p-2.5 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-all cursor-pointer"
            title="Refresh metrics"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-white' : ''} />
          </button>

          <Link href="/dashboard/scraper">
            <button className="button-primary text-xs font-mono px-5 py-2.5">
              <Play size={13} className="fill-current inline mr-1.5" />
              <span>Launch Scraper</span>
            </button>
          </Link>
        </div>
      </section>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-[18px] bg-white/10 border border-white/20 text-xs font-mono text-white flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ── 4 Executive KPI Cards (24px Radius, Pure Monochrome) ── */}
      <section className="dash-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, note, icon: Icon }) => (
          <motion.div
            key={label}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
            className="p-5 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm flex flex-col justify-between space-y-4"
          >
            <div className="flex items-center justify-between text-xs text-[#979799]">
              <span className="font-medium text-white">{label}</span>
              <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center text-white">
                <Icon size={14} />
              </div>
            </div>

            <div>
              <div className="text-3xl font-mono font-bold tracking-tight text-white">
                {loading && !metrics ? '—' : value}
              </div>
              <p className="text-[11px] font-mono text-[#777b86] mt-1">{note}</p>
            </div>
          </motion.div>
        ))}
      </section>

      {/* ── Middle Grid: Pipeline Velocity Chart + Focus Queue (24px Cards) ── */}
      <section className="dash-stagger grid lg:grid-cols-12 gap-6">
        {/* Pipeline Health Bar Chart (7 Cols) */}
        <div className="lg:col-span-7 p-6 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#777b86] block">
                Stage Distribution
              </span>
              <h2 className="text-lg font-serif font-normal text-white tracking-tight mt-0.5">
                Pipeline Stage Velocity
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-white bg-white/10 border border-white/20">
              Live
            </span>
          </div>

          <div className="h-64 w-full">
            {chartData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -24, bottom: 5 }}>
                  <CartesianGrid stroke="rgba(255, 255, 255, 0.05)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#777b86', fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#777b86', fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                    contentStyle={{
                      backgroundColor: '#17191c',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '16px',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <Bar dataKey="leads" fill="#ffffff" radius={[8, 8, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-xs text-[#777b86] space-y-2 font-mono">
                <Activity size={24} className="text-[#979799]" />
                <span>Run a scrape to populate pipeline velocity.</span>
              </div>
            )}
          </div>
        </div>

        {/* Focus Queue (5 Cols) */}
        <div className="lg:col-span-5 p-6 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#777b86] block">
                Action Items
              </span>
              <h2 className="text-lg font-serif font-normal text-white tracking-tight mt-0.5">
                Priority Focus Queue
              </h2>
            </div>
            <Link href="/dashboard/pipeline" className="text-xs font-mono text-[#979799] hover:text-white flex items-center gap-1">
              <span>View all</span>
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="space-y-3 font-mono">
            <Link
              href="/dashboard/scraper"
              className="group p-4 rounded-[18px] bg-[#17191d] border border-white/10 hover:border-white/30 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
                  <MapPinned size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white group-hover:text-white">
                    Discover New Accounts
                  </div>
                  <div className="text-[10px] text-[#777b86]">
                    Deploy multi-source web scraper
                  </div>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-[#777b86] group-hover:text-white transition-colors" />
            </Link>

            <Link
              href="/dashboard/leads"
              className="group p-4 rounded-[18px] bg-[#17191d] border border-white/10 hover:border-white/30 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center text-white">
                  <Users size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white group-hover:text-white">
                    Review Verified Leads
                  </div>
                  <div className="text-[10px] text-[#777b86]">
                    {metrics?.totalLeads ?? 0} records in active book
                  </div>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-[#777b86] group-hover:text-white transition-colors" />
            </Link>

            <Link
              href="/dashboard/email"
              className="group p-4 rounded-[18px] bg-[#17191d] border border-white/10 hover:border-white/30 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center text-white">
                  <Mail size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white group-hover:text-white">
                    Dispatch Outbound Email
                  </div>
                  <div className="text-[10px] text-[#777b86]">
                    {metrics?.emailsSent ?? 0} messages dispatched
                  </div>
                </div>
              </div>
              <ArrowUpRight size={14} className="text-[#777b86] group-hover:text-white transition-colors" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Bottom Section: Audit Trail & Recent Activity (24px Card) ── */}
      <section className="dash-stagger p-6 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#777b86] block">
              Event Log
            </span>
            <h2 className="text-lg font-serif font-normal text-white tracking-tight mt-0.5">
              Workspace Activity & Audit Trail
            </h2>
          </div>
          <span className="text-xs font-mono text-[#777b86]">
            {activities.length} recent events
          </span>
        </div>

        {activities.length ? (
          <div className="divide-y divide-white/[0.05] font-mono text-xs">
            {activities.slice(0, 6).map((activity) => (
              <div key={activity.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 truncate">
                  <div className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-white shrink-0">
                    {activity.type.includes('email') ? <Mail size={12} /> : <CheckCircle2 size={12} />}
                  </div>
                  <span className="text-white truncate">{activity.description}</span>
                </div>
                <span className="text-[11px] text-[#777b86] shrink-0">
                  {new Date(activity.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center text-xs font-mono text-[#777b86] space-y-2">
            <CheckCircle2 size={24} className="mx-auto text-white opacity-40" />
            <p>No workspace activity recorded yet. Run your first scrape to start the audit trail.</p>
          </div>
        )}
      </section>
    </div>
  );
}
