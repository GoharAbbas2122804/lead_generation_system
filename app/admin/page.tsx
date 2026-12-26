'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  RefreshCw,
  LogOut,
  ExternalLink,
  Search,
  Layers,
  Database,
  Users,
  Terminal,
  Play,
  Plus,
  Trash2,
  Shield,
  Zap,
  ChevronDown,
  ChevronUp,
  PauseCircle,
  PlayCircle,
  AlertTriangle,
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';
import { AnalyticsBento, AnalyticsBentoProps } from '@/components/admin/analytics-bento';
import type { DataSourceType } from '@/lib/scraper/types';

interface AdminStats {
  totalLeads: number;
  totalUsers: number;
  activeJobs: number;
  completedJobs: number;
  totalJobs: number;
  averageLeadScore: number;
  verifiedEmailsCount: number;
  totalPipelineValue?: number;
  actualRevenue?: number;
  platformBreakdown: Record<string, number>;
  stageBreakdown: Record<string, number>;
  topCategories: { name: string; count: number }[];
  scoreRanges: Record<string, number>;
  timelineData: { name: string; leads: number; scraped: number }[];
  backendHealth: any;
  recentJobs: any[];
  bento?: AnalyticsBentoProps;
}

interface PlatformUser {
  id: string;
  email: string;
  name: string;
  company?: string;
  role: 'user' | 'admin';
  plan: string;
  lastLoginAt?: string;
  createdAt: string;
}

interface BatchTaskItem {
  id: string;
  businessType: string;
  location: string;
  dataSource: DataSourceType | 'all';
  maxResults: number;
}

