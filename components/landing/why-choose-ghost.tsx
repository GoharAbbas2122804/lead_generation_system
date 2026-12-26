"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ShieldCheck,
  Zap,
  Bot,
  Database,
  Send,
  Activity,
  ScanSearch,
  BrainCircuit,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  Globe2,
  Sparkles,
} from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// ─────────────────────────────────────────────────────────────
// Interactive WebGL/Canvas Wave Shader Component
// (Pure inline, zero external missing dependency, 60fps interactive)
// ─────────────────────────────────────────────────────────────
interface WaveTerrainCanvasProps {
  className?: string;
}

export function WaveTerrainCanvas({ className = "" }: WaveTerrainCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    let time = 0;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        mouseRef.current.targetX = (e.clientX - rect.left) / rect.width;
        mouseRef.current.targetY = (e.clientY - rect.top) / rect.height;
      }
    };

    const container = canvas.parentElement;
    if (!prefersReducedMotion) {
      container?.addEventListener("pointermove", handlePointerMove);
    }

    const renderFrame = () => {
      if (!prefersReducedMotion) {
        time += 0.018;
      }

      // Smooth mouse easing
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.06;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      // Deep dark gradient backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, "#08090b");
      bgGrad.addColorStop(0.5, "#0d0f14");
      bgGrad.addColorStop(1, "#040507");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const mx = (mouseRef.current.x - 0.5) * 2;
      const my = (mouseRef.current.y - 0.5) * 2;

      // Render 3D topological harmonic waves
      const lines = 18;
      const step = height / (lines + 4);

      for (let i = 0; i < lines; i++) {
        const depth = (i + 1) / lines;
        const yBase = height * 0.32 + i * step * 0.85;

        ctx.beginPath();
        const pts = 48;
        const dx = width / pts;

        for (let j = 0; j <= pts; j++) {
          const x = j * dx;
          const nx = x / width;

          // Sinusoidal harmonics with cursor deflection
          const distToMouse = Math.hypot(nx - mouseRef.current.x, (yBase / height) - mouseRef.current.y);
          const mouseDisplace = Math.exp(-distToMouse * 5) * 26 * my;

          const wave1 = Math.sin(nx * 5.2 + time * 1.4 + depth * 3) * (14 * depth);
          const wave2 = Math.cos(nx * 11.4 - time * 2.1 + depth * 2) * (8 * depth);
          const wave3 = Math.sin((nx + mx * 0.3) * 3 + time * 0.7) * (20 * depth);

          const y = yBase + wave1 + wave2 + wave3 + mouseDisplace;

          if (j === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        // Color gradient for the wave line: Emerald highlight
        const alpha = 0.12 + depth * 0.55;
        const isCrest = i === lines - 3 || i === lines - 1;

        if (isCrest) {
          ctx.strokeStyle = `rgba(52, 211, 153, ${alpha * 1.3})`;
          ctx.lineWidth = 1.8;
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 10;
        } else {
          ctx.strokeStyle = `rgba(243, 244, 246, ${alpha * 0.28})`;
          ctx.lineWidth = 1.1;
          ctx.shadowBlur = 0;
        }

        ctx.stroke();
      }

      // Atmospheric radial glow centered around cursor
      const glowGrad = ctx.createRadialGradient(
        mouseRef.current.x * width,
        mouseRef.current.y * height,
        0,
        mouseRef.current.x * width,
        mouseRef.current.y * height,
        width * 0.55
      );
      glowGrad.addColorStop(0, "rgba(52, 211, 153, 0.18)");
      glowGrad.addColorStop(0.5, "rgba(52, 211, 153, 0.05)");
      glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    const handleResizeRedraw = () => {
      resize();
      if (prefersReducedMotion) {
        renderFrame();
      }
    };
    window.removeEventListener("resize", resize);
    window.addEventListener("resize", handleResizeRedraw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResizeRedraw);
      container?.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  return <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full ${className}`} />;
}

// ─────────────────────────────────────────────────────────────
// Interactive Spotlight Card with GSAP 3D Hover & Cursor Glow
// ─────────────────────────────────────────────────────────────
interface BentoCardProps {
  children: React.ReactNode;
  className?: string;
  span?: string;
  glowColor?: string;
}

export function BentoCard({
  children,
  className = "",
  span = "lg:col-span-1",
  glowColor = "rgba(52, 211, 153, 0.15)",
}: BentoCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, opacity: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setCoords({ x, y, opacity: 1 });

    // Subtle 3D tilt calculation
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const tiltX = ((y - centerY) / centerY) * -4;
    const tiltY = ((x - centerX) / centerX) * 4;

    gsap.to(cardRef.current, {
      rotateX: tiltX,
      rotateY: tiltY,
      duration: 0.35,
      ease: "power2.out",
      transformPerspective: 1000,
    });
  };

  const handlePointerLeave = () => {
    setCoords((prev) => ({ ...prev, opacity: 0 }));
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.5,
      ease: "power2.out",
    });
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 sm:p-7 shadow-[0_1px_2px_rgba(60,50,40,0.04),0_14px_34px_-18px_rgba(90,78,62,0.22)] transition-[transform,opacity,border-color,box-shadow] duration-300 hover:border-[var(--signal-emerald)]/40 hover:shadow-[0_12px_36px_rgba(60,50,40,0.1)] ${span} ${className}`}
      style={{ transformStyle: "preserve-3d" }}
    >
      {/* Interactive Cursor Spotlight Glow */}
      <div
        className="pointer-events-none absolute -inset-px rounded-2xl transition-opacity duration-300"
        style={{
          opacity: coords.opacity,
          background: `radial-gradient(360px circle at ${coords.x}px ${coords.y}px, rgba(255, 122, 47, 0.12), transparent 75%)`,
        }}
      />

      {/* Surface Subtle Grid Highlight */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(23,23,23,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(23,23,23,0.025)_1px,transparent_1px)] bg-[size:24px_24px]" />

      <div className="relative z-10 flex h-full flex-col justify-between gap-6">
        {children}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main Section: Why Choose Ghost AI
// ─────────────────────────────────────────────────────────────
export function WhyChooseGhost() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const cardsGridRef = useRef<HTMLDivElement | null>(null);

  // GSAP ScrollTrigger Stagger Entrance
  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      // Header Animation
      gsap.from(headerRef.current?.children || [], {
        scrollTrigger: {
          trigger: headerRef.current,
          start: "top 85%",
          once: true,
        },
        y: 32,
        opacity: 0,
        duration: 0.8,
        stagger: 0.12,
        ease: "power3.out",
      });

      // Bento Cards Staggered Pop-In
      const cards = cardsGridRef.current?.children || [];
      gsap.from(cards, {
        scrollTrigger: {
          trigger: cardsGridRef.current,
          start: "top 80%",
          once: true,
        },
        y: 40,
        opacity: 0,
        scale: 0.96,
        duration: 0.75,
        stagger: 0.08,
        ease: "power3.out",
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="why-ghost"
      className="relative w-full overflow-hidden border-t border-[rgba(23,23,23,0.08)] bg-[#f8f7f3] py-20 md:py-28 lg:py-32"
    >
      {/* Background Ambient Radial Gradients */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,122,47,0.08)_0%,rgba(248,247,243,0)_70%)] blur-3xl" />

      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div
          ref={headerRef}
          className="mx-auto mb-14 flex max-w-3xl flex-col items-center gap-4 text-center md:mb-20"
        >
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(255,122,47,0.28)] bg-[rgba(255,122,47,0.08)] px-4 py-1.5 text-xs font-semibold tracking-wider text-[#ff7a2f] uppercase">
            <Sparkles className="size-3.5" />
            <span>Why Growth Teams Choose Ghost</span>
          </div>

          {/* Headline */}
          <h2 className="text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl md:text-5xl lg:text-[46px] lg:leading-[1.15]">
            Replace stale databases with{" "}
            <span className="text-[#ff7a2f]">
              live verified leads
            </span>
          </h2>

          {/* Subtext */}
          <p className="max-w-2xl text-base leading-relaxed text-[#5c5852] sm:text-lg">
            Stop paying for recycled contact spreadsheets, blocked scrapers, and
            bounced cold emails. Run automated workers that discover, verify,
            and prepare B2B outreach on a schedule.
          </p>
        </div>

        {/* ─────────────────────────────────────────────────────────
            8-Card Bento Grid (Row 1: 1+1+1+2 = 5 | Row 2: 1+2+1+1 = 5)
           ───────────────────────────────────────────────────────── */}
        <div
          ref={cardsGridRef}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {/* ── CARD 1: Obscura CDP Anti-Bot Stealth (Span 1) ── */}
          <BentoCard span="lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <Bot className="size-5" />
              </div>
              <span className="rounded-md border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--signal-emerald)]">
                Stealth rotation
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Stealth Extraction
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                Obscura CDP Engine
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Chrome DevTools Protocol cluster with WebGL & canvas fingerprint
                spoofing. Bypasses Cloudflare & DataDome with zero paid scraper
                API fees.
              </p>
            </div>
          </BentoCard>

          {/* ── CARD 2: Multi-Source Intel & X-Ray (Span 1) ── */}
          <BentoCard span="lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <ScanSearch className="size-5" />
              </div>
              <span className="flex items-center gap-1 font-mono text-[11px] text-[var(--ink-secondary)]">
                <Globe2 className="size-3 text-[var(--signal-emerald)]" /> 4 Sources
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Deep Web Dorking
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                Multi-Source Intel
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Queries Google Maps, LinkedIn Executive directories, Clutch &
                Yelp simultaneously. Extracts verified executive direct lines
                locked behind walls.
              </p>
            </div>
          </BentoCard>

          {/* ── CARD 3: Zero-Bounce Waterfall Validation (Span 1) ── */}
          <BentoCard span="lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <ShieldCheck className="size-5" />
              </div>
              <span className="rounded-md border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--signal-emerald)]">
                Verified data
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Inbox Protection
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                Waterfall Verification
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Real-time MX, DNS, and SMTP socket handshakes across a 3-tier
                waterfall. Eliminates catch-alls to safeguard your sender domain
                reputation.
              </p>
            </div>
          </BentoCard>

          {/* ── CARD 4: HERO Topographic Wave & Speed (Span 2) ── */}
          <div className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-[rgba(243,244,246,0.1)] bg-[#0c0d11] p-7 transition-[transform,opacity,border-color] duration-300 hover:border-[rgba(52,211,153,0.4)] hover:shadow-[0_16px_48px_rgba(0,0,0,0.65)] sm:min-h-[320px] lg:col-span-2">
            {/* Interactive WebGL/Canvas Wave Shader */}
            <div className="absolute inset-0">
              <WaveTerrainCanvas />
            </div>

            {/* Gradient Overlays for Readability */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0c0f] via-[#0a0c0f]/60 to-transparent" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0a0c0f]/80 via-transparent to-transparent" />

            {/* Top Bar with Icon & Live Telemetry Pill */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex size-12 items-center justify-center rounded-xl border border-[rgba(255,255,255,0.2)] bg-[rgba(255,255,255,0.08)] text-[#34d399] backdrop-blur-md transition-transform duration-300 group-hover:scale-105">
                <Zap className="size-6 text-[#34d399]" />
              </div>
              <div className="flex items-center gap-2 rounded-full border border-[rgba(52,211,153,0.3)] bg-[rgba(10,12,15,0.85)] px-3 py-1 font-mono text-xs text-[#34d399] backdrop-blur-md">
                <span className="size-2 rounded-full bg-[#34d399]" aria-hidden="true" />
                <span>High throughput</span>
              </div>
            </div>

            {/* Bottom Content */}
            <div className="relative z-10 flex flex-col gap-2">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-[#34d399] uppercase">
                <Flame className="size-3.5 text-[#fbbf24]" />
                <span>Sub-10ms Pipeline Acceleration</span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                1,000 Verified Leads in 4 Minutes
              </h3>
              <p className="max-w-md text-sm leading-relaxed text-[#d1d5db]">
                Parallel scraping workers with Obscura stealth process thousands
                of high-intent leads in minutes. A fraction of legacy seat-based pricing, with
                fresh, real-time data that never decays.
              </p>
            </div>
          </div>

          {/* ── CARD 5: ReAct AI Agents: Scout & Closer (Span 1) ── */}
          <BentoCard span="lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <BrainCircuit className="size-5" />
              </div>
              <span className="rounded-md border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--signal-emerald)]">
                AUTOMATED
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Reasoning + Acting
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                ReAct AI Agents
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Ghost-Scout checks target tech stacks and hiring signals.
                Ghost-Closer drafts 3 outreach angles grounded in verified
                company findings.
              </p>
            </div>
          </BentoCard>

          {/* ── CARD 6: 50K+ Pre-Indexed B2B Global Directory (Span 2) ── */}
          <BentoCard span="lg:col-span-2">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <Database className="size-5" />
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 font-mono text-xs text-[var(--ink-secondary)]">
                  50,000+ Pre-Indexed
                </span>
                <span className="rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--signal-emerald)]">
                  1-Click Claim
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Instant Cold Pipeline
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
                Global Directory & Built-In CRM
              </h3>
              <p className="max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                Search 50,000+ enriched B2B decision-makers filtered by
                geography, revenue, and verified tech stacks (Shopify, WordPress,
                Next.js). Claim instantly to your private CRM with SHA-256
                deduplication.
              </p>

              {/* Live Preview Mini Mockup Pill */}
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-2.5 font-mono text-[11px]">
                <span className="text-[var(--signal-emerald)]">✓ Verified CEO / Founder</span>
                <span className="text-[var(--ink-tertiary)]">•</span>
                <span className="text-[var(--ink-secondary)]">Direct Mobile + Work Email</span>
                <span className="text-[var(--ink-tertiary)]">•</span>
                <span className="text-[var(--ink-primary)]">Next.js + Stripe Detected</span>
              </div>
            </div>
          </BentoCard>

          {/* ── CARD 7: Safe Multi-Inbox Spintax Pool (Span 1) ── */}
          <BentoCard span="lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <Send className="size-5" />
              </div>
              <span className="rounded-md border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--signal-emerald)]">
                SAFE POOLING
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Outbound Engine
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                Multi-Inbox Spintax
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Rotates outbound across sender inboxes with strict 40/day safety
                caps. Nested spintax syntax generates unique message hashes to
                avoid spam filters.
              </p>
            </div>
          </BentoCard>

          {/* ── CARD 8: Ghost-Sentry Rust Supervisor (Span 1) ── */}
          <BentoCard span="lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] transition-[transform,border-color] duration-300 group-hover:scale-110 group-hover:border-[var(--signal-emerald)]">
                <Activity className="size-5" />
              </div>
              <span className="rounded-md border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--signal-emerald)]">
                &lt;8MB RAM
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold tracking-wider text-[var(--signal-emerald)] uppercase">
                Supervisor Daemon
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                Ghost-Sentry Rust
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Lightweight compiled Rust daemon running sub-10ms telemetry.
                Detects scraper 429 rate limits and CAPTCHAs, and triggers
                deadman switch recovery.
              </p>
            </div>
          </BentoCard>
        </div>

        {/* Claim Free Leads Strip + Subtle "Old Way" Receipt Meme */}
        <div className="mt-14 grid grid-cols-1 items-center gap-8 rounded-2xl border border-[rgba(23,23,23,0.08)] bg-white p-6 shadow-[0_1px_2px_rgba(60,50,40,0.04),0_14px_34px_-18px_rgba(90,78,62,0.22)] sm:p-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex flex-col gap-3 text-center lg:text-left">
            <div className="flex items-center justify-center gap-2 lg:justify-start">
              <CheckCircle2 className="size-4 text-[#ff7a2f]" />
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#ff7a2f]">
                Claim Your Free Leads
              </span>
            </div>
            <h4 className="font-display text-2xl font-normal leading-[1.18] tracking-[-0.02em] text-[#171717] [text-wrap:balance] sm:text-3xl">
              Claim 100 verified leads, no &quot;book a demo&quot; tax.
            </h4>
            <p className="mx-auto max-w-[52ch] text-sm leading-[1.55] text-[#5c5852] lg:mx-0">
              Freshly discovered, SMTP-checked, and waiting in your pipeline in under 60 seconds. No credit card, no annual seat lock-in.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <a
                href="/signup"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#ff7a2f] px-6 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(255,122,47,0.28)] transition-[transform,background-color,box-shadow] duration-200 hover:bg-[#ea6a22] hover:shadow-[0_6px_24px_rgba(255,122,47,0.4)] active:scale-[0.98]"
              >
                <span>Claim 100 Free Leads</span>
                <ArrowUpRight className="size-4" />
              </a>
              <a
                href="/dashboard/database"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#d9d6d0] bg-[#f8f7f3] px-5 text-sm font-medium text-[#171717] transition-colors hover:border-[#ff7a2f] hover:bg-white"
              >
                Search Directory
              </a>
            </div>
          </div>

          {/* Indirect roast receipt meme — zero competitor names */}
          <div
            aria-label="Comparison meme receipt contrasting the old way with Ghost's free leads"
            className="mx-auto w-full max-w-[320px] -rotate-1 rounded-xl border border-dashed border-[rgba(23,23,23,0.16)] bg-[#f8f7f3] p-4 font-mono text-[11px] leading-[1.6] text-[#5c5852] shadow-[0_6px_18px_-10px_rgba(23,23,23,0.14)] transition-transform duration-300 hover:rotate-0"
          >
            <div className="flex items-center justify-between border-b border-dashed border-[rgba(23,23,23,0.14)] pb-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#171717]">
              <span>Receipt · &ldquo;The Old Way&rdquo;</span>
              <span className="rounded bg-[#ff7a2f]/12 px-1.5 py-0.5 text-[#ff7a2f]">
                Skip this
              </span>
            </div>
            <div className="space-y-1 py-2.5">
              <div className="flex justify-between gap-2">
                <span>Recycled CSV (from 2022)</span>
                <span className="tabular-nums text-[#171717]">$12,000/yr</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>&ldquo;Quick&rdquo; discovery call</span>
                <span className="tabular-nums text-[#171717]">45 min</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Bounced emails (38%)</span>
                <span className="tabular-nums text-[#dc2626]">Free</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Per-row credit anxiety</span>
                <span className="tabular-nums text-[#171717]">Priceless</span>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-dashed border-[rgba(23,23,23,0.14)] pt-2 text-[11px]">
              <span className="font-semibold text-[#171717]">With Ghost (today)</span>
              <span className="font-semibold text-[#16a34a]">100 leads · $0</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default WhyChooseGhost;
