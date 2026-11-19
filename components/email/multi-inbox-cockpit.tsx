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
    <div className={`rounded-[24px] bg-[#121316] border border-white/10 p-5 text-white space-y-4 shadow-xl ${className}`}>
      {/* Cockpit Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
            <Mail size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              <span>Multi-Inbox Deliverability Cockpit</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                {activeCount} Active Inboxes
              </span>
            </h3>
            <p className="text-[11px] text-[#979799]">
              Round-robin SMTP dispatch rotates sender mailboxes to keep domain reputation high and spam rates near zero.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white transition-colors cursor-pointer"
            title="Refresh Inboxes"
          >
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            onClick={onAddInbox}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#17191c] hover:bg-[#f2f2f3] text-xs font-mono font-medium transition-colors cursor-pointer"
          >
            <Plus size={13} />
            <span>Connect Inbox</span>
          </button>
        </div>
      </div>

      {/* Aggregate Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[20px] bg-[#17191d] border border-white/10 text-center font-mono">
        <div>
          <span className="text-[10px] uppercase text-[#979799]">Daily Pool Capacity</span>
          <div className="text-base font-bold text-white mt-0.5">
            {totalCapacity.toLocaleString()} <span className="text-xs text-[#979799]">emails/day</span>
          </div>
        </div>
        <div>
          <span className="text-[10px] uppercase text-[#979799]">Dispatched Today</span>
          <div className="text-base font-bold text-white mt-0.5">
            {totalSent.toLocaleString()} <span className="text-xs text-[#979799]">sent</span>
          </div>
        </div>
        <div>
          <span className="text-[10px] uppercase text-[#979799]">Pool Health</span>
          <div className="text-base font-bold text-emerald-400 mt-0.5">
            {utilizationPct}% <span className="text-xs text-[#979799]">utilized</span>
          </div>
        </div>
      </div>

      {/* Inboxes List */}
      <div className="space-y-2">
        {inboxes.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#979799] border border-dashed border-white/10 rounded-2xl">
            No connected inboxes in the pool. Connect your Google Workspace or SMTP credentials to start sending.
          </div>
        ) : (
          inboxes.map((inbox) => {
            const usagePct = Math.min(100, Math.round((inbox.sentToday / inbox.dailyQuota) * 100));
            const status = testStatus[inbox.id];

            return (
              <div
                key={inbox.id}
                className="p-3.5 rounded-xl bg-[#17191d] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      inbox.status === 'connected'
                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]'
                        : inbox.status === 'paused'
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                  />
                  <div className="truncate">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white truncate">{inbox.email}</span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-white/10 text-[#979799] uppercase">
                        {inbox.provider}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#979799]">
                      Quota: {inbox.sentToday} / {inbox.dailyQuota} sent today ({usagePct}%)
                    </span>
                  </div>
                </div>

                {/* Progress bar + Action Controls */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden hidden sm:block">
                    <div
                      className={`h-full ${usagePct > 90 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                      style={{ width: `${usagePct}%` }}
                    />
                  </div>

                  {status && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        status.ok
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                          : 'bg-rose-950/60 text-rose-300 border-rose-700/60'
                      }`}
                    >
                      {status.message}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void testInboxConnection(inbox.id)}
                    disabled={testingId === inbox.id}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-white transition-colors cursor-pointer"
                    title="Test SMTP Credentials"
                  >
                    {testingId === inbox.id ? (
                      <Loader2 size={13} className="animate-spin text-white" />
                    ) : (
                      <Zap size={13} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteInbox(inbox.id)}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-rose-500/20 text-[#979799] hover:text-rose-400 transition-colors cursor-pointer"
                    title="Remove Inbox"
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
