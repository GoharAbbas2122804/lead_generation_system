'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, ChevronDown, AlertCircle } from 'lucide-react';

export type MatrixPattern = 'radar' | 'cascade' | 'pulse' | 'orbit' | 'rain' | 'stack';

export type TaskPresetKey =
  | 'scrape'
  | 'b2b_search'
  | 'email'
  | 'ai_crm'
  | 'verify'
  | 'generic';

export type TaskStageStatus = 'pending' | 'running' | 'completed' | 'error';

export interface TaskStageConfig {
  id: string;
  label: string;
  subtitle?: string;
  pattern?: MatrixPattern;
  status?: TaskStageStatus;
  durationMs?: number;
}

export interface AgentTaskMatrixProps {
  /** Built-in task preset; ignored when custom `stages` are passed without `preset`. */
  preset?: TaskPresetKey;
  /** Optional custom stages for any task (overrides preset stages). */
  stages?: TaskStageConfig[];
  /** Zero-based index of the currently running stage. Set >= stages.length when all complete. */
  activeIndex?: number;
  /** Live subtitle injected onto the currently active stage (e.g. backend progress line). */
  activeSubtitle?: string;
  /** Overall run state. */
  state?: 'idle' | 'running' | 'completed' | 'failed' | 'cancelled';
  /** Display mode: compact single-line pill or full multi-stage vertical timeline. */
  variant?: 'inline' | 'pipeline';
  /** Visual surface tone: 'light' matches Warm Paper Editorial; 'dark' matches obsidian console cards. */
  tone?: 'light' | 'dark';
  /** Show live monospace elapsed timer pill (`16.9s`). */
  showTimer?: boolean;
  /** Start collapsible completed steps expanded when in pipeline mode. */
  defaultExpanded?: boolean;
  /** Optional override for the 3x3 matrix grid size (3 or 4). */
  gridSize?: 3 | 4;
  className?: string;
}

export const TASK_PRESETS: Record<
  TaskPresetKey,
  { label: string; defaultPattern: MatrixPattern; stages: TaskStageConfig[] }
> = {
  scrape: {
    label: 'Lead scraping',
    defaultPattern: 'radar',
    stages: [
      { id: 'connect', label: 'Sweeping', subtitle: 'Opening directory & warming route', pattern: 'radar' },
      { id: 'scan', label: 'Harvesting', subtitle: 'Extracting businesses & contacts', pattern: 'orbit' },
      { id: 'verify', label: 'Verifying', subtitle: 'Probing MX & contact records', pattern: 'rain' },
      { id: 'save', label: 'Vaulting', subtitle: 'Deduplicating & syncing to CRM', pattern: 'stack' },
    ],
  },
  b2b_search: {
    label: 'B2B index search',
    defaultPattern: 'cascade',
    stages: [
      { id: 'parse', label: 'Parsing', subtitle: 'Expanding ICP & filters', pattern: 'pulse' },
      { id: 'scan', label: 'Scanning', subtitle: 'Intersecting roaring index shards', pattern: 'cascade' },
      { id: 'filter', label: 'Auditing', subtitle: 'Checking stack & pixel gaps', pattern: 'rain' },
      { id: 'rank', label: 'Ranking', subtitle: 'Scoring matches by fit', pattern: 'stack' },
    ],
  },
  email: {
    label: 'Email automation',
    defaultPattern: 'pulse',
    stages: [
      { id: 'voice', label: 'Reading', subtitle: 'Loading brand voice & SecondBrain', pattern: 'orbit' },
      { id: 'draft', label: 'Drafting', subtitle: 'Writing Spintax opener under 80w', pattern: 'pulse' },
      { id: 'guard', label: 'Guarding', subtitle: 'Checking prompt safety & limits', pattern: 'rain' },
      { id: 'schedule', label: 'Queuing', subtitle: 'Scheduling Day 0 / 3 / 7 follow-ups', pattern: 'stack' },
    ],
  },
  ai_crm: {
    label: 'AI CRM triage',
    defaultPattern: 'orbit',
    stages: [
      { id: 'listen', label: 'Listening', subtitle: 'Ingesting reply thread safely', pattern: 'radar' },
      { id: 'classify', label: 'Classifying', subtitle: 'Scoring intent & objection cues', pattern: 'orbit' },
      { id: 'update', label: 'Updating', subtitle: 'Moving deal stage in pipeline', pattern: 'cascade' },
      { id: 'alert', label: 'Routing', subtitle: 'Pinging human only if hot', pattern: 'pulse' },
    ],
  },
  verify: {
    label: 'Inbox verification',
    defaultPattern: 'rain',
    stages: [
      { id: 'mx', label: 'Resolving', subtitle: 'Querying DNS MX exchangers', pattern: 'radar' },
      { id: 'auth', label: 'Checking', subtitle: 'Validating SPF / DKIM / DMARC', pattern: 'cascade' },
      { id: 'smtp', label: 'Probing', subtitle: 'Testing RFC-5321 mailbox reply', pattern: 'rain' },
      { id: 'score', label: 'Scoring', subtitle: 'Flagging catch-all & risky hosts', pattern: 'stack' },
    ],
  },
  generic: {
    label: 'Agent task',
    defaultPattern: 'stack',
    stages: [
      { id: 'plan', label: 'Thinking', subtitle: 'Planning execution steps', pattern: 'pulse' },
      { id: 'run', label: 'Working', subtitle: 'Running allowlisted tools', pattern: 'cascade' },
      { id: 'wrap', label: 'Finalizing', subtitle: 'Persisting audited result', pattern: 'stack' },
    ],
  },
};

