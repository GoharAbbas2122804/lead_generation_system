'use client';

import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, X } from 'lucide-react';
import type { CampaignLogRecord, CampaignRecord } from '@/lib/store';

export interface CampaignHistoryPanelProps {
  campaigns: CampaignRecord[];
  onRefresh: () => void | Promise<void>;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export function CampaignHistoryPanel({
  campaigns,
  onRefresh,
}: CampaignHistoryPanelProps) {
  const [selectedCampaign, setSelectedCampaign] = useState<CampaignRecord | null>(null);
  const [logs, setLogs] = useState<CampaignLogRecord[]>([]);
  const [loadingLogs, setLoadingLogs] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedCampaign) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCampaign(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCampaign]);

  const handleViewLogs = async (campaign: CampaignRecord) => {
    setSelectedCampaign(campaign);
    setLoadingLogs(true);
    setLogs([]);
    try {
      const res = await fetch(`/api/email-engine/campaigns/${campaign.id}`);
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs || []);
      }
    } finally {
      setLoadingLogs(false);
    }
  };

  return (
    <section
      aria-label="Campaign history and dispatch logs"
      className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--surface-hairline)] pb-4">
        <div>
          <h2 className="text-base font-medium text-[var(--ink-primary)]">
            Campaign Dispatch Trail &amp; Audit
          </h2>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
            Track delivered outreach sequences, delivery timestamps, and recipient logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3.5 text-xs text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50 cursor-pointer ${FOCUS_RING_CLASS}`}
        >
          <RefreshCw size={13} aria-hidden="true" />
          <span>Refresh Logs</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)]">
              <th className="p-3 font-medium">Campaign</th>
              <th className="p-3 font-medium">Channel</th>
              <th className="p-3 font-medium">Progress</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium">Started</th>
              <th className="p-3 text-right font-medium">Audit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--surface-hairline)]">
            {campaigns.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-xs text-[var(--ink-secondary)]">
                  No campaigns launched yet.
                </td>
              </tr>
            ) : (
              campaigns.map((camp) => (
                <tr key={camp.id} className="hover:bg-[var(--surface-obsidian)]/60 transition-colors duration-150">
                  <td className="p-3">
                    <div className="font-medium text-[var(--ink-primary)]">{camp.name}</div>
                    <div className="max-w-xs truncate text-[11px] text-[var(--ink-secondary)]">
                      {camp.subject}
                    </div>
                  </td>
                  <td className="p-3 font-mono text-[var(--ink-primary)]">{camp.provider}</td>
                  <td className="p-3 font-mono">
                    <span className="text-[var(--signal-emerald)]">{camp.sentCount}</span> /{' '}
                    {camp.totalLeads}
                  </td>
                  <td className="p-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-mono ${
                        camp.status === 'completed'
                          ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 text-[var(--signal-emerald)]'
                          : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {camp.status}
                    </span>
                  </td>
                  <td className="p-3 text-[var(--ink-secondary)]">
                    {camp.startedAt ? new Date(camp.startedAt).toLocaleDateString() : 'N/A'}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleViewLogs(camp)}
                      className={`rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 py-1 text-xs text-[var(--ink-primary)] hover:border-[var(--signal-emerald)]/50 cursor-pointer ${FOCUS_RING_CLASS}`}
                    >
                      View Logs
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Campaign Logs Modal */}
      {selectedCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setSelectedCampaign(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-logs-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-3">
              <div>
                <h3 id="campaign-logs-title" className="text-base font-medium text-[var(--ink-primary)]">
                  {selectedCampaign.name}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)]">Dispatch Audit Trail</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCampaign(null)}
                aria-label="Close logs modal"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {loadingLogs ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--ink-secondary)]">
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                <span>Loading audit logs...</span>
              </div>
            ) : logs.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--ink-secondary)]">
                No dispatch records stored for this campaign yet.
              </div>
            ) : (
              <div className="max-h-96 space-y-2 overflow-y-auto font-mono text-xs">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-[var(--ink-primary)]">
                        {log.recipient}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--ink-tertiary)]">
                        {log.subject}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${
                        log.status === 'sent'
                          ? 'border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 text-[var(--signal-emerald)]'
                          : 'border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/12 text-[var(--signal-crimson)]'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedCampaign(null)}
                className={`min-h-[36px] rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 text-xs text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
