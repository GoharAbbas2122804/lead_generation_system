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
        <div className="flex items-center gap-1.5 p-1 rounded-full bg-[#121316] border border-white/10 text-xs font-mono">
          {['This Quarter', 'This Month', 'Last 30 Days', 'All Time'].map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-3.5 py-1.5 rounded-full transition-all ${
                timeframe === tf
                  ? 'bg-white text-[#17191c] font-semibold shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Quota Progress Pill */}
        <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-[#121316] border border-white/10 text-xs text-[#d4d6db]">
          <div className="flex items-center gap-1.5">
            <Target size={14} className="text-white" />
            <span className="text-[#979799]">Q4 Quota:</span>
            <span className="font-semibold text-white">{quotaAchieved}%</span>
          </div>
          <div className="w-24 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-white transition-all duration-500"
              style={{ width: `${quotaAchieved}%` }}
            />
          </div>
          <span className="text-[11px] font-mono text-[#979799]">${(quotaTarget / 1000).toFixed(0)}k target</span>
        </div>
      </div>

      {/* KPI Cards Grid (Steep 24px Minimalist Monochrome Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Open Pipeline */}
        <div className="p-5 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm hover:border-white/25 transition-all text-left">
          <div className="flex items-center justify-between text-xs text-[#979799] mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <DollarSign size={13} className="text-white" />
              Open Pipeline
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-white/10 text-white border border-white/20">
              +14.2% QoQ
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-white font-mono">
              ${(openPipelineValue / 1000).toFixed(1)}K
            </h3>
            <span className="text-xs text-[#979799]">
              {activeLeads.filter((l) => l.stage !== 'won').length} deals
            </span>
          </div>
          <div className="mt-3 text-[11px] text-[#979799] font-mono flex items-center justify-between border-t border-white/[0.06] pt-2">
            <span>Avg deal: ${(openPipelineValue / Math.max(1, activeLeads.length)).toFixed(0)}</span>
            <span className="text-white font-medium">2.8x coverage</span>
          </div>
        </div>

        {/* Card 2: Weighted Forecast */}
        <div className="p-5 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm hover:border-white/25 transition-all text-left">
          <div className="flex items-center justify-between text-xs text-[#979799] mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <TrendingUp size={13} className="text-white" />
              Weighted Forecast
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-white/10 text-white border border-white/20">
              +5.4%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-white font-mono">
              ${(weightedForecast / 1000).toFixed(1)}K
            </h3>
            <span className="text-xs text-[#979799]">prob-adjusted</span>
          </div>
          <div className="mt-3 text-[11px] text-[#979799] font-mono flex items-center justify-between border-t border-white/[0.06] pt-2">
            <span>Expected cash in 45d</span>
            <span className="text-white font-medium">Calibrated</span>
          </div>
        </div>

        {/* Card 3: Win Rate */}
        <div className="p-5 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm hover:border-white/25 transition-all text-left">
          <div className="flex items-center justify-between text-xs text-[#979799] mb-2">
            <span className="flex items-center gap-1.5 font-medium">
              <Users size={13} className="text-white" />
              Win Rate (90d)
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-white/10 text-white border border-white/20">
              Top 10%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold tracking-tight text-white font-mono">
              {winRate}%
            </h3>
            <span className="text-xs text-[#979799]">{wonLeads.length} closed won</span>
          </div>
          <div className="mt-3 text-[11px] text-[#979799] font-mono flex items-center justify-between border-t border-white/[0.06] pt-2">
            <span>Cycle: 18 days avg</span>
            <span className="text-white flex items-center gap-1">
              <Calendar size={11} /> {meetingsCount} booked
            </span>
          </div>
        </div>

        {/* Card 4: Deals at Risk / Stale Alerts (Clickable Filter) */}
        <button
          type="button"
          onClick={onFilterAtRisk}
          className={`text-left p-5 rounded-[24px] border transition-all cursor-pointer ${
            isFilteringAtRisk
              ? 'bg-white text-[#17191c] border-white shadow-lg'
              : 'bg-[#121316] border-white/10 shadow-sm hover:border-white/30 text-white'
          }`}
        >
          <div className={`flex items-center justify-between text-xs mb-2 ${isFilteringAtRisk ? 'text-[#17191c]' : 'text-[#979799]'}`}>
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangle size={13} />
              Deals at Risk
            </span>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isFilteringAtRisk ? 'bg-[#17191c]' : 'bg-white'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isFilteringAtRisk ? 'bg-[#17191c]' : 'bg-white'}`}></span>
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className={`text-2xl font-bold tracking-tight font-mono ${isFilteringAtRisk ? 'text-[#17191c]' : 'text-white'}`}>
              {staleCount}
            </h3>
            <span className={`text-xs ${isFilteringAtRisk ? 'text-[#17191c]/70' : 'text-[#979799]'}`}>idle &gt; 5 days</span>
          </div>
          <div className={`mt-3 text-[11px] font-mono flex items-center justify-between border-t pt-2 ${
            isFilteringAtRisk ? 'border-[#17191c]/10 text-[#17191c]' : 'border-white/[0.06] text-[#979799]'
          }`}>
            <span>{isFilteringAtRisk ? 'Showing at-risk' : 'Filter at-risk'}</span>
            <span className="font-semibold underline">Inspect &rarr;</span>
          </div>
        </button>
      </div>
    </div>
  );
}
