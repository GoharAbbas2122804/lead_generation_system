'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  ArrowDownToLine,
  Check,
  Copy,
  Loader2,
  Pause,
  Play,
  ServerCrash,
  Terminal,
} from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export interface LiveTelemetryPanelProps {
  jobLogs: string[];
  jobStatus: string;
  isRunning: boolean;
  progress: number;
  sourceLabel: string;
  backendOnline: boolean;
  onRetryHealth?: () => void;
  externalBackendLogs?: string[];
  disableInternalPolling?: boolean;
  externalLastSyncedAt?: string | null;
  pollingPaused?: boolean;
  onTogglePollingPaused?: () => void;
}

export function LiveTelemetryPanel({
  jobLogs,
  jobStatus,
  isRunning,
  progress,
  sourceLabel,
  backendOnline,
  onRetryHealth,
  externalBackendLogs,
  disableInternalPolling = false,
  externalLastSyncedAt = null,
  pollingPaused: controlledPaused,
  onTogglePollingPaused,
}: LiveTelemetryPanelProps) {
  const shouldReduceMotion = useReducedMotion();
  const [internalBackendLogs, setInternalBackendLogs] = useState<string[]>([]);
  const [internalPaused, setInternalPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const [internalLastSyncedAt, setInternalLastSyncedAt] = useState<string | null>(null);
  const streamRef = useRef<HTMLDivElement>(null);

  const isPollingPaused = controlledPaused ?? internalPaused;
  const backendLogs = externalBackendLogs ?? internalBackendLogs;
  const lastSyncedAt = externalLastSyncedAt ?? internalLastSyncedAt;

  const pollBackendLogs = useCallback(async () => {
    try {
      const response = await fetch('/api/backend-logs', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json()) as { logs?: string[] };
      if (Array.isArray(data.logs)) {
        setInternalBackendLogs(data.logs);
        setInternalLastSyncedAt(new Date().toLocaleTimeString());
      }
    } catch {
      // Backend offline; keep existing logs without throwing
    }
  }, []);

  useEffect(() => {
    if (disableInternalPolling || isPollingPaused) return;
    const initialTimer = window.setTimeout(() => {
      void pollBackendLogs();
    }, 0);
    const interval = window.setInterval(
      () => void pollBackendLogs(),
      isRunning ? 2000 : 8000
    );
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [disableInternalPolling, isPollingPaused, isRunning, pollBackendLogs]);

  const combinedLogs = useMemo(() => {
    if (backendLogs.length === 0) return jobLogs;
    if (jobLogs.length === 0) return backendLogs;
    const seen = new Set(backendLogs);
    const extraJobLogs = jobLogs.filter((line) => !seen.has(line));
    return [...backendLogs, ...extraJobLogs];
  }, [backendLogs, jobLogs]);

  useEffect(() => {
    if (!autoScroll || !streamRef.current) return;
    streamRef.current.scrollTop = streamRef.current.scrollHeight;
  }, [autoScroll, combinedLogs]);

  const handleCopyLogs = async () => {
    if (combinedLogs.length === 0) return;
    try {
      await navigator.clipboard.writeText(combinedLogs.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard write denied
    }
  };

  const clampedProgress = Math.max(0, Math.min(100, progress));

  return (
    <div className="rounded-[20px] bg-[var(--surface-void)] border border-[var(--surface-hairline)] overflow-hidden font-mono text-xs">
      {/* Telemetry Header + Controls */}
      <div className="px-4 sm:px-5 py-3 bg-[var(--surface-carbon)] border-b border-[var(--surface-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Terminal size={14} className="text-[var(--signal-emerald)] shrink-0" />
          <span className="font-semibold text-[var(--ink-primary)]">
            ghost.engine live-telemetry
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] border ${
              isRunning
                ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/35'
                : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]'
            }`}
          >
            {jobStatus}
          </span>
          {lastSyncedAt && !isPollingPaused && backendOnline && (
            <span className="text-[11px] text-[var(--ink-tertiary)]">
              Synced {lastSyncedAt}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            aria-pressed={isPollingPaused}
            onClick={() => {
              if (onTogglePollingPaused) {
                onTogglePollingPaused();
              } else {
                setInternalPaused((prev) => !prev);
              }
            }}
            className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer ${FOCUS_RING} ${
              isPollingPaused
                ? 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/35'
                : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {isPollingPaused ? <Play size={11} /> : <Pause size={11} />}
            <span>{isPollingPaused ? 'Resume Poll' : 'Pause Poll'}</span>
          </button>

          <button
            type="button"
            aria-pressed={autoScroll}
            onClick={() => setAutoScroll((prev) => !prev)}
            className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer ${FOCUS_RING} ${
              autoScroll
                ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/35'
                : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <ArrowDownToLine size={11} />
            <span>Auto-scroll</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyLogs()}
            disabled={combinedLogs.length === 0}
            className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)] hover:text-[var(--ink-primary)] ${FOCUS_RING}`}
          >
            {copied ? (
              <>
                <Check size={11} className="text-[var(--signal-emerald)]" />
                <span className="text-[var(--signal-emerald)]">Copied</span>
              </>
            ) : (
              <>
                <Copy size={11} />
                <span>Copy Logs</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[var(--surface-obsidian)] h-1">
        <div
          className={`h-full bg-[var(--signal-emerald)] ${
            shouldReduceMotion ? '' : 'transition-[width] duration-300'
          }`}
          style={{ width: `${clampedProgress}%` }}
        />
      </div>

      {/* Explicit Offline Notice (No Endless Spinner) */}
      {!backendOnline && (
        <div
          role="status"
          className="px-4 py-3 bg-[var(--surface-carbon)] border-b border-[var(--surface-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
        >
          <div className="flex items-start gap-2 text-[var(--signal-amber)]">
            <ServerCrash size={14} className="shrink-0 mt-0.5" />
            <span className="text-[var(--ink-secondary)]">
              <strong className="text-[var(--ink-primary)]">scraper_backend offline (port 4000):</strong>{' '}
              Run{' '}
              <code className="px-1.5 py-0.5 rounded bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--signal-emerald)]">
                bun run index.ts
              </code>{' '}
              in{' '}
              <code className="px-1.5 py-0.5 rounded bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)]">
                scraper_backend
              </code>{' '}
              to stream live Obscura logs.
            </span>
          </div>
          {onRetryHealth && (
            <button
              type="button"
              onClick={onRetryHealth}
              className={`px-2.5 py-1 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--ink-secondary)] transition-colors shrink-0 cursor-pointer ${FOCUS_RING}`}
            >
              Reconnect
            </button>
          )}
        </div>
      )}

      {/* Console Stream */}
      <div
        ref={streamRef}
        aria-live="polite"
        className="p-4 max-h-60 overflow-y-auto space-y-1.5 text-[11px] text-[var(--ink-primary)] font-mono"
      >
        {combinedLogs.length > 0 ? (
          combinedLogs.map((log, i) => (
            <div key={`${i}-${log.slice(0, 24)}`} className="leading-relaxed break-words">
              <span className="text-[var(--ink-tertiary)] mr-2 select-none">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>{log}</span>
            </div>
          ))
        ) : (
          <div className="text-[var(--ink-tertiary)] py-6 text-center">
            {backendOnline
              ? 'Engine on standby. Launch a scrape to stream live extraction telemetry.'
              : 'No cached job logs yet. Start scraper_backend or query cached leads.'}
          </div>
        )}

        {isRunning && (
          <div className="flex items-center gap-2 text-[var(--signal-emerald)] pt-2">
            <Loader2
              size={13}
              className={shouldReduceMotion ? '' : 'animate-spin'}
            />
            <span>Headless crawler querying {sourceLabel}...</span>
          </div>
        )}
      </div>
    </div>
  );
}
