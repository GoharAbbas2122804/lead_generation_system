'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  RefreshCw,
  Zap,
  TrendingUp,
  Sliders,
} from 'lucide-react';
import type { InboxAccountRecord } from '@/lib/store';

interface MultiInboxPoolCockpitProps {
  inboxes: InboxAccountRecord[];
  onRefresh: () => void;
  onAddInbox: () => void;
  className?: string;
}

export function MultiInboxPoolCockpit({
  inboxes,
  onRefresh,
  onAddInbox,
  className = '',
}: MultiInboxPoolCockpitProps) {
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<Record<string, { ok: boolean; message: string }>>({});

  const totalCapacity = inboxes.reduce((acc, i) => acc + (i.status === 'connected' ? i.dailyQuota : 0), 0);
  const totalSent = inboxes.reduce((acc, i) => acc + i.sentToday, 0);
  const activeCount = inboxes.filter((i) => i.status === 'connected').length;
  const utilizationPct = totalCapacity > 0 ? Math.round((totalSent / totalCapacity) * 100) : 0;

  const testInboxConnection = async (id: string) => {
    setTestingId(id);
    try {
      const res = await fetch(`/api/email-engine/inboxes/${id}`, {
        method: 'POST',
      });
      const data = await res.json();
      setTestStatus((prev) => ({
        ...prev,
        [id]: { ok: data.success, message: data.message || (data.success ? 'Connected' : 'Auth failed') },
      }));
    } catch {
      setTestStatus((prev) => ({
        ...prev,
        [id]: { ok: false, message: 'Connection timeout' },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const deleteInbox = async (id: string) => {
    if (!confirm('Remove this inbox from the sending pool?')) return;
    try {
      await fetch(`/api/email-engine/inboxes/${id}`, { method: 'DELETE' });
      onRefresh();
    } catch {
      // Non-blocking
    }
  };

  return (
    <div className={`rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-5 text-[var(--ink-primary)] space-y-4 shadow-sm ${className}`}>
      {/* Cockpit Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--surface-hairline)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] flex items-center justify-center font-bold">
            <Mail size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
              <span>Multi-inbox sending pool</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/25 font-semibold">
                {activeCount} active
              </span>
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Round-robin SMTP dispatch rotates sender mailboxes to protect domain reputation and lower spam rates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            title="Refresh inboxes"
          >
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            onClick={onAddInbox}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 text-xs font-mono font-medium transition-opacity cursor-pointer"
          >
            <Plus size={13} />
            <span>Connect inbox</span>
          </button>
        </div>
      </div>

      {/* Aggregate Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[20px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-center font-mono">
        <div>
          <span className="text-[10px] uppercase text-[var(--ink-tertiary)]">Daily pool capacity</span>
          <div className="text-base font-bold text-[var(--ink-primary)] mt-0.5">
            {totalCapacity.toLocaleString()} <span className="text-xs text-[var(--ink-tertiary)]">emails/day</span>
          </div>
        </div>
        <div>
          <span className="text-[10px] uppercase text-[var(--ink-tertiary)]">Dispatched today</span>
          <div className="text-base font-bold text-[var(--ink-primary)] mt-0.5">
            {totalSent.toLocaleString()} <span className="text-xs text-[var(--ink-tertiary)]">sent</span>
          </div>
        </div>
        <div>
          <span className="text-[10px] uppercase text-[var(--ink-tertiary)]">Pool utilization</span>
          <div className="text-base font-bold text-[var(--signal-emerald)] mt-0.5">
            {utilizationPct}% <span className="text-xs text-[var(--ink-tertiary)]">utilized</span>
          </div>
        </div>
      </div>

      {/* Inboxes List */}
      <div className="space-y-2">
        {inboxes.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--ink-secondary)] border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-obsidian)]/50 rounded-2xl">
            No connected inboxes in the pool. Connect Google Workspace or SMTP credentials to start sending.
          </div>
        ) : (
          inboxes.map((inbox) => {
            const usagePct = Math.min(100, Math.round((inbox.sentToday / inbox.dailyQuota) * 100));
            const status = testStatus[inbox.id];

            return (
              <div
                key={inbox.id}
                className="p-3.5 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      inbox.status === 'connected'
                        ? 'bg-emerald-600'
                        : inbox.status === 'paused'
                        ? 'bg-[var(--signal-amber)]'
                        : 'bg-[var(--signal-crimson)]'
                    }`}
                  />
                  <div className="truncate">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[var(--ink-primary)] truncate">{inbox.email}</span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-tertiary)] uppercase">
                        {inbox.provider}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[var(--ink-secondary)]">
                      Quota: {inbox.sentToday} / {inbox.dailyQuota} sent today ({usagePct}%)
                    </span>
                  </div>
                </div>

                {/* Progress bar + Action Controls */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-24 h-1.5 bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] rounded-full overflow-hidden hidden sm:block">
                    <div
                      className={`h-full ${usagePct > 90 ? 'bg-[var(--signal-crimson)]' : 'bg-[var(--signal-emerald)]'}`}
                      style={{ width: `${usagePct}%` }}
                    />
                  </div>

                  {status && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        status.ok
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-[var(--signal-crimson)] border-red-200'
                      }`}
                    >
                      {status.message}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void testInboxConnection(inbox.id)}
                    disabled={testingId === inbox.id}
                    className="p-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] text-[var(--ink-primary)] transition-colors cursor-pointer"
                    title="Test SMTP credentials"
                  >
                    {testingId === inbox.id ? (
                      <Loader2 size={13} className="animate-spin text-[var(--ink-primary)]" />
                    ) : (
                      <Zap size={13} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteInbox(inbox.id)}
                    className="p-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:bg-red-50 hover:border-red-200 text-[var(--ink-secondary)] hover:text-[var(--signal-crimson)] transition-colors cursor-pointer"
                    title="Remove inbox"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
