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
      {/* Timeframe & Quick stats bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#111218]/90 border border-[#2a2833] text-xs font-medium">
          {['This Quarter', 'This Month', 'Last 30 Days', 'All Time'].map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                timeframe === tf
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm font-semibold'
                  : 'text-[#9593a6] hover:text-[#d1cbd9] hover:bg-white/5'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Quota Progress Pill */}
        <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-[#111218]/80 border border-[#2a2833] text-xs text-[#d1cbd9]">
          <div className="flex items-center gap-1.5">
            <Target size={14} className="text-[#d4b8e5]" />
            <span className="text-[#9593a6]">Q4 Quota:</span>
            <span className="font-semibold text-white">{quotaAchieved}%</span>
          </div>
          <div className="w-24 h-1.5 rounded-full bg-[#1d1e24] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#663af3] to-[#66e0b1] transition-all duration-500"
              style={{ width: `${quotaAchieved}%` }}
            />
          </div>
          <span className="text-[11px] text-[#9593a6]">${(quotaTarget / 1000).toFixed(0)}k target</span>
        </div>
      </div>

      {/* KPI Cards Grid (Dealflow / Semona Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Open Pipeline */}
        <div className="relative p-4 rounded-2xl bg-[#0e0f14]/80 border border-[#2a2833]/90 shadow-subtle hover:border-[#ffe7ff]/20 transition-all group backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-[#9593a6] mb-1.5">
            <span className="flex items-center gap-1.5 font-medium">
              <DollarSign size={13} className="text-[#d4b8e5]" />
              Open Pipeline
            </span>
            <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#66e0b1]/10 text-[#66e0b1] border border-[#66e0b1]/20">
              +14.2% QoQ
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-white font-mono">
              ${(openPipelineValue / 1000).toFixed(1)}K
            </h3>
            <span className="text-xs text-[#9593a6]">
              {activeLeads.filter((l) => l.stage !== 'won').length} deals
            </span>
          </div>
          <div className="mt-2 text-[11px] text-[#9593a6] flex items-center justify-between">
            <span>Avg deal: ${(openPipelineValue / Math.max(1, activeLeads.length)).toFixed(0)}</span>
            <span className="text-[#d4b8e5] font-medium">2.8x coverage</span>
          </div>
        </div>

        {/* Card 2: Weighted Forecast */}
        <div className="relative p-4 rounded-2xl bg-[#0e0f14]/80 border border-[#2a2833]/90 shadow-subtle hover:border-[#ffe7ff]/20 transition-all group backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-[#9593a6] mb-1.5">
            <span className="flex items-center gap-1.5 font-medium">
              <TrendingUp size={13} className="text-[#66e0b1]" />
              Weighted Forecast
            </span>
            <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#66e0b1]/10 text-[#66e0b1] border border-[#66e0b1]/20">
              +5.4%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-white font-mono">
              ${(weightedForecast / 1000).toFixed(1)}K
            </h3>
            <span className="text-xs text-[#9593a6]">prob-adjusted</span>
          </div>
          <div className="mt-2 text-[11px] text-[#9593a6] flex items-center justify-between">
            <span>Expected cash in 45d</span>
            <span className="text-[#66e0b1] font-medium">AI Calibrated</span>
          </div>
        </div>

        {/* Card 3: Win Rate */}
        <div className="relative p-4 rounded-2xl bg-[#0e0f14]/80 border border-[#2a2833]/90 shadow-subtle hover:border-[#ffe7ff]/20 transition-all group backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-[#9593a6] mb-1.5">
            <span className="flex items-center gap-1.5 font-medium">
              <Users size={13} className="text-[#e2d9f3]" />
              Win Rate (90d)
            </span>
            <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#663af3]/20 text-[#d4b8e5] border border-[#663af3]/30">
              Top 10%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-white font-mono">
              {winRate}%
            </h3>
            <span className="text-xs text-[#9593a6]">{wonLeads.length} closed won</span>
          </div>
          <div className="mt-2 text-[11px] text-[#9593a6] flex items-center justify-between">
            <span>Cycle: 18 days avg</span>
            <span className="text-[#d1cbd9] flex items-center gap-1">
              <Calendar size={11} /> {meetingsCount} booked
            </span>
          </div>
        </div>

        {/* Card 4: Deals at Risk / Stale Alerts (Clickable Filter) */}
        <button
          type="button"
          onClick={onFilterAtRisk}
          className={`text-left relative p-4 rounded-2xl border transition-all group backdrop-blur-md cursor-pointer ${
            isFilteringAtRisk
              ? 'bg-[#ff7e8d]/10 border-[#ff7e8d] shadow-[0_0_15px_rgba(255,126,141,0.2)]'
              : 'bg-[#0e0f14]/80 border-[#2a2833]/90 shadow-subtle hover:border-[#ff7e8d]/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#9593a6] mb-1.5">
            <span className="flex items-center gap-1.5 font-medium text-[#ff7e8d]">
              <AlertTriangle size={13} />
              Deals at Risk (Stale)
            </span>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ff7e8d] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#ff7e8d]"></span>
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-[#ff7e8d] font-mono">
              {staleCount}
            </h3>
            <span className="text-xs text-[#9593a6]">idle &gt; 5 days</span>
          </div>
          <div className="mt-2 text-[11px] text-[#9593a6] flex items-center justify-between">
            <span>{isFilteringAtRisk ? 'Showing at-risk deals' : 'Click to filter at-risk'}</span>
            <span className="text-[#ff7e8d] font-medium underline">Inspect &rarr;</span>
          </div>
        </button>
      </div>
    </div>
  );
}