const MATRIX_CSS = `
@keyframes atm-cell-glow {
  0%, 100% { opacity: 0.16; transform: scale(0.84); }
  45% { opacity: 1; transform: scale(1.06); }
}
@keyframes atm-cell-step {
  0%, 100% { opacity: 0.14; transform: scale(0.85); }
  50% { opacity: 1; transform: scale(1); }
}
@keyframes atm-text-shimmer {
  0% { background-position: 180% 50%; }
  100% { background-position: -80% 50%; }
}
.atm-dot-active {
  animation: atm-cell-glow var(--atm-dur, 1.35s) cubic-bezier(0.22, 1, 0.36, 1) var(--atm-delay, 0s) infinite;
}
.atm-dot-stack {
  animation: atm-cell-step var(--atm-dur, 1.5s) ease-in-out var(--atm-delay, 0s) infinite;
}
.atm-shimmer-light {
  background-image: linear-gradient(90deg, #171717 0%, #171717 32%, #ff7a2f 50%, #171717 68%, #171717 100%);
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: atm-text-shimmer 2.1s linear infinite;
}
.atm-shimmer-dark {
  background-image: linear-gradient(90deg, #a1a1aa 0%, #a1a1aa 32%, #ffffff 50%, #a1a1aa 68%, #a1a1aa 100%);
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: atm-text-shimmer 2.1s linear infinite;
}
@media (prefers-reduced-motion: reduce) {
  .atm-dot-active, .atm-dot-stack, .atm-shimmer-light, .atm-shimmer-dark {
    animation: none !important;
  }
  .atm-shimmer-light { color: #171717; background-image: none; }
  .atm-shimmer-dark { color: #fafafa; background-image: none; }
}
`;

function cellDelaySeconds(
  pattern: MatrixPattern,
  row: number,
  col: number,
  size: number
): number {
  const max = size - 1;
  const center = max / 2;
  switch (pattern) {
    case 'radar': {
      const angle = Math.atan2(row - center, col - center);
      return ((angle + Math.PI) / (2 * Math.PI)) * 1.15;
    }
    case 'cascade':
      return (row + col) * 0.14;
    case 'pulse': {
      const dist = Math.hypot(row - center, col - center);
      return dist * 0.2;
    }
    case 'orbit': {
      const perimeterOrder =
        size === 3
          ? [0, 1, 2, 5, 8, 7, 6, 3]
          : [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4];
      const idx = row * size + col;
      const pos = perimeterOrder.indexOf(idx);
      return pos >= 0 ? pos * 0.11 : 0.45;
    }
    case 'rain':
      return row * 0.16 + ((col * 37) % 10) * 0.055;
    case 'stack':
    default:
      return (max - row) * 0.22 + col * 0.09;
  }
}

