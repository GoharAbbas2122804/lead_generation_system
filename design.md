# Ghost Lead Hunter — Obsidian Command-Center Design System

> Precision editorial telemetry on obsidian surfaces

**Theme:** dark  
**Approach:** Approach A — Obsidian Command-Center Tokenized  
**Target Stack:** Next.js 16, React 19, Tailwind CSS v4, GSAP, Framer Motion, Lenis

Ghost Lead Hunter pairs editorial restraint (`Newsreader` display serif at regular 400 weight, `Inter` body sans, `JetBrains Mono` telemetry) with an obsidian dark command-center surface hierarchy (`#0a0c0f` void, `#121316` carbon, `#181b20` obsidian). Color is strictly rationed: 95% achromatic obsidian surfaces and bone/slate ink, with `#34d399` emerald signal reserved for primary actions and verified telemetry within a strict 5% viewport budget.

---

## Tokens — Surfaces & Ink

| Token | Value | Role |
|---|---|---|
| `--surface-void` | `#0a0c0f` | Primary canvas / void background |
| `--surface-carbon` | `#121316` | Card surfaces, feature panels, secondary backgrounds |
| `--surface-obsidian` | `#181b20` | Elevated drawers, popovers, interactive controls, input fills |
| `--surface-hairline` | `rgba(243, 244, 246, 0.08)` | 1px structural borders and dividers |
| `--ink-primary` | `#f3f4f6` | Bone ink — display headings, primary body copy, active states |
| `--ink-secondary` | `#9ca3af` | Slate ink — muted copy, metadata, secondary navigation |
| `--ink-tertiary` | `#6b7280` | Tertiary labels, placeholders, disabled text |

## Tokens — Signal Palette (Strict 5% Viewport Budget)

| Token | Value | Role |
|---|---|---|
| `--signal-emerald` | `#34d399` | Primary CTA fill, live verified SMTP/DNS indicator |
| `--signal-emerald-ink` | `#052e16` | High-contrast ink on `--signal-emerald` fill (≥ 7:1 contrast) |
| `--signal-amber` | `#fbbf24` | Catch-all SMTP / partial DNS warning |
| `--signal-crimson` | `#f87171` | Bounce / complaint / missing DNS error |

## Legacy Compatibility Aliases

Untouched dashboard routes (`/dashboard/pipeline`, `/dashboard/brain`, `/admin`) consume legacy `--color-*` aliases and `.button-primary`. These aliases map directly to the Obsidian token set in `app/globals.css`:

- `--color-void: var(--surface-void)`
- `--color-carbon: var(--surface-carbon)`
- `--color-obsidian: var(--surface-obsidian)`
- `--color-bone: var(--ink-primary)`
- `--color-slate: var(--ink-secondary)`
- `--color-mist: var(--ink-primary)`
- `--color-fog: var(--ink-secondary)`
- `--color-ash: var(--ink-tertiary)`
- `--color-signal: var(--signal-emerald)`
- `--color-signal-ink: var(--signal-emerald-ink)`

---

## Tokens — Typography

Fonts are loaded via `next/font/google` in `app/layout.tsx` (`--font-serif` for Newsreader, `--font-inter` for Inter, `--font-jetbrains-mono` for JetBrains Mono).

| Token | Family | Weight | Usage & Constraints |
|---|---|---|---|
| `--font-display` | `Newsreader`, `ui-serif`, `Georgia`, serif | `400` | Exclusive to H1/H2 display & section headlines. Weight stays at `400` across every scale; tight tracking `-0.025em`; `text-wrap: balance`. Never bold (`600+`) or semibold (`500`). |
| `--font-body` | `Inter`, system-ui, sans-serif | `400`, `500` | Body, UI, and navigation copy. `16px` default, `1.5` line-height. Labels one step smaller in sentence case — **never** tracked uppercase. |
| `--font-mono` | `JetBrains Mono`, `ui-monospace`, monospace | `400`, `500` | Strictly reserved for domain telemetry, DNS TXT payloads, SMTP handshake traces, latency numbers, and spintax expressions. |

### Type Scale

| Role | Token | Size | Line Height | Letter Spacing |
|---|---|---|---|---|
| Caption | `--text-caption` | `14px` | `1.5` (`--leading-caption`) | `0` |
| Body | `--text-body` | `16px` | `1.5` (`--leading-body`) | `0` |
| Body Large | `--text-body-lg` | `18px` | `1.4` (`--leading-body-lg`) | `-0.009em` |
| Subheading | `--text-subheading` | `22px` | `1.4` (`--leading-subheading`) | `-0.01em` |
| Heading Small | `--text-heading-sm` | `26px` | `1.25` (`--leading-heading-sm`) | `-0.23px` (`--tracking-heading-sm`) |
| Heading | `--text-heading` | `44px` | `1.25` (`--leading-heading`) | `-0.66px` (`--tracking-heading`) |
| Heading Large | `--text-heading-lg` | `64px` | `1.2` (`--leading-heading-lg`) | `-0.96px` (`--tracking-heading-lg`) |
| Display | `--text-display` | `84px` | `1.15` (`--leading-display`) | `-2px` (`--tracking-display`) |

