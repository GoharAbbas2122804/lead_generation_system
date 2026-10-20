'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Shield,
  Users,
  Database,
  Cpu,
  Terminal,
  Play,
  Plus,
  Trash2,
  RefreshCw,
  LogOut,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Layers,
  Activity,
  Compass,
  Building,
  Mail,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { GhostLogo } from '@/components/ghost-logo';

interface AdminStats {
  totalLeads: number;
  totalUsers: number;
  activeJobs: number;
  completedJobs: number;
  totalJobs: number;
  averageLeadScore: number;
  verifiedEmailsCount: number;
  platformBreakdown: Record<string, number>;
  stageBreakdown: Record<string, number>;
  topCategories: { name: string; count: number }[];
  scoreRanges: Record<string, number>;
  timelineData: { name: string; leads: number; scraped: number }[];
  backendHealth: any;
  recentJobs: any[];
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

import type { DataSourceType } from '@/lib/scraper/types';

interface BatchTaskItem {
  id: string;
  businessType: string;
  location: string;
  dataSource: DataSourceType | 'all';
  maxResults: number;
}

const PIE_COLORS = [
  '#d4b8e5', '#36a495', '#f5bb65', '#ff7e8d', '#60a5fa',
  '#f97316', '#10b981', '#38bdf8', '#a855f7', '#818cf8', '#34d399'
];

export const ADMIN_SOURCE_CONFIG: Record<DataSourceType | 'all', { label: string; badge: string; color: string }> = {
  google: { label: 'Google Maps Pro', badge: 'Google Maps', color: 'bg-[#36a495]/15 text-[#36a495] border-[#36a495]/30' },
  yelp: { label: 'Yelp Directory', badge: 'Yelp', color: 'bg-[#ff7e8d]/15 text-[#ff7e8d] border-[#ff7e8d]/30' },
  yellowpages: { label: 'YellowPages Commercial', badge: 'YellowPages', color: 'bg-[#f5bb65]/15 text-[#f5bb65] border-[#f5bb65]/30' },
  clutch: { label: 'Clutch.co Agencies', badge: 'Clutch', color: 'bg-[#60a5fa]/15 text-[#60a5fa] border-[#60a5fa]/30' },
  g2: { label: 'G2 Software & SaaS', badge: 'G2 SaaS', color: 'bg-[#f97316]/15 text-[#f97316] border-[#f97316]/30' },
  crunchbase: { label: 'Crunchbase Capital', badge: 'Crunchbase', color: 'bg-[#10b981]/15 text-[#10b981] border-[#10b981]/30' },
  linkedin: { label: 'LinkedIn Executive X-Ray', badge: 'LinkedIn', color: 'bg-[#38bdf8]/15 text-[#38bdf8] border-[#38bdf8]/30' },
  apollo: { label: 'Apollo Verified B2B', badge: 'Apollo', color: 'bg-[#a855f7]/15 text-[#a855f7] border-[#a855f7]/30' },
  indeed: { label: 'Indeed Hiring Signals', badge: 'Indeed', color: 'bg-[#818cf8]/15 text-[#818cf8] border-[#818cf8]/30' },
  zillow: { label: 'Zillow Real Estate', badge: 'Zillow', color: 'bg-[#34d399]/15 text-[#34d399] border-[#34d399]/30' },
  all: { label: 'Dual-Engine (Google + Yelp)', badge: 'Multi-Engine', color: 'bg-[#d4b8e5]/15 text-[#d4b8e5] border-[#d4b8e5]/30' },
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

  // Batch Scraping Task List State (All 10 Scraper Engines Supported)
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
      const [statsRes, usersRes] = await Promise.all([
        fetch('/api/admin/stats'),
        fetch('/api/admin/users'),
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
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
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

      // Refresh admin statistics and lead counts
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

  // Chart data formatting
  const platformChartData = stats
    ? [
        { name: 'Google Maps', value: stats.platformBreakdown.google_maps || 0 },
        { name: 'Yelp', value: stats.platformBreakdown.yelp || 0 },
        { name: 'YellowPages', value: stats.platformBreakdown.yellowpages || 0 },
        { name: 'Clutch.co', value: stats.platformBreakdown.clutch || 0 },
        { name: 'G2', value: stats.platformBreakdown.g2 || 0 },
        { name: 'Crunchbase', value: stats.platformBreakdown.crunchbase || 0 },
        { name: 'LinkedIn', value: stats.platformBreakdown.linkedin || 0 },
        { name: 'Apollo', value: stats.platformBreakdown.apollo || 0 },
        { name: 'Indeed', value: stats.platformBreakdown.indeed || 0 },
        { name: 'Zillow', value: stats.platformBreakdown.zillow || 0 },
        { name: 'Other', value: stats.platformBreakdown.other || 0 },
      ].filter((item) => item.value > 0)
    : [];

  const stageChartData = stats
    ? Object.entries(stats.stageBreakdown).map(([stage, count]) => ({
        stage: stage.charAt(0).toUpperCase() + stage.slice(1),
        count,
      }))
    : [];

  const scoreChartData = stats
    ? Object.entries(stats.scoreRanges).map(([range, count]) => ({
        range,
        count,
      }))
    : [];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060608] text-[#f3e8f4] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-[#1d1e24] border border-[#ffe7ff]/20 flex items-center justify-center p-2.5 animate-pulse shadow-[0_0_30px_rgba(212,184,229,0.15)]">
          <GhostLogo />
        </div>
        <div className="flex items-center gap-2 text-sm text-[#9593a6]">
          <div className="w-3.5 h-3.5 border-2 border-[#d4b8e5] border-t-transparent rounded-full animate-spin" />
          <span>Connecting to Administrator Gateway & Obscura Telemetry...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060608] text-[#f3e8f4] selection:bg-[#d4b8e5]/30 selection:text-[#ffe7ff]">
      {/* Ambient header glow */}
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[1100px] h-[350px] bg-gradient-to-b from-[#d4b8e5]/10 via-[#36a495]/5 to-transparent blur-[140px] rounded-full" />

      {/* Top Admin Header Bar */}
      <header className="sticky top-0 z-30 w-full backdrop-blur-xl bg-[#0c0d12]/85 border-b border-[#ffe7ff]/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          
          {/* Left: Brand + Admin Flag */}
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-[#1d1e24] border border-[#ffe7ff]/20 flex items-center justify-center p-1.5 shadow-[0_0_15px_rgba(255,231,255,0.08)]">
                <GhostLogo />
              </div>
              <span className="font-bold text-base tracking-tight text-[#ffe7ff]">Ghost</span>
            </Link>

            <div className="h-5 w-[1px] bg-[#ffe7ff]/15 hidden sm:block" />

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-[#3b1d3d] text-[#ffe7ff] border border-[#d4b8e5]/30 text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_12px_rgba(212,184,229,0.15)]">
                <Shield size={12} className="text-[#d4b8e5]" />
                ADMIN GATEWAY
              </span>
              <span className="text-xs text-[#9593a6] hidden md:inline font-mono">
                Root Controller
              </span>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={fetchAdminData}
              disabled={refreshing}
              className="p-2 rounded-lg bg-[#14151c] border border-[#ffe7ff]/12 hover:border-[#ffe7ff]/30 text-[#d1cbd9] hover:text-[#ffe7ff] transition-all"
              title="Refresh Analytics"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin text-[#d4b8e5]' : ''} />
            </button>

            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 rounded-lg bg-[#1d1e24] border border-[#ffe7ff]/15 hover:border-[#ffe7ff]/35 text-xs font-medium text-[#d1cbd9] hover:text-[#ffe7ff] flex items-center gap-1.5 transition-all"
            >
              <ExternalLink size={13} />
              <span>Client Dashboard</span>
            </Link>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-[#ff7e8d]/10 hover:bg-[#ff7e8d]/20 border border-[#ff7e8d]/30 text-xs font-medium text-[#ff7e8d] flex items-center gap-1.5 transition-all"
            >
              <LogOut size={13} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        
        {/* System Health Status Bar */}
        <div className="p-4 rounded-2xl bg-[#0e1017] border border-[#ffe7ff]/10 flex flex-wrap items-center justify-between gap-4 shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-[#66e0b1] animate-pulse shadow-[0_0_10px_#66e0b1]" />
            <div className="text-xs">
              <span className="text-[#ffe7ff] font-semibold">Obscura CDP Architecture Active: </span>
              <span className="text-[#9593a6]">ws://127.0.0.1:9222 (Stealth CDP Connected)</span>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs">
            <div className="flex items-center gap-1.5 text-[#d1cbd9]">
              <Cpu size={13} className="text-[#36a495]" />
              <span>Backend Server: <strong className="text-[#66e0b1]">Port 4000</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-[#d1cbd9]">
              <Database size={13} className="text-[#d4b8e5]" />
              <span>Storage: <strong className="text-[#ffe7ff]">Prisma DB Engine</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-[#d1cbd9]">
              <Shield size={13} className="text-[#f5bb65]" />
              <span>Auth: <strong className="text-[#ffe7ff]">JWT + BCrypt</strong></span>
            </div>
          </div>
        </div>

        {/* Hero KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Total Leads */}
          <div className="p-5 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)] relative overflow-hidden group hover:border-[#ffe7ff]/25 transition-all">
            <div className="flex items-center justify-between text-xs text-[#9593a6] mb-2">
              <span className="font-medium uppercase tracking-wider">Total Stored Leads</span>
              <Database size={16} className="text-[#d4b8e5]" />
            </div>
            <div className="text-3xl font-bold text-[#ffe7ff] tracking-tight font-mono">
              {stats?.totalLeads || 0}
            </div>
            <div className="mt-2 text-xs text-[#66e0b1] flex items-center gap-1">
              <span>Verified emails: {stats?.verifiedEmailsCount || 0}</span>
              <span className="text-[#9593a6]">({Math.round(((stats?.verifiedEmailsCount || 0) / (stats?.totalLeads || 1)) * 100)}%)</span>
            </div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-[#d4b8e5]/10 rounded-full blur-xl pointer-events-none" />
          </div>

          {/* Platform Registered Users */}
          <div className="p-5 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)] relative overflow-hidden group hover:border-[#ffe7ff]/25 transition-all">
            <div className="flex items-center justify-between text-xs text-[#9593a6] mb-2">
              <span className="font-medium uppercase tracking-wider">Registered Users</span>
              <Users size={16} className="text-[#36a495]" />
            </div>
            <div className="text-3xl font-bold text-[#ffe7ff] tracking-tight font-mono">
              {stats?.totalUsers || users.length || 0}
            </div>
            <div className="mt-2 text-xs text-[#d1cbd9] flex items-center gap-2">
              <span className="text-[#d4b8e5] font-semibold">{users.filter((u) => u.role === 'admin').length} Admins</span>
              <span>•</span>
              <span className="text-[#36a495] font-semibold">{users.filter((u) => u.role === 'user').length} Clients</span>
            </div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-[#36a495]/10 rounded-full blur-xl pointer-events-none" />
          </div>

          {/* Obscura Scrape Jobs */}
          <div className="p-5 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)] relative overflow-hidden group hover:border-[#ffe7ff]/25 transition-all">
            <div className="flex items-center justify-between text-xs text-[#9593a6] mb-2">
              <span className="font-medium uppercase tracking-wider">Scrape Tasks Run</span>
              <Zap size={16} className="text-[#f5bb65]" />
            </div>
            <div className="text-3xl font-bold text-[#ffe7ff] tracking-tight font-mono">
              {stats?.totalJobs || 0}
            </div>
            <div className="mt-2 text-xs text-[#d1cbd9] flex items-center gap-2">
              <span className="text-[#66e0b1]">{stats?.completedJobs || 0} Succeeded</span>
              <span>•</span>
              <span className="text-[#f5bb65]">{stats?.activeJobs || 0} Active</span>
            </div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-[#f5bb65]/10 rounded-full blur-xl pointer-events-none" />
          </div>

          {/* Average Lead Quality */}
          <div className="p-5 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)] relative overflow-hidden group hover:border-[#ffe7ff]/25 transition-all">
            <div className="flex items-center justify-between text-xs text-[#9593a6] mb-2">
              <span className="font-medium uppercase tracking-wider">Avg Lead Score</span>
              <Sparkles size={16} className="text-[#66e0b1]" />
            </div>
            <div className="text-3xl font-bold text-[#66e0b1] tracking-tight font-mono">
              {stats?.averageLeadScore || 85}<span className="text-sm text-[#9593a6]">/100</span>
            </div>
            <div className="mt-2 text-xs text-[#9593a6]">
              Quality enriched by Obscura
            </div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-[#66e0b1]/10 rounded-full blur-xl pointer-events-none" />
          </div>
        </section>

        {/* SECTION: Batch Scraping Task Runner */}
        <section className="rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-[#d4b8e5]" />
                <h2 className="text-lg font-bold text-[#ffe7ff] tracking-tight">
                  Batch Scraping Task Runner
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#d4b8e5]/10 text-[#d4b8e5] text-[10px] font-mono border border-[#d4b8e5]/20">
                  Automated Extraction
                </span>
              </div>
              <p className="text-xs text-[#9593a6] mt-1">
                Provide multiple scraping targets. The system runs them sequentially through Obscura CDP on port 4000 and saves all verified leads into the database.
              </p>
            </div>

            {/* Presets */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9593a6]">Quick Presets:</span>
              <button
                onClick={() => loadPresetTasks('ny_lux')}
                className="px-2.5 py-1 rounded-lg bg-[#16171e] hover:bg-[#20212a] border border-[#ffe7ff]/10 text-xs text-[#d1cbd9] transition-all"
              >
                NY Luxury
              </button>
              <button
                onClick={() => loadPresetTasks('texas_b2b')}
                className="px-2.5 py-1 rounded-lg bg-[#16171e] hover:bg-[#20212a] border border-[#ffe7ff]/10 text-xs text-[#d1cbd9] transition-all"
              >
                Texas Trades
              </button>
              <button
                onClick={() => loadPresetTasks('cali_health')}
                className="px-2.5 py-1 rounded-lg bg-[#16171e] hover:bg-[#20212a] border border-[#ffe7ff]/10 text-xs text-[#d1cbd9] transition-all"
              >
                Cali Medical
              </button>
            </div>
          </div>

          {/* New Task Creator Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-xl bg-[#14151c] border border-[#ffe7ff]/10 mb-5">
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-[#d1cbd9] mb-1">
                Business Niche / Keyword
              </label>
              <input
                type="text"
                value={newTaskQuery}
                onChange={(e) => setNewTaskQuery(e.target.value)}
                placeholder="e.g. Pediatric Dentists, Roofers, Law Firms"
                className="w-full px-3 py-2 rounded-lg bg-[#0c0d12] border border-[#ffe7ff]/15 text-xs text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#d4b8e5]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-[#d1cbd9] mb-1">
                Target Location / Geo
              </label>
              <input
                type="text"
                value={newTaskLocation}
                onChange={(e) => setNewTaskLocation(e.target.value)}
                placeholder="e.g. Manhattan, NY or Austin, TX"
                className="w-full px-3 py-2 rounded-lg bg-[#0c0d12] border border-[#ffe7ff]/15 text-xs text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#d4b8e5]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#d1cbd9] mb-1">
                Source Engine
              </label>
              <select
                value={newTaskSource}
                onChange={(e: any) => setNewTaskSource(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#0c0d12] border border-[#ffe7ff]/15 text-xs text-[#ffe7ff] focus:outline-none"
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
                <option value="all">⚡ Multi-Engine (Google + Yelp)</option>
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-[11px] font-medium text-[#d1cbd9] mb-1">
                Limit
              </label>
              <input
                type="number"
                min={5}
                max={50}
                value={newTaskLimit}
                onChange={(e) => setNewTaskLimit(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-lg bg-[#0c0d12] border border-[#ffe7ff]/15 text-xs text-[#ffe7ff] focus:outline-none font-mono"
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="button"
                onClick={addTask}
                className="w-full py-2 px-3 rounded-lg bg-[#1e2029] hover:bg-[#282a36] border border-[#ffe7ff]/20 text-xs font-medium text-[#ffe7ff] flex items-center justify-center gap-1.5 transition-all"
              >
                <Plus size={14} />
                <span>Add Task</span>
              </button>
            </div>
          </div>

          {/* Active Tasks Table / List */}
          <div className="space-y-2 mb-6">
            <div className="flex items-center justify-between text-xs text-[#9593a6] px-2 mb-1">
              <span>QUEUED BATCH TARGETS ({tasks.length})</span>
              <span>All leads will be inserted into database</span>
            </div>

            {tasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#9593a6] border border-dashed border-[#ffe7ff]/15 rounded-xl">
                No tasks queued. Add targets above or pick a quick preset.
              </div>
            ) : (
              tasks.map((task, idx) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-[#14151c]/70 border border-[#ffe7ff]/10 hover:border-[#ffe7ff]/20 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-md bg-[#1e1f29] text-[11px] font-mono text-[#d4b8e5] flex items-center justify-center font-bold">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-[#ffe7ff]">
                        {task.businessType}
                      </div>
                      <div className="text-[11px] text-[#9593a6] flex items-center gap-2">
                        <span>📍 {task.location}</span>
                        <span>•</span>
                        <span className="font-mono text-[#d4b8e5]">
                          Limit: {task.maxResults} leads
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-semibold uppercase border ${
                        (ADMIN_SOURCE_CONFIG[task.dataSource] || ADMIN_SOURCE_CONFIG.all).color
                      }`}
                    >
                      {(ADMIN_SOURCE_CONFIG[task.dataSource] || ADMIN_SOURCE_CONFIG.all).badge}
                    </span>

                    <button
                      onClick={() => removeTask(task.id)}
                      disabled={batchRunning}
                      className="p-1.5 rounded-md hover:bg-[#ff7e8d]/10 text-[#9593a6] hover:text-[#ff7e8d] transition-colors"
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#ffe7ff]/10">
            <div className="text-xs text-[#9593a6]">
              {batchProgress ? (
                <div className="flex items-center gap-2">
                  <span className="text-[#ffe7ff] font-medium">{batchProgress.status}</span>
                  {batchProgress.storedLeads > 0 && (
                    <span className="text-[#66e0b1] font-semibold">
                      +{batchProgress.storedLeads} Leads in DB
                    </span>
                  )}
                </div>
              ) : (
                <span>Ready to dispatch {tasks.length} scraping briefs to Obscura Stealth Engine.</span>
              )}
            </div>

            <button
              onClick={runBatchScrape}
              disabled={batchRunning || tasks.length === 0}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#d4b8e5] to-[#ffe7ff] hover:opacity-90 text-[#060608] font-semibold text-xs flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(212,184,229,0.25)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {batchRunning ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-[#060608] border-t-transparent rounded-full animate-spin" />
                  <span>Obscura Scraping Batch in Progress...</span>
                </>
              ) : (
                <>
                  <Play size={13} fill="currentColor" />
                  <span>Execute Batch Scraper & Store Leads in DB</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* SECTION: Animated Charts & Visual Analytics */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Chart 1: Lead Capture Velocity Timeline */}
          <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#ffe7ff]">Lead Generation Timeline</h3>
                <p className="text-xs text-[#9593a6]">Verified leads ingested vs targets scraped</p>
              </div>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#36a495]/15 text-[#36a495] border border-[#36a495]/25 font-mono">
                Real-Time
              </span>
            </div>

            <div className="h-64 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats?.timelineData || []}>
                    <defs>
                      <linearGradient id="whiteGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ffffff" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#ffffff" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="grayGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a3a6af" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#a3a6af" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="name" stroke="#777b86" fontSize={11} />
                    <YAxis stroke="#777b86" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#17191c',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderRadius: '16px',
                        fontSize: '12px',
                        color: '#ffffff',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="leads"
                      stroke="#ffffff"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#whiteGrad)"
                      name="Stored Leads"
                    />
                    <Area
                      type="monotone"
                      dataKey="scraped"
                      stroke="#a3a6af"
                      strokeWidth={1.5}
                      fillOpacity={1}
                      fill="url(#grayGrad)"
                      name="Raw Targets"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Chart 2: Source Platform Breakdown (Donut) */}
          <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#ffe7ff]">Source Platform Distribution</h3>
                <p className="text-xs text-[#9593a6]">Google Maps vs Yelp vs Direct Search</p>
              </div>
              <Compass size={16} className="text-[#d4b8e5]" />
            </div>

            <div className="h-64 w-full flex items-center justify-center">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={platformChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={95}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {platformChartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#14151c',
                        borderColor: '#2a2833',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#ffe7ff',
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      formatter={(val) => (
                        <span className="text-xs text-[#d1cbd9]">{val}</span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Chart 3: Lead Pipeline Stages */}
          <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#ffe7ff]">CRM Pipeline Progression</h3>
                <p className="text-xs text-[#9593a6]">Lead progression through sales stages</p>
              </div>
              <Activity size={16} className="text-[#36a495]" />
            </div>

            <div className="h-60 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1d1e24" />
                    <XAxis dataKey="stage" stroke="#9593a6" fontSize={11} />
                    <YAxis stroke="#9593a6" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#14151c',
                        borderColor: '#2a2833',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#ffe7ff',
                      }}
                    />
                    <Bar dataKey="count" fill="#36a495" radius={[4, 4, 0, 0]} name="Leads" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Chart 4: Lead Quality Score Tier Distribution */}
          <div className="p-6 rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#ffe7ff]">Lead Scoring Quality Distribution</h3>
                <p className="text-xs text-[#9593a6]">Calculated by reviews, ratings & verified emails</p>
              </div>
              <Sparkles size={16} className="text-[#f5bb65]" />
            </div>

            <div className="h-60 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1d1e24" />
                    <XAxis dataKey="range" stroke="#9593a6" fontSize={11} />
                    <YAxis stroke="#9593a6" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#14151c',
                        borderColor: '#2a2833',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#ffe7ff',
                      }}
                    />
                    <Bar dataKey="count" fill="#d4b8e5" radius={[4, 4, 0, 0]} name="Leads Count" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </section>

        {/* SECTION: Platform Users Directory */}
        <section className="rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Users size={18} className="text-[#36a495]" />
                <h2 className="text-lg font-bold text-[#ffe7ff] tracking-tight">
                  Platform Users Directory
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#36a495]/10 text-[#36a495] text-[10px] font-mono border border-[#36a495]/20">
                  {filteredUsers.length} Users Found
                </span>
              </div>
              <p className="text-xs text-[#9593a6] mt-1">
                Inspect registered client accounts, administrator credentials, and access tiers.
              </p>
            </div>

            {/* Search and Filters */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                <input
                  type="text"
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  placeholder="Search user, email, company..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#14151c] border border-[#ffe7ff]/15 text-xs text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#d4b8e5] w-52 sm:w-64"
                />
              </div>

              {/* Role filter buttons */}
              <div className="flex rounded-lg bg-[#16171e] p-0.5 border border-[#ffe7ff]/10">
                {(['all', 'user', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-all ${
                      userRoleFilter === r
                        ? 'bg-[#2a2833] text-[#ffe7ff]'
                        : 'text-[#9593a6] hover:text-[#d1cbd9]'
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
                <tr className="border-b border-[#ffe7ff]/10 text-[#9593a6] uppercase tracking-wider text-[10px]">
                  <th className="pb-3 pl-3">User</th>
                  <th className="pb-3">Role Tier</th>
                  <th className="pb-3">Organization</th>
                  <th className="pb-3">Plan</th>
                  <th className="pb-3">Last Active</th>
                  <th className="pb-3 pr-3 text-right">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ffe7ff]/5">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[#9593a6]">
                      No users match your search query.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-[#14151c]/50 transition-colors">
                      <td className="py-3.5 pl-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                              user.role === 'admin'
                                ? 'bg-gradient-to-tr from-[#3b1d3d] to-[#d4b8e5] text-[#ffe7ff]'
                                : 'bg-[#1e2029] text-[#36a495] border border-[#36a495]/30'
                            }`}
                          >
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-[#ffe7ff]">{user.name}</div>
                            <div className="text-[11px] text-[#9593a6] font-mono">{user.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            user.role === 'admin'
                              ? 'bg-[#d4b8e5]/15 text-[#d4b8e5] border border-[#d4b8e5]/30'
                              : 'bg-[#36a495]/15 text-[#36a495] border border-[#36a495]/30'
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

                      <td className="py-3.5 text-[#d1cbd9]">
                        {user.company || <span className="text-[#9593a6]/50">—</span>}
                      </td>

                      <td className="py-3.5">
                        <span className="capitalize px-2 py-0.5 rounded bg-[#1e1f28] text-[#ffe7ff] text-[10px] font-mono">
                          {user.plan || 'Standard'}
                        </span>
                      </td>

                      <td className="py-3.5 text-[#9593a6] font-mono text-[11px]">
                        {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never'}
                      </td>

                      <td className="py-3.5 pr-3 text-right text-[#9593a6] font-mono text-[11px]">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION: Live Obscura Terminal Logs */}
        <section className="rounded-2xl bg-[#0c0d12]/90 border border-[#ffe7ff]/12 overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
          <div className="p-4 bg-[#14151c] border-b border-[#ffe7ff]/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal size={15} className="text-[#36a495]" />
              <span className="text-xs font-bold text-[#ffe7ff] uppercase tracking-wider">
                Live Obscura Scraper Terminal Feed (Port 4000)
              </span>
              <span className="w-2 h-2 rounded-full bg-[#66e0b1] animate-ping" />
            </div>

            <button
              onClick={() => setShowLogs(!showLogs)}
              className="text-xs text-[#9593a6] hover:text-[#ffe7ff]"
            >
              {showLogs ? 'Collapse Terminal' : 'Expand Terminal'}
            </button>
          </div>

          {showLogs && (
            <div className="p-4 bg-[#060608] font-mono text-xs text-[#d1cbd9] h-52 overflow-y-auto space-y-1 selection:bg-[#36a495]/30">
              {terminalLogs.length === 0 ? (
                <div className="text-[#9593a6]/60">Listening for Obscura CDP events...</div>
              ) : (
                terminalLogs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed">
                    <span className="text-[#9593a6]/50 mr-2">[{idx + 1}]</span>
                    <span>{log}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
