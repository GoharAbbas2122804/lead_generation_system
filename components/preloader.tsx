"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "framer-motion";
import { cn } from "@/lib/utils";
import { GhostLogo } from "./ghost-logo";

/* ── types ───────────────────────────────────────────────────── */

export interface ProgressiveFluxPhase {
  at: number;
  label: string;
}

/* ── constants ───────────────────────────────────────────────── */

const DEFAULT_PHASES: ProgressiveFluxPhase[] = [
  { at: 0, label: "starting up" },
  { at: 20, label: "initializing engine" },
  { at: 45, label: "loading local assets" },
  { at: 70, label: "preparing dashboard" },
  { at: 90, label: "almost ready" },
  { at: 100, label: "welcome to ghost" },
];

const FLUX_FROM = "var(--flux-from, #9b87ff)";
const FLUX_TO = "var(--flux-to, #66e0b1)";
const FLUX_MID = `color-mix(in oklab, ${FLUX_FROM}, ${FLUX_TO})`;

const DEFAULT_GRADIENT = `linear-gradient(90deg, ${FLUX_FROM} 0%, ${FLUX_MID} 35%, ${FLUX_TO} 55%, ${FLUX_MID} 78%, ${FLUX_FROM} 100%)`;

const BAR_SHADOW = `0 0 18px color-mix(in oklab, ${FLUX_FROM} 55%, transparent), 0 0 32px color-mix(in oklab, ${FLUX_TO} 40%, transparent), inset 0 1.5px 0 rgba(255, 255, 255, 0.4), inset 0 -2px 3px rgba(0, 40, 120, 0.25)`;

const SHEEN_GRADIENT =
  "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.45) 50%, transparent 100%)";

const Z_TRANSITION: Transition = { duration: 0.9, ease: [0.22, 1, 0.36, 1] };
const LETTER_TRANSITION: Transition = {
  duration: 0.45,
  ease: [0.22, 1, 0.36, 1],
};

/* ── helpers ─────────────────────────────────────────────────── */

function pickLabel(value: number, sortedPhases: ProgressiveFluxPhase[]) {
  let active = sortedPhases[0]?.label ?? "";
  for (const phase of sortedPhases) {
    if (value >= phase.at) active = phase.label;
  }
  return active;
}

/* ── label component ─────────────────────────────────────────── */

interface FluxLabelProps {
  label: string;
  reduced: boolean;
  className?: string;
}

