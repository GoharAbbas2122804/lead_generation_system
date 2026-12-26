"use client"

import * as React from "react"

/**
 * Ghost AI — Doodle Crew Footer
 *
 * A hand-drawn, living sketchbook footer engineered for Ghost AI.
 * The "GHOST" wordmark is stamped across the canvas in dry-brush ink,
 * while an autonomous crew of phantom characters, scouts, and cyber familiars
 * inhabit the letters.
 *
 * Micro-interactions & Living Physics:
 * - Hand-drawn line boil at 8fps using SVG turbulence & displacement filters.
 * - Interactive gaze: Every character's eyes track the user's cursor with smooth easing,
 *   wandering naturally when idle and blinking autonomously.
 * - Poking: Clicking any crew member triggers a spring hop and speech bubble with their AI lead-hunting persona.
 * - Drifting doodles: AI sparks, mini ghost wisps, lightning bolts, and radar targets
 *   drift with fluid buoyancy and scatter away from the pointer cursor. Clicking pops them!
 * - Storyboard orchestration: Scans viewport via IntersectionObserver and plays a choreographed
 *   entrance sequence (ground draw -> ink stamp -> crew arrival -> floating particles -> CTAs).
 */

// #region Math & Simulation Helpers

export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)

export const layoutWord = (
  advances: number[],
  tracking: number,
  fontSize: number,
): { x: number[]; w: number[]; width: number } => {
  const x: number[] = []
  const w: number[] = []
  let at = 0
  const gap = (Number.isFinite(tracking) ? tracking : 0) * fontSize
  for (let i = 0; i < advances.length; i++) {
    const a = Number.isFinite(advances[i]) && advances[i] > 0 ? advances[i] : 0
    x.push(at)
    w.push(a)
    at += a + (i < advances.length - 1 ? gap : 0)
  }
  return { x, w, width: Math.max(0, at) }
}

export type Seat = "front" | "top" | "behind"

export const seatPoint = (
  seat: Seat,
  letterX: number,
  letterW: number,
  cap: number,
  offset: number,
  scale: number,
): { x: number; y: number } => {
  const x = letterX + letterW * (0.5 + (Number.isFinite(offset) ? offset : 0))
  if (seat === "top") return { x, y: -cap }
  if (seat === "behind") return { x, y: -cap + 32 * scale }
  return { x, y: 0 }
}

export const lookAt = (
  ex: number,
  ey: number,
  tx: number,
  ty: number,
  max: number,
  reach: number,
): { x: number; y: number } => {
  const dx = tx - ex
  const dy = ty - ey
  const d = Math.hypot(dx, dy)
  if (!Number.isFinite(d) || d < 1e-6 || max <= 0) return { x: 0, y: 0 }
  const k = (max * Math.min(1, d / Math.max(1e-6, reach))) / d
  return { x: dx * k, y: dy * k }
}

export type Floater = {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  fall: number
  phase: number
  pop: number
}

export const stepFloater = (
  f: Floater,
  dt: number,
  t: number,
  w: number,
  h: number,
  px: number,
  py: number,
  radius: number,
  rand: () => number,
): Floater => {
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05)
  const m = 40
  if (f.pop > 0) {
    f.pop -= step
    if (f.pop <= 0) {
      f.pop = 0
      f.x = rand() * w
      f.y = -m
      f.vx = 0
      f.vy = f.fall
    }
    return f
  }
  const sway = Math.sin(t * 0.7 + f.phase) * 14
  if (Number.isFinite(px) && Number.isFinite(py) && radius > 0) {
    const dx = f.x - px
    const dy = f.y - py
    const d = Math.hypot(dx, dy)
    if (d < radius && d > 0.01) {
      const k = (1 - d / radius) * (1 - d / radius) * 2400
      f.vx += (dx / d) * k * step
      f.vy += (dy / d) * k * step
      f.vr += (dx > 0 ? 1 : -1) * k * 0.004 * step
    }
  }
  const ease = Math.min(1, step * 2.4)
  f.vx += (sway - f.vx) * ease
  f.vy += (f.fall - f.vy) * ease
  f.vr += (Math.sin(f.phase * 3) * 18 - f.vr) * Math.min(1, step * 0.8)
  f.x += f.vx * step
  f.y += f.vy * step
  f.rot = (f.rot + f.vr * step) % 360
  if (f.y > h + m) {
    f.y = -m
    f.x = rand() * w
  } else if (f.y < -m * 3) {
    f.y = h + m
  }
  if (f.x < -m) f.x = w + m
  else if (f.x > w + m) f.x = -m
  return f
}

export const timeline = (letters: number, crew: number, words: number, actions: number) => {
  const L = Math.max(0, Math.floor(letters) || 0)
  const C = Math.max(0, Math.floor(crew) || 0)
  const W = Math.max(0, Math.floor(words) || 0)
  const A = Math.max(0, Math.floor(actions) || 0)
  const letter = (i: number) => 160 + i * 80
  const crewStart = letter(Math.max(0, L - 1)) + 380
  const member = (j: number) => crewStart + j * 120
  const doodles = crewStart + Math.max(0, C - 1) * 120 * 0.5
  const copy = crewStart + 240
  const word = (k: number) => copy + k * 45
  const actionsStart = word(W) + 120
  const action = (k: number) => actionsStart + k * 110
  const total = Math.max(member(Math.max(0, C - 1)) + 700, action(Math.max(0, A - 1)) + 600, letter(Math.max(0, L - 1)) + 560)
  return { ground: 60, letter, crewStart, member, doodles, word, action, total }
}

// #endregion

export type CrewKind = "ghost" | "kid" | "bird" | "cat" | "yeti" | "mushroom" | "cyberbot"
export type DoodleKind = "sparkle" | "bolt" | "ghost" | "target" | "star" | "envelope" | "terminal" | "flame"
export type DoodleCrewPreset = "ghost" | "spectral" | "night" | "paper" | "auto"

export interface CrewMember {
  kind: CrewKind
  letter: number
  seat?: Seat
  offset?: number
  scale?: number
  flip?: boolean
  name?: string
  role?: string
  says?: string
}

export interface FooterLink {
  label: string
  href?: string
  badge?: string
}

export interface FooterColumn {
  title: string
  links: FooterLink[]
}

export interface FooterAction {
  label: string
  href?: string
  icon?: DoodleKind
  variant?: "solid" | "outline"
  onClick?: () => void
}

export interface GhostDoodleFooterProps {
  wordmark?: string
  brand?: string
  blurb?: string
  tagline?: string
  systemStatus?: {
    statusText?: string
    latency?: string
    activeAgents?: number
  }
  columns?: FooterColumn[]
  actions?: FooterAction[]
  copyright?: string
  legal?: FooterLink[]
  socials?: FooterLink[]
  backToTop?: boolean
  crew?: CrewMember[]
  doodles?: DoodleKind[]
  doodleCount?: number
  preset?: DoodleCrewPreset
  palette?: { background?: string; ink?: string; accent?: string; soft?: string }
  fontFamily?: string
  serifFamily?: string
  tracking?: number
  interactive?: boolean
  height?: string
  className?: string
}

// Design presets engineered for Ghost AI obsidian aesthetic
const PRESETS = {
  ghost: {
    background: "#0a0c0f", // Obsidian void
    ink: "#f3f4f6",        // Sharp moonlight ink
    accent: "#34d399",     // Signal Emerald
    soft: "#9ca3af",       // Secondary mist
  },
  spectral: {
    background: "#08090c",
    ink: "#e0f2fe",
    accent: "#38bdf8",     // Cyber Cyan
    soft: "#7dd3fc",
  },
  night: {
    background: "#121316",
    ink: "#f5f5f5",
    accent: "#fbbf24",     // Signal Amber
    soft: "#9ca3af",
  },
  paper: {
    background: "#ffffff",
    ink: "#0f172a",
    accent: "#059669",
    soft: "#475569",
  },
  auto: {
    background: "var(--surface-void, #0a0c0f)",
    ink: "var(--ink-primary, #f3f4f6)",
    accent: "var(--signal-emerald, #34d399)",
    soft: "var(--ink-secondary, #9ca3af)",
  },
}

// Default Autonomous Ghost AI Crew stationed across G - H - O - S - T
const DEFAULT_GHOST_CREW: CrewMember[] = [
  {
    kind: "ghost",
    letter: 0, // 'G'
    seat: "front",
    offset: -0.28,
    name: "Specter",
    role: "Lead Hunter",
    says: "Psst! Just hunted 420 verified B2B leads across Google Maps.",
  },
  {
    kind: "kid",
    letter: 1, // 'H'
    seat: "top",
    offset: -0.02,
    name: "Scout",
    role: "Pipeline Agent",
    says: "Perched on H! Scanning LinkedIn & Clutch decision-makers.",
  },
  {
    kind: "cyberbot",
    letter: 2, // 'O'
    seat: "behind",
    offset: 0,
    name: "Phantom Core",
    role: "Intelligence Engine",
    says: "Waterfall enrichment active: Deliverability-first outbound.",
  },
  {
    kind: "cat",
    letter: 3, // 'S'
    seat: "front",
    offset: 0.18,
    flip: true,
    name: "Cipher",
    role: "Signal Sentry",
    says: "Captured verified executive mobile numbers. Purrfect.",
  },
  {
    kind: "bird",
    letter: 4, // 'T'
    seat: "top",
    offset: 0.05,
    name: "Radar",
    role: "Intent Crawler",
    says: "Intent signals detected! Accelerating cold pipeline now.",
  },
]

