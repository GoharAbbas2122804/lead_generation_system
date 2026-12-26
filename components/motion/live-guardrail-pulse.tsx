'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ShieldAlert, Wallet, LockKeyhole, RotateCcw } from 'lucide-react';

export function LiveGuardrailPulse() {
  const [simulatedBounce, setSimulatedBounce] = useState(false);
  const reduced = useReducedMotion();

  const gates = [
    {
      id: 'wallet',
      title: 'Wallet budget gate',
      desc: 'Checks remaining credits before every LLM call or scrape job.',
      icon: Wallet,
      tripped: false,
      stateLabel: 'Enforced',
    },
    {
      id: 'prompt',
      title: 'Prompt-injection shield',
      desc: 'Wraps scraped text as untrusted data before AI drafting.',
      icon: LockKeyhole,
      tripped: false,
      stateLabel: 'Sanitizing',
    },
    {
      id: 'killswitch',
      title: 'Bounce kill switch',
      desc: simulatedBounce
        ? 'Bounce rate crossed 20% — outbound paused for this tenant.'
        : 'Auto-pauses a tenant when bounce rate hits 20% over 10+ sends.',
      icon: ShieldAlert,
      tripped: simulatedBounce,
      stateLabel: simulatedBounce ? 'Paused' : 'Armed',
    },
  ];

  return (
    <div className="rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div>
          <h3 className="font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            Built-in safety gates
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Test the bounce-rate circuit breaker right here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSimulatedBounce((prev) => !prev)}
          className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
            simulatedBounce
              ? 'border-[var(--signal-emerald)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)]'
              : 'border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] hover:border-[var(--signal-crimson)]/60'
          }`}
        >
          {simulatedBounce ? (
            <>
              <RotateCcw size={13} aria-hidden="true" />
              Reset simulation
            </>
          ) : (
            'Simulate 20% bounce spike'
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {gates.map((gate) => {
          const Icon = gate.icon;
          const accent = gate.tripped ? 'var(--signal-crimson)' : 'var(--signal-emerald)';
          return (
            <motion.div
              key={gate.id}
              layout={!reduced}
              className="rounded-2xl border bg-[var(--surface-obsidian)] p-4 transition-colors"
              style={{
                borderColor: gate.tripped
                  ? 'var(--signal-crimson)'
                  : 'var(--surface-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-carbon)]"
                  style={{ color: accent }}
                >
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span className="font-mono text-xs" style={{ color: accent }}>
                  {gate.stateLabel}
                </span>
              </div>

              <svg viewBox="0 0 220 28" className="my-3 h-7 w-full" aria-hidden="true">
                <line
                  x1="0"
                  y1="14"
                  x2="220"
                  y2="14"
                  stroke="var(--surface-hairline)"
                  strokeWidth={1.5}
                />
                <motion.path
                  d={
                    gate.tripped
                      ? 'M 0 14 L 70 14 L 84 4 L 96 24 L 110 8 L 122 14 L 220 14'
                      : 'M 0 14 L 80 14 L 92 7 L 104 21 L 116 14 L 220 14'
                  }
                  fill="none"
                  stroke={accent}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={reduced ? false : { pathLength: 0.25, pathOffset: 0 }}
                  animate={reduced ? undefined : { pathLength: 0.45, pathOffset: [0, 0.55] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                />
              </svg>

              <div className="text-sm font-medium text-[var(--ink-primary)]">{gate.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {gate.desc}
              </p>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
