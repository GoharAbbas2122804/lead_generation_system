'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, Calendar, CheckCircle2, DollarSign, Mail, MapPinned, Play, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PearlButton } from '@/components/ui/pearl-button';

type Metrics = { totalLeads: number; emailsSent: number; openRatePercent: number; replyRatePercent: number; meetingsBooked: number; qualifiedLeads: number; pipelineValue: number; monthlyRevenue: number; dealsWon: number };
type ActivityRecord = { id: string; type: string; description: string; createdAt: string };

export default function OverviewPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    setLoading(true); setError('');
    try { const response = await fetch('/api/stats', { cache: 'no-store' }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Failed to load dashboard.'); setMetrics(data.metrics); setStageCounts(data.stageCounts || {}); setActivities(data.recentActivities || []); }
    catch (fetchError) { setError(fetchError instanceof Error ? fetchError.message : 'Failed to load dashboard.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchStats(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStats]);

  const chartData = useMemo(() => Object.entries(stageCounts).map(([name, leads]) => ({ name: name.replace(/_/g, ' '), leads })), [stageCounts]);
  const kpis = [{ label: 'Leads in orbit', value: metrics?.totalLeads ?? 0, note: 'Current workspace', icon: Users, accent: 'violet' }, { label: 'Qualified signal', value: metrics?.qualifiedLeads ?? 0, note: 'Ready for focus', icon: TrendingUp, accent: 'mint' }, { label: 'Meetings booked', value: metrics?.meetingsBooked ?? 0, note: `${metrics?.replyRatePercent ?? 0}% reply rate`, icon: Calendar, accent: 'amber' }, { label: 'Pipeline value', value: `$${(metrics?.pipelineValue ?? 0).toLocaleString()}`, note: 'Active projects only', icon: DollarSign, accent: 'violet' }];

  return <div className="page-stack"><section className="page-heading" data-reveal="title"><div><p className="eyebrow" data-reveal="eyebrow">Signal room / live overview</p><h1>Make the next move count.</h1><p data-reveal="body">A calm command center for turning local discovery into qualified conversations.</p></div><div data-reveal="actions" className="topbar-actions"><button type="button" className="icon-button" onClick={() => void fetchStats()} aria-label="Refresh dashboard"><RefreshCw size={15} className={loading ? 'spin' : ''} /></button><Link href="/dashboard/scraper"><PearlButton as="span" size="md" label="Launch scraper" icon={<Play size={14} fill="currentColor" />} /></Link></div></section>{error && <div className="alert-error">{error}</div>}<section className="metric-strip" data-stagger>{kpis.map(({ label, value, note, icon: Icon, accent }) => <div className={`metric-card metric-${accent}`} key={label}><div className="flex items-center justify-between"><span>{label}</span><Icon size={16} /></div><strong>{loading && !metrics ? '—' : value}</strong><small>{note}</small></div>)}</section><section className="dashboard-grid" data-scroll-reveal><div className="surface-card chart-card"><div className="card-heading"><div><p className="eyebrow">Pipeline health</p><h2>Where opportunities are moving</h2></div><span className="live-badge"><span className="status-dot" />Live</span></div><div className="chart-wrap">{chartData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 10, right: 8, left: -26, bottom: 10 }}><CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false} /><XAxis dataKey="name" tick={{ fill: '#777f96', fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#777f96', fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: 'rgba(255,231,255,.05)' }} contentStyle={{ background: '#121215', border: '1px solid rgba(255,231,255,.15)', borderRadius: 12, color: '#fff', fontSize: 11 }} /><Bar dataKey="leads" fill="#ffe7ff" radius={[6, 6, 0, 0]} maxBarSize={38} /></BarChart></ResponsiveContainer> : <div className="empty-state"><Activity size={24} /><span>Run a scrape to populate pipeline signal.</span></div>}</div></div><div className="surface-card focus-card"><div className="card-heading"><div><p className="eyebrow">Focus queue</p><h2>Keep momentum visible</h2></div><ArrowUpRight size={16} className="text-[#ffe7ff]" /></div><div className="focus-list"><Link href="/dashboard/scraper" className="focus-item"><span className="focus-icon violet"><MapPinned size={16} /></span><span><b>Discover new businesses</b><small>Start a fresh Maps search</small></span><ArrowUpRight size={14} /></Link><Link href="/dashboard/leads" className="focus-item"><span className="focus-icon mint"><Users size={16} /></span><span><b>Work the lead database</b><small>{metrics?.totalLeads ?? 0} records in view</small></span><ArrowUpRight size={14} /></Link><Link href="/dashboard/email" className="focus-item"><span className="focus-icon amber"><Mail size={16} /></span><span><b>Write the next message</b><small>{metrics?.emailsSent ?? 0} outreach emails sent</small></span><ArrowUpRight size={14} /></Link></div></div></section><section className="surface-card activity-card" data-scroll-reveal><div className="card-heading"><div><p className="eyebrow">Audit trail</p><h2>Recent activity</h2></div><span className="table-hint">Latest workspace events</span></div>{activities.length ? <div className="activity-list">{activities.slice(0, 8).map((activity) => <div className="activity-row" key={activity.id}><span className={`activity-icon ${activity.type.includes('email') ? 'violet' : 'mint'}`}>{activity.type.includes('email') ? <Mail size={14} /> : <CheckCircle2 size={14} />}</span><span><b>{activity.description}</b><small>{new Date(activity.createdAt).toLocaleString()}</small></span></div>)}</div> : <div className="empty-state"><CheckCircle2 size={24} /><span>No activity yet. Run your first scrape to begin the trail.</span></div>}</section></div>;
}
