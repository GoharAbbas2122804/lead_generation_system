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
    ? `AI Alert: ${staleCount} deal${staleCount > 1 ? 's are' : ' is'} sitting idle longer than usual. Scheduling proactive follow-ups within 24h increases revival rate by 34%.`
    : `AI Intelligence: Pipeline momentum is optimal. All active deals have recent touchpoints. Click below to run a deep probability audit.`;

  const insight = optimization?.primaryInsight || defaultInsight;

  return (
    <div className="relative overflow-hidden rounded-[24px] bg-[#121316] border border-white/10 p-5 shadow-sm transition-all text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Icon & Text */}
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-full bg-white text-[#17191c] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="text-[11px] font-bold tracking-wider uppercase text-white font-mono">
                Ghost AI Pipeline Intelligence
              </span>
              {optimization && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-white/10 text-white border border-white/20">
                  Health Score: {optimization.healthScore}/100
                </span>
              )}
            </div>
            <p className="text-sm text-[#d4d6db] leading-relaxed max-w-3xl">
              {insight}
            </p>
          </div>
        </div>

        {/* Right: Actions (Achromatic Pills) */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
          <button
            type="button"
            onClick={onOpenCopilot}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 hover:border-white/50 text-xs font-mono text-white transition-all cursor-pointer"
          >
            <Bot size={14} className="text-white" />
            <span>Ask Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => void onRunOptimization()}
            disabled={isOptimizing}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            {isOptimizing ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Optimizing…</span>
              </>
            ) : (
              <>
                <Sparkles size={14} />
                <span>Run AI Optimization</span>
              </>
            )}
          </button>

          {optimization?.recommendations && optimization.recommendations.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              aria-label="Toggle AI recommendations"
              className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white transition-all cursor-pointer"
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Expanded Recommendations Drawer */}
      {expanded && optimization?.recommendations && (
        <div className="mt-4 pt-4 border-t border-white/[0.08] grid grid-cols-1 md:grid-cols-3 gap-3">
          {optimization.recommendations.map((rec, i) => (
            <div
              key={i}
              className="p-4 rounded-[18px] bg-[#17191d] border border-white/10 text-xs text-left"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-white">{rec.title}</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-white/10 text-white border border-white/20"
                >
                  {rec.priority}
                </span>
              </div>
              <p className="text-[#979799] text-[11px] leading-relaxed mb-3">
                {rec.description}
              </p>
              <button
                type="button"
                onClick={onOpenCopilot}
                className="text-[11px] font-mono text-white hover:underline flex items-center gap-1 cursor-pointer"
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