const ADMIN_SOURCE_CONFIG: Record<DataSourceType | 'all', { label: string; badge: string; color: string }> = {
  google: { label: 'Google Maps Pro', badge: 'Google Maps', color: 'bg-[#36a495]/15 text-[#1f6f64] border-[#36a495]/30' },
  yelp: { label: 'Yelp Directory', badge: 'Yelp', color: 'bg-rose-500/10 text-rose-700 border-rose-500/25' },
  yellowpages: { label: 'YellowPages Commercial', badge: 'YellowPages', color: 'bg-amber-500/10 text-amber-800 border-amber-500/30' },
  clutch: { label: 'Clutch.co Agencies', badge: 'Clutch', color: 'bg-blue-500/10 text-blue-700 border-blue-500/25' },
  g2: { label: 'G2 Software & SaaS', badge: 'G2 SaaS', color: 'bg-orange-500/10 text-orange-700 border-orange-500/25' },
  crunchbase: { label: 'Crunchbase Capital', badge: 'Crunchbase', color: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25' },
  linkedin: { label: 'LinkedIn Executive X-Ray', badge: 'LinkedIn', color: 'bg-sky-500/10 text-sky-700 border-sky-500/25' },
  apollo: { label: 'Apollo Verified B2B', badge: 'Apollo', color: 'bg-purple-500/10 text-purple-700 border-purple-500/25' },
  indeed: { label: 'Indeed Hiring Signals', badge: 'Indeed', color: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/25' },
  zillow: { label: 'Zillow Real Estate', badge: 'Zillow', color: 'bg-emerald-500/10 text-emerald-800 border-emerald-500/25' },
  tripadvisor: { label: 'TripAdvisor Hospitality', badge: 'TripAdvisor', color: 'bg-teal-500/10 text-teal-800 border-teal-500/25' },
  linkedin_jobs: { label: 'LinkedIn Jobs Signals', badge: 'LinkedIn Jobs', color: 'bg-[#0a66c2]/10 text-[#0a529c] border-[#0a66c2]/25' },
  all: { label: 'Dual-Engine (Google + Yelp)', badge: 'Multi-Engine', color: 'bg-purple-500/10 text-purple-800 border-purple-500/25' },
};

// Default high-fidelity fallback data matching the exact screenshot
const DEFAULT_BENTO_DATA: AnalyticsBentoProps = {
  currency: '$',
  revenue: {
    label: 'Revenue',
    value: 9134,
    delta: '2.5%',
    note: 'Avg. order $185',
    caption: 'Last 30 days',
    series: [
      { label: '1 Nov', value: 7650 },
      { label: '3 Nov', value: 7520 },
      { label: '5 Nov', value: 7780 },
      { label: '7 Nov', value: 7690 },
      { label: '9 Nov', value: 7950 },
      { label: '11 Nov', value: 7820 },
      { label: '13 Nov', value: 8150 },
      { label: '15 Nov', value: 8010 },
      { label: '17 Nov', value: 8280 },
      { label: '19 Nov', value: 8140 },
      { label: '21 Nov', value: 8460 },
      { label: '23 Nov', value: 8310 },
      { label: '25 Nov', value: 8650 },
      { label: '27 Nov', value: 8520 },
      { label: '29 Nov', value: 8910 },
      { label: '30 Nov', value: 9134 },
    ],
  },
  sessions: {
    label: 'Sessions',
    value: 48210,
    delta: '12.4%',
    note: 'By hour, last 3 weeks',
    desktop: [
      [120, 95, 80, 70, 90, 150, 310, 580, 920, 1450, 1820, 2150, 2280, 2410, 2350, 2180, 1920, 1640, 1320, 980, 720, 490, 310, 180],
      [110, 90, 75, 65, 85, 140, 290, 540, 870, 1380, 1710, 2010, 2150, 2280, 2200, 2050, 1800, 1520, 1220, 910, 670, 450, 290, 170],
      [100, 80, 68, 60, 75, 125, 260, 490, 800, 1260, 1580, 1880, 2010, 2120, 2050, 1900, 1680, 1410, 1120, 840, 610, 410, 260, 150],
    ],
    mobile: [
      [240, 190, 140, 110, 130, 210, 420, 780, 1150, 1420, 1610, 1790, 1910, 1980, 2120, 2340, 2580, 2710, 2480, 2110, 1650, 1120, 680, 390],
      [220, 175, 130, 100, 120, 195, 390, 720, 1080, 1340, 1510, 1680, 1790, 1860, 1990, 2190, 2410, 2540, 2320, 1980, 1540, 1040, 630, 360],
      [200, 160, 115, 90, 105, 175, 350, 650, 980, 1220, 1380, 1530, 1640, 1710, 1820, 2010, 2210, 2330, 2120, 1810, 1410, 950, 570, 320],
    ],
    labels: { desktop: 'Desktop', mobile: 'Mobile', prior: 'Prior weeks', current: 'this week' },
  },
  categories: {
    title: 'Sales by category',
    groups: [
      { id: 'product', name: 'Product', color: '#36A495', ink: 'dark' },
      { id: 'engineering', name: 'Engineering', color: '#8B5CF6', ink: 'light' },
      { id: 'growth', name: 'Growth', color: '#F59E0B', ink: 'dark' },
      { id: 'brand', name: 'Brand', color: '#F97316', ink: 'light' },
      { id: 'ops', name: 'Ops', color: '#4B5563', ink: 'light' },
    ],
    periods: [
      { label: 'Weekly', total: 2197, delta: '19.6%', compare: 'vs $1,340 last week' },
      { label: 'Monthly', total: 8903, delta: '1.9%', compare: 'vs $5,441 last month' },
      { label: 'Yearly', total: 98134, delta: '22%', compare: 'vs $76,330 last year' },
    ],
    items: [
      { name: 'DEVOPS', group: 'engineering', values: [551, 2230, 24800] },
      { name: 'DESIGN', group: 'product', values: [509, 2060, 22900] },
      { name: 'SMM', group: 'growth', values: [445, 1800, 20000] },
      { name: 'FRONTEND', group: 'engineering', values: [412, 1670, 18500] },
      { name: 'SUPPORT', group: 'ops', values: [380, 1540, 17100] },
      { name: 'CONTENT', group: 'brand', values: [331, 1340, 14900] },
      { name: 'TESTING', group: 'engineering', values: [532, 2150, 23900] },
      { name: 'BACKEND', group: 'engineering', values: [498, 2010, 22400] },
      { name: 'RESEARCH', group: 'product', values: [353, 1430, 15900] },
      { name: 'SEO', group: 'growth', values: [290, 1170, 13050] },
    ],
    table: {
      columns: ['City', 'Weekly', 'Monthly', 'Yearly'],
      rows: [
        { label: 'New York', values: ['$20,030', '$50,331', '$270,120'] },
        { label: 'London', values: ['$18,782', '$40,795', '$210,650'] },
        { label: 'Tokyo', values: ['$14,221', '$30,123', '$200,080'] },
      ],
    },
  },
  seasonality: {
    title: 'Seasonality',
    axis: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    years: [
      {
        label: '2026',
        values: [9200, 8900, 7400, 7100, 8500, 9400, 9100, 8700, 7300, 7000, 9300, 9600],
        stats: [
          { label: 'Monthly avg', value: 8097, delta: '19.6%', note: '44,214 orders' },
          { label: 'Year total', value: 312134, delta: '2.5%', note: '301,002 orders' },
        ],
        rows: [
          { label: 'New York', value: '201,192' },
          { label: 'London', value: '192,054' },
          { label: 'Tokyo', value: '161,300' },
        ],
      },
      {
        label: '2025',
        values: [8100, 7800, 6500, 6200, 7400, 8200, 7900, 7600, 6400, 6100, 8100, 8400],
        stats: [
          { label: 'Monthly avg', value: 6770, delta: '14.2%', note: '38,100 orders' },
          { label: 'Year total', value: 261890, delta: '18.0%', note: '254,400 orders' },
        ],
        rows: [
          { label: 'New York', value: '174,800' },
          { label: 'London', value: '168,200' },
          { label: 'Tokyo', value: '141,900' },
        ],
      },
    ],
  },
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [searchUser, setSearchUser] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'user' | 'admin'>('all');
  const [activeTab, setActiveTab] = useState<'analytics' | 'scrapers' | 'users' | 'terminal'>('analytics');
  const [dataSourceMode, setDataSourceMode] = useState<'executive' | 'crm'>('executive');

  // Batch Scraping Task List State
  const [tasks, setTasks] = useState<BatchTaskItem[]>([
    {
      id: 'task-1',
      businessType: 'Cosmetic Dentists',
      location: 'Manhattan, New York',
      dataSource: 'google',
      maxResults: 15,
    },
    {
      id: 'task-2',
      businessType: 'B2B Software Development Agencies',
      location: 'Austin, Texas',
      dataSource: 'clutch',
      maxResults: 15,
    },
    {
      id: 'task-3',
      businessType: 'Chief Technology Officer (CTO)',
      location: 'San Francisco, CA',
      dataSource: 'linkedin',
      maxResults: 12,
    },
  ]);

  const [newTaskQuery, setNewTaskQuery] = useState('');
  const [newTaskLocation, setNewTaskLocation] = useState('');
  const [newTaskSource, setNewTaskSource] = useState<DataSourceType | 'all'>('google');
  const [newTaskLimit, setNewTaskLimit] = useState(15);

  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    status: string;
    completed: number;
    total: number;
    storedLeads: number;
    details: any[];
  } | null>(null);

  // Live Terminal Logs
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(true);

  // Emergency Kill-Switch State
  const [killSwitch, setKillSwitch] = useState<{
    globalPaused: boolean;
    globalReason?: string;
    pausedTenants: Array<{ tenantId: string; reason?: string }>;
  }>({ globalPaused: false, pausedTenants: [] });
  const [killSwitchReason, setKillSwitchReason] = useState('');
  const [killSwitchBusy, setKillSwitchBusy] = useState<string | null>(null);
  const [killSwitchError, setKillSwitchError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchAdminData();
    fetchLogs();

    const interval = setInterval(fetchLogs, 4000);
    return () => clearInterval(interval);
  }, []);

  const fetchAdminData = async () => {
    setRefreshing(true);
    try {
      const [statsRes, usersRes, killRes] = await Promise.all([
        fetch('/api/admin/stats'),
        fetch('/api/admin/users'),
        fetch('/api/admin/kill-switch'),
      ]);

      if (statsRes.status === 403 || usersRes.status === 403) {
        router.push('/login?error=forbidden');
        return;
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.stats);
      }

      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(usersData.users);
      }

      if (killRes.ok) {
        const killData = await killRes.json();
        setKillSwitch({
          globalPaused: Boolean(killData.globalPaused),
          globalReason: killData.globalReason,
          pausedTenants: Array.isArray(killData.pausedTenants) ? killData.pausedTenants : [],
        });
        setKillSwitchError(null);
      } else {
        setKillSwitchError('Unable to load kill-switch state.');
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const toggleGlobalKillSwitch = async () => {
    const nextPaused = !killSwitch.globalPaused;
    setKillSwitchBusy('global');
    setKillSwitchError(null);
    try {
      const res = await fetch('/api/admin/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'global',
          paused: nextPaused,
          reason: nextPaused ? killSwitchReason.trim() || 'Paused by administrator' : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update global kill-switch.');
      }
      setKillSwitch({
        globalPaused: Boolean(data.globalPaused),
        globalReason: data.globalReason,
        pausedTenants: Array.isArray(data.pausedTenants) ? data.pausedTenants : [],
      });
      if (!nextPaused) setKillSwitchReason('');
    } catch (err) {
      setKillSwitchError(err instanceof Error ? err.message : 'Kill-switch request failed.');
    } finally {
      setKillSwitchBusy(null);
    }
  };

  const toggleTenantKillSwitch = async (tenantId: string, currentlyPaused: boolean) => {
    setKillSwitchBusy(tenantId);
    setKillSwitchError(null);
    try {
      const res = await fetch('/api/admin/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'tenant',
          tenantId,
          paused: !currentlyPaused,
          reason: !currentlyPaused ? 'Paused by administrator' : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update tenant status.');
      }
      setKillSwitch({
        globalPaused: Boolean(data.globalPaused),
        globalReason: data.globalReason,
        pausedTenants: Array.isArray(data.pausedTenants) ? data.pausedTenants : [],
      });
    } catch (err) {
      setKillSwitchError(err instanceof Error ? err.message : 'Tenant pause update failed.');
    } finally {
      setKillSwitchBusy(null);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/backend-logs');
      if (res.ok) {
        const data = await res.json();
        setTerminalLogs(data.logs || []);
      }
    } catch {
      // Backend log poll silent error
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch {
      router.push('/login');
    }
  };

  const addTask = () => {
    if (!newTaskQuery.trim() || !newTaskLocation.trim()) return;
    setTasks([
      ...tasks,
      {
        id: `task-${Date.now()}`,
        businessType: newTaskQuery.trim(),
        location: newTaskLocation.trim(),
        dataSource: newTaskSource,
        maxResults: Number(newTaskLimit) || 15,
      },
    ]);
    setNewTaskQuery('');
    setNewTaskLocation('');
  };

  const removeTask = (id: string) => {
    setTasks(tasks.filter((t) => t.id !== id));
  };

  const loadPresetTasks = (presetType: 'ny_lux' | 'texas_b2b' | 'cali_health') => {
    if (presetType === 'ny_lux') {
      setTasks([
        { id: `t_${Date.now()}_1`, businessType: 'Luxury Boutique Hotels', location: 'Manhattan, NY', dataSource: 'google', maxResults: 15 },
        { id: `t_${Date.now()}_2`, businessType: 'Michelin Star Fine Dining', location: 'SoHo, New York', dataSource: 'yelp', maxResults: 12 },
        { id: `t_${Date.now()}_3`, businessType: 'Luxury Penthouses & Estates', location: 'Manhattan, NY', dataSource: 'zillow', maxResults: 15 },
      ]);
    } else if (presetType === 'texas_b2b') {
      setTasks([
        { id: `t_${Date.now()}_1`, businessType: 'Commercial HVAC Contractors', location: 'Dallas, TX', dataSource: 'yellowpages', maxResults: 15 },
        { id: `t_${Date.now()}_2`, businessType: 'Custom Software & AI Agencies', location: 'Austin, TX', dataSource: 'clutch', maxResults: 15 },
        { id: `t_${Date.now()}_3`, businessType: 'Cloud & Cyber Security MSPs', location: 'Houston, TX', dataSource: 'g2', maxResults: 15 },
      ]);
    } else {
      setTasks([
        { id: `t_${Date.now()}_1`, businessType: 'Aesthetic Plastic Surgeons', location: 'Beverly Hills, CA', dataSource: 'google', maxResults: 15 },
        { id: `t_${Date.now()}_2`, businessType: 'AI HealthTech Startups (Series A)', location: 'San Francisco, CA', dataSource: 'crunchbase', maxResults: 15 },
        { id: `t_${Date.now()}_3`, businessType: 'VP of Marketing & CRO', location: 'Silicon Valley, CA', dataSource: 'apollo', maxResults: 12 },
      ]);
    }
  };

  const runBatchScrape = async () => {
    if (tasks.length === 0) return;
    setBatchRunning(true);
    setBatchProgress({
      status: `Dispatching ${tasks.length} tasks to dedicated Obscura backend...`,
      completed: 0,
      total: tasks.length,
      storedLeads: 0,
      details: [],
    });

    try {
      const res = await fetch('/api/admin/batch-scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: tasks.map((t) => ({
            businessType: t.businessType,
            location: t.location,
            dataSource: t.dataSource,
            maxResults: t.maxResults,
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Batch scrape dispatch failed.');
      }

      setBatchProgress({
        status: `Completed! Stored ${data.totalLeadsStored} leads into database.`,
        completed: data.totalTasks,
        total: data.totalTasks,
        storedLeads: data.totalLeadsStored,
        details: data.tasks || [],
      });

      await fetchAdminData();
    } catch (err: any) {
      setBatchProgress({
        status: `Batch failed: ${err.message}`,
        completed: 0,
        total: tasks.length,
        storedLeads: 0,
        details: [],
      });
    } finally {
      setBatchRunning(false);
    }
  };

  // Filter users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchUser.toLowerCase()) ||
      u.email.toLowerCase().includes(searchUser.toLowerCase()) ||
      (u.company && u.company.toLowerCase().includes(searchUser.toLowerCase()));
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    return matchesSearch && matchesRole;
  });

  const pausedTenantMap = useMemo(() => {
    const map = new Map<string, string | undefined>();
    killSwitch.pausedTenants.forEach((entry) => map.set(entry.tenantId, entry.reason));
    return map;
  }, [killSwitch.pausedTenants]);

  const hasLiveBentoRevenue = typeof stats?.bento?.revenue?.value === 'number';
  const livePipelineValue = typeof stats?.totalPipelineValue === 'number' ? stats.totalPipelineValue : null;
  const backendHealth = stats?.backendHealth;

  // Dynamic Bento Data Selection (Executive default vs CRM Pipeline overlay)
  const bentoData: AnalyticsBentoProps = useMemo(() => {
    const base = stats?.bento || DEFAULT_BENTO_DATA;
    if (dataSourceMode === 'executive') {
      return base;
    }

    // Dynamic CRM Pipeline aggregation (honest zero when absent)
    const pipelineTotal = typeof stats?.totalPipelineValue === 'number' ? stats.totalPipelineValue : 0;
    const leadsCount = typeof stats?.totalLeads === 'number' ? stats.totalLeads : 0;

    return {
      ...base,
      revenue: {
        ...base.revenue,
        label: 'Pipeline Contract Value',
        value: pipelineTotal,
        delta: leadsCount > 0 ? `${leadsCount} leads` : '0 leads',
        note: leadsCount > 0
          ? `Avg. deal $${Math.round(pipelineTotal / leadsCount).toLocaleString()}`
          : 'No active CRM deals',
        caption: 'Active CRM Deals',
      },
      sessions: {
        ...base.sessions,
        label: 'Scrape Jobs Logged',
        value: typeof stats?.totalJobs === 'number' ? stats.totalJobs : 0,
        note: 'Tracked backend jobs',
      },
      categories: {
        ...base.categories,
        title: 'Pipeline by Practice Area',
      },
    };
  }, [stats, dataSourceMode]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--surface-void)] text-[var(--ink-primary)] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center justify-center p-2.5 animate-pulse shadow-sm">
          <GhostLogo />
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[var(--ink-secondary)]">
          <div className="w-3.5 h-3.5 border-2 border-[var(--signal-emerald)] border-t-transparent rounded-full animate-spin" />
          <span>Synchronizing Administrator Bento & Telemetry...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface-void)] text-[var(--ink-primary)] selection:bg-[var(--signal-emerald)]/20 selection:text-[var(--ink-primary)]">
      {/* Precision ambient background glow */}
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[360px] bg-gradient-to-b from-[var(--signal-emerald)]/8 via-amber-400/5 to-transparent blur-[160px] rounded-full" />

      {/* Top Admin Header Bar */}
      <header className="sticky top-0 z-30 w-full backdrop-blur-xl bg-[var(--surface-carbon)]/90 border-b border-[var(--surface-hairline)]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between">
          
          {/* Brand + Gateway Identifier */}
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex items-center justify-center p-1.5 shadow-sm group-hover:border-[var(--signal-emerald)]/50 transition-colors">
                <GhostLogo />
              </div>
              <span className="font-semibold text-base tracking-tight text-[var(--ink-primary)]">Ghost</span>
            </Link>

            <div className="h-5 w-[1px] bg-[var(--surface-hairline)] hidden sm:block" />

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/25 text-xs font-semibold flex items-center gap-1.5">
                <Shield size={12} className="text-[var(--signal-emerald)]" />
                ADMIN CONSOLE
              </span>
              <span className="text-xs text-[var(--ink-tertiary)] hidden md:inline font-mono">
                Bento Suite 2026
              </span>
            </div>
          </div>

          {/* Navigation Controls & Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* View Mode Pills */}
            <div className="flex items-center rounded-xl bg-[var(--surface-carbon)] p-1 border border-[var(--surface-hairline)] text-xs font-medium text-[var(--ink-secondary)]">
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'analytics' ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] shadow-sm' : 'hover:text-[var(--ink-primary)]'
                }`}
              >
                Analytics Bento
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('scrapers')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'scrapers' ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] shadow-sm' : 'hover:text-[var(--ink-primary)]'
                }`}
              >
                Batch Runner
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'users' ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] shadow-sm' : 'hover:text-[var(--ink-primary)]'
                }`}
              >
                Users ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('terminal')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'terminal' ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] shadow-sm' : 'hover:text-[var(--ink-primary)]'
                }`}
              >
                Telemetry
              </button>
            </div>

            <button
              onClick={fetchAdminData}
              disabled={refreshing}
              className="p-2 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
              title="Refresh Live Analytics"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin text-[var(--signal-emerald)]' : ''} />
            </button>

            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] text-xs font-medium text-[var(--ink-primary)] flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">Client View</span>
            </Link>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-medium text-[var(--signal-crimson)] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut size={13} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Administrative Container */}
      <main className="max-w-7xl mx-auto px-5 sm:px-6 py-7 space-y-6">
        
        {/* System Telemetry Headline Strip */}
        <div className="p-4 rounded-2xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex flex-wrap items-center justify-between gap-4 shadow-[0_2px_12px_rgba(23,23,23,0.05)]">
          <div className="flex items-center gap-3">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: backendHealth?.online
                  ? 'var(--signal-emerald)'
                  : backendHealth
                  ? 'var(--signal-crimson)'
                  : 'var(--ink-tertiary)',
              }}
            />
            <div className="text-xs">
              <span className="text-[var(--ink-primary)] font-semibold">Engine Architecture: </span>
              <span className="text-[var(--ink-secondary)]" style={{ fontFamily: 'var(--font-mono)' }}>
                {backendHealth?.online
                  ? `${backendHealth.engine || 'Scraper Backend'} Online${backendHealth.url ? ` · ${backendHealth.url}` : ''}`
                  : backendHealth
                  ? `Backend Offline${backendHealth.url ? ` · ${backendHealth.url}` : ''}`
                  : 'Telemetry Unavailable'}
              </span>
            </div>
          </div>

          {/* Quick metric pills */}
          <div className="flex items-center gap-4 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
            <div className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
              <Database size={13} className="text-[var(--signal-emerald)]" />
              <span>Leads: <strong className="text-[var(--ink-primary)]">{stats ? stats.totalLeads : '—'}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
              <Users size={13} className="text-[var(--ink-primary)]" />
              <span>Users: <strong className="text-[var(--ink-primary)]">{stats ? stats.totalUsers : users.length}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
              <Zap size={13} className="text-[var(--signal-amber)]" />
              <span>Tasks: <strong className="text-[var(--ink-primary)]">{stats ? stats.totalJobs : '—'}</strong></span>
            </div>
          </div>
        </div>

        {/* Emergency Kill-Switch Control */}
        <div
          className="p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--surface-obsidian)',
            borderColor: killSwitch.globalPaused
              ? 'rgba(220, 38, 38, 0.28)'
              : 'rgba(255, 122, 47, 0.28)',
          }}
        >
          <div className="flex items-start sm:items-center gap-3">
            <span
              className="w-2.5 h-2.5 rounded-full mt-1 sm:mt-0 shrink-0"
              style={{
                backgroundColor: killSwitch.globalPaused
                  ? 'var(--signal-crimson)'
                  : 'var(--signal-emerald)',
              }}
            />
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{
                    color: killSwitch.globalPaused
                      ? 'var(--signal-crimson)'
                      : 'var(--signal-emerald)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {killSwitch.globalPaused ? 'Global Outbound Paused' : 'Global Outbound Active'}
                </span>
                {killSwitch.pausedTenants.length > 0 && (
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--surface-hairline)] text-[var(--signal-amber)]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {killSwitch.pausedTenants.length} tenant{killSwitch.pausedTenants.length === 1 ? '' : 's'} paused
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">
                {killSwitch.globalPaused
                  ? killSwitch.globalReason || 'All outbound dispatch is halted.'
                  : 'Emergency circuit breaker ready to halt all outbound dispatch.'}
              </p>
              {killSwitchError && (
                <p className="text-[11px] flex items-center gap-1" style={{ color: 'var(--signal-crimson)' }}>
                  <AlertTriangle size={12} />
                  <span>{killSwitchError}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {!killSwitch.globalPaused && (
              <input
                type="text"
                value={killSwitchReason}
                onChange={(e) => setKillSwitchReason(e.target.value)}
                placeholder="Reason (optional)"
                className="px-3 py-1.5 rounded-xl bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)] sm:w-48"
                style={{ fontFamily: 'var(--font-mono)' }}
              />
            )}
            <button
              type="button"
              onClick={toggleGlobalKillSwitch}
              disabled={killSwitchBusy === 'global'}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: killSwitch.globalPaused
                  ? 'rgba(255, 122, 47, 0.12)'
                  : 'rgba(220, 38, 38, 0.10)',
                borderColor: killSwitch.globalPaused
                  ? 'rgba(255, 122, 47, 0.35)'
                  : 'rgba(220, 38, 38, 0.30)',
                color: killSwitch.globalPaused
                  ? 'var(--signal-emerald)'
                  : 'var(--signal-crimson)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {killSwitch.globalPaused ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
              <span>
                {killSwitchBusy === 'global'
                  ? 'Updating…'
                  : killSwitch.globalPaused
                  ? 'Resume Outbound'
                  : 'Pause All Outbound'}
              </span>
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SECTION 1: THE ANALYTICS BENTO                                 */}
        {/* ============================================================== */}
        {activeTab === 'analytics' && (
        <section id="analytics-bento-section" className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div>
              <h1
                className="text-xl font-bold tracking-tight text-[var(--ink-primary)] flex items-center gap-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span>Executive Operations Bento</span>
                <span
                  className="text-xs px-2 py-0.5 rounded-md border font-normal"
                  style={{
                    backgroundColor: 'rgba(255, 122, 47, 0.10)',
                    color: 'var(--signal-emerald)',
                    borderColor: 'rgba(255, 122, 47, 0.25)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {hasLiveBentoRevenue ? 'Live SVG' : 'Sample Fallback'}
                </span>
              </h1>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                Financial velocity, device sessions, category treemap, and seasonality radar.
              </p>
            </div>

            {/* Dataset Switcher: Executive SaaS vs Real CRM Pipeline */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--ink-secondary)]">Data Source:</span>
              <div className="inline-flex rounded-xl bg-[var(--surface-carbon)] p-1 border border-[var(--surface-hairline)] text-xs">
                <button
                  type="button"
                  onClick={() => setDataSourceMode('executive')}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    dataSourceMode === 'executive'
                      ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] shadow-sm'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {hasLiveBentoRevenue
                    ? `Platform Revenue ($${stats!.bento!.revenue.value.toLocaleString()})`
                    : 'Sample Revenue (No live feed)'}
                </button>
                <button
                  type="button"
                  onClick={() => setDataSourceMode('crm')}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    dataSourceMode === 'crm'
                      ? 'bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] border border-[var(--surface-hairline)] shadow-sm'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {livePipelineValue !== null
                    ? `Live CRM Deals ($${Math.round(livePipelineValue / 1000)}K)`
                    : 'Live CRM Deals (Unavailable)'}
                </button>
              </div>
            </div>
          </div>

          {/* Mount the Exact AnalyticsBento Component */}
          <AnalyticsBento
            revenue={bentoData.revenue}
            sessions={bentoData.sessions}
            categories={bentoData.categories}
            seasonality={bentoData.seasonality}
            currency={bentoData.currency || '$'}
            colors={{
              revenue: ['#22D3EE', '#3BF08C'],
              desktop: ['#22D3EE', '#3c2cff'],
              mobile: ['#FFB800', '#FF3DA5'],
              radar: '#3BF08C',
            }}
            credit={true}
          />
        </section>
        )}

        {/* ============================================================== */}
        {/* SECTION 2: BATCH SCRAPING TASK RUNNER (12 Scraper Engines)     */}
        {/* ============================================================== */}
        {activeTab === 'scrapers' && (
        <section
          id="batch-scraper-section"
          className="rounded-[28px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-6 shadow-[0_4px_20px_-8px_rgba(23,23,23,0.08)]"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-[var(--signal-emerald)]" />
                <h2 className="text-lg font-bold text-[var(--ink-primary)] tracking-tight">
                  Batch Scraping Task Runner
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] text-[10px] font-mono border border-[var(--signal-emerald)]/25">
                  12 Stealth Engines
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                Queue multi-engine extraction briefs. Obscura CDP executes tasks in stealth mode and stores verified records into database.
              </p>
            </div>

            {/* Presets */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--ink-tertiary)]">Presets:</span>
              <button
                onClick={() => loadPresetTasks('ny_lux')}
                className="px-2.5 py-1 rounded-lg bg-[var(--surface-obsidian)] hover:bg-[#e8e4dc] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                NY Luxury
              </button>
              <button
                onClick={() => loadPresetTasks('texas_b2b')}
                className="px-2.5 py-1 rounded-lg bg-[var(--surface-obsidian)] hover:bg-[#e8e4dc] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                Texas Trades
              </button>
              <button
                onClick={() => loadPresetTasks('cali_health')}
                className="px-2.5 py-1 rounded-lg bg-[var(--surface-obsidian)] hover:bg-[#e8e4dc] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                Cali Medical
              </button>
            </div>
          </div>

          {/* New Task Creator Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-2xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] mb-5">
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                Business Niche / Keyword
              </label>
              <input
                type="text"
                value={newTaskQuery}
                onChange={(e) => setNewTaskQuery(e.target.value)}
                placeholder="e.g. Cosmetic Dentists, Roofers, Law Firms"
                className="w-full px-3 py-2 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                Target Location / Geo
              </label>
              <input
                type="text"
                value={newTaskLocation}
                onChange={(e) => setNewTaskLocation(e.target.value)}
                placeholder="e.g. Manhattan, NY or Austin, TX"
                className="w-full px-3 py-2 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                Source Engine
              </label>
              <select
                value={newTaskSource}
                onChange={(e: any) => setNewTaskSource(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] focus:outline-none cursor-pointer"
              >
                <option value="google">1. Google Maps Pro (Local Dominance)</option>
                <option value="yelp">2. Yelp Directory (Consumer Reviews)</option>
                <option value="yellowpages">3. YellowPages Commercial (Contractor Trades)</option>
                <option value="clutch">4. Clutch.co Agencies (B2B Goldmine)</option>
                <option value="g2">5. G2 Software & SaaS (SaaS Vendors)</option>
                <option value="crunchbase">6. Crunchbase Capital (Funded Startups)</option>
                <option value="linkedin">7. LinkedIn Executive X-Ray (Decision Makers)</option>
                <option value="apollo">8. Apollo Verified B2B (Direct Contacts)</option>
                <option value="indeed">9. Indeed Hiring Signals (Active Budgets)</option>
                <option value="zillow">10. Zillow Real Estate (Realtors & Brokers)</option>
                <option value="tripadvisor">11. TripAdvisor Hospitality (Hotels & Dining)</option>
                <option value="linkedin_jobs">12. LinkedIn Jobs Signals (Active Hiring)</option>
                <option value="all">⚡ Multi-Engine (Google + Yelp)</option>
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                Limit
              </label>
              <input
                type="number"
                min={5}
                max={50}
                value={newTaskLimit}
                onChange={(e) => setNewTaskLimit(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] focus:outline-none font-mono"
              />
            </div>

            <div className="sm:col-span-1 flex items-end">
              <button
                type="button"
                onClick={addTask}
                className="w-full py-2 px-3 rounded-xl bg-[var(--ink-primary)] hover:opacity-90 border border-[var(--ink-primary)] text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Active Tasks Table / List */}
          <div className="space-y-2 mb-6">
            <div className="flex items-center justify-between text-xs text-[var(--ink-tertiary)] px-2 mb-1">
              <span>QUEUED TARGETS ({tasks.length})</span>
              <span>Sequential execution through Obscura backend</span>
            </div>

            {tasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--ink-secondary)] border border-dashed border-[var(--surface-hairline)] rounded-2xl">
                No tasks queued. Add targets above or pick a quick preset.
              </div>
            ) : (
              tasks.map((task, idx) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--signal-emerald)] flex items-center justify-center font-bold">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-[var(--ink-primary)]">
                        {task.businessType}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)] flex items-center gap-2">
                        <span>📍 {task.location}</span>
                        <span>•</span>
                        <span className="font-mono text-[var(--signal-emerald)]">
                          Limit: {task.maxResults} leads
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded font-mono font-semibold uppercase border ${
                        (ADMIN_SOURCE_CONFIG[task.dataSource] || ADMIN_SOURCE_CONFIG.all).color
                      }`}
                    >
                      {(ADMIN_SOURCE_CONFIG[task.dataSource] || ADMIN_SOURCE_CONFIG.all).badge}
                    </span>

                    <button
                      onClick={() => removeTask(task.id)}
                      disabled={batchRunning}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--ink-tertiary)] hover:text-[var(--signal-crimson)] transition-colors cursor-pointer"
                      title="Remove task"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Execution Button & Progress Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[var(--surface-hairline)]">
            <div className="text-xs text-[var(--ink-secondary)]">
              {batchProgress ? (
                <div className="flex items-center gap-2">
                  <span className="text-[var(--ink-primary)] font-medium">{batchProgress.status}</span>
                  {batchProgress.storedLeads > 0 && (
                    <span className="text-[var(--signal-emerald)] font-semibold">
                      +{batchProgress.storedLeads} Leads in DB
                    </span>
                  )}
                </div>
              ) : (
                <span>Ready to dispatch {tasks.length} scraping targets to Port 4000.</span>
              )}
            </div>

            <button
              onClick={runBatchScrape}
              disabled={batchRunning || tasks.length === 0}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[var(--signal-emerald)] hover:opacity-95 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {batchRunning ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Obscura Scraping Batch in Progress...</span>
                </>
              ) : (
                <>
                  <Play size={13} fill="currentColor" />
                  <span>Execute Batch Scraper & Ingest Leads</span>
                </>
              )}
            </button>
          </div>
        </section>
        )}

        {/* ============================================================== */}
        {/* SECTION 3: PLATFORM USERS DIRECTORY                            */}
        {/* ============================================================== */}
        {activeTab === 'users' && (
        <section
          id="users-directory-section"
          className="rounded-[28px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-6 shadow-[0_4px_20px_-8px_rgba(23,23,23,0.08)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Users size={18} className="text-[var(--signal-emerald)]" />
                <h2 className="text-lg font-bold text-[var(--ink-primary)] tracking-tight">
                  Platform Users Directory
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] text-[10px] font-mono border border-[var(--surface-hairline)]">
                  {filteredUsers.length} Registered Accounts
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                Inspect registered tenant accounts, administrator credentials, and enterprise subscriptions.
              </p>
            </div>

            {/* Search and Filters */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]" />
                <input
                  type="text"
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  placeholder="Search user, email, company..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)] w-52 sm:w-64"
                />
              </div>

              {/* Role filter buttons */}
              <div className="flex rounded-xl bg-[var(--surface-obsidian)] p-1 border border-[var(--surface-hairline)]">
                {(['all', 'user', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      userRoleFilter === r
                        ? 'bg-[var(--surface-carbon)] text-[var(--ink-primary)] shadow-sm'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {r === 'user' ? 'Clients' : r === 'admin' ? 'Admins' : 'All'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* User Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--surface-hairline)] text-[var(--ink-tertiary)] uppercase tracking-wider text-[10px]">
                  <th className="pb-3 pl-3">User Profile</th>
                  <th className="pb-3">Role Tier</th>
                  <th className="pb-3">Organization</th>
                  <th className="pb-3">Plan</th>
                  <th className="pb-3">Last Active</th>
                  <th className="pb-3">Outbound</th>
                  <th className="pb-3 pr-3 text-right">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-hairline)]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[var(--ink-secondary)]">
                      No users match your search query.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isTenantPaused = pausedTenantMap.has(user.id);
                    const tenantPauseReason = pausedTenantMap.get(user.id);
                    const isBusy = killSwitchBusy === user.id;
                    return (
                    <tr key={user.id} className="hover:bg-[var(--surface-obsidian)]/60 transition-colors">
                      <td className="py-3.5 pl-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                              user.role === 'admin'
                                ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30'
                                : 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
                            }`}
                          >
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-[var(--ink-primary)]">{user.name}</div>
                            <div className="text-[11px] text-[var(--ink-secondary)]" style={{ fontFamily: 'var(--font-mono)' }}>{user.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            user.role === 'admin'
                              ? 'bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/25'
                              : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]'
                          }`}
                        >
                          {user.role === 'admin' ? (
                            <>
                              <Shield size={10} /> Administrator
                            </>
                          ) : (
                            'Client'
                          )}
                        </span>
                      </td>

                      <td className="py-3.5 text-[var(--ink-secondary)]">
                        {user.company || <span className="text-[var(--ink-tertiary)]">—</span>}
                      </td>

                      <td className="py-3.5">
                        <span className="capitalize px-2 py-0.5 rounded bg-[var(--surface-obsidian)] text-[var(--ink-primary)] text-[10px]" style={{ fontFamily: 'var(--font-mono)' }}>
                          {user.plan || 'Standard'}
                        </span>
                      </td>

                      <td className="py-3.5 text-[var(--ink-secondary)] text-[11px]" style={{ fontFamily: 'var(--font-mono)' }}>
                        {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never'}
                      </td>

                      <td className="py-3.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => toggleTenantKillSwitch(user.id, isTenantPaused)}
                            title={isTenantPaused ? tenantPauseReason || 'Outbound paused' : 'Pause tenant outbound'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: isTenantPaused
                                ? 'rgba(220, 38, 38, 0.10)'
                                : 'rgba(255, 122, 47, 0.10)',
                              borderColor: isTenantPaused
                                ? 'rgba(220, 38, 38, 0.28)'
                                : 'rgba(255, 122, 47, 0.28)',
                              color: isTenantPaused
                                ? 'var(--signal-crimson)'
                                : 'var(--signal-emerald)',
                              fontFamily: 'var(--font-mono)',
                            }}
                          >
                            {isTenantPaused ? <PlayCircle size={11} /> : <PauseCircle size={11} />}
                            <span>{isBusy ? '…' : isTenantPaused ? 'Paused · Resume' : 'Active · Pause'}</span>
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 pr-3 text-right text-[var(--ink-secondary)] text-[11px]" style={{ fontFamily: 'var(--font-mono)' }}>
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {/* ============================================================== */}
        {/* SECTION 4: LIVE OBSCURA TERMINAL & ENGINE LOGS                 */}
        {/* ============================================================== */}
        {activeTab === 'terminal' && (
        <section
          id="terminal-logs-section"
          className="rounded-[28px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] overflow-hidden shadow-[0_4px_20px_-8px_rgba(23,23,23,0.08)]"
        >
          <div className="p-4 bg-[var(--surface-obsidian)] border-b border-[var(--surface-hairline)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal size={15} className="text-[var(--signal-emerald)]" />
              <span className="text-xs font-bold text-[var(--ink-primary)] uppercase tracking-wider">
                Live Scraper Terminal Feed{backendHealth?.url ? ` (${backendHealth.url})` : ''}
              </span>
              <span
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor: backendHealth?.online
                    ? 'var(--signal-emerald)'
                    : 'var(--ink-tertiary)',
                }}
              />
            </div>

            <button
              onClick={() => setShowLogs(!showLogs)}
              className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>{showLogs ? 'Collapse Terminal' : 'Expand Terminal'}</span>
              {showLogs ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          {showLogs && (
            <div className="p-4 bg-[var(--surface-void)] text-xs text-[var(--ink-primary)] h-52 overflow-y-auto space-y-1 selection:bg-[var(--signal-emerald)]/20" style={{ fontFamily: 'var(--font-mono)' }}>
              {terminalLogs.length === 0 ? (
                <div className="text-[var(--ink-tertiary)]">Listening for scraper backend events…</div>
              ) : (
                terminalLogs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed">
                    <span className="text-[var(--ink-tertiary)] mr-2">[{idx + 1}]</span>
                    <span>{log}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
        )}
      </main>
    </div>
  );
}
