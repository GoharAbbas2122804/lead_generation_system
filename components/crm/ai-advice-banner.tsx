'use client';

import { useState } from 'react';
import { Sparkles, Bot, ChevronDown, ChevronUp, Loader2, ArrowRight } from 'lucide-react';
import type { PipelineOptimizationResult } from '@/lib/ai/crm-engine';

interface AIAdviceBannerProps {
  optimization: PipelineOptimizationResult | null;
  onRunOptimization: () => Promise<void>;
  isOptimizing: boolean;
  onOpenCopilot: () => void;
  staleCount: number;
}

export function AIAdviceBanner({
  optimization,
  onRunOptimization,
  isOptimizing,
  onOpenCopilot,
  staleCount,
}: AIAdviceBannerProps) {
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed && !optimization) return null;

  const defaultInsight = staleCount > 0
    ? `${staleCount} deal${staleCount > 1 ? 's have' : ' has'} gone idle. Follow up within 24 hours to keep them active.`
    : `All active deals have recent activity. Run an audit to check stage probabilities and flag stalled deals.`;

  const insight = optimization?.primaryInsight || defaultInsight;

  return (
    <div className="relative overflow-hidden rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-5 shadow-sm transition-all text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: icon and text */}
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="text-[11px] font-bold tracking-wider uppercase text-[var(--ink-primary)] font-mono">
                Pipeline advice
              </span>
              {optimization && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)]">
                  Health score: {optimization.healthScore}/100
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed max-w-3xl">
              {insight}
            </p>
          </div>
        </div>

        {/* Right: actions */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
          <button
            type="button"
            onClick={onOpenCopilot}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] hover:bg-[var(--surface-obsidian)] text-xs font-mono text-[var(--ink-primary)] transition-all cursor-pointer"
          >
            <Bot size={14} className="text-[var(--ink-secondary)]" />
            <span>Ask copilot</span>
          </button>

          <button
            type="button"
            onClick={() => void onRunOptimization()}
            disabled={isOptimizing}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            {isOptimizing ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Optimizing...</span>
              </>
            ) : (
              <>
                <Sparkles size={14} />
                <span>Run optimization</span>
              </>
            )}
          </button>

          {optimization?.recommendations && optimization.recommendations.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              aria-label="Toggle recommendations"
              className="p-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] hover:bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-all cursor-pointer"
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Expanded recommendations drawer */}
      {expanded && optimization?.recommendations && (
        <div className="mt-4 pt-4 border-t border-[var(--surface-hairline)] grid grid-cols-1 md:grid-cols-3 gap-3">
          {optimization.recommendations.map((rec, i) => (
            <div
              key={i}
              className="p-4 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs text-left"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-[var(--ink-primary)]">{rec.title}</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-[var(--surface-carbon)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]"
                >
                  {rec.priority}
                </span>
              </div>
              <p className="text-[var(--ink-secondary)] text-[11px] leading-relaxed mb-3">
                {rec.description}
              </p>
              <button
                type="button"
                onClick={onOpenCopilot}
                className="text-[11px] font-mono text-[var(--signal-emerald)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>{rec.actionLabel}</span>
                <ArrowRight size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
