'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users,
  Mail,
  Calendar,
  DollarSign,
  TrendingUp,
  Sparkles,
  Plus,
  RefreshCw,
  Play,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface Metrics {
  totalLeads: number;
  emailsSent: number;
  openRatePercent: number;
  replyRatePercent: number;
  meetingsBooked: number;
  pipelineValue: number;
  monthlyRevenue: number;
  dealsWon: number;
}

interface Activity {
  id: string;
  leadId: string;
  type: string;
  description: string;
  createdAt: string;
}

export default function OverviewPage() {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [activities, setActivities] = useState<Activity[]>([]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/stats');
      const data = await res.json();
      if (data.metrics) {
        setMetrics(data.metrics);
        setStageCounts(data.stageCounts || {});
        setActivities(data.recentActivities || []);
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchStats();
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Map stageCounts to Recharts format
  const barChartData = Object.entries(stageCounts).map(([stage, count]) => ({
    name: stage.charAt(0).toUpperCase() + stage.slice(1),
    Leads: count,
  }));

  // Mock Area Chart Data for acquisition over past week
  const areaChartData = [
    { name: 'Mon', Leads: 4 },
    { name: 'Tue', Leads: 12 },
    { name: 'Wed', Leads: 18 },
    { name: 'Thu', Leads: 25 },
    { name: 'Fri', Leads: 38 },
    { name: 'Sat', Leads: 42 },
    { name: 'Sun', Leads: (metrics?.totalLeads || 45) },
  ];

  return (
    <div className="space-y-8 animate-fadeIn text-slate-800">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Control Hub
          </h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">
            Real-time B2B local business intelligence and CRM funnel metrics.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchStats}
            disabled={loading}
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50 shadow-sm"
            title="Refresh statistics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/dashboard/scraper"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-105 active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Launch Scraper
          </Link>
        </div>
      </div>

      {loading && !metrics ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse shadow-sm"
            />
          ))}
        </div>
      ) : (
        /* Metrics Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1: Total Leads */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl -mr-5 -mt-5 group-hover:bg-blue-500/10 transition-all duration-500"></div>
            <div className="flex items-center justify-between">
              <span className="text-slate-450 text-[10px] font-bold uppercase tracking-wider">
                Total Leads Scraped
              </span>
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900">
                {metrics?.totalLeads || 0}
              </span>
              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                <TrendingUp className="w-2.5 h-2.5" /> +100%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2 font-medium">Zero API key cost</p>
          </div>

          {/* Card 2: Outreach Sent */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-3xl -mr-5 -mt-5 group-hover:bg-purple-500/10 transition-all duration-500"></div>
            <div className="flex items-center justify-between">
              <span className="text-slate-455 text-[10px] font-bold uppercase tracking-wider">
                Campaign Emails
              </span>
              <div className="p-2 rounded-xl bg-purple-55 text-purple-600 border border-purple-100">
                <Mail className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900">
                {metrics?.emailsSent || 0}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                {metrics?.openRatePercent || 0}% Open Rate
              </span>
            </div>
            <p className="text-[11px] text-slate-450 mt-2 font-medium">
              Outreach Response: {metrics?.replyRatePercent || 0}%
            </p>
          </div>

          {/* Card 3: Meetings Booked */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 rounded-full blur-3xl -mr-5 -mt-5 group-hover:bg-sky-500/10 transition-all duration-500"></div>
            <div className="flex items-center justify-between">
              <span className="text-slate-455 text-[10px] font-bold uppercase tracking-wider">
                Meetings Scheduled
              </span>
              <div className="p-2 rounded-xl bg-sky-50 text-sky-600 border border-sky-100">
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900">
                {metrics?.meetingsBooked || 0}
              </span>
              <span className="text-[10px] text-sky-600 font-bold bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded-md">
                Funnel Active
              </span>
            </div>
            <p className="text-[11px] text-slate-450 mt-2 font-medium">
              Closed Won: {metrics?.dealsWon || 0} deals
            </p>
          </div>

          {/* Card 4: Projected Pipeline */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl -mr-5 -mt-5 group-hover:bg-emerald-500/10 transition-all duration-500"></div>
            <div className="flex items-center justify-between">
              <span className="text-slate-455 text-[10px] font-bold uppercase tracking-wider">
                Projected Pipeline
              </span>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                ${metrics?.pipelineValue.toLocaleString() || '0'}
              </span>
            </div>
            <p className="text-[11px] text-slate-450 mt-2 font-medium">
              Estimated Monthly MRR: ${metrics?.monthlyRevenue.toLocaleString() || '0'}
            </p>
          </div>
        </div>
      )}

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Funnel Graph */}
        <div className="glass-panel rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">Funnel Stage Distribution</h3>
              <p className="text-slate-500 text-xs mt-0.5">
                Overview of leads throughout the conversion cycle stages.
              </p>
            </div>
            <span className="text-[10px] text-blue-600 font-bold px-2 py-0.5 rounded border border-blue-200 bg-blue-50">
              Live Stage Status
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    border: '1px solid rgba(15, 23, 42, 0.08)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#0f172a',
                  }}
                  cursor={{ fill: 'rgba(59, 130, 246, 0.04)' }}
                />
                <Bar dataKey="Leads" fill="url(#blueIndigoGrad)" radius={[6, 6, 0, 0]} maxBarSize={45} />
                <defs>
                  <linearGradient id="blueIndigoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#1e3a8a" />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lead Growth Trend */}
        <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">Weekly Lead Growth</h3>
              <p className="text-slate-500 text-xs mt-0.5">Cumulative growth trend.</p>
            </div>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={areaChartData} margin={{ top: 10, right: 5, left: -30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    border: '1px solid rgba(15, 23, 42, 0.08)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#0f172a',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Leads"
                  stroke="#3b82f6"
                  fill="url(#blueGrad)"
                  strokeWidth={2}
                />
                <defs>
                  <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Activities & Quick Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Activities */}
        <div className="glass-panel rounded-2xl p-6 lg:col-span-2 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Activities</h3>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Outreach Audit Trail</span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 pr-2 space-y-3">
            {activities.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                <CheckCircle2 className="w-8 h-8 text-slate-350" />
                <span className="text-sm">No activity recorded yet. Run a scrape to get started.</span>
              </div>
            ) : (
              activities.map((act) => (
                <div
                  key={act.id}
                  className="p-3.5 rounded-xl bg-white border border-slate-100 flex items-start gap-3 transition-all hover:border-blue-100 shadow-sm"
                >
                  <div className={`p-1.5 rounded-lg mt-0.5 ${
                    act.type === 'email_sent'
                      ? 'bg-blue-50 text-blue-600'
                      : act.type === 'stage_changed'
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'bg-emerald-50 text-emerald-600'
                  }`}>
                    {act.type === 'email_sent' ? (
                      <Mail className="w-3.5 h-3.5" />
                    ) : act.type === 'stage_changed' ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-slate-700 font-medium leading-snug">{act.description}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block font-medium">
                      {new Date(act.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Launch & Actions */}
        <div className="glass-panel rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-sans">Quick Launch Actions</h3>
            <p className="text-slate-500 text-xs mt-0.5">Control panel shortcuts.</p>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              href="/dashboard/scraper"
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-white hover:bg-blue-50/50 hover:border-blue-200 group transition-all shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center border border-blue-100 group-hover:bg-blue-100">
                  <Play className="w-4 h-4 text-blue-600 fill-blue-600/10" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Lead Scraper</span>
                  <span className="text-[10px] text-slate-450">Scrape businesses from Maps</span>
                </div>
              </div>
              <Plus className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
            </Link>

            <Link
              href="/dashboard/email"
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-white hover:bg-purple-50/50 hover:border-purple-200 group transition-all shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center border border-purple-100 group-hover:bg-purple-100">
                  <Sparkles className="w-4 h-4 text-purple-650" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">AI outreach Drafts</span>
                  <span className="text-[10px] text-slate-450">Personalize with NVIDIA Llama</span>
                </div>
              </div>
              <Plus className="w-4 h-4 text-slate-400 group-hover:text-purple-605" />
            </Link>

            <Link
              href="/dashboard/leads"
              className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-white hover:bg-sky-50/50 hover:border-sky-200 group transition-all shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-50 flex items-center justify-center border border-sky-100 group-hover:bg-sky-100">
                  <FileSpreadsheet className="w-4 h-4 text-sky-655" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">CSV Lead Exports</span>
                  <span className="text-[10px] text-slate-450">Download formatted databases</span>
                </div>
              </div>
              <Plus className="w-4 h-4 text-slate-400 group-hover:text-sky-600" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
