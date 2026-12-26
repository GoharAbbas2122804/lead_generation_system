'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Gauge, ShieldAlert, Workflow } from 'lucide-react';

interface OrbitItem {
  id: string;
  name: string;
  stat: string;
  summary: string;
  icon: typeof Gauge;
  x: number;
  y: number;
}

const ITEMS: OrbitItem[] = [
  {
    id: 'search',
    name: 'ghost-search',
    stat: 'Rust bitmap',
    summary: 'Embedded Rust engine indexing GlobalLead for sub-50ms faceted B2B queries.',
    icon: Gauge,
    x: 160,
    y: 36,
  },
  {
    id: 'sentry',
    name: 'ghost-sentry',
    stat: '<8 MB RAM',
    summary: 'Tokio MPSC observer scanning scraper logs for 429, CAPTCHA, and OOM hazards.',
    icon: ShieldAlert,
    x: 274,
    y: 222,
  },
  {
    id: 'queue',
    name: 'Fair Queue',
    stat: 'BullMQ + DLQ',
    summary: 'Per-tenant round-robin scheduler with exponential backoff retries and dead-letter queue.',
    icon: Workflow,
    x: 46,
    y: 222,
  },
];

export function RustTelemetryOrbit() {
  const [selected, setSelected] = useState<string>('search');
  const reduced = useReducedMotion();
  const active = ITEMS.find((i) => i.id === selected) ?? ITEMS[0];

  return (
    <div className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 md:grid-cols-[320px_minmax(0,1fr)]">
      <div className="mx-auto w-full max-w-[320px]">
        <svg viewBox="0 0 320 290" className="h-auto w-full" role="img" aria-label="Rust engines and fair-share queue orbital diagram">
          {/* Outer orbit */}
          <motion.circle
            cx="160"
            cy="160"
            r="112"
            fill="none"
            stroke="var(--surface-hairline)"
            strokeWidth={1.5}
            strokeDasharray="6 8"
            style={{ originX: '160px', originY: '160px' }}
            animate={reduced ? undefined : { rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          />
          {/* Inner ring */}
          <circle
            cx="160"
            cy="160"
            r="56"
            fill="var(--surface-obsidian)"
            stroke="var(--surface-hairline)"
            strokeWidth={1.2}
          />
          <text
            x="160"
            y="156"
            textAnchor="middle"
            className="fill-[var(--ink-primary)] font-mono text-[11px]"
          >
            Core
          </text>
          <text
            x="160"
            y="172"
            textAnchor="middle"
            className="fill-[var(--signal-emerald)] font-mono text-[10px]"
          >
            systems
          </text>

          {/* Spokes */}
          {ITEMS.map((item) => {
            const activeSpoke = selected === item.id;
            return (
              <line
                key={`line-${item.id}`}
                x1="160"
                y1="160"
                x2={item.x}
                y2={item.y}
                stroke={activeSpoke ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                strokeWidth={activeSpoke ? 2 : 1}
              />
            );
          })}

          {/* Orbit nodes */}
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const isSelected = selected === item.id;
            return (
              <g
                key={item.id}
                transform={`translate(${item.x - 24}, ${item.y - 24})`}
                className="cursor-pointer focus:outline-none"
                role="button"
                tabIndex={0}
                aria-label={`${item.name}: ${item.summary}`}
                onClick={() => setSelected(item.id)}
                onMouseEnter={() => setSelected(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelected(item.id);
                  }
                }}
              >
                <circle
                  cx={24}
                  cy={24}
                  r={24}
                  fill={isSelected ? 'var(--surface-obsidian)' : 'var(--surface-void)'}
                  stroke={isSelected ? 'var(--signal-emerald)' : 'var(--surface-hairline)'}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <foreignObject x={12} y={12} width={24} height={24}>
                  <div
                    className="flex h-full w-full items-center justify-center"
                    style={{
                      color: isSelected ? 'var(--signal-emerald)' : 'var(--ink-secondary)',
                    }}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="min-w-0 space-y-4">
        <div>
          <h3 className="font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            Systems backbone
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Select a module to inspect how Ghost stays fast and fair under load.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {ITEMS.map((item) => {
            const isSelected = selected === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                className={`rounded-full border px-3.5 py-1.5 font-mono text-xs transition-colors ${
                  isSelected
                    ? 'border-[var(--signal-emerald)] bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)]'
                    : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>

        <motion.div
          key={active.id}
          initial={reduced ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm text-[var(--ink-primary)]">{active.name}</span>
            <span className="font-mono text-xs text-[var(--signal-emerald)]">{active.stat}</span>
          </div>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">{active.summary}</p>
        </motion.div>
      </div>
    </div>
  );
}