export function MatrixBadge({
  pattern = 'radar',
  status = 'running',
  tone = 'light',
  gridSize = 3,
}: {
  pattern?: MatrixPattern;
  status?: TaskStageStatus;
  tone?: 'light' | 'dark';
  gridSize?: 3 | 4;
}) {
  const cells = useMemo(
    () =>
      Array.from({ length: gridSize * gridSize }, (_, i) => {
        const row = Math.floor(i / gridSize);
        const col = i % gridSize;
        return { i, row, col, delay: cellDelaySeconds(pattern, row, col, gridSize) };
      }),
    [pattern, gridSize]
  );

  const shellClass =
    tone === 'dark'
      ? 'bg-[#202226] border-white/10'
      : 'bg-[var(--surface-obsidian)] border-[var(--surface-hairline)]';

  const dotBase =
    status === 'completed'
      ? tone === 'dark'
        ? 'bg-emerald-400'
        : 'bg-emerald-600'
      : status === 'error'
        ? 'bg-[var(--signal-crimson)]'
        : status === 'running'
          ? tone === 'dark'
            ? 'bg-white'
            : 'bg-[var(--signal-emerald)]'
          : tone === 'dark'
            ? 'bg-zinc-600'
            : 'bg-[var(--ink-primary)]/20';

  const dotSize = gridSize === 4 ? 'h-[3px] w-[3px]' : 'h-[4px] w-[4px]';
  const animClass =
    status === 'running'
      ? pattern === 'stack'
        ? 'atm-dot-stack'
        : 'atm-dot-active'
      : '';

  return (
    <span
      aria-hidden="true"
      className={`inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border ${shellClass}`}
    >
      <span
        className="grid gap-[2.5px]"
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {cells.map((cell) => (
          <span
            key={cell.i}
            className={`${dotSize} rounded-[1.2px] transition-colors ${dotBase} ${animClass} ${
              status === 'completed' ? 'opacity-90' : status === 'pending' ? 'opacity-45' : ''
            }`}
            style={
              status === 'running'
                ? ({
                    '--atm-delay': `${cell.delay.toFixed(2)}s`,
                    '--atm-dur': pattern === 'stack' ? '1.5s' : '1.25s',
                  } as CSSProperties)
                : undefined
            }
          />
        ))}
      </span>
    </span>
  );
}

function formatSeconds(ms: number): string {
  const sec = Math.max(0, ms) / 1000;
  return `${sec.toFixed(1)}s`;
}