---

## Tokens — Spacing, Radii & Controls

- **Base unit:** `4px` (`--spacing-4` through `--spacing-160`)
- **Layout:** `--page-max-width: 1200px`, `--section-gap: 80px`, `--card-padding: 24px`, `--element-gap: 8px`
- **Card Radius:** `24px` (`--radius-cards`)
- **Elevated Card / Modal Radius:** `20px` (`--radius-elevatedcards`)
- **Input / Small Card Radius:** `16px` (`--radius-inputs`)
- **Image Radius:** `12px` (`--radius-images`)
- **Button / Pill / Badge Radius:** `9999px` (`--radius-buttons`)
- **Control Heights:**
  - Marketing & hero controls: `44px` (`--control-height-marketing`)
  - Dense application table controls: `36px` (`--control-height-app`)

---

## Hallmark Floor Constraints

All new and refactored UI in `lead_generation_system` MUST enforce the Hallmark Floor:

### Do
- Reference CSS custom properties (`var(--surface-*)`, `var(--ink-*)`, `var(--signal-*)`, `var(--font-*)`) or Tailwind `@theme` tokens exclusively in TSX/CSS components.
- Keep `Newsreader` at weight `400` across all display sizes with `text-wrap: balance`.
- Keep `--signal-emerald` (`#34d399`) within a strict 5% viewport budget and pair emerald fills with `--signal-emerald-ink` (`#052e16`) for ≥ 7:1 contrast.
- Pair `44px` pill primary buttons (`9999px` radius) with `44px` ghost pill secondary buttons on marketing surfaces; use `36px` height on dense dashboard tables.
- Scope scroll-reveal hidden initial state under `.js-ready .reveal-up` so SSR and no-JS environments always render visible content (`opacity: 1`).
- Use `overflow-x: clip` on `html` and `body` to prevent `375px` mobile horizontal overflow without breaking `position: sticky`.
- Animate `transform` and `opacity` only, with explicit `:focus-visible` outlines and full `@media (prefers-reduced-motion: reduce)` parity.

### Don't (Anti-Slop Rules)
- **Zero literal hex colors or `font-family` literals** outside `:root` / `@theme` in `app/globals.css`.
- **No purple-to-blue or cyan-on-dark gradients.**
- **No eyebrow labels** above headings, and **no tracked-uppercase labels** under `16px`.
- **No middle-dot (`·`) joined meta strings** or arrows glued inline to link labels.
- **No invented testimonials, customer logos, or fake metrics.**
- **No card-in-card nesting** and **no hand-drawn OS/browser traffic-light dots.**
- **No fake health/verification badges:** never display "SPF Verified" or "100% Deliverable" without live DNS/SMTP/webhook confirmation.
- **No `transition: all`** or layout-thrashing animations (`width`, `height`, `top`, `left` transitions on scroll).

---

## Quick Start Reference

### CSS Custom Properties (`:root`)

```css
:root {
  /* Surfaces */
  --surface-void: #0a0c0f;
  --surface-carbon: #121316;
  --surface-obsidian: #181b20;
  --surface-hairline: rgba(243, 244, 246, 0.08);

  /* Ink */
  --ink-primary: #f3f4f6;
  --ink-secondary: #9ca3af;
  --ink-tertiary: #6b7280;

  /* Signals */
  --signal-emerald: #34d399;
  --signal-emerald-ink: #052e16;
  --signal-amber: #fbbf24;
  --signal-crimson: #f87171;

  /* Typography */
  --font-display: var(--font-serif), ui-serif, Georgia, Cambria, "Times New Roman", Times, serif;
  --font-body: var(--font-inter), "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  /* Radii & Controls */
  --radius-cards: 24px;
  --radius-elevatedcards: 20px;
  --radius-inputs: 16px;
  --radius-images: 12px;
  --radius-buttons: 9999px;
  --control-height-marketing: 44px;
  --control-height-app: 36px;
}
```

### Progressive Reveal & Reduced Motion

```css
.reveal-up {
  opacity: 1;
  transform: none;
}

.js-ready .reveal-up {
  opacity: 0;
  transform: translateY(16px);
  transition: opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
}

.js-ready .reveal-up.is-visible {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .js-ready .reveal-up {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
```
