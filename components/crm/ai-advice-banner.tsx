'use client';

import { useState } from 'react';
import { Sparkles, Bot, AlertCircle, ChevronDown, ChevronUp, Loader2, ArrowRight } from 'lucide-react';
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
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#171424] via-[#111218] to-[#121622] border border-[#663af3]/30 p-4 shadow-[0_0_25px_rgba(102,58,243,0.1)] transition-all">
      {/* Decorative ambient aura */}
      <div className="absolute top-0 right-1/4 w-96 h-24 bg-[#663af3]/10 blur-3xl pointer-events-none" />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Icon & Text */}
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#663af3]/30 to-[#ffe7ff]/10 border border-[#ffe7ff]/20 text-[#ffe7ff] shadow-inner shrink-0 mt-0.5">
            <Sparkles size={18} className="animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#d4b8e5] font-mono">
                Ghost AI Copilot Advice
              </span>
              {optimization && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#66e0b1]/15 text-[#66e0b1] border border-[#66e0b1]/30">
                  Health Score: {optimization.healthScore}/100
                </span>
              )}
            </div>
            <p className="text-sm text-[#f3e8f4] leading-relaxed max-w-3xl">
              {insight}
            </p>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
          <button
            type="button"
            onClick={onOpenCopilot}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#ffe7ff]/10 text-xs font-medium text-[#d1cbd9] hover:text-white transition-all cursor-pointer"
          >
            <Bot size={14} className="text-[#d4b8e5]" />
            <span>Ask Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => void onRunOptimization()}
            disabled={isOptimizing}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] hover:from-[#7645ff] hover:to-[#9268ff] text-white text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50"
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
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#2a2833] text-[#9593a6] hover:text-white transition-all cursor-pointer"
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Expanded Recommendations Drawer */}
      {expanded && optimization?.recommendations && (
        <div className="mt-4 pt-4 border-t border-[#2a2833]/80 grid grid-cols-1 md:grid-cols-3 gap-3 animate-fadeIn">
          {optimization.recommendations.map((rec, i) => (
            <div
              key={i}
              className="p-3 rounded-xl bg-[#08080c]/60 border border-[#2a2833] hover:border-[#663af3]/40 transition-all text-xs"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-white">{rec.title}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                    rec.priority === 'high'
                      ? 'bg-[#ff7e8d]/20 text-[#ff7e8d]'
                      : rec.priority === 'medium'
                      ? 'bg-[#f5bb65]/20 text-[#f5bb65]'
                      : 'bg-[#66e0b1]/20 text-[#66e0b1]'
                  }`}
                >
                  {rec.priority}
                </span>
              </div>
              <p className="text-[#9593a6] text-[11px] leading-relaxed mb-2.5">
                {rec.description}
              </p>
              <button
                type="button"
                onClick={onOpenCopilot}
                className="text-[11px] font-medium text-[#d4b8e5] hover:text-white flex items-center gap-1 cursor-pointer"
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
