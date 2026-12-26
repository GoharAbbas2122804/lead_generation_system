'use client';

import { DollarSign, TrendingUp, AlertTriangle, Target, Users, Calendar } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface PipelineMetricsProps {
  leads: LeadRecord[];
  timeframe: string;
  setTimeframe: (tf: string) => void;
  staleCount: number;
  onFilterAtRisk?: () => void;
  isFilteringAtRisk?: boolean;
}

export function PipelineMetrics({
  leads,
  timeframe,
  setTimeframe,
  staleCount,
  onFilterAtRisk,
  isFilteringAtRisk,
}: PipelineMetricsProps) {
  const activeLeads = leads.filter((l) => l.stage !== 'lost');

  // Calculations
  const openPipelineValue = activeLeads
    .filter((l) => l.stage !== 'won')
    .reduce((sum, l) => sum + (l.dealValue || 15000), 0);

  const weightedForecast = activeLeads
    .filter((l) => l.stage !== 'won')
    .reduce((sum, l) => sum + (l.dealValue || 15000) * ((l.probability ?? 50) / 100), 0);

  const wonLeads = leads.filter((l) => l.stage === 'won');
  const winRate = leads.length > 0 ? Math.round((wonLeads.length / leads.length) * 100) : 0;

  const quotaTarget = 450000;
  const quotaAchieved = Math.min(100, Math.round(((openPipelineValue + wonLeads.reduce((s, l) => s + (l.dealValue || 15000), 0)) / quotaTarget) * 100));

  const meetingsCount = activeLeads.filter((l) => l.meetingTime).length;

  return (
    <div className="space-y-4">
      {/* Timeframe & quick stats bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs font-mono">
          {['This Quarter', 'This Month', 'Last 30 Days', 'All Time'].map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-3.5 py-1.5 rounded-full transition-all border ${
                timeframe === tf
                  ? 'bg-[var(--surface-carbon)] text-[var(--ink-primary)] border-[var(--surface-hairline)] font-semibold shadow-sm'
                  : 'border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Quota progress pill */}
        <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-secondary)]">
          <div className="flex items-center gap-1.5">
            <Target size={14} className="text-[var(--signal-emerald)]" />
            <span className="text-[var(--ink-tertiary)]">Q4 quota:</span>
            <span className="font-semibold text-[var(--ink-primary)]">{quotaAchieved}%</span>
          </div>
          <div className="w-24 h-1 rounded-full bg-[var(--surface-obsidian)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--signal-emerald)] transition-all duration-500"
              style={{ width: `${quotaAchieved}%` }}
            />
          </div>
          <span className="text-[11px] font-mono text-[var(--ink-tertiary)]">${(quotaTarget / 1000).toFixed(0)}k target</span>
        </div>
      </div>

      {/* KPI cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Open pipeline */}
        <div className="p-5 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm hover:border-[var(--ink-primary)]/20 transition-all text-left">
          <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <DollarSign size={13} className="text-[var(--ink-tertiary)]" />
              Open pipeline
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              +14.2% QoQ
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] font-mono">
              ${(openPipelineValue / 1000).toFixed(1)}K
            </h3>
            <span className="text-xs text-[var(--ink-tertiary)]">
              {activeLeads.filter((l) => l.stage !== 'won').length} deals
            </span>
          </div>
          <div className="mt-3 text-[11px] text-[var(--ink-tertiary)] font-mono flex items-center justify-between border-t border-[var(--surface-hairline)] pt-2">
            <span>Avg deal: ${(openPipelineValue / Math.max(1, activeLeads.length)).toFixed(0)}</span>
            <span className="text-[var(--ink-primary)] font-medium">2.8x coverage</span>
          </div>
        </div>

        {/* Card 2: Weighted forecast */}
        <div className="p-5 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm hover:border-[var(--ink-primary)]/20 transition-all text-left">
          <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <TrendingUp size={13} className="text-[var(--ink-tertiary)]" />
              Weighted forecast
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
              +5.4%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] font-mono">
              ${(weightedForecast / 1000).toFixed(1)}K
            </h3>
            <span className="text-xs text-[var(--ink-tertiary)]">prob-adjusted</span>
          </div>
          <div className="mt-3 text-[11px] text-[var(--ink-tertiary)] font-mono flex items-center justify-between border-t border-[var(--surface-hairline)] pt-2">
            <span>Est. close in 45d</span>
            <span className="text-[var(--ink-primary)] font-medium">Stage-weighted</span>
          </div>
        </div>

        {/* Card 3: Win rate */}
        <div className="p-5 rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-sm hover:border-[var(--ink-primary)]/20 transition-all text-left">
          <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <Users size={13} className="text-[var(--ink-tertiary)]" />
              Win rate (90d)
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
              90d rolling
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] font-mono">
              {winRate}%
            </h3>
            <span className="text-xs text-[var(--ink-tertiary)]">{wonLeads.length} closed won</span>
          </div>
          <div className="mt-3 text-[11px] text-[var(--ink-tertiary)] font-mono flex items-center justify-between border-t border-[var(--surface-hairline)] pt-2">
            <span>Avg cycle: 18d</span>
            <span className="text-[var(--ink-primary)] flex items-center gap-1">
              <Calendar size={11} /> {meetingsCount} booked
            </span>
          </div>
        </div>

        {/* Card 4: Deals at risk / stale alerts (clickable filter) */}
        <button
          type="button"
          onClick={onFilterAtRisk}
          className={`text-left p-5 rounded-[24px] border transition-all cursor-pointer ${
            isFilteringAtRisk
              ? 'bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] border-[var(--signal-emerald)] shadow-sm'
              : 'bg-[var(--surface-carbon)] border-[var(--surface-hairline)] shadow-sm hover:border-[var(--signal-amber)]/50 text-[var(--ink-primary)]'
          }`}
        >
          <div className={`flex items-center justify-between text-xs mb-2 ${isFilteringAtRisk ? 'text-[var(--signal-emerald-ink)]' : 'text-[var(--ink-secondary)]'}`}>
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangle size={13} className={isFilteringAtRisk ? 'text-[var(--signal-emerald-ink)]' : 'text-[var(--signal-amber)]'} />
              Deals at risk
            </span>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isFilteringAtRisk ? 'bg-[var(--signal-emerald-ink)]' : 'bg-[var(--signal-amber)]'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isFilteringAtRisk ? 'bg-[var(--signal-emerald-ink)]' : 'bg-[var(--signal-amber)]'}`}></span>
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className={`text-2xl font-bold tracking-tight font-mono ${isFilteringAtRisk ? 'text-[var(--signal-emerald-ink)]' : 'text-[var(--ink-primary)]'}`}>
              {staleCount}
            </h3>
            <span className={`text-xs ${isFilteringAtRisk ? 'text-[var(--signal-emerald-ink)]/85' : 'text-[var(--ink-tertiary)]'}`}>idle &gt; 5 days</span>
          </div>
          <div className={`mt-3 text-[11px] font-mono flex items-center justify-between border-t pt-2 ${
            isFilteringAtRisk ? 'border-[var(--signal-emerald-ink)]/25 text-[var(--signal-emerald-ink)]' : 'border-[var(--surface-hairline)] text-[var(--ink-tertiary)]'
          }`}>
            <span>{isFilteringAtRisk ? 'Showing at-risk' : 'Filter at-risk'}</span>
            <span className="font-semibold underline">Inspect &rarr;</span>
          </div>
        </button>
      </div>
    </div>
  );
}