export function AgentTaskMatrix({
  preset = 'generic',
  stages,
  activeIndex = 0,
  activeSubtitle,
  state = 'running',
  variant = 'pipeline',
  tone = 'light',
  showTimer = true,
  defaultExpanded = true,
  gridSize = 3,
  className = '',
}: AgentTaskMatrixProps) {
  const basePreset = TASK_PRESETS[preset] ?? TASK_PRESETS.generic;
  const resolvedStages = useMemo(() => {
    const list = stages && stages.length > 0 ? stages : basePreset.stages;
    return list.map((s, idx) => {
      let computedStatus: TaskStageStatus = s.status ?? 'pending';
      if (!s.status) {
        if (state === 'completed') computedStatus = 'completed';
        else if (state === 'failed' && idx === Math.min(activeIndex, list.length - 1))
          computedStatus = 'error';
        else if (idx < activeIndex) computedStatus = 'completed';
        else if (idx === activeIndex && (state === 'running' || state === 'idle'))
          computedStatus = state === 'running' ? 'running' : 'pending';
        else computedStatus = 'pending';
      }
      return {
        ...s,
        pattern: s.pattern ?? basePreset.defaultPattern,
        status: computedStatus,
        subtitle:
          computedStatus === 'running' && activeSubtitle ? activeSubtitle : s.subtitle,
      };
    });
  }, [stages, basePreset, activeIndex, state, activeSubtitle]);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef<number>(0);
  const stageStartsRef = useRef<Record<number, number>>({});
  const stageDurationsRef = useRef<Record<number, number>>({});

  useEffect(() => {
    if (state !== 'running') return;
    const now = Date.now();
    if (!startRef.current) startRef.current = now;
    if (stageStartsRef.current[activeIndex] === undefined) {
      stageStartsRef.current[activeIndex] = now;
    }
    for (let i = 0; i < activeIndex; i++) {
      if (stageDurationsRef.current[i] === undefined && stageStartsRef.current[i] !== undefined) {
        stageDurationsRef.current[i] = now - stageStartsRef.current[i];
      }
    }
  }, [activeIndex, state]);

  useEffect(() => {
    if (state !== 'running') return;
    if (!startRef.current) startRef.current = Date.now();
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [state]);

  const activeStage =
    resolvedStages.find((s) => s.status === 'running') ??
    resolvedStages.find((s) => s.status === 'error') ??
    resolvedStages[resolvedStages.length - 1];

  const isDark = tone === 'dark';
  const timerPillClass = isDark
    ? 'bg-[#202226] text-zinc-300 border-white/10'
    : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]';

  if (variant === 'inline') {
    const running = activeStage.status === 'running';
    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex max-w-full items-center gap-3 rounded-2xl border px-3 py-2 ${
          isDark
            ? 'border-white/10 bg-[#141518] text-zinc-100'
            : 'border-[var(--surface-hairline)] bg-[var(--surface-carbon)] text-[var(--ink-primary)]'
        } ${className}`}
      >
        <style>{MATRIX_CSS}</style>
        <MatrixBadge
          pattern={activeStage.pattern}
          status={activeStage.status}
          tone={tone}
          gridSize={gridSize}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`truncate text-[13px] font-medium ${
                running ? (isDark ? 'atm-shimmer-dark' : 'atm-shimmer-light') : ''
              }`}
            >
              {activeStage.label}
            </span>
            {showTimer && (
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10.5px] tabular-nums ${timerPillClass}`}
              >
                {formatSeconds(activeStage.durationMs ?? elapsedMs)}
              </span>
            )}
          </div>
          {activeStage.subtitle && (
            <p
              className={`truncate text-[11.5px] ${
                isDark ? 'text-zinc-400' : 'text-[var(--ink-secondary)]'
              }`}
            >
              {activeStage.subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full rounded-2xl border p-4 ${
        isDark
          ? 'border-white/10 bg-[#141518] text-zinc-100'
          : 'border-[var(--surface-hairline)] bg-[var(--surface-void)] text-[var(--ink-primary)]'
      } ${className}`}
    >
      <style>{MATRIX_CSS}</style>

      {/* Header bar with task label, live timer, and collapse toggle */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-2 text-left text-[11px] font-mono uppercase tracking-[0.06em] opacity-80 hover:opacity-100"
        >
          <span>{stages ? 'Workflow' : basePreset.label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              expanded ? 'rotate-0' : '-rotate-90'
            }`}
          />
        </button>

        {showTimer && (
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] tabular-nums ${timerPillClass}`}
          >
            {formatSeconds(elapsedMs)}
          </span>
        )}
      </div>

      {/* Multi-stage vertical dot-matrix pipeline */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ${
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <ol className="min-h-0 list-none space-y-2.5 overflow-hidden p-0">
          {resolvedStages.map((stage, idx) => {
            const isRunning = stage.status === 'running';
            const isDone = stage.status === 'completed';
            const isError = stage.status === 'error';
            const stageMs =
              stage.durationMs ??
              stageDurationsRef.current[idx] ??
              (isRunning && stageStartsRef.current[idx] !== undefined
                ? Date.now() - stageStartsRef.current[idx]
                : undefined);

            return (
              <li key={stage.id} className="relative flex items-center gap-3">
                {/* Connecting vertical rail */}
                {idx < resolvedStages.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[15.5px] top-8 h-[calc(100%-6px)] w-px transition-colors ${
                      isDone
                        ? isDark
                          ? 'bg-emerald-400/50'
                          : 'bg-emerald-600/35'
                        : isDark
                          ? 'bg-white/10'
                          : 'bg-[var(--surface-hairline)]'
                    }`}
                  />
                )}

                <MatrixBadge
                  pattern={stage.pattern}
                  status={stage.status}
                  tone={tone}
                  gridSize={gridSize}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`truncate text-[13px] font-medium ${
                        isRunning
                          ? isDark
                            ? 'atm-shimmer-dark'
                            : 'atm-shimmer-light'
                          : isDone
                            ? isDark
                              ? 'text-zinc-200'
                              : 'text-[var(--ink-primary)]'
                            : isError
                              ? 'text-[var(--signal-crimson)]'
                              : isDark
                                ? 'text-zinc-500'
                                : 'text-[var(--ink-tertiary)]'
                      }`}
                    >
                      {stage.label}
                    </span>

                    {isDone && (
                      <Check
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isDark ? 'text-emerald-400' : 'text-emerald-600'
                        }`}
                        strokeWidth={2.2}
                      />
                    )}
                    {isError && (
                      <AlertCircle
                        className="h-3.5 w-3.5 shrink-0 text-[var(--signal-crimson)]"
                        strokeWidth={2}
                      />
                    )}

                    {showTimer && (stageMs !== undefined || isRunning) && (
                      <span
                        className={`ml-auto shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10.5px] tabular-nums ${timerPillClass}`}
                      >
                        {formatSeconds(stageMs ?? elapsedMs)}
                      </span>
                    )}
                  </div>

                  {stage.subtitle && (isRunning || isError || !isDone) && (
                    <p
                      className={`mt-0.5 truncate text-[12px] ${
                        isDark ? 'text-zinc-400' : 'text-[var(--ink-secondary)]'
                      } ${!isRunning && !isError ? 'opacity-70' : ''}`}
                    >
                      {stage.subtitle}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export default AgentTaskMatrix;