function FluxLabel({ label, reduced, className }: FluxLabelProps) {
  const base = cn(
    "absolute inset-y-0 left-0 flex items-center justify-start text-left text-2xl md:text-3xl font-semibold tracking-tight text-zinc-100",
    className
  );

  if (reduced) {
    return (
      <div aria-hidden className={base}>
        {label}
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={label}
        aria-hidden
        className={base}
        style={{ transformStyle: "preserve-3d" }}
        initial={{ opacity: 0, z: -200, scale: 0.85, filter: "blur(8px)" }}
        animate={{
          opacity: [0, 1, 1, 1],
          z: [-200, 30, -4, 0],
          scale: [0.85, 1.04, 0.99, 1],
          filter: ["blur(8px)", "blur(0px)", "blur(0px)", "blur(0px)"],
        }}
        exit={{
          opacity: 0,
          z: 150,
          scale: 1.15,
          filter: "blur(6px)",
          transition: { duration: 0.35, ease: [0.7, 0, 0.84, 0] },
        }}
        transition={Z_TRANSITION}
      >
        <span className="inline-flex">
          {label.split("").map((char, index) => (
            <motion.span
              key={`${label}-${index}`}
              className="inline-block font-display"
              initial={{ opacity: 0, y: 8, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ ...LETTER_TRANSITION, delay: 0.04 + index * 0.02 }}
            >
              {char === " " ? "\u00a0" : char}
            </motion.span>
          ))}
        </span>
      </motion.div>
    </AnimatePresence>
  );
}

/* ── preloader container ─────────────────────────────────────── */

export function Preloader({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = React.useState(true);
  const [progress, setProgress] = React.useState(0);
  const reduced = !!useReducedMotion();

  React.useEffect(() => {
    // If user already viewed preloader in this session, skip or do ultra-brief transition
    const hasSeen = typeof window !== 'undefined' && sessionStorage.getItem('ghost_preloader_seen');
    if (hasSeen) {
      setLoading(false);
      return;
    }

    let raf = 0;
    let start: number | null = null;
    const durationMs = 2000; // Snappy 2s branded intro

    const tick = (timestamp: number) => {
      if (start === null) start = timestamp;
      const elapsed = timestamp - start;
      const ratio = Math.min(1, elapsed / durationMs);

      // Premium non-linear easing curve: fast start -> plateau -> swift finish
      let easedRatio = ratio;
      if (ratio < 0.35) {
        easedRatio = ratio * 1.43; // Fast start (0% to 50%)
      } else if (ratio < 0.8) {
        const t = (ratio - 0.35) / 0.45;
        easedRatio = 0.50 + t * 0.35; // Slow plateau for loading assets (50% to 85%)
      } else {
        const t = (ratio - 0.8) / 0.2;
        easedRatio = 0.85 + t * 0.15; // Quick clean finish (85% to 100%)
      }

      const pct = Math.min(100, easedRatio * 100);
      setProgress(pct);

      if (elapsed >= durationMs) {
        // Keep 100% visible briefly before triggering layout reveal
        setTimeout(() => {
          try {
            sessionStorage.setItem('ghost_preloader_seen', 'true');
          } catch {}
          setLoading(false);
        }, 300);
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Prevent scrolling while preloader covers the viewport
  React.useEffect(() => {
    if (loading) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [loading]);

  const current = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0;
  const rounded = Math.round(current);

  const sortedPhases = React.useMemo(
    () => [...DEFAULT_PHASES].sort((a, b) => a.at - b.at),
    []
  );
  const label = React.useMemo(
    () => pickLabel(current, sortedPhases),
    [current, sortedPhases]
  );

  return (
    <>
      {/* App Content remains rendered in DOM behind overlay */}
      {children}

      <AnimatePresence>
        {loading && (
          <motion.div
            key="preloader-overlay"
            suppressHydrationWarning
            initial={{ opacity: 1 }}
            exit={{
              opacity: 0,
              y: -30,
              filter: "blur(16px)",
              transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] },
            }}
            className="fixed inset-0 z-50 flex flex-col md:flex-row items-center justify-between bg-[#060608] p-8 md:p-24 overflow-hidden"
            style={{
              backgroundImage: `
                linear-gradient(rgba(186, 215, 247, 0.04) 1px, transparent 1px),
                linear-gradient(90deg, rgba(186, 215, 247, 0.04) 1px, transparent 1px)
              `,
              backgroundSize: "80px 80px",
            }}
          >
            {/* Ambient Halos */}
            <div
              className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full blur-3xl opacity-30"
              style={{ background: "rgba(102, 58, 243, 0.15)" }}
            />
            <div
              className="pointer-events-none absolute -right-32 -bottom-32 h-96 w-96 rounded-full blur-3xl opacity-20"
              style={{ background: "rgba(102, 224, 177, 0.1)" }}
            />

            {/* Left Content Column */}
            <div className="flex flex-col items-start gap-8 w-full max-w-lg z-10 order-2 md:order-1 mt-8 md:mt-0">
              {/* Ghost Mascot centered above text */}
              <div className="w-full flex justify-start pl-2">
                <GhostLogo size={130} />
              </div>

              {/* Animated text labels */}
              <div
                className="relative h-12 w-full select-none"
                style={reduced ? undefined : { perspective: "1000px" }}
              >
                <FluxLabel label={label} reduced={reduced} />
              </div>

              {/* Loading progress bar */}
              <div
                className="relative h-[14px] w-full overflow-hidden rounded-full bg-[#111216] border border-white/5 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={rounded}
                aria-valuetext={label ? `${rounded}% – ${label}` : `${rounded}%`}
                aria-label="Loading"
              >
                <motion.div
                  className="relative h-full rounded-full"
                  style={{ background: DEFAULT_GRADIENT, boxShadow: BAR_SHADOW }}
                  initial={{ width: "0%" }}
                  animate={{ width: `${current}%` }}
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { duration: 0.1, ease: "linear" }
                  }
                >
                  {!reduced && (
                    <motion.span
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 rounded-full"
                      style={{ background: SHEEN_GRADIENT, mixBlendMode: "screen" }}
                      animate={{ x: ["-110%", "210%"] }}
                      transition={{ duration: 1.8, ease: "linear", repeat: Infinity }}
                    />
                  )}
                </motion.div>
              </div>

              {/* Small description about the ghost app */}
              <p className="text-xs font-mono text-zinc-500 tracking-wide mt-1 pl-1">
                Ghost: Turn Google Maps discovery into qualified local-business opportunities.
              </p>
            </div>

            {/* Right Content Column - Large white percentage counter */}
            <div className="flex items-center justify-end select-none z-10 order-1 md:order-2 w-full md:w-auto" suppressHydrationWarning>
              <span className="text-[10rem] sm:text-[12rem] md:text-[15rem] lg:text-[18rem] font-bold font-display text-white leading-none tracking-tighter tabular-nums opacity-90" suppressHydrationWarning>
                {rounded}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
