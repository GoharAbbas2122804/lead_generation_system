'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, Trash2, X, AlertTriangle } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface LeadVerifyResultItem {
  leadId: string;
  businessName: string;
  isEmailVerified: boolean;
  primaryEmail: string;
  removedEmails: Array<{ email: string; reason: string }>;
  profiled: boolean;
  offeredServicesCount: number;
  error?: string;
}

interface LeadVerifySummary {
  count: number;
  verifiedCount: number;
  unverifiedCount: number;
  emailsRemovedCount: number;
  profiledCount: number;
  failedCount: number;
  results: LeadVerifyResultItem[];
  message: string;
}

export function LeadVerifyDialog({
  leads,
  isOpen,
  onClose,
  onComplete,
}: {
  leads: LeadRecord[];
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [mode, setMode] = useState<'unverified' | 'all'>('unverified');
  const [limit, setLimit] = useState(25);
  const [skipSmtpSocket, setSkipSmtpSocket] = useState(false);
  const [runAiProfile, setRunAiProfile] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<LeadVerifySummary | null>(null);

  if (!isOpen) return null;

  const unverifiedTotal = leads.filter((l) => !l.isEmailVerified).length;
  const targetPreview = Math.min(limit, mode === 'unverified' ? unverifiedTotal : leads.length);

  const handleRun = async () => {
    setRunning(true);
    setError('');
    setSummary(null);
    try {
      const apiKey = typeof window !== 'undefined' ? window.localStorage.getItem('NVIDIA_API_KEY') || undefined : undefined;
      const res = await fetch('/api/leads/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          limit,
          skipSmtpSocket,
          runAiProfile,
          apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Verification failed.');
      }
      setSummary(data as LeadVerifySummary);
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[var(--ink-primary)]/30 backdrop-blur-[2px]">
      <div className="w-full max-w-[640px] max-h-[88vh] overflow-y-auto rounded-[20px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-6 text-[var(--ink-primary)] shadow-xl">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--surface-hairline)]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={18} className="text-[var(--signal-emerald)] shrink-0" />
            <div>
              <h2 className="text-base font-semibold m-0 text-[var(--ink-primary)]">Verify and profile leads</h2>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5 mb-0">
                Remove invalid emails, check DNS MX and SMTP, and optionally generate profiles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verify dialog"
            className="p-1.5 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid gap-3 mb-4">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="grid gap-1.5 text-xs text-[var(--ink-secondary)]">
              <span>Scope</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'unverified' | 'all')}
                disabled={running}
                className="w-full rounded-[12px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] px-3 py-2 text-[13px] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)] disabled:opacity-60"
              >
                <option value="unverified">Unverified only ({unverifiedTotal})</option>
                <option value="all">All leads ({leads.length})</option>
              </select>
            </label>

            <label className="grid gap-1.5 text-xs text-[var(--ink-secondary)]">
              <span>Limit</span>
              <input
                type="number"
                min={1}
                max={100}
                value={limit}
                onChange={(e) => setLimit(Math.max(1, Math.min(100, Number(e.target.value) || 25)))}
                disabled={running}
                className="w-full rounded-[12px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] px-3 py-2 text-[13px] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)] disabled:opacity-60"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-[13px] text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={runAiProfile}
              onChange={(e) => setRunAiProfile(e.target.checked)}
              disabled={running}
              className="accent-[var(--signal-emerald)]"
            />
            <Sparkles size={14} className="text-[var(--signal-amber)] shrink-0" />
            <span>Generate company profile (summary, location, and services)</span>
          </label>

          <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={skipSmtpSocket}
              onChange={(e) => setSkipSmtpSocket(e.target.checked)}
              disabled={running}
              className="accent-[var(--signal-emerald)]"
            />
            <span>Skip SMTP check (use DNS MX and disposable-domain checks only)</span>
          </label>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-[12px] bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-[var(--signal-crimson)] text-xs mb-3.5">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div className="mb-4 p-3.5 rounded-[14px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)]">
            <div className="flex flex-wrap gap-3 text-xs mb-2.5 font-mono">
              <span className="text-[var(--ink-primary)] inline-flex items-center gap-1">
                <CheckCircle2 size={13} className="text-[var(--signal-emerald)]" /> {summary.verifiedCount} verified
              </span>
              <span className="text-[var(--signal-amber)] inline-flex items-center gap-1">
                <Trash2 size={13} /> {summary.emailsRemovedCount} invalid removed
              </span>
              <span className="text-[var(--ink-secondary)] inline-flex items-center gap-1">
                <Sparkles size={13} /> {summary.profiledCount} profiles created
              </span>
            </div>
            <div className="grid gap-1.5 max-h-[220px] overflow-y-auto">
              {summary.results.map((r) => (
                <div
                  key={r.leadId}
                  className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-[10px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink-primary)] truncate">
                      {r.businessName}
                    </div>
                    <div className="text-[var(--ink-secondary)] text-[11px] font-mono">
                      {r.error ? r.error : r.primaryEmail || 'No valid email left'}
                      {r.removedEmails.length > 0 ? ` · removed ${r.removedEmails.length}` : ''}
                      {r.profiled ? ` · ${r.offeredServicesCount} services` : ''}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                      r.error
                        ? 'text-[var(--signal-crimson)] border-[var(--signal-crimson)]/40 bg-[var(--signal-crimson)]/10'
                        : r.isEmailVerified
                          ? 'text-[var(--ink-primary)] border-[var(--signal-emerald)]/40 bg-[var(--signal-emerald)]/15'
                          : 'text-[var(--signal-amber)] border-[var(--signal-amber)]/40 bg-[var(--signal-amber)]/10'
                    }`}
                  >
                    {r.error ? 'error' : r.isEmailVerified ? 'verified' : 'unverified'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-[var(--surface-hairline)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border border-[var(--surface-hairline)] bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] text-[13px] transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={running || targetPreview === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-[13px] font-medium transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {running ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            <span>{running ? 'Verifying...' : `Verify ${targetPreview} ${targetPreview === 1 ? 'lead' : 'leads'}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