const DEFAULT_GHOST_COLUMNS: FooterColumn[] = [
  {
    title: "Platform",
    links: [
      { label: "Autonomous Lead Hunter", href: "/dashboard/database", badge: "AI" },
      { label: "Ghost Sentry Intent Radar", href: "#why-ghost" },
      { label: "Waterfall Email Enrichment", href: "#deliverability" },
      { label: "Live B2B Directory", href: "#directory" },
      { label: "Sequence Studio", href: "#sequences" },
    ],
  },
  {
    title: "Data Sources",
    links: [
      { label: "Google Maps Local Intel", href: "#directory" },
      { label: "LinkedIn Executive Finder", href: "#directory" },
      { label: "Clutch & Yelp Deep Scrapes", href: "#directory" },
      { label: "Tech Stack Profiler", href: "#why-ghost" },
      { label: "Verified SMTP Ping Engine", href: "#deliverability" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Deliverability Flow", href: "#deliverability" },
      { label: "Cold Outbound Studio", href: "#sequences" },
      { label: "Sign In", href: "/login" },
      { label: "Create Account", href: "/signup" },
      { label: "Open Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Why Ghost AI", href: "#why-ghost" },
      { label: "Workspace", href: "/dashboard" },
      { label: "Deliverability Standards", href: "#deliverability" },
      { label: "Start Free", href: "/signup" },
      { label: "Contact Engineering", href: "mailto:support@ghost-search.ai" },
    ],
  },
]

const DEFAULT_GHOST_ACTIONS: FooterAction[] = [
  {
    label: "Deploy Ghost Free",
    href: "/signup",
    icon: "bolt",
    variant: "solid",
  },
  {
    label: "Explore B2B Directory",
    href: "/dashboard/database",
    icon: "target",
    variant: "outline",
  },
]

const DEFAULT_GHOST_DOODLES: DoodleKind[] = [
  "ghost",
  "sparkle",
  "bolt",
  "target",
  "star",
  "envelope",
  "ghost",
  "terminal",
  "sparkle",
  "bolt",
]

// ---- SVG Character Drawing Definitions ----------------------------------------
type Eye = { x: number; y: number; r: number; pupil: number; max: number }
type Art = {
  k: number
  box: { l: number; r: number; t: number; b: number }
  eyes: Eye[]
  seat: Seat
  body: (hatch: string, accent: string) => React.ReactNode
  front?: () => React.ReactNode
  idle?: string
}

const ART: { [k in CrewKind]: Art } = {
  ghost: {
    k: 1.32,
    box: { l: -30, r: 30, t: -78, b: 2 },
    seat: "behind",
    eyes: [
      { x: -9, y: -48, r: 7.2, pupil: 3.4, max: 3.2 },
      { x: 9, y: -48, r: 7.2, pupil: 3.4, max: 3.2 },
    ],
    idle: "dcf-bob",
    body: (hatch, accent) => (
      <>
        {/* Spectral body floating with undulating skirt */}
        <ellipse className="dcf-shadow" cx="0" cy="2" rx="28" ry="4" />
        <path
          d="M-26 -16 C-27 -46 -24 -74 0 -74 C24 -74 27 -46 26 -16 C22 -11 16 -10 12 -15 C8 -10 2 -10 -1 -15 C-5 -10 -11 -10 -15 -15 C-19 -10 -24 -11 -26 -16 Z"
        />
        <path
          d="M14 -67 C22 -59 25 -48 25 -34 L25 -16 C22 -12 18 -11 14 -15 L14 -38 C14 -50 14 -59 14 -67 Z"
          fill={hatch}
          stroke="none"
        />
        {/* Ghost floating hands */}
        <path d="M-22 -36 C-32 -38 -34 -28 -27 -24 C-24 -22 -22 -26 -22 -32" />
        <path d="M22 -36 C32 -38 34 -28 27 -24 C24 -22 22 -26 22 -32" />
        {/* Smiling ethereal mouth */}
        <path className="k" d="M-5 -34 C-3 -28 4 -28 6 -34 Z" />
        {/* Cute blush cheeks */}
        <circle cx="-16" cy="-42" r="3" fill={accent} opacity="0.8" stroke="none" />
        <circle cx="16" cy="-42" r="3" fill={accent} opacity="0.8" stroke="none" />
        {/* Floating wisp details */}
        <path className="n thin" d="M-18 -58 C-14 -63 -8 -65 -3 -65" />
      </>
    ),
    front: () => (
      <>
        {/* Little phantom hands clutching the letter top edge */}
        <path d="M-24 -30 C-27 -36 -20 -39 -16 -35 C-14 -39 -9 -38 -9 -33 L-10 -27 C-14 -25 -21 -25 -24 -30 Z" />
        <path d="M24 -30 C27 -36 20 -39 16 -35 C14 -39 9 -38 9 -33 L10 -27 C14 -25 21 -25 24 -30 Z" />
      </>
    ),
  },

  cyberbot: {
    k: 1.25,
    box: { l: -28, r: 28, t: -76, b: 0 },
    seat: "behind",
    eyes: [
      { x: -8, y: -45, r: 6.8, pupil: 3.2, max: 2.8 },
      { x: 8, y: -45, r: 6.8, pupil: 3.2, max: 2.8 },
    ],
    idle: "dcf-bob",
    body: (hatch, accent) => (
      <>
        {/* Antenna */}
        <path className="n thick" d="M0 -66 L0 -76" />
        <circle cx="0" cy="-78" r="4.5" fill={accent} />
        {/* Curved monitor bot head */}
        <rect x="-24" y="-66" width="48" height="42" rx="12" />
        <rect x="-20" y="-62" width="40" height="34" rx="8" fill={hatch} />
        {/* Cheerful tech grin */}
        <path className="n thick" d="M-6 -29 C-3 -25 3 -25 6 -29" />
        {/* Side bolt screws */}
        <circle cx="-25" cy="-45" r="2.5" />
        <circle cx="25" cy="-45" r="2.5" />
      </>
    ),
    front: () => (
      <>
        <circle cx="-16" cy="-24" r="5" />
        <circle cx="16" cy="-24" r="5" />
      </>
    ),
  },

  kid: {
    k: 1.28,
    box: { l: -30, r: 30, t: -88, b: 42 },
    seat: "top",
    eyes: [
      { x: -6, y: -58, r: 0, pupil: 2.6, max: 1.8 },
      { x: 6.5, y: -58, r: 0, pupil: 2.6, max: 1.8 },
    ],
    body: (hatch) => (
      <>
        {/* Dangling legs over letter */}
        <path d="M-15 -6 L-3 -6 C-3 8 -5 20 -6 30 L-15 30 C-15 18 -16 6 -15 -6 Z" />
        <path d="M3 -6 L15 -6 C17 6 19 16 22 27 L12 30 C10 18 6 6 3 -6 Z" />
        <path d="M3 -6 L15 -6 C17 6 19 16 22 27 L12 30 C10 18 6 6 3 -6 Z" fill={hatch} stroke="none" />
        {/* Shoes */}
        <path className="k" d="M-17 30 C-20 34 -20 40 -14 41 L-2 41 C2 40 0 34 -5 30 Z" />
        <path className="k" d="M11 29 C8 34 10 40 16 40 L26 38 C29 36 27 30 22 27 Z" />
        {/* Striped sweater */}
        <path d="M-20 -4 C-22 -20 -18 -38 -10 -44 L10 -44 C18 -38 22 -20 20 -4 Z" />
        <path className="n thick" d="M-19.5 -14 L19.5 -14 M-18.5 -26 L18.5 -26 M-14 -36 L14 -36" />
        {/* Arms sitting on edge */}
        <path className="n" d="M-18 -36 C-28 -28 -30 -14 -26 -5" />
        <circle cx="-26" cy="-3" r="4" />
        <path className="n" d="M18 -36 C27 -30 30 -18 28 -7" />
        <circle cx="28" cy="-4" r="4" />
        {/* Head and Scout bucket hat */}
        <circle cx="-17" cy="-58" r="4" />
        <circle cx="17" cy="-58" r="4" />
        <circle cx="0" cy="-60" r="17" />
        <path className="n thin" d="M-11 -52 l2 -2 M-8 -52 l2 -2 M8 -52 l2 -2 M11 -52 l2 -2" />
        <path className="n" d="M-5 -50 C-2 -47 2 -47 5 -50" />
        <path d="M-15 -70 C-14 -87 14 -87 15 -70 Z" />
        <path d="M-27 -68 C-16 -75 16 -75 27 -68 C18 -63 -18 -63 -27 -68 Z" />
        <path className="n thick" d="M-14.5 -74 C-6 -77 6 -77 14.5 -74" />
      </>
    ),
  },

  bird: {
    k: 1.22,
    box: { l: -34, r: 30, t: -62, b: 2 },
    seat: "top",
    eyes: [
      { x: 3, y: -30, r: 4.6, pupil: 2.3, max: 2 },
      { x: 12, y: -31, r: 4.6, pupil: 2.3, max: 2 },
    ],
    idle: "dcf-peck",
    body: (hatch) => (
      <>
        <path className="n" d="M-5 0 L-5 -7 M-9 0 L-1 0 M5 0 L5 -7 M1 0 L9 0" />
        <path d="M-17 -16 C-26 -18 -31 -14 -33 -9 C-26 -10 -20 -8 -15 -10 Z" />
        <path d="M-18 -14 C-20 -30 -10 -40 2 -40 C16 -40 22 -28 20 -16 C18 -6 8 -4 0 -4 C-10 -4 -17 -8 -18 -14 Z" />
        <path d="M-11 -25 C-3 -26 1 -18 -3 -13 C-9 -12 -15 -17 -11 -25 Z" fill={hatch} />
        {/* Beak */}
        <path className="o" d="M19 -30 L29 -27 L19 -23 Z" />
        {/* Cyber radar / party hat */}
        <path className="a" d="M-3 -38 L4 -59 L12 -37 Z" />
        <path className="n thin" d="M-1 -44 L10 -46 M1 -51 L8 -52" />
        <circle cx="4" cy="-60" r="2.8" />
      </>
    ),
  },

  cat: {
    k: 1.06,
    box: { l: -30, r: 52, t: -110, b: 4 },
    seat: "front",
    eyes: [{ x: 10, y: -76, r: 6, pupil: 2.8, max: 2.6 }],
    body: (hatch) => (
      <>
        <ellipse className="dcf-shadow" cx="4" cy="2" rx="32" ry="4" />
        <g className="dcf-tail">
          <path d="M18 -4 C42 -4 52 -24 46 -44 C44 -51 36 -53 34 -46 C40 -30 34 -16 16 -14 Z" />
          <path className="n thin" d="M40 -16 l5 4 M45 -30 l6 1 M43 -42 l6 -3" />
        </g>
        <path d="M-22 0 C-28 -18 -24 -42 -14 -52 L14 -52 C24 -42 28 -18 22 0 C10 3 -10 3 -22 0 Z" />
        <path d="M14 -46 C24 -36 26 -16 22 0 C18 1 14 2 12 2 C16 -14 16 -32 10 -46 Z" fill={hatch} stroke="none" />
        <path className="n" d="M-8 -30 L-9 -1 M8 -30 L9 -1" />
        <path d="M-16 1 C-16 -5 -3 -5 -3 1 Z M3 1 C3 -5 16 -5 16 1 Z" />
        {/* Bandana */}
        <path className="a" d="M-18 -55 C-6 -49 6 -49 18 -55 L17 -46 C6 -40 -6 -40 -17 -46 Z" />
        <path className="a" d="M9 -45 L18 -32 L6 -37 Z" />
        {/* Cat ears */}
        <path d="M-22 -86 L-25 -107 L-7 -96 Z" />
        <path d="M8 -96 L23 -108 L22 -86 Z" />
        <path className="n thin" d="M-20 -92 L-21 -101 M18 -101 L18 -92" />
        {/* Head */}
        <path d="M-26 -70 C-28 -88 -16 -98 0 -98 C16 -98 28 -88 26 -70 C24 -56 12 -50 0 -50 C-12 -50 -24 -56 -26 -70 Z" />
        {/* Eyepatch strap & patch */}
        <path className="n" d="M-26 -80 C-14 -83 4 -87 25 -93" />
        <ellipse className="k" cx="-10" cy="-76" rx="7.5" ry="6.5" />
        {/* Nose & whiskers */}
        <path className="k" d="M-2.5 -68 L2.5 -68 L0 -64.5 Z" />
        <path className="n" d="M0 -64.5 C-1 -60.5 -5 -60.5 -6 -62.5 M0 -64.5 C1 -60.5 5 -60.5 6 -62.5" />
        <path className="n thin" d="M-15 -66 L-29 -68 M-15 -63 L-28 -59 M15 -66 L29 -68 M15 -63 L28 -59" />
      </>
    ),
  },

  yeti: {
    k: 1,
    box: { l: -72, r: 60, t: -140, b: 6 },
    seat: "front",
    eyes: [
      { x: -15, y: -86, r: 8, pupil: 3.6, max: 3.6 },
      { x: 13, y: -88, r: 8, pupil: 3.6, max: 3.6 },
    ],
    body: (hatch) => (
      <>
        <ellipse className="dcf-shadow" cx="0" cy="2" rx="54" ry="5" />
        <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" />
        <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" fill={hatch} stroke="none" />
        <path d="M-30 -104 C-40 -112 -44 -124 -40 -138 C-32 -129 -22 -122 -13 -114 Z" />
        <path d="M18 -114 C26 -124 36 -130 47 -133 C45 -120 41 -110 32 -101 Z" />
        <path d="M-44 -2 C-54 -28 -54 -66 -42 -90 C-32 -110 -14 -118 2 -118 C22 -118 40 -108 48 -88 C58 -64 58 -28 48 -2 C30 4 -26 4 -44 -2 Z" />
        <path d="M40 -96 C54 -66 54 -30 46 -4 C40 -2 34 -1 30 0 C40 -30 42 -64 33 -101 Z" fill={hatch} stroke="none" />
        <rect x="-12" y="-46" width="15" height="13" rx="2.5" transform="rotate(26 -4.5 -39.5)" />
        <path d="M-46 -60 C-62 -50 -63 -29 -51 -19 C-45 -15 -38 -19 -40 -28 C-43 -36 -40 -46 -36 -52" />
        <path d="M46 -58 C61 -46 61 -26 51 -18 C45 -14 38 -18 40 -26 C43 -34 41 -44 37 -50" />
        <path d="M-37 -2 C-41 -14 -23 -19 -16 -7 C-14 0 -26 4 -37 -2 Z" />
        <path d="M37 -2 C41 -14 23 -19 16 -7 C14 0 26 4 37 -2 Z" />
        <path className="n" d="M-12 -70 C-6 -64 6 -64 12 -71" />
        <path d="M3 -66.5 L5.5 -60 L8 -67.5 Z" />
      </>
    ),
  },

  mushroom: {
    k: 1.12,
    box: { l: -27, r: 27, t: -56, b: 4 },
    seat: "front",
    eyes: [
      { x: -4.5, y: -16, r: 0, pupil: 1.9, max: 1.3 },
      { x: 4.5, y: -16, r: 0, pupil: 1.9, max: 1.3 },
    ],
    idle: "dcf-sway",
    body: (hatch) => (
      <>
        <ellipse className="dcf-shadow" cx="0" cy="2" rx="18" ry="3" />
        <path d="M-10 0 C-12 -10 -10 -22 -8 -28 L8 -28 C10 -22 12 -10 10 0 C4 2 -4 2 -10 0 Z" />
        <path d="M5 -27 C9 -20 11 -10 10 0 C8 1 6 1.5 4 1.5 C6 -8 6 -18 2 -27 Z" fill={hatch} stroke="none" />
        <path className="r" d="M-25 -28 C-27 -45 -12 -55 0 -55 C12 -55 27 -45 25 -28 C14 -23 -14 -23 -25 -28 Z" />
        <circle cx="-12" cy="-40" r="4.2" />
        <circle cx="6" cy="-46" r="3.4" />
        <circle cx="15" cy="-34" r="3" />
        <path className="n" d="M-2 -10 C-1 -8 1 -8 2 -10" />
      </>
    ),
  },
}

// ---- AI-Themed SVG Doodles ----------------------------------------------------
const Doodle = ({ kind, accent }: { kind: DoodleKind; accent: string }) => {
  switch (kind) {
    case "ghost":
      return (
        <>
          <path
            fill="var(--dcf-bg)"
            stroke="var(--dcf-ink)"
            strokeWidth="1.8"
            d="M-10 10 C-11 -3 -9 -12 0 -12 C9 -12 11 -3 10 10 C7 7 4 8 0 6 C-4 8 -7 7 -10 10 Z"
          />
          <circle cx="-3.5" cy="-2" r="1.6" fill="var(--dcf-ink)" stroke="none" />
          <circle cx="3.5" cy="-2" r="1.6" fill="var(--dcf-ink)" stroke="none" />
          <circle cx="0" cy="3" r="1.2" fill={accent} stroke="none" />
        </>
      )
    case "sparkle":
      return (
        <path
          fill={accent}
          stroke="var(--dcf-ink)"
          strokeWidth="1.2"
          d="M0 -14 C1 -4 4 -1 14 0 C4 1 1 4 0 14 C-1 4 -4 1 -14 0 C-4 -1 -1 -4 0 -14 Z"
        />
      )
    case "bolt":
      return (
        <path
          fill={accent}
          stroke="var(--dcf-ink)"
          strokeWidth="1.5"
          d="M3 -14 L-8 1 L-1 1 L-4 14 L8 -2 L1 -2 Z"
        />
      )
    case "target":
      return (
        <>
          <circle cx="0" cy="0" r="11" fill="none" stroke="var(--dcf-ink)" strokeWidth="1.8" />
          <circle cx="0" cy="0" r="5" fill="none" stroke={accent} strokeWidth="1.8" />
          <circle cx="0" cy="0" r="1.8" fill="var(--dcf-ink)" />
          <path d="M0 -14 L0 -10 M0 10 L0 14 M-14 0 L-10 0 M10 0 L14 0" stroke="var(--dcf-ink)" strokeWidth="1.6" />
        </>
      )
    case "envelope":
      return (
        <>
          <rect x="-12" y="-8" width="24" height="16" rx="2" fill="var(--dcf-bg)" stroke="var(--dcf-ink)" strokeWidth="1.8" />
          <path d="M-11 -7 L0 2 L11 -7" fill="none" stroke="var(--dcf-ink)" strokeWidth="1.6" />
          <path d="M-11 7 L-4 0 M11 7 L4 0" stroke="var(--dcf-ink)" strokeWidth="1.4" />
        </>
      )
    case "terminal":
      return (
        <>
          <rect x="-13" y="-9" width="26" height="18" rx="3" fill="var(--dcf-bg)" stroke="var(--dcf-ink)" strokeWidth="1.8" />
          <path d="M-8 -3 L-4 0 L-8 3" fill="none" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="-1" y1="3" x2="6" y2="3" stroke="var(--dcf-ink)" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )
    case "star":
      return (
        <path
          fill={accent}
          stroke="var(--dcf-ink)"
          strokeWidth="1.4"
          d="M0 -13 L3.6 -4.4 L13 -4 L5.8 2.2 L8.2 12 L0 6.6 L-8.2 12 L-5.8 2.2 L-13 -4 L-3.6 -4.4 Z"
        />
      )
    case "flame":
      return (
        <>
          <path
            fill="#ff7a1a"
            stroke="var(--dcf-ink)"
            strokeWidth="1.6"
            d="M0 13 C-8 13 -11 6 -9 0 C-7 -5 -3 -6 -3 -11 C1 -8 3 -4 2 -1 C4 -3 5 -5 5 -7 C9 -2 10 4 7 9 C5 11 2 13 0 13 Z"
          />
          <path
            fill="#ffd23f"
            d="M0 10.5 C-3.5 10.5 -5 7.5 -4 5 C-3 2.5 -1 1.5 -1 -2 C1.5 0 3 3 2.5 5.5 C3.5 4.5 4 4 4 3 C6 5.5 4.5 10.5 0 10.5 Z"
          />
        </>
      )
  }
}

const DoodleIcon = ({ kind, size = 18, accent }: { kind: DoodleKind; size?: number; accent: string }) => (
  <svg className="dcf-icon" viewBox="-16 -16 32 32" width={size} height={size} aria-hidden="true">
    <Doodle kind={kind} accent={accent} />
  </svg>
)

const FONT_SIZE = 200
const DEFAULT_FONT = '"Inter", "Arial Black", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
const DEFAULT_SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif'

const estimate = (word: string) => ({
  advances: Array.from(word).map((c) => (c === " " ? 0.3 : /[IJ1]/.test(c) ? 0.42 : /[MW]/.test(c) ? 0.98 : 0.76) * FONT_SIZE),
  cap: 0.73 * FONT_SIZE,
})

const measure = (word: string, family: string) => {
  if (typeof document === "undefined") return null
  const ctx = document.createElement("canvas").getContext("2d")
  if (!ctx) return null
  ctx.font = "900 " + FONT_SIZE + "px " + family
  const chars = Array.from(word)
  const advances: number[] = []
  let prev = 0
  for (let i = 0; i < chars.length; i++) {
    const wNow = ctx.measureText(chars.slice(0, i + 1).join("")).width
    advances.push(wNow - prev)
    prev = wNow
  }
  const m = ctx.measureText(word.replace(/\s/g, "") || "H")
  const cap = m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : 0.73 * FONT_SIZE
  return { advances, cap }
}

const useIso = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

const FooterLinkItem = ({ link, className }: { link: FooterLink; className?: string }) => {
  return link.href ? (
    <a className={className} href={link.href}>
      <span className="dcf-link-text">{link.label}</span>
      {link.badge && <span className="dcf-badge">{link.badge}</span>}
      <svg className="dcf-squiggle" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength={1} d="M1 5 C10 1 16 7 25 4 S40 1 50 4 S66 7 75 4 S90 1 99 4" />
      </svg>
    </a>
  ) : (
    <span className={className}>
      <span className="dcf-link-text">{link.label}</span>
      {link.badge && <span className="dcf-badge">{link.badge}</span>}
    </span>
  )
}

export function GhostDoodleFooter({
  wordmark = "GHOST",
  brand = "ghost.ai",
  blurb = "Autonomous B2B lead intelligence and outbound pipeline engine. Deploy phantom AI agents across Google Maps, LinkedIn & Clutch to turn intent into pipeline.",
  tagline = "Deploy phantom intelligence. Fill your outbound pipeline while you sleep.",
  systemStatus = {
    statusText: "All Scraping Nodes Operational",
    latency: "24ms",
    activeAgents: 1420,
  },
  columns = DEFAULT_GHOST_COLUMNS,
  actions = DEFAULT_GHOST_ACTIONS,
  copyright = "© 2026 Ghost AI Inc. Built for revenue teams who move like phantoms.",
  legal = [
    { label: "Platform", href: "#why-ghost" },
    { label: "Directory", href: "#directory" },
    { label: "Deliverability", href: "#deliverability" },
    { label: "Sequences", href: "#sequences" },
  ],
  socials = [
    { label: "GitHub", href: "https://github.com" },
    { label: "Discord", href: "https://discord.com" },
    { label: "X (Twitter)", href: "https://x.com" },
    { label: "LinkedIn", href: "https://linkedin.com" },
  ],
  backToTop = true,
  crew = DEFAULT_GHOST_CREW,
  doodles = DEFAULT_GHOST_DOODLES,
  doodleCount = 12,
  preset = "ghost",
  palette,
  fontFamily = DEFAULT_FONT,
  serifFamily = DEFAULT_SERIF,
  tracking = -0.02,
  interactive = true,
  height = "760px",
  className,
}: GhostDoodleFooterProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const word = wordmark.toUpperCase()
  const chars = React.useMemo(() => Array.from(word), [word])
  const colors = { ...(PRESETS[preset] || PRESETS.ghost), ...(palette || {}) }

  const rootRef = React.useRef<HTMLElement | null>(null)
  const svgRef = React.useRef<SVGSVGElement | null>(null)
  const worldRef = React.useRef<HTMLDivElement | null>(null)
  const crewLayerRefs = React.useRef<(SVGGElement | null)[]>([])
  const eyeRefs = React.useRef<{ blink: SVGGElement | null; pupil: SVGGElement | null }[][]>([])
  const doodleRefs = React.useRef<(HTMLDivElement | null)[]>([])

  const [metrics, setMetrics] = React.useState(() => estimate(word))
  const [play, setPlay] = React.useState(false)
  const [reduced, setReduced] = React.useState(false)
  const [talking, setTalking] = React.useState(-1)
  const [hopping, setHopping] = React.useState(-1)
  const talkTimer = React.useRef(0)

  // Measure font advances for crisp SVG positioning
  useIso(() => {
    const run = () => {
      const m = measure(word, fontFamily)
      if (m) setMetrics(m)
    }
    run()
    const fonts = typeof document !== "undefined" ? document.fonts : undefined
    if (!fonts) return
    let alive = true
    fonts.ready.then(() => alive && run())
    fonts.addEventListener?.("loadingdone", run)
    return () => {
      alive = false
      fonts.removeEventListener?.("loadingdone", run)
    }
  }, [word, fontFamily])

  const layout = React.useMemo(() => layoutWord(metrics.advances, tracking, FONT_SIZE), [metrics, tracking])
  const cap = metrics.cap

  // Station crew members across the wordmark letters
  const placed = React.useMemo(
    () =>
      crew
        .map((m, i) => {
          const art = ART[m.kind] || ART.ghost
          if (!chars.length) return null
          const li = clamp(Math.floor(m.letter) || 0, 0, chars.length - 1)
          const scale = (cap / 144) * art.k * (m.scale ?? 1)
          const seat = m.seat || art.seat
          const p = seatPoint(seat, layout.x[li], layout.w[li], cap, m.offset ?? 0, scale)
          return { i, m, art, seat, scale, ...p, flip: m.flip ? -1 : 1 }
        })
        .filter(Boolean) as {
        i: number
        m: CrewMember
        art: Art
        seat: Seat
        scale: number
        x: number
        y: number
        flip: number
      }[],
    [crew, chars.length, layout, cap],
  )

  // ViewBox hug calculation
  const view = React.useMemo(() => {
    let l = 0
    let r = layout.width
    let t = -cap
    let b = 30
    for (const p of placed) {
      const bx = p.flip > 0 ? [p.art.box.l, p.art.box.r] : [-p.art.box.r, -p.art.box.l]
      l = Math.min(l, p.x + bx[0] * p.scale)
      r = Math.max(r, p.x + bx[1] * p.scale)
      t = Math.min(t, p.y + p.art.box.t * p.scale)
      b = Math.max(b, p.y + p.art.box.b * p.scale)
    }
    const pad = 24
    return { x: l - pad, y: t - pad, w: r - l + pad * 2, h: b - t + pad * 2 }
  }, [layout, placed, cap])

  const words = tagline.split(/\s+/).filter(Boolean)
  const tl = timeline(chars.length, placed.length, words.length, actions.length)

  // Hand-drawn sketchy ground line
  const ground = React.useMemo(() => {
    const x0 = view.x + 6
    const x1 = view.x + view.w - 6
    let d = "M" + x0.toFixed(1) + " 6"
    const n = 14
    for (let k = 1; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n
      d +=
        " Q" +
        (x - (x1 - x0) / n / 2).toFixed(1) +
        " " +
        (6 + (hash(k * 3.1) - 0.5) * 5).toFixed(1) +
        " " +
        x.toFixed(1) +
        " " +
        (6 + (hash(k * 7.7) - 0.5) * 2).toFixed(1)
    }
    let tufts = ""
    for (let k = 0; k < 22; k++) {
      const x = x0 + 20 + hash(k * 11.3) * (x1 - x0 - 40)
      const s = 0.7 + hash(k * 5.9) * 0.6
      tufts +=
        "M" +
        x.toFixed(1) +
        " 6 l" +
        (2 * s).toFixed(1) +
        " " +
        (-9 * s).toFixed(1) +
        " M" +
        (x + 3 * s).toFixed(1) +
        " 6 l" +
        (1 * s).toFixed(1) +
        " " +
        (-12 * s).toFixed(1) +
        " M" +
        (x + 6 * s).toFixed(1) +
        " 6 l" +
        (-1 * s).toFixed(1) +
        " " +
        (-7 * s).toFixed(1) +
        " "
    }
    const pebbles = Array.from({ length: 9 }, (_, k) => ({
      x: x0 + 40 + hash(k * 17.1) * (x1 - x0 - 80),
      y: 14 + hash(k * 2.3) * 8,
      r: 2 + hash(k * 9.4) * 2.6,
    }))
    return { d, tufts, pebbles }
  }, [view])

  // Doodles simulation pool
  const doodleList = React.useMemo(() => {
    const kinds = doodles.length ? doodles : []
    const n = kinds.length ? clamp(Math.floor(doodleCount) || 0, 0, 40) : 0
    return Array.from({ length: n }, (_, k) => ({
      kind: kinds[k % kinds.length],
      size: 24 + hash(k * 4.7) * 12,
      seed: k,
    }))
  }, [doodles, doodleCount])

  const sim = React.useRef({
    floaters: [] as Floater[],
    w: 0,
    h: 0,
    px: NaN,
    py: NaN,
    inside: false,
    visible: false,
    gaze: [] as { x: number; y: number; tx: number; ty: number; next: number; blinkAt: number; blink: number }[],
    seed: 1,
    start: 0,
  })

  // ResizeObserver for responsive doodle bounds
  useIso(() => {
    const el = worldRef.current
    if (!el) return
    const s = sim.current
    const size = () => {
      const r = el.getBoundingClientRect()
      const ow = s.w
      const oh = s.h
      s.w = r.width
      s.h = r.height
      if (s.floaters.length !== doodleList.length || !ow) {
        s.floaters = doodleList.map((d, k) => ({
          x: (0.04 + 0.92 * ((k + hash(k * 9.1) * 0.8) / Math.max(1, doodleList.length))) * r.width,
          y: (0.02 + hash(k * 3.3) * 0.56) * r.height,
          vx: 0,
          vy: 0,
          rot: (hash(k * 1.7) - 0.5) * 50,
          vr: (hash(k * 6.1) - 0.5) * 30,
          fall: 9 + hash(k * 2.9) * 16,
          phase: hash(k * 8.3) * Math.PI * 2,
          pop: 0,
        }))
      } else if (ow && oh) {
        for (const f of s.floaters) {
          f.x *= r.width / ow
          f.y *= r.height / oh
        }
      }
      paintDoodles()
    }
    size()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(size)
    ro.observe(el)
    return () => ro.disconnect()
  }, [doodleList])

  const paintDoodles = () => {
    const s = sim.current
    const k = clamp(s.w / 1100, 0.5, 1)
    for (let i = 0; i < s.floaters.length; i++) {
      const el = doodleRefs.current[i]
      const f = s.floaters[i]
      if (!el || !f) continue
      let sc = k
      let op = 1
      if (f.pop > 0) {
        const age = 1.4 - f.pop
        sc = k * (1 + Math.min(1, age / 0.3) * 0.7)
        op = Math.max(0, 1 - age / 0.3)
      }
      el.style.transform = `translate3d(${f.x.toFixed(1)}px,${f.y.toFixed(1)}px,0) rotate(${f.rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`
      el.style.opacity = String(op)
    }
  }

  // Accessibility: Reduced Motion
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const on = () => setReduced(mq.matches)
    on()
    mq.addEventListener?.("change", on)
    return () => mq.removeEventListener?.("change", on)
  }, [])

  // Viewport trigger via IntersectionObserver
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const s = sim.current
    if (typeof IntersectionObserver === "undefined") {
      s.visible = true
      setPlay(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          s.visible = e.isIntersecting
          if (e.isIntersecting && e.intersectionRatio > 0.1) setPlay(true)
        }
      },
      { threshold: [0, 0.1, 0.3] },
    )
    io.observe(root)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    if (play && !sim.current.start) sim.current.start = performance.now()
  }, [play])

  // Living simulation loop (Eye tracking, blinking, line-boil, particle physics)
  React.useEffect(() => {
    if (typeof window === "undefined") return
    const s = sim.current
    let raf = 0
    let last = performance.now()
    let boilAt = 0
    let boil = 0

    const rand = () => {
      s.seed = (s.seed * 16807) % 2147483647
      return s.seed / 2147483647
    }

    const svgPoint = (svg: SVGSVGElement, cx: number, cy: number) => {
      const m = svg.getScreenCTM()
      if (!m) return null
      const inv = m.inverse()
      return { x: inv.a * cx + inv.c * cy + inv.e, y: inv.b * cx + inv.d * cy + inv.f }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!s.visible || document.hidden) {
        last = now
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now / 1000
      const svg = svgRef.current
      const world = worldRef.current

      // Gaze & blinking calculation
      let target: { x: number; y: number } | null = null
      if (svg && s.inside && interactive) target = svgPoint(svg, s.px, s.py)

      for (let c = 0; c < placed.length; c++) {
        const p = placed[c]
        const g = (s.gaze[c] ||= {
          x: 0,
          y: 0,
          tx: 0,
          ty: 0,
          next: 0,
          blinkAt: t + 1 + hash(c * 3.7) * 3,
          blink: 0,
        })

        if (!target && t > g.next) {
          const other = placed[(c + 1 + Math.floor(rand() * Math.max(1, placed.length - 1))) % placed.length]
          if (other && rand() < 0.45) {
            g.tx = other.x
            g.ty = other.y - 60 * other.scale
          } else {
            g.tx = p.x + (rand() - 0.5) * 900
            g.ty = p.y - 80 * p.scale + (rand() - 0.5) * 500
          }
          g.next = t + 1.4 + rand() * 2.6
        }

        if (t > g.blinkAt) {
          g.blink = 0.16
          g.blinkAt = t + 2.2 + rand() * 4
        }
        g.blink = Math.max(0, g.blink - dt)
        const lid = g.blink > 0 ? 0.12 + (Math.abs(g.blink - 0.08) / 0.08) * 0.88 : 1
        const eyes = eyeRefs.current[c] || []

        for (let e = 0; e < p.art.eyes.length; e++) {
          const eye = p.art.eyes[e]
          const ex = p.x + eye.x * p.scale * p.flip
          const ey = p.y + eye.y * p.scale
          const tx = target ? target.x : g.tx
          const ty = target ? target.y : g.ty
          const o = lookAt(ex, ey, tx, ty, eye.max, 220)
          const ref = eyes[e]
          if (!ref) continue
          const key = "_o" + e
          const prev = (g as unknown as { [k: string]: { x: number; y: number } })[key] || { x: 0, y: 0 }
          const ease = Math.min(1, dt * (target ? 14 : 6))
          const nx = prev.x + (o.x * p.flip - prev.x) * ease
          const ny = prev.y + (o.y - prev.y) * ease
          ;(g as unknown as { [k: string]: { x: number; y: number } })[key] = { x: nx, y: ny }

          if (ref.pupil) ref.pupil.setAttribute("transform", `translate(${nx.toFixed(2)} ${ny.toFixed(2)})`)
          if (ref.blink)
            ref.blink.setAttribute("transform", `translate(0 ${(eye.y * (1 - lid)).toFixed(2)}) scale(1 ${lid.toFixed(3)})`)
        }
      }

      // Doodle physics update
      if (world && s.floaters.length) {
        const started = play && s.start ? now - s.start > tl.doodles || reduced : false
        if (started) {
          const r = world.getBoundingClientRect()
          const px = s.inside && interactive ? s.px - r.left : NaN
          const py = s.inside && interactive ? s.py - r.top : NaN
          if (!reduced) for (const f of s.floaters) stepFloater(f, dt, t, s.w, s.h, px, py, 110, rand)
          paintDoodles()
        }
      }

      // Line boil: 3 alternating hand-drawn displacement maps at ~8fps
      if (!reduced && now - boilAt > 125) {
        boilAt = now
        boil = (boil + 1) % 3
        const f = `url(#${uid}-boil${boil})`
        for (const el of crewLayerRefs.current) if (el) el.setAttribute("filter", f)
      }
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [placed, play, reduced, interactive, uid, tl.doodles])

  React.useEffect(() => () => window.clearTimeout(talkTimer.current), [])

  const onPointerMove = (e: React.PointerEvent) => {
    const s = sim.current
    s.px = e.clientX
    s.py = e.clientY
    s.inside = true
  }

  const onPointerLeave = () => {
    sim.current.inside = false
  }

  const poke = (c: number) => {
    if (!interactive) return
    setTalking(c)
    setHopping(-1)
    requestAnimationFrame(() => setHopping(c))
    window.clearTimeout(talkTimer.current)
    talkTimer.current = window.setTimeout(() => {
      setTalking(-1)
      setHopping(-1)
    }, 2800)
  }

  const popDoodle = (k: number) => {
    if (!interactive) return
    const f = sim.current.floaters[k]
    if (f && f.pop <= 0) {
      f.pop = 1.4
      paintDoodles()
    }
  }

  const toTop = () => {
    if (typeof window === "undefined") return
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
  }

  const hatch = `url(#${uid}-hatch)`
  const vars = {
    "--dcf-bg": colors.background,
    "--dcf-ink": colors.ink,
    "--dcf-accent": colors.accent,
    "--dcf-soft": colors.soft,
    "--dcf-serif": serifFamily,
    "--dcf-display": fontFamily,
    minHeight: height,
  } as React.CSSProperties

  const pct = (v: number, base: number, span: number) => (((v - base) / span) * 100).toFixed(3) + "%"

  const renderCrew = (p: (typeof placed)[number], part: "body" | "front") => (
    <g
      key={p.i + part}
      transform={`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${(p.scale * p.flip).toFixed(4)} ${p.scale.toFixed(4)})`}
    >
      <g className={"dcf-arrive dcf-arrive-" + p.seat} style={{ "--d": tl.member(p.i) + "ms" } as React.CSSProperties}>
        <g className={"dcf-hopper" + (hopping === p.i ? " is-hop" : "")}>
          <g className={"dcf-art" + (p.art.idle ? " " + p.art.idle : "")} style={{ "--i": p.i } as React.CSSProperties}>
            {part === "body" ? (
              <>
                {p.art.body(hatch, colors.accent)}
                {p.art.eyes.map((eye, e) => (
                  <g
                    key={e}
                    ref={(el) => {
                      ;(eyeRefs.current[p.i] ||= [])[e] = {
                        ...(eyeRefs.current[p.i]?.[e] || { pupil: null }),
                        blink: el,
                      }
                    }}
                  >
                    {eye.r > 0 && <circle cx={eye.x} cy={eye.y} r={eye.r} />}
                    <g
                      ref={(el) => {
                        ;(eyeRefs.current[p.i] ||= [])[e] = {
                          ...(eyeRefs.current[p.i]?.[e] || { blink: null }),
                          pupil: el,
                        }
                      }}
                    >
                      <circle className="k" cx={eye.x} cy={eye.y} r={eye.pupil} />
                      <circle
                        className="dcf-glint"
                        cx={eye.x + eye.pupil * 0.35}
                        cy={eye.y - eye.pupil * 0.4}
                        r={eye.pupil * 0.32}
                      />
                    </g>
                  </g>
                ))}
              </>
            ) : (
              p.art.front?.()
            )}
          </g>
        </g>
      </g>
    </g>
  )

  return (
    <footer
      ref={rootRef}
      className={"dcf" + (className ? " " + className : "")}
      data-play={play || reduced ? "1" : "0"}
      data-interactive={interactive ? "1" : "0"}
      style={vars}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <style>{CSS}</style>

      {/* Top Header & Columns Navigation */}
      <div className="dcf-top dcf-rise" style={{ "--d": "0ms" } as React.CSSProperties}>
        <div className="dcf-brand-wrapper">
          <div className="dcf-brand">
            <span className="dcf-logo" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="24" height="24">
                <path
                  d="M6 26 C5 14 7 5 16 5 C25 5 27 14 26 26 C22 23 18 24 16 22 C14 24 10 23 6 26 Z"
                  fill="none"
                  stroke="var(--dcf-ink)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="13" r="2.2" fill="var(--dcf-accent)" />
                <circle cx="20" cy="13" r="2.2" fill="var(--dcf-accent)" />
              </svg>
            </span>
            <span className="dcf-brandname">{brand}</span>
          </div>

          {blurb && <p className="dcf-blurb">{blurb}</p>}

          {/* Live System Operational Pill */}
          {systemStatus && (
            <div className="dcf-status-pill">
              <span className="dcf-pulse-dot" />
              <span className="dcf-status-text">{systemStatus.statusText}</span>
              {systemStatus.latency && <span className="dcf-status-tag">{systemStatus.latency}</span>}
            </div>
          )}
        </div>

        {columns.length > 0 && (
          <nav className="dcf-cols" aria-label="Ghost AI Footer Navigation">
            {columns.map((col) => (
              <div className="dcf-col" key={col.title}>
                <h3 className="dcf-coltitle">{col.title}</h3>
                <ul>
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <FooterLinkItem link={l} className="dcf-link" />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        )}
      </div>

      {/* Living Doodle & Letter Stage */}
      <div className="dcf-world" ref={worldRef}>
        <div className="dcf-stage">
          <h2 className="dcf-sr">{wordmark}</h2>
          <svg
            ref={svgRef}
            className="dcf-svg"
            viewBox={`${view.x.toFixed(1)} ${view.y.toFixed(1)} ${view.w.toFixed(1)} ${view.h.toFixed(1)}`}
            aria-hidden="false"
            role="group"
            aria-label={`${wordmark} — autonomous crew`}
          >
            <defs>
              <pattern id={uid + "-hatch"} width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
                <line x1="0" y1="0" x2="0" y2="4.6" style={{ stroke: "var(--dcf-ink)" }} strokeWidth="1.25" />
              </pattern>

              {[0, 1, 2].map((k) => (
                <filter key={k} id={uid + "-boil" + k} x="-10%" y="-10%" width="120%" height="120%">
                  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={k * 7 + 3} result="n" />
                  <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
                </filter>
              ))}

              <filter id={uid + "-ink"} x="-4%" y="-6%" width="108%" height="112%">
                <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="11" result="edge" />
                <feDisplacementMap in="SourceGraphic" in2="edge" scale="5" xChannelSelector="R" yChannelSelector="G" result="rough" />
                <feTurbulence type="fractalNoise" baseFrequency="0.018 0.32" numOctaves="2" seed="4" result="streak" />
                <feColorMatrix in="streak" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 5.6" result="streakA" />
                <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="9" result="speck" />
                <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -24 7.0" result="speckA" />
                <feComposite in="streakA" in2="speckA" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="holes" />
                <feComposite in="rough" in2="holes" operator="out" />
              </filter>
            </defs>

            {/* Back layer (ground line & behind crew members) */}
            <g ref={(el) => void (crewLayerRefs.current[0] = el)}>
              <g className="dcf-ground">
                <path className="dcf-draw" pathLength={1} d={ground.d} style={{ "--d": tl.ground + "ms" } as React.CSSProperties} />
                <path className="dcf-tufts dcf-fade" d={ground.tufts} style={{ "--d": tl.ground + 500 + "ms" } as React.CSSProperties} />
                {ground.pebbles.map((pb, k) => (
                  <ellipse
                    key={k}
                    className="dcf-pebble dcf-fade"
                    cx={pb.x}
                    cy={pb.y}
                    rx={pb.r * 1.5}
                    ry={pb.r}
                    style={{ "--d": tl.ground + 600 + "ms" } as React.CSSProperties}
                  />
                ))}
              </g>
              {placed.filter((p) => p.seat === "behind").map((p) => renderCrew(p, "body"))}
            </g>

            {/* Stamped Dry-Brush Wordmark Letters */}
            {chars.map((c, i) =>
              c === " " ? null : (
                <g
                  key={i}
                  className="dcf-letter"
                  style={{
                    "--d": tl.letter(i) + "ms",
                    "--r": ((hash(i * 2.3) - 0.5) * 8).toFixed(2) + "deg",
                  } as React.CSSProperties}
                >
                  <g className="dcf-glyph">
                    <text
                      x={layout.x[i]}
                      y={0}
                      fontSize={FONT_SIZE}
                      fontWeight={900}
                      style={{ fontFamily }}
                      filter={`url(#${uid}-ink)`}
                    >
                      {c}
                    </text>
                  </g>
                  <path
                    className="dcf-dust"
                    d={`M${(layout.x[i] - 6).toFixed(1)} -6 l-16 -6 M${(layout.x[i] - 4).toFixed(1)} -16 l-12 -12 M${(
                      layout.x[i] +
                      layout.w[i] +
                      6
                    ).toFixed(1)} -6 l16 -6 M${(layout.x[i] + layout.w[i] + 4).toFixed(1)} -16 l12 -12`}
                  />
                </g>
              ),
            )}

            {/* Front crew layer */}
            <g ref={(el) => void (crewLayerRefs.current[1] = el)}>
              {placed.filter((p) => p.seat === "behind").map((p) => renderCrew(p, "front"))}
              {placed.filter((p) => p.seat !== "behind").map((p) => renderCrew(p, "body"))}
            </g>

            {/* Accessible interactive hit targets for poking */}
            {interactive &&
              placed.map((p) => {
                const bx = p.flip > 0 ? [p.art.box.l, p.art.box.r] : [-p.art.box.r, -p.art.box.l]
                const top = p.art.box.t
                const bottom = p.seat === "behind" ? -28 : p.art.box.b
                return (
                  <rect
                    key={"hit" + p.i}
                    className="dcf-hit"
                    x={p.x + bx[0] * p.scale}
                    y={p.y + top * p.scale}
                    width={(bx[1] - bx[0]) * p.scale}
                    height={(bottom - top) * p.scale}
                    rx={12}
                    role="button"
                    tabIndex={0}
                    aria-label={`${p.m.name || p.m.kind} (${p.m.role || "Agent"}): ${p.m.says || "Online"}`}
                    onClick={() => poke(p.i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        poke(p.i)
                      }
                    }}
                  />
                )
              })}
          </svg>

          {/* Interactive Speech Bubbles */}
          <div className="dcf-bubbles" aria-live="polite">
            {placed.map((p) =>
              talking === p.i && p.m.says ? (
                <div
                  key={p.i}
                  className={"dcf-bubble" + (p.x > view.x + view.w * 0.7 ? " is-left" : "")}
                  style={{
                    left: pct(p.x, view.x, view.w),
                    top: pct(p.y + p.art.box.t * p.scale - 10, view.y, view.h),
                  }}
                >
                  <div className="dcf-bubble-name">{p.m.name}</div>
                  <div className="dcf-bubble-text">{p.m.says}</div>
                </div>
              ) : null,
            )}
          </div>
        </div>

        {/* Floating Buoyant Doodles */}
        {doodleList.length > 0 && (
          <div className="dcf-doodles" aria-hidden="true">
            {doodleList.map((d, k) => (
              <div
                key={k}
                className="dcf-doodle"
                ref={(el) => void (doodleRefs.current[k] = el)}
                style={{ width: d.size, height: d.size, marginLeft: -d.size / 2, marginTop: -d.size / 2 }}
                onPointerDown={() => popDoodle(k)}
              >
                <span className="dcf-doodle-in" style={{ "--d": tl.doodles + k * 70 + "ms" } as React.CSSProperties}>
                  <svg viewBox="-16 -16 32 32" width={d.size} height={d.size}>
                    <Doodle kind={d.kind} accent={colors.accent} />
                  </svg>
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Tagline & Call-to-Action Buttons */}
        <div className="dcf-cta">
          <p className="dcf-tagline">
            {words.map((w, k) => (
              <span key={k} className="dcf-word" style={{ "--d": tl.word(k) + "ms" } as React.CSSProperties}>
                {w}{" "}
              </span>
            ))}
          </p>

          {actions.length > 0 && (
            <div className="dcf-actions">
              {actions.map((a, k) => {
                const inner = (
                  <>
                    {a.icon && <DoodleIcon kind={a.icon} accent={colors.accent} />}
                    <span>{a.label}</span>
                  </>
                )
                const cls = `dcf-btn dcf-pop ${a.variant === "outline" ? "is-outline" : "is-solid"}`
                const st = { "--d": tl.action(k) + "ms" } as React.CSSProperties
                return a.href ? (
                  <a key={a.label} className={cls} style={st} href={a.href} onClick={a.onClick}>
                    {inner}
                  </a>
                ) : (
                  <button key={a.label} type="button" className={cls} style={st} onClick={a.onClick}>
                    {inner}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Legal, Social & Back to Top Bar */}
      <div className="dcf-bar dcf-rise" style={{ "--d": "120ms" } as React.CSSProperties}>
        <p className="dcf-copy">{copyright}</p>

        {legal.length > 0 && (
          <ul className="dcf-inline">
            {legal.map((l) => (
              <li key={l.label}>
                <FooterLinkItem link={l} className="dcf-link" />
              </li>
            ))}
          </ul>
        )}

        {socials.length > 0 && (
          <ul className="dcf-inline dcf-socials">
            {socials.map((l) => (
              <li key={l.label}>
                <FooterLinkItem link={l} className="dcf-link" />
              </li>
            ))}
          </ul>
        )}

        {backToTop && (
          <button type="button" className="dcf-totop" onClick={toTop} aria-label="Back to top">
            <span>Back to top</span>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M12 19 C11 13 12.5 8 12 4 M6 9 C8 7 10 5 12 4 C14 5 16 7 18 9" />
            </svg>
          </button>
        )}
      </div>
    </footer>
  )
}

const CSS = `
.dcf {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: var(--dcf-bg);
  color: var(--dcf-ink);
  font-family: ui-sans-serif, system-ui, -apple-system, 'Inter', Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  --dcf-line: rgba(243, 244, 246, 0.08);
  --dcf-pad: clamp(16px, 4vw, 56px);
  border-top: 1px solid var(--dcf-line);
}

:where(.dcf) *, :where(.dcf) *::before, :where(.dcf) *::after {
  box-sizing: border-box;
}

:where(.dcf) a {
  color: inherit;
  text-decoration: none;
}

:where(.dcf) button {
  appearance: none;
  background: none;
  border: 0;
  padding: 0;
  margin: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

:where(.dcf) h2, :where(.dcf) h3, :where(.dcf) p, :where(.dcf) ul {
  margin: 0;
  padding: 0;
}

:where(.dcf) ul {
  list-style: none;
}

.dcf svg {
  max-width: none;
  overflow: visible;
}

.dcf :focus-visible {
  outline: 2px dashed var(--dcf-accent);
  outline-offset: 4px;
  border-radius: 6px;
}

.dcf-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Top Section Layout */
.dcf-top {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 2fr);
  column-gap: clamp(24px, 5vw, 80px);
  row-gap: 20px;
  padding: clamp(32px, 5vw, 64px) var(--dcf-pad) 0;
  max-width: 1360px;
  width: 100%;
  margin: 0 auto;
  position: relative;
  z-index: 3;
}

.dcf-brand-wrapper {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dcf-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.dcf-logo {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  border: 1.5px solid rgba(243, 244, 246, 0.16);
  background: rgba(255, 255, 255, 0.03);
  transform: rotate(-4deg);
  transition: transform 0.35s cubic-bezier(0.3, 1.6, 0.5, 1), border-color 0.2s;
}

.dcf-brand:hover .dcf-logo {
  transform: rotate(6deg) scale(1.08);
  border-color: var(--dcf-accent);
}

.dcf-brandname {
  font-weight: 800;
  font-size: 20px;
  letter-spacing: -0.02em;
  color: var(--dcf-ink);
}

.dcf-blurb {
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--dcf-soft);
  max-width: 36ch;
}

/* Live Status Indicator */
.dcf-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(243, 244, 246, 0.08);
  font-size: 12px;
  color: var(--dcf-soft);
  margin-top: 4px;
}

.dcf-pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dcf-accent);
  box-shadow: 0 0 8px var(--dcf-accent);
}

.dcf-status-tag {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(52, 211, 153, 0.12);
  color: var(--dcf-accent);
}

/* Column Links */
.dcf-cols {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
}

.dcf-coltitle {
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dcf-ink);
  margin-bottom: 14px;
  opacity: 0.9;
}

.dcf-col li {
  margin: 0 0 9px;
}

.dcf-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--dcf-soft);
  padding: 2px 0;
  transition: color 0.2s;
}

.dcf-link:hover {
  color: var(--dcf-ink);
}

.dcf-badge {
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  padding: 1px 5px;
  border-radius: 999px;
  background: var(--dcf-accent);
  color: #052e16;
  line-height: 1.2;
}

.dcf-squiggle {
  position: absolute;
  left: -2px;
  right: -2px;
  bottom: -4px;
  width: calc(100% + 4px);
  height: 6px;
  pointer-events: none;
}

.dcf-squiggle path {
  fill: none;
  stroke: var(--dcf-accent);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.dcf-link:hover .dcf-squiggle path,
.dcf-link:focus-visible .dcf-squiggle path {
  stroke-dashoffset: 0;
}

/* The Sketchbook World Stage */
.dcf-world {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: clamp(24px, 4vw, 48px) var(--dcf-pad) 0;
  max-width: 1360px;
  width: 100%;
  margin: 0 auto;
}

.dcf-stage {
  position: relative;
  z-index: 1;
}

.dcf-svg {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
  -webkit-user-select: none;
}

.dcf-svg text {
  fill: var(--dcf-ink);
}

.dcf-art {
  fill: var(--dcf-bg);
  stroke: var(--dcf-ink);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.dcf-art .n { fill: none; }
.dcf-art .k { fill: var(--dcf-ink); }
.dcf-art .a { fill: var(--dcf-accent); stroke: var(--dcf-ink); }
.dcf-art .o { fill: #fbbf24; }
.dcf-art .r { fill: #f87171; }
.dcf-art .thin { stroke-width: 1.5; }
.dcf-art .thick { stroke-width: 3.4; }
.dcf-art .dcf-glint { fill: var(--dcf-bg); stroke: none; }
.dcf-art .dcf-shadow { fill: #000000; stroke: none; opacity: 0.35; }

.dcf-ground path {
  fill: none;
  stroke: var(--dcf-ink);
  stroke-width: 2.4;
  stroke-linecap: round;
  opacity: 0.85;
}

.dcf-ground .dcf-tufts { stroke-width: 1.8; }
.dcf-pebble { fill: var(--dcf-bg); stroke: var(--dcf-ink); stroke-width: 1.6; }
.dcf-dust { fill: none; stroke: var(--dcf-ink); stroke-width: 3; stroke-linecap: round; opacity: 0; }
.dcf-hit { fill: transparent; stroke: none; cursor: pointer; outline: none; }

.dcf-glyph {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}

.dcf[data-interactive='1'] .dcf-glyph:hover {
  animation: dcf-jiggle 0.6s cubic-bezier(0.3, 1.5, 0.5, 1);
}

.dcf-art.dcf-bob { animation: dcf-bob 3.2s ease-in-out infinite; }
.dcf-art.dcf-sway { transform-box: fill-box; transform-origin: 50% 100%; animation: dcf-swing 4s ease-in-out infinite; }
.dcf-art.dcf-peck { transform-box: fill-box; transform-origin: 50% 100%; animation: dcf-peck 5.5s ease-in-out infinite; }
.dcf-tail { transform-box: fill-box; transform-origin: 0% 100%; animation: dcf-tail 2.8s ease-in-out infinite; }
.dcf-hopper { transform-box: fill-box; transform-origin: 50% 100%; }
.dcf-hopper.is-hop { animation: dcf-hop 0.62s cubic-bezier(0.3, 0.7, 0.4, 1); }
.dcf-arrive { transform-box: fill-box; transform-origin: 50% 100%; }

/* Hand-Drawn Comic Speech Bubbles */
.dcf-bubbles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 10;
}

.dcf-bubble {
  position: absolute;
  transform: translate(-50%, -100%) rotate(-1.5deg);
  transform-origin: 50% 100%;
  background: #181b20;
  color: var(--dcf-ink);
  border: 2px solid var(--dcf-accent);
  border-radius: 14px;
  padding: 8px 14px;
  font-size: 13px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6), 3px 3px 0 var(--dcf-accent);
  animation: dcf-bubble 0.32s cubic-bezier(0.3, 1.6, 0.5, 1) both;
  white-space: nowrap;
}

.dcf-bubble::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -9px;
  width: 14px;
  height: 14px;
  background: #181b20;
  border-right: 2px solid var(--dcf-accent);
  border-bottom: 2px solid var(--dcf-accent);
  transform: translateX(-50%) rotate(45deg);
}

.dcf-bubble.is-left {
  transform: translate(-85%, -100%) rotate(1.5deg);
  transform-origin: 85% 100%;
}

.dcf-bubble.is-left::after {
  left: 85%;
}

.dcf-bubble-name {
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--dcf-accent);
  margin-bottom: 2px;
}

.dcf-bubble-text {
  font-weight: 600;
  line-height: 1.3;
}

/* Floating Doodles */
.dcf-doodles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  overflow: hidden;
}

.dcf-doodle {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: auto;
  cursor: pointer;
  will-change: transform;
  touch-action: manipulation;
}

.dcf-doodle-in {
  display: block;
  width: 100%;
  height: 100%;
}

.dcf-doodle svg, .dcf-icon {
  display: block;
}

.dcf-doodle svg {
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.5));
}

/* CTA & Tagline */
.dcf-cta {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: clamp(24px, 3.5vw, 40px) 0 clamp(32px, 4.5vw, 54px);
  text-align: center;
}

.dcf-tagline {
  font-size: clamp(18px, 2.1vw, 24px);
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: -0.015em;
  max-width: 48ch;
  color: var(--dcf-ink);
}

.dcf-word {
  display: inline-block;
  white-space: pre;
}

.dcf-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
}

.dcf-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 48px;
  padding: 0 22px 0 18px;
  border-radius: 999px;
  font-size: 14.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  transition: transform 0.18s cubic-bezier(0.3, 1.4, 0.5, 1), box-shadow 0.18s;
}

.dcf-btn.is-outline {
  background: rgba(255, 255, 255, 0.03);
  color: var(--dcf-ink);
  border: 1.5px solid rgba(243, 244, 246, 0.18);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.dcf-btn.is-solid {
  background: var(--dcf-accent);
  color: #052e16;
  border: 1.5px solid var(--dcf-accent);
  box-shadow: 0 4px 16px rgba(52, 211, 153, 0.25);
}

.dcf-btn:hover {
  transform: translateY(-2px);
}

.dcf-btn.is-outline:hover {
  border-color: var(--dcf-accent);
  color: #ffffff;
}

.dcf-btn.is-solid:hover {
  box-shadow: 0 6px 22px rgba(52, 211, 153, 0.4);
}

.dcf-btn:active {
  transform: translateY(1px);
}

/* Bottom Bar */
.dcf-bar {
  position: relative;
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 28px;
  padding: 20px var(--dcf-pad) 24px;
  max-width: 1360px;
  width: 100%;
  margin: 0 auto;
  border-top: 1px solid var(--dcf-line);
  font-size: 13px;
}

.dcf-copy {
  color: var(--dcf-soft);
  margin-right: auto;
}

.dcf-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
}

.dcf-inline .dcf-link {
  font-size: 13px;
}

.dcf-socials .dcf-link {
  color: var(--dcf-ink);
  font-weight: 600;
}

.dcf-totop {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(243, 244, 246, 0.12);
  background: rgba(255, 255, 255, 0.02);
  color: var(--dcf-soft);
  transition: color 0.2s, border-color 0.2s, transform 0.2s;
}

.dcf-totop svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.dcf-totop:hover {
  color: var(--dcf-ink);
  border-color: var(--dcf-accent);
  transform: translateY(-2px);
}

/* Animation Choreography */
.dcf[data-play='0'] .dcf-letter,
.dcf[data-play='0'] .dcf-arrive,
.dcf[data-play='0'] .dcf-word,
.dcf[data-play='0'] .dcf-pop,
.dcf[data-play='0'] .dcf-rise,
.dcf[data-play='0'] .dcf-fade,
.dcf[data-play='0'] .dcf-doodle-in {
  opacity: 0;
}

.dcf[data-play='0'] .dcf-draw {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}

.dcf-letter {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}

.dcf[data-play='1'] .dcf-letter { animation: dcf-stamp 0.62s cubic-bezier(0.2, 0.8, 0.25, 1.15) var(--d) both; }
.dcf[data-play='1'] .dcf-dust { animation: dcf-dust 0.5s ease-out calc(var(--d) + 0.22s) both; }
.dcf[data-play='1'] .dcf-draw { stroke-dasharray: 1; animation: dcf-draw 1.1s cubic-bezier(0.6, 0, 0.3, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-fade { animation: dcf-fade 0.6s ease-out var(--d) both; }
.dcf[data-play='1'] .dcf-arrive-front { animation: dcf-rise-up 0.75s cubic-bezier(0.3, 1.5, 0.5, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-arrive-top { animation: dcf-plop 0.8s cubic-bezier(0.3, 0.9, 0.4, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-arrive-behind { animation: dcf-peek 0.9s cubic-bezier(0.3, 1.4, 0.5, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-word { animation: dcf-word 0.6s cubic-bezier(0.2, 0.8, 0.3, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-pop { animation: dcf-popin 0.55s cubic-bezier(0.3, 1.6, 0.5, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-rise { animation: dcf-fadeup 0.7s cubic-bezier(0.2, 0.8, 0.3, 1) var(--d) both; }
.dcf[data-play='1'] .dcf-doodle-in { animation: dcf-fade 0.6s ease-out var(--d) both; }

@keyframes dcf-stamp {
  0% { opacity: 0; transform: translateY(-34%) scale(1.28) rotate(var(--r)); }
  55% { opacity: 1; transform: translateY(2%) scale(0.95, 1.05) rotate(0deg); }
  75% { transform: translateY(0) scale(1.04, 0.95); }
  100% { opacity: 1; transform: none; }
}

@keyframes dcf-dust {
  0% { opacity: 0; stroke-dasharray: 0 40; }
  30% { opacity: 0.9; }
  100% { opacity: 0; stroke-dasharray: 14 40; stroke-dashoffset: -16; }
}

@keyframes dcf-draw { to { stroke-dashoffset: 0; } }
@keyframes dcf-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes dcf-rise-up {
  0% { opacity: 0; transform: translateY(30%) scale(0.7, 0.3); }
  45% { opacity: 1; transform: translateY(-8%) scale(0.92, 1.12); }
  70% { transform: translateY(0) scale(1.08, 0.92); }
  100% { opacity: 1; transform: none; }
}

@keyframes dcf-plop {
  0% { opacity: 0; transform: translateY(-90%); }
  50% { opacity: 1; transform: translateY(0) scale(1.1, 0.86); }
  68% { transform: translateY(-10%) scale(0.96, 1.04); }
  84% { transform: translateY(0) scale(1.03, 0.97); }
  100% { opacity: 1; transform: none; }
}

@keyframes dcf-peek {
  0% { opacity: 0; transform: translateY(55%); }
  60% { opacity: 1; transform: translateY(-6%); }
  100% { opacity: 1; transform: none; }
}

@keyframes dcf-word {
  from { opacity: 0; transform: translateY(0.6em) rotate(2deg); }
  to { opacity: 1; transform: none; }
}

@keyframes dcf-popin {
  0% { opacity: 0; transform: translateY(10px) scale(0.6); }
  100% { opacity: 1; transform: none; }
}

@keyframes dcf-fadeup {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
}

@keyframes dcf-jiggle {
  0% { transform: none; }
  25% { transform: rotate(-3deg) scale(1.03, 0.97); }
  50% { transform: rotate(2deg) translateY(-2%); }
  75% { transform: rotate(-1deg); }
  100% { transform: none; }
}

@keyframes dcf-hop {
  0% { transform: none; }
  18% { transform: scale(1.12, 0.84); }
  45% { transform: translateY(-28%) scale(0.94, 1.08); }
  72% { transform: translateY(0) scale(1.1, 0.88); }
  86% { transform: scale(0.97, 1.03); }
  100% { transform: none; }
}

@keyframes dcf-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes dcf-swing { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(2.5deg); } }
@keyframes dcf-peck {
  0%, 62%, 100% { transform: none; }
  66% { transform: rotate(14deg) translateY(2px); }
  70% { transform: none; }
  74% { transform: rotate(12deg) translateY(2px); }
  78% { transform: none; }
}
@keyframes dcf-tail { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-12deg); } }
@keyframes dcf-bubble { from { opacity: 0; transform: translate(-50%, -90%) scale(0.8); } to { opacity: 1; transform: translate(-50%, -100%) scale(1); } }
@keyframes dcf-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(0.85); } }

@media (max-width: 900px) {
  .dcf-top {
    grid-template-columns: 1fr;
    row-gap: 24px;
  }
  .dcf-cols {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }
}

@media (max-width: 520px) {
  .dcf-cols {
    grid-template-columns: 1fr;
  }
  .dcf-btn {
    width: 100%;
    justify-content: center;
  }
  .dcf-totop span {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dcf *, .dcf *::before, .dcf *::after {
    animation: none !important;
    transition: none !important;
  }
  .dcf .dcf-letter,
  .dcf .dcf-arrive,
  .dcf .dcf-word,
  .dcf .dcf-pop,
  .dcf .dcf-rise,
  .dcf .dcf-fade,
  .dcf .dcf-doodle-in {
    opacity: 1 !important;
  }
  .dcf .dcf-draw { stroke-dashoffset: 0 !important; }
  .dcf .dcf-dust { opacity: 0 !important; }
}
`

export default GhostDoodleFooter
