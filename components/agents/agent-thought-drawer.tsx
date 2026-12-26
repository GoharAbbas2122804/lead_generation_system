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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] text-[var(--ink-primary)] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-[var(--surface-hairline)] flex items-center justify-between bg-[var(--surface-obsidian)]">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-[var(--signal-emerald)]/10 border border-[var(--signal-emerald)]/25 text-[var(--signal-emerald)]">
              <Sparkles size={16} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Ghost Scout enrichment</h3>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-tertiary)]">
                  ReAct loop v1.0
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                Target: <span className="text-[var(--ink-primary)] font-medium">{targetCompany}</span> ({targetWebsite})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-carbon)] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Initial Callout / Trigger */}
          {!result && !running && !error && (
            <div className="p-6 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-center space-y-3">
              <Zap size={28} className="mx-auto text-[var(--signal-emerald)] opacity-80" />
              <h4 className="text-sm font-semibold text-[var(--ink-primary)]">Run domain research</h4>
              <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto leading-relaxed">
                Ghost Scout visits the target domain, looks up owners and executives, verifies mailboxes via MX records, and notes sales angles.
              </p>
              <button
                type="button"
                onClick={handleStartScout}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] text-xs font-semibold hover:opacity-90 transition-opacity shadow-sm cursor-pointer"
              >
                <Play size={13} fill="currentColor" />
                <span>Start research</span>
              </button>
            </div>
          )}

          {/* Running State Spinner */}
          {running && (
            <div className="p-8 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-center space-y-3">
              <RotateCw size={24} className="mx-auto text-[var(--signal-emerald)] animate-spin" />
              <div className="text-xs font-medium text-[var(--ink-primary)]">Ghost Scout is running...</div>
              <p className="text-[11px] text-[var(--ink-tertiary)] font-mono">
                ReAct loop: Thought -&gt; Action -&gt; Observation
              </p>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-[var(--signal-crimson)] text-xs flex items-center gap-3">
              <AlertTriangle size={16} className="text-[var(--signal-crimson)] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ReAct Telemetry Stream */}
          {result && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                <span className="flex items-center gap-1.5">
                  <Terminal size={13} className="text-[var(--signal-emerald)]" />
                  Agent log
                </span>
                <span className="font-mono text-[11px] text-[var(--ink-tertiary)]">
                  Finished in {result.totalLatencyMs}ms ({result.steps.length} turns)
                </span>
              </div>

              <div className="space-y-2 font-mono text-xs">
                {result.steps.map((step) => (
                  <div
                    key={step.stepIndex}
                    className="p-3.5 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] space-y-2 hover:border-[var(--ink-tertiary)] transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--signal-emerald)] font-bold">
                        Turn {step.stepIndex}: {step.toolCall ? `[TOOL: ${step.toolCall.name}]` : '[SYNTHESIS]'}
                      </span>
                      <span className="text-[var(--ink-tertiary)]">{step.latencyMs}ms</span>
                    </div>

                    <div className="text-[var(--ink-primary)] text-[11px] leading-relaxed">
                      <span className="text-[var(--ink-tertiary)] font-semibold">[THOUGHT] </span>
                      {step.thought}
                    </div>

                    {step.toolCall && (
                      <div className="p-2 rounded bg-[var(--surface-carbon)] text-[10px] text-[var(--ink-secondary)] overflow-x-auto border border-[var(--surface-hairline)]">
                        <span className="text-[var(--ink-tertiary)] font-semibold">[PARAMS] </span>
                        {JSON.stringify(step.toolCall.args)}
                      </div>
                    )}

                    {step.observation && (
                      <div className="text-[11px] text-[var(--ink-secondary)] leading-relaxed pl-2 border-l-2 border-[var(--surface-hairline)]">
                        <span className="text-[var(--ink-tertiary)] font-semibold">[OBSERVATION] </span>
                        <span className="text-[var(--ink-primary)]">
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
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 size={14} /> Enriched decision maker
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--surface-carbon)] text-emerald-700 border border-emerald-200">
                      Score: {result.data.enrichmentScore}/100
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-[var(--surface-carbon)] border border-[var(--surface-hairline)]">
                      <div className="text-[var(--ink-tertiary)] text-[10px] flex items-center gap-1">
                        <User size={11} /> Executive contact
                      </div>
                      <div className="font-semibold text-[var(--ink-primary)] mt-0.5">
                        {result.data.decisionMaker?.name || 'Managing Principal'}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {result.data.decisionMaker?.title || 'Decision maker'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[var(--surface-carbon)] border border-[var(--surface-hairline)]">
                      <div className="flex items-center justify-between">
                        <div className="text-[var(--ink-tertiary)] text-[10px] flex items-center gap-1">
                          <Mail size={11} /> Direct mailbox
                        </div>
                        {result.data.verifiedEmail && (
                          <button
                            type="button"
                            onClick={() => handleSmtpVerify(result.data!.verifiedEmail)}
                            disabled={smtpCheck?.loading}
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] cursor-pointer"
                          >
                            {smtpCheck?.loading ? 'Probing...' : 'Verify SMTP'}
                          </button>
                        )}
                      </div>
                      <div className="font-semibold text-[var(--ink-primary)] font-mono mt-0.5">
                        {result.data.verifiedEmail}
                      </div>
                      <div className="text-[10px] text-emerald-700 flex items-center gap-1 mt-0.5">
                        <ShieldCheck size={11} /> {smtpCheck ? `${smtpCheck.status} (${smtpCheck.reason})` : result.data.deliverability}
                      </div>
                    </div>
                  </div>

                  {/* Waterfall Enrichment Section */}
                  <div className="pt-2 border-t border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                        Waterfall lookup (Hunter -&gt; Apollo -&gt; SerpApi -&gt; SMTP)
                      </span>
                      <button
                        type="button"
                        onClick={handleRunWaterfall}
                        disabled={waterfallLoading}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[var(--surface-carbon)] hover:bg-[var(--surface-void)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] transition-colors cursor-pointer"
                      >
                        {waterfallLoading ? 'Running waterfall...' : 'Run API waterfall'}
                      </button>
                    </div>
                    {waterfallTrace && (
                      <div className="space-y-1 font-mono text-[10px]">
                        {waterfallTrace.map((step, idx) => (
                          <div key={idx} className="flex items-center justify-between px-2 py-1 rounded bg-[var(--surface-carbon)] border border-[var(--surface-hairline)]">
                            <span className="text-[var(--ink-primary)]">
                              [{step.provider}] <span className={step.status === 'hit' ? 'text-emerald-700' : 'text-[var(--ink-tertiary)]'}>{step.status}</span>
                            </span>
                            <span className="text-[var(--ink-secondary)] truncate max-w-[240px]">{step.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {result.data.pitchHook && (
                    <div className="p-3 rounded-lg bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-xs">
                      <div className="text-[var(--ink-tertiary)] text-[10px] uppercase font-semibold tracking-wider">
                        Opportunity hook
                      </div>
                      <div className="text-[var(--ink-primary)] mt-1 leading-relaxed">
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
        <div className="p-4 border-t border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] flex items-center justify-between">
          <span className="text-[11px] text-[var(--ink-secondary)]">
            {result ? 'Saved to CRM' : 'Ready to run'}
          </span>

          <div className="flex items-center gap-2">
            {result && (
              <button
                type="button"
                onClick={handleStartScout}
                disabled={running}
                className="px-3 py-1.5 rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] text-[var(--ink-primary)] hover:bg-[var(--surface-void)] text-xs font-medium transition-colors cursor-pointer"
              >
                Run again
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
