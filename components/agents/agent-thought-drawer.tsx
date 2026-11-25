'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Terminal,
  Zap,
  User,
  Mail,
  ShieldCheck,
  ChevronRight,
  X,
  Play,
  RotateCw,
} from 'lucide-react';
import { AgentStep, AgentRunResult } from '@/lib/agents/types';

interface AgentThoughtDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  targetCompany: string;
  targetWebsite: string;
  targetNiche?: string;
  leadId?: string;
  onEnriched?: (data: Record<string, any>) => void;
}

export function AgentThoughtDrawer({
  isOpen,
  onClose,
  targetCompany,
  targetWebsite,
  targetNiche,
  leadId,
  onEnriched,
}: AgentThoughtDrawerProps) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AgentRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [smtpCheck, setSmtpCheck] = useState<{ status: string; reason: string; loading: boolean } | null>(null);
  const [waterfallTrace, setWaterfallTrace] = useState<Array<{ provider: string; status: string; latencyMs: number; detail: string }> | null>(null);
  const [waterfallLoading, setWaterfallLoading] = useState(false);

  if (!isOpen) return null;

  const handleStartScout = async () => {
    try {
      setRunning(true);
      setError(null);
      setResult(null);

      const res = await fetch('/api/agents/scout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: targetCompany,
          website: targetWebsite,
          niche: targetNiche,
          leadId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Agent execution failed');
      }

      const data: AgentRunResult = await res.json();
      setResult(data);
      if (onEnriched && data.data) {
        onEnriched(data.data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown execution failure');
    } finally {
      setRunning(false);
    }
  };

  const handleSmtpVerify = async (email: string) => {
    setSmtpCheck({ status: 'probing', reason: 'Running RFC-5321 handshake...', loading: true });
    try {
      const res = await fetch('/api/leads/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (json.success && json.result) {
        setSmtpCheck({
          status: json.result.status,
          reason: `${json.result.reason}${json.result.mxHost ? ` via ${json.result.mxHost}` : ''}`,
          loading: false,
        });
      }
    } catch {
      setSmtpCheck({ status: 'error', reason: 'Verification request failed', loading: false });
    }
  };

  const handleRunWaterfall = async () => {
    setWaterfallLoading(true);
    try {
      const keys = {
        hunterApiKey: typeof window !== 'undefined' ? localStorage.getItem('HUNTER_API_KEY') || undefined : undefined,
        apolloApiKey: typeof window !== 'undefined' ? localStorage.getItem('APOLLO_API_KEY') || undefined : undefined,
        serpApiKey: typeof window !== 'undefined' ? localStorage.getItem('SERPAPI_KEY') || undefined : undefined,
      };
      const res = await fetch('/api/enrichment/waterfall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: targetCompany,
          domain: targetWebsite,
          contactName: result?.data?.decisionMaker?.name,
          keys,
        }),
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.trace)) {
        setWaterfallTrace(json.trace);
      }
    } finally {
      setWaterfallLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl rounded-2xl border border-[#1a1f26] bg-[#0c0f13] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-[#1a1f26] flex items-center justify-between bg-[#0e1217]">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-emerald-950/80 border border-emerald-800/40 text-emerald-400">
              <Sparkles size={16} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white">Ghost Scout Autonomous Enrichment</h3>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#1a1f26] text-neutral-400">
                  ReAct Loop v1.0
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Target: <span className="text-white font-medium">{targetCompany}</span> ({targetWebsite})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-[#1a1f26] transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Initial Callout / Trigger */}
          {!result && !running && !error && (
            <div className="p-6 rounded-xl border border-[#1a1f26] bg-[#080a0d] text-center space-y-3">
              <Zap size={28} className="mx-auto text-emerald-400 opacity-80" />
              <h4 className="text-sm font-semibold text-white">Launch Autonomous Deep Research</h4>
              <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
                Ghost Scout will independently navigate the target domain, identify practice owners and managing executives, verify direct mailboxes via MX records, and extract high-converting sales pain points.
              </p>
              <button
                type="button"
                onClick={handleStartScout}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors shadow-sm"
              >
                <Play size={13} fill="currentColor" />
                <span>Begin Autonomous Cycle</span>
              </button>
            </div>
          )}

          {/* Running State Spinner */}
          {running && (
            <div className="p-8 rounded-xl border border-[#1a1f26] bg-[#080a0d] text-center space-y-3">
              <RotateCw size={24} className="mx-auto text-emerald-400 animate-spin" />
              <div className="text-xs font-medium text-white">Ghost Scout is reasoning...</div>
              <p className="text-[11px] text-neutral-500 font-mono">
                Executing ReAct Loop: Thought → Action → Observation
              </p>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="p-4 rounded-xl border border-red-900/40 bg-red-950/20 text-red-300 text-xs flex items-center gap-3">
              <AlertTriangle size={16} className="text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ReAct Telemetry Stream */}
          {result && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Terminal size={13} className="text-emerald-400" />
                  Agent Reasoning & Tool Execution Log
                </span>
                <span className="font-mono text-[11px] text-neutral-500">
                  Completed in {result.totalLatencyMs}ms ({result.steps.length} turns)
                </span>
              </div>

              <div className="space-y-2 font-mono text-xs">
                {result.steps.map((step) => (
                  <div
                    key={step.stepIndex}
                    className="p-3.5 rounded-xl border border-[#1a1f26] bg-[#080a0d] space-y-2 hover:border-[#262e3b] transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-400 font-bold">
                        Turn {step.stepIndex}: {step.toolCall ? `[TOOL: ${step.toolCall.name}]` : '[SYNTHESIS]'}
                      </span>
                      <span className="text-neutral-500">{step.latencyMs}ms</span>
                    </div>

                    <div className="text-neutral-300 text-[11px] leading-relaxed">
                      <span className="text-neutral-500 font-semibold">[THOUGHT] </span>
                      {step.thought}
                    </div>

                    {step.toolCall && (
                      <div className="p-2 rounded bg-[#0e1217] text-[10px] text-neutral-400 overflow-x-auto border border-[#161a22]">
                        <span className="text-neutral-500 font-semibold">[PARAMS] </span>
                        {JSON.stringify(step.toolCall.args)}
                      </div>
                    )}

                    {step.observation && (
                      <div className="text-[11px] text-neutral-400 leading-relaxed pl-2 border-l border-[#232a35]">
                        <span className="text-neutral-500 font-semibold">[OBSERVATION] </span>
                        <span className="text-neutral-300">
                          {step.observation.length > 250
                            ? `${step.observation.substring(0, 250)}...`
                            : step.observation}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Synthesized Output Card */}
              {result.data && (
                <div className="p-4 rounded-xl border border-emerald-900/40 bg-emerald-950/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 size={14} /> Enriched Decision Maker Profile
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-900/50 text-emerald-300 border border-emerald-700/40">
                      Score: {result.data.enrichmentScore}/100
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-[#0c0f13] border border-[#1a1f26]">
                      <div className="text-neutral-500 text-[10px] flex items-center gap-1">
                        <User size={11} /> Executive Contact
                      </div>
                      <div className="font-semibold text-white mt-0.5">
                        {result.data.decisionMaker?.name || 'Managing Principal'}
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        {result.data.decisionMaker?.title || 'Decision Maker'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#0c0f13] border border-[#1a1f26]">
                      <div className="flex items-center justify-between">
                        <div className="text-neutral-500 text-[10px] flex items-center gap-1">
                          <Mail size={11} /> Direct Mailbox
                        </div>
                        {result.data.verifiedEmail && (
                          <button
                            type="button"
                            onClick={() => handleSmtpVerify(result.data!.verifiedEmail)}
                            disabled={smtpCheck?.loading}
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#151a22] hover:bg-[#1e2530] text-emerald-400 border border-[#262e3b]"
                          >
                            {smtpCheck?.loading ? 'Probing...' : 'Verify SMTP'}
                          </button>
                        )}
                      </div>
                      <div className="font-semibold text-white font-mono mt-0.5">
                        {result.data.verifiedEmail}
                      </div>
                      <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                        <ShieldCheck size={11} /> {smtpCheck ? `${smtpCheck.status} (${smtpCheck.reason})` : result.data.deliverability}
                      </div>
                    </div>
                  </div>

                  {/* Waterfall Enrichment Section */}
                  <div className="pt-2 border-t border-emerald-900/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-neutral-300">
                        Multi-Vendor Waterfall (Hunter → Apollo → SerpApi → SMTP)
                      </span>
                      <button
                        type="button"
                        onClick={handleRunWaterfall}
                        disabled={waterfallLoading}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#151a22] hover:bg-[#1e2530] text-white border border-[#262e3b] transition-colors"
                      >
                        {waterfallLoading ? 'Running Waterfall...' : 'Run API Waterfall'}
                      </button>
                    </div>
                    {waterfallTrace && (
                      <div className="space-y-1 font-mono text-[10px]">
                        {waterfallTrace.map((step, idx) => (
                          <div key={idx} className="flex items-center justify-between px-2 py-1 rounded bg-[#080a0d] border border-[#1a1f26]">
                            <span className="text-neutral-300">
                              [{step.provider}] <span className={step.status === 'hit' ? 'text-emerald-400' : 'text-neutral-500'}>{step.status}</span>
                            </span>
                            <span className="text-neutral-400 truncate max-w-[240px]">{step.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {result.data.pitchHook && (
                    <div className="p-3 rounded-lg bg-[#0c0f13] border border-[#1a1f26] text-xs">
                      <div className="text-neutral-500 text-[10px] uppercase font-semibold tracking-wider">
                        Highest-Converting Opportunity Hook
                      </div>
                      <div className="text-neutral-200 mt-1 leading-relaxed">
                        &quot;{result.data.pitchHook}&quot;
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#1a1f26] bg-[#0e1217] flex items-center justify-between">
          <span className="text-[11px] text-neutral-500">
            {result ? 'Enrichment record saved to CRM' : 'Ready to execute'}
          </span>

          <div className="flex items-center gap-2">
            {result && (
              <button
                type="button"
                onClick={handleStartScout}
                disabled={running}
                className="px-3 py-1.5 rounded-lg border border-[#262e3b] text-neutral-300 hover:text-white text-xs font-medium transition-colors"
              >
                Re-Run
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
