'use client';

import { motion, useReducedMotion } from 'framer-motion';
import {
  Globe,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { AgentTaskMatrix } from '@/components/motion/agent-task-matrix';

export interface LiveAgentActivityProps {
  query: string;
  sourceLabel: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progressMessage?: string;
  resultsCount: number;
  targetCount: number;
  stopping?: boolean;
  onStop: () => void;
}

function detectStageIndex(status: LiveAgentActivityProps['status'], message?: string): number {
  if (status === 'completed') return 4;
  if (status === 'pending') return 0;
  const m = (message || '').toLowerCase();
  if (m.includes('save') || m.includes('stor') || m.includes('crm') || m.includes('complet')) return 3;
  if (m.includes('email') || m.includes('verif') || m.includes('smtp') || m.includes('enrich')) return 2;
  if (m.includes('scrap') || m.includes('scroll') || m.includes('found') || m.includes('extract') || m.includes('pull')) return 1;
  return 1;
}

export function LiveAgentActivity({
  query,
  sourceLabel,
  status,
  progressMessage,
  resultsCount,
  targetCount,
  stopping,
  onStop,
}: LiveAgentActivityProps) {
  const reduced = useReducedMotion();
  const stageIdx = detectStageIndex(status, progressMessage);
  const pct =
    status === 'completed'
      ? 100
      : Math.max(8, Math.min(96, Math.round((resultsCount / Math.max(1, targetCount)) * 100) || (stageIdx + 1) * 20));

  return (
    <section
      aria-live="polite"
      className="overflow-hidden rounded-3xl border border-[var(--signal-emerald)]/35 bg-[var(--surface-carbon)] p-6 shadow-[var(--elevation-card)] sm:p-7"
    >
      {/* Top header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-xs text-[var(--signal-emerald)]">
            <span className="inline-flex h-2 w-2 rounded-full bg-[var(--signal-emerald)]" aria-hidden="true" />
            <span>{status === 'pending' ? 'Agent warming up' : 'Ghost Agent working live'}</span>
          </div>
          <h3 className="mt-1 truncate font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            {query || 'Searching leads'}
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {progressMessage || `Collecting matches from ${sourceLabel} and checking contact details.`}
          </p>
        </div>

        <button
          type="button"
          disabled={stopping}
          onClick={onStop}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--signal-crimson)]/45 hover:text-[var(--signal-crimson)] disabled:opacity-50"
        >
          <Square size={12} aria-hidden="true" />
          {stopping ? 'Stopping...' : 'Stop search'}
        </button>
      </div>

      {/* Animated SVG Pipeline Stage */}
      <div className="mt-6 rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-5 sm:px-6">
        <svg
          viewBox="0 0 760 156"
          className="h-auto w-full"
          role="img"
          aria-label={`Animated workflow pulling leads from ${sourceLabel} through Ghost Agent into your CRM`}
        >
          <defs>
            <radialGradient id="agentGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--signal-emerald)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--signal-emerald)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Curved paths */}
          <path
            d="M 142 78 C 215 78, 235 78, 306 78"
            fill="none"
            stroke="var(--surface-hairline)"
            strokeWidth={2}
          />
          <path
            d="M 454 78 C 525 78, 545 78, 618 78"
            fill="none"
            stroke="var(--surface-hairline)"
            strokeWidth={2}
          />

          {/* Animated dashed flow beams */}
          {!reduced && (
            <>
              <motion.path
                d="M 142 78 L 306 78"
                fill="none"
                stroke="var(--signal-emerald)"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeDasharray="18 150"
                initial={{ strokeDashoffset: 168 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
              />
              <motion.path
                d="M 454 78 L 618 78"
                fill="none"
                stroke="var(--signal-emerald)"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeDasharray="18 150"
                initial={{ strokeDashoffset: 168 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear', delay: 0.45 }}
              />
            </>
          )}

          {/* Traveling data packet dots */}
          {!reduced && (
            <>
              <motion.circle
                cy="78"
                r="4.5"
                fill="var(--signal-emerald)"
                initial={{ cx: 146, opacity: 0 }}
                animate={{ cx: [146, 224, 302], opacity: [0, 1, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.circle
                cy="78"
                r="4.5"
                fill="var(--signal-emerald)"
                initial={{ cx: 458, opacity: 0 }}
                animate={{ cx: [458, 536, 614], opacity: [0, 1, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut', delay: 0.45 }}
              />
            </>
          )}

          {/* Left Node: Source with radar pulse */}
          <g transform="translate(88, 78)">
            {!reduced && (
              <>
                <motion.circle
                  r="36"
                  fill="none"
                  stroke="var(--signal-emerald)"
                  strokeWidth={1.2}
                  initial={{ scale: 0.9, opacity: 0.5 }}
                  animate={{ scale: 1.48, opacity: 0 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                />
                <motion.circle
                  r="36"
                  fill="none"
                  stroke="var(--signal-emerald)"
                  strokeWidth={1.2}
                  initial={{ scale: 0.9, opacity: 0.4 }}
                  animate={{ scale: 1.48, opacity: 0 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut', delay: 1.1 }}
                />
              </>
            )}
            <circle
              r="36"
              fill="var(--surface-carbon)"
              stroke="var(--surface-hairline)"
              strokeWidth={1.5}
            />
            <foreignObject x="-16" y="-16" width="32" height="32">
              <div className="flex h-full w-full items-center justify-center text-[var(--ink-primary)]">
                <Globe size={20} aria-hidden="true" />
              </div>
            </foreignObject>
            <text
              y="56"
              textAnchor="middle"
              className="fill-[var(--ink-primary)] text-[12px] font-medium"
            >
              {sourceLabel.split(' ')[0]}
            </text>
          </g>

          {/* Center Node: Ghost AI Agent with orbital ring */}
          <g transform="translate(380, 78)">
            <circle r="66" fill="url(#agentGlow)" />
            <motion.circle
              r="52"
              fill="none"
              stroke="var(--signal-emerald)"
              strokeWidth={1.6}
              strokeDasharray="10 12"
              strokeOpacity={0.65}
              style={{ originX: '0px', originY: '0px' }}
              animate={reduced ? undefined : { rotate: 360 }}
              transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
            />
            <circle
              r="40"
              fill="var(--surface-carbon)"
              stroke="var(--signal-emerald)"
              strokeWidth={2}
            />
            <foreignObject x="-18" y="-22" width="36" height="28">
              <div className="flex h-full w-full items-center justify-center text-[var(--signal-emerald)]">
                <Sparkles size={20} aria-hidden="true" />
              </div>
            </foreignObject>
            <text
              y="18"
              textAnchor="middle"
              className="fill-[var(--ink-primary)] font-mono text-[11px] font-semibold"
            >
              {pct}%
            </text>
            <text
              y="66"
              textAnchor="middle"
              className="fill-[var(--ink-secondary)] text-[12px] font-medium"
            >
              Ghost Agent
            </text>
          </g>

          {/* Right Node: CRM Vault with live count */}
          <g transform="translate(672, 78)">
            <circle
              r="36"
              fill="var(--surface-carbon)"
              stroke="var(--surface-hairline)"
              strokeWidth={1.5}
            />
            <foreignObject x="-16" y="-20" width="32" height="22">
              <div className="flex h-full w-full items-center justify-center text-[var(--ink-primary)]">
                <Users size={18} aria-hidden="true" />
              </div>
            </foreignObject>
            <text
              y="16"
              textAnchor="middle"
              className="fill-[var(--signal-emerald)] font-mono text-[11px] font-semibold"
            >
              {resultsCount}
            </text>
            <text
              y="56"
              textAnchor="middle"
              className="fill-[var(--ink-primary)] text-[12px] font-medium"
            >
              Leads CRM
            </text>
          </g>
        </svg>
      </div>

      {/* Reusable Multi-Stage Dot-Matrix Agent Tracker */}
      <AgentTaskMatrix
        preset="scrape"
        variant="pipeline"
        activeIndex={stageIdx}
        activeSubtitle={progressMessage}
        state={
          status === 'completed'
            ? 'completed'
            : status === 'failed'
              ? 'failed'
              : status === 'cancelled'
                ? 'cancelled'
                : 'running'
        }
        className="mt-5"
      />
    </section>
  );
}
