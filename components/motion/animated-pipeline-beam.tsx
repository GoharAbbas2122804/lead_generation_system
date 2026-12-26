'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Database,
  Globe,
  Brain,
  Cpu,
  ShieldCheck,
  Mail,
  Kanban,
} from 'lucide-react';

interface PipelineNode {
  id: string;
  label: string;
  detail: string;
  column: 'in' | 'core' | 'out';
  x: number;
  y: number;
  icon: typeof Globe;
}

const NODES: PipelineNode[] = [
  { id: 'scrapers', label: '12 Scrapers', detail: 'Google Maps CDP, Yelp, LinkedIn, Apollo & more via fair-share queue.', column: 'in', x: 110, y: 70, icon: Globe },
  { id: 'pool', label: 'B2B Pool', detail: 'Deduplicated GlobalLead index accelerated by Rust ghost-search.', column: 'in', x: 110, y: 170, icon: Database },
  { id: 'brain', label: 'SecondBrain', detail: 'Your services, tone & proof wrapped against prompt injection.', column: 'in', x: 110, y: 270, icon: Brain },
  { id: 'core', label: 'Ghost Core', detail: 'Checks budget wallet, prompt shield & kill switch before every run.', column: 'core', x: 420, y: 170, icon: Cpu },
  { id: 'smtp', label: 'SMTP Proof', detail: 'Live MX, SPF, DKIM, DMARC & RFC-5321 verification probes.', column: 'out', x: 730, y: 70, icon: ShieldCheck },
  { id: 'outreach', label: 'Multi-Inbox', detail: 'Spintax rotation, Resend/Gmail dispatch & bounce auto-pause.', column: 'out', x: 730, y: 170, icon: Mail },
  { id: 'crm', label: 'Kanban CRM', detail: 'Pipeline stages, reply triage & project tracking in Supabase.', column: 'out', x: 730, y: 270, icon: Kanban },
];

const EDGES = [
  { id: 'e1', from: 'scrapers', to: 'core', d: 'M 192 70 C 260 70, 260 170, 332 170' },
  { id: 'e2', from: 'pool', to: 'core', d: 'M 192 170 L 332 170' },
  { id: 'e3', from: 'brain', to: 'core', d: 'M 192 270 C 260 270, 260 170, 332 170' },
  { id: 'e4', from: 'core', to: 'smtp', d: 'M 508 170 C 576 170, 576 70, 648 70' },
  { id: 'e5', from: 'core', to: 'outreach', d: 'M 508 170 L 648 170' },
  { id: 'e6', from: 'core', to: 'crm', d: 'M 508 170 C 576 170, 576 270, 648 270' },
];

export function AnimatedPipelineBeam() {
  const [activeId, setActiveId] = useState<string>('core');
  const reduced = useReducedMotion();
  const activeNode = NODES.find((n) => n.id === activeId) ?? NODES[3];

  const isEdgeActive = (from: string, to: string) =>
    activeId === 'core' || activeId === from || activeId === to;

  return (
    <div className="rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
        <div>
          <h3 className="font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--ink-primary)]">
            How every lead moves through Ghost
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Hover or click any stage to trace its live path.
          </p>
        </div>
        <span className="font-mono text-xs text-[var(--ink-tertiary)]">
          interactive architecture
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 840 340"
          className="h-auto w-full min-w-[680px]"
          role="img"
          aria-label="Interactive Ghost Lead Hunter architecture beam diagram"
        >
          {/* Base paths */}
          {EDGES.map((edge, idx) => {
            const active = isEdgeActive(edge.from, edge.to);
            return (
              <g key={edge.id}>
                <path
                  d={edge.d}
                  fill="none"
                  stroke="var(--surface-hairline)"
                  strokeWidth={2}
                />
                {active && (
                  <path
                    d={edge.d}
                    fill="none"
                    stroke="var(--signal-emerald)"
                    strokeOpacity={0.35}
                    strokeWidth={2}
                  />
                )}
                {!reduced && active && (
                  <motion.path
                    d={edge.d}
                    fill="none"
                    stroke="var(--signal-emerald)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeDasharray="24 220"
                    initial={{ strokeDashoffset: 244 }}
                    animate={{ strokeDashoffset: 0 }}
                    transition={{
                      duration: 2.1,
                      repeat: Infinity,
                      ease: 'linear',
                      delay: idx * 0.22,
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {NODES.map((node) => {
            const Icon = node.icon;
            const isCore = node.column === 'core';
            const w = isCore ? 176 : 164;
            const h = isCore ? 78 : 58;
            const x = node.x - w / 2;
            const y = node.y - h / 2;
            const selected = activeId === node.id;

            return (
              <g
                key={node.id}
                transform={`translate(${x}, ${y})`}
                className="cursor-pointer focus:outline-none"
                role="button"
                tabIndex={0}
                aria-label={`${node.label}: ${node.detail}`}
                onMouseEnter={() => setActiveId(node.id)}
                onFocus={() => setActiveId(node.id)}
                onClick={() => setActiveId(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveId(node.id);
                  }
                }}
              >
                <rect
                  width={w}
                  height={h}
                  rx={isCore ? 20 : 14}
                  fill={selected ? 'var(--surface-obsidian)' : 'var(--surface-void)'}
                  stroke={
                    selected
                      ? 'var(--signal-emerald)'
                      : 'var(--surface-hairline)'
                  }
                  strokeWidth={selected ? 1.8 : 1}
                />
                <foreignObject x={12} y={isCore ? 20 : 12} width={w - 24} height={h - 20}>
                  <div className="flex h-full items-center gap-2.5 text-left">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-carbon)]"
                      style={{
                        color: selected
                          ? 'var(--signal-emerald)'
                          : 'var(--ink-secondary)',
                      }}
                    >
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[var(--ink-primary)]">
                        {node.label}
                      </div>
                      {isCore && (
                        <div className="truncate font-mono text-[10px] text-[var(--ink-tertiary)]">
                          budget · guard · switch
                        </div>
                      )}
                    </div>
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>

      <motion.div
        key={activeNode.id}
        initial={reduced ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 py-3"
      >
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-[var(--signal-emerald)]">
            {activeNode.label}
          </span>
          <span className="text-sm text-[var(--ink-secondary)]">
            {activeNode.detail}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
