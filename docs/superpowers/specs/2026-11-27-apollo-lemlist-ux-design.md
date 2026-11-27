# Design Document: Ghost Lead Hunter — Apollo & Lemlist Architecture, UI/UX & Acquisition Overhaul

**Date:** 2026-11-27  
**Status:** Ready for User Approval (Builder-Checked)  
**Selected Approach:** Approach A — Obsidian Command-Center Tokenized (across Track 1 → Track 2 → Track 3)  
**Target Repository:** `lead_generation_system` (Next.js 16, React 19, Tailwind v4, GSAP, Framer Motion, Lenis, Prisma) + `scraper_backend` (Bun/Node)

---

## 1. Intent & Why

Ghost Lead Hunter already possesses deep backend and systems engineering infrastructure: a Rust SIMD `RoaringBitmap` search daemon (`ghost-search`), a Rust fleet observability agent (`ghost-sentry`), RFC-5321 live SMTP socket verification (`lib/scraper/smtp-verifier.ts`), Hunter/Apollo/SerpApi waterfall enrichment (`lib/enrichment/waterfall.ts`), multi-inbox rotation (`MultiInboxPoolCockpit`), Spintax variation (`lib/email/spintax.ts`), and autonomous ReAct agents (`Ghost Scout` and `Ghost Closer`).

However, the user-facing experience falls short of **Apollo.io** and **Lemlist** in three critical areas:
1. **Product-Led Acquisition (Landing Page):** Visitors see static hardcoded specimens (`DIRECTORY_SPECIMENS`) instead of experiencing live database search and email personalization before signing up. Furthermore, `landing-page-client.tsx` currently drifts from strict Hallmark Floor compliance (inline hexes, decorative pulse dots, generic copy seams).
2. **Search & Verification Transparency (B2B Prospector & Scraper):** Apollo wins because users see real-time facet counts, command-palette (`Cmd+K`) filtering, and instant verification proof (SMTP handshake traces + waterfall hits) inside a split-pane dossier without switching pages.
3. **Visual Outbound & Deliverability Confidence (Email Studio):** Lemlist wins because complex sequences are visual flowcharts with conditional branching (`Opened`, `Replied`, `Bounced`), emails preview dynamic personalized graphics in-situ, and domain deliverability is crystal clear via a 0–100 radial health gauge backed by live DNS checks (SPF, DKIM, DMARC, MX) and an automated bounce flywheel.

This design unifies the visual token system around Approach A (**Obsidian Command-Center Tokenized**) and systematically delivers all three tracks in sequence while enforcing **Hallmark** craftsmanship (zero AI slop, zero literal hexes outside `:root`, zero eyebrows/middle-dots, `prefers-reduced-motion` safety, and `.js`-scoped progressive reveals).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
* **Token Unification:** Update `lead_generation_system/design.md` and `app/globals.css` `:root` to formalize the Obsidian Command-Center token set (`--color-void`, `--color-carbon`, `--color-obsidian`, `--color-bone`, `--color-slate`, `--color-signal`, `--color-signal-ink`) so zero literal hex colors or untokenized fonts appear in new or refactored components.
* **Track 1 — Public Landing Page & PLG Acquisition (`/`, `/login`, `/signup`):**
  * Replace static `DIRECTORY_SPECIMENS` with a real live search preview calling `/api/b2b-database/search?preview=true&limit=5` and `/api/b2b-database/facets`, server-masking email local-parts and last 4 phone digits for unauthenticated visitors and linking directly to `/signup?claim=<query>`.
  * Provide a tabbed Interactive Product Workbench inside the hero/showcase (Tab 1: *Live B2B Prospector*, Tab 2: *Spintax & Dynamic Card Preview*, Tab 3: *Deliverability & Pipeline*) powered by real `lib/email/spintax` execution—not mock strings.
  * Choreograph page motion with GSAP ScrollTrigger + Lenis + Framer Motion respecting `prefers-reduced-motion: reduce` and `.js`-scoped visibility so SSR/no-JS never renders blank sections.
* **Track 2 — Apollo-Style Prospector, Facet Rail & Verification Dossier (`/dashboard/database`, `/dashboard/scraper`, `/dashboard/leads`):**
  * Add a global `Cmd+K` / `Ctrl+K` Command Search Bar + horizontal instant facet pill bar displaying live counts from `/api/b2b-database/facets`.
  * Upgrade `CompanyInspectorDrawer` (and attach it directly inside `B2BDatabaseExplorer` as a slide-out split-pane dossier) with 4 tabs: **Overview**, **Waterfall & SMTP Proof** (triggering `/api/enrichment/waterfall` and `/api/leads/verify-email` with step-by-step MX/HELO/RCPT TO trace), **Tech Signals** (`/api/leads/detect-tech`), and **ICP Scoring** (`LeadScoreGauge` + `LeadScoreSimulator`).
  * Modularize `app/dashboard/scraper/page.tsx` (currently 1,049 lines) into focused components showing per-source yield, proxy pool rotation health from `/api/backend-health`, and live telemetry logs.
* **Track 3 — Lemlist-Style Visual Sequence Flowchart, Dynamic Personalization & Deliverability Cockpit (`/dashboard/email`):**
  * Decompose the 2,146-line `app/dashboard/email/page.tsx` monolith into modular components under `components/email/`.
  * Build a custom SVG/CSS **Visual Sequence Flowchart Builder** (`sequence-flowchart-builder.tsx`) with conditional branches (*If Opened*, *If Replied → Ghost Closer*, *If Bounced → Suppress*) mapped to the existing Prisma `Sequence.steps` JSON schema (with backward compatibility for single-step `Campaign` runs).
  * Build an **HTML5 Canvas / SVG Dynamic Personalization Card Generator** (`dynamic-personalization-preview.tsx`) that renders prospect-specific audit preview cards (overlaying `{{businessName}}`, `{{city}}`, and detected tech gaps) directly inside the composer.
  * Upgrade `MultiInboxPoolCockpit` into a **Deliverability Health Cockpit** featuring a custom SVG **0–100 Radial Deliverability Score Gauge**, live DNS audit (`POST /api/email-engine/dns-check` checking MX, SPF, DMARC, DKIM via `node:dns/promises`), per-inbox warmup ramp configuration, and a **Pre-Flight Launch Checklist Modal** (`campaign-preflight-modal.tsx`).
  * Close the **Bounce Flywheel** in `app/api/webhooks/resend/route.ts` so `email.bounced` and `email.complained` events automatically suppress the address via `lib/email/suppression.ts` and mark the lead `isEmailVerified = false`.

### Non-Goals
* Adding heavy third-party flowchart libraries (`reactflow` / `@xyflow/react`) or headless image-rendering servers (Puppeteer screenshot workers for email images); our SVG/CSS node canvas and Canvas/SVG dynamic preview meet YAGNI without adding dependency weight.
* Rebuilding existing Rust engines (`ghost-search`, `ghost-sentry`) or existing backend scrapers in `scraper_backend`.
* Shipping paid Stripe billing or automated peer-to-peer warmup cron daemons (Lemwarm-style external inbox pools require external seed accounts; we compute authentic health scores from real DNS records, quota utilization, and webhook bounce/reply metrics).

### Anti-Goals (Hallmark Floor & Craft Rejections)
* **No AI Slop:** No purple-to-blue or cyan-on-dark gradients (`2a`), no eyebrows (`54`), no tracked-caps labels (`67`), no middle-dot meta strings or arrows glued to labels (`63`), no invented testimonials, customer logos, or fake metrics (`46a`), no card-in-card nesting (`4`), no hand-drawn fake OS/browser traffic lights (`47a`).
* **No Fake Sends or Fake Health:** Never display "SPF Verified" or "100% Deliverable" unless `node:dns/promises` or the SMTP/webhook check actually returned that result (`70`).
* **No `transition: all` or layout-thrashing animations:** Animate only `transform` and `opacity` (`10a`), and provide explicit `:focus-visible` outlines (`26a`) and `prefers-reduced-motion: reduce` overrides (`27`).

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **A. Obsidian Command-Center Tokenized** | Formalize `#0a0c0f` void / `#121316` carbon / `#f3f4f6` bone / `#34d399` emerald signal into `:root` tokens and `design.md`; rebuild Landing, Prospector, and Email Studio cohesively on one dark system. | Requires updating `design.md` from Steep Light to Obsidian Dark, and stripping inline hexes across refactored pages; zero light/dark clash across login and dashboard. | **Selected** |
| **B. True Steep Editorial Light** | Revert `globals.css`, landing page, and all dashboard screens back to `#ffffff` Paper White & `#fbe1d1` Blush Peach. | Strong editorial contrast, but requires restyling every already-built dark dashboard screen (`FleetPulse`, `MultiInboxPoolCockpit`, `AgentThoughtDrawer`). | Rejected |
| **C. Hybrid Light Marketing + Dark App** | Light Steep landing page, dark Obsidian dashboard. | Product workbench widgets on the landing page clash with the dark dashboard UI after login. | Rejected |

---

## 4. Technical Architecture & Component Design

### 4.1 Design System & Token Lock (`design.md` + `app/globals.css`)
Update `design.md` and `app/globals.css` `:root` so every color, radius, and spacing token is explicit and referenced via CSS custom properties / Tailwind v4 `@theme` tokens:
* **Surface Tokens:**
  * `--surface-void: #0a0c0f` (primary canvas)
  * `--surface-carbon: #121316` (card surface)
  * `--surface-obsidian: #181b20` (elevated drawer / popover)
  * `--surface-hairline: rgba(243, 244, 246, 0.08)` (1px structural borders)
* **Ink Tokens:**
  * `--ink-primary: #f3f4f6` (headings, primary body)
  * `--ink-secondary: #9ca3af` (muted copy, metadata)
  * `--ink-tertiary: #6b7280` (placeholders, disabled)
* **Signal Tokens (Strict 5% Viewport Budget):**
  * `--signal-emerald: #34d399` (primary action accent, live verified indicator)
  * `--signal-emerald-ink: #052e16` (high-contrast text on emerald fill, $\ge 7:1$ contrast)
  * `--signal-amber: #fbbf24` (catch-all / partial DNS warning)
  * `--signal-crimson: #f87171` (bounce / missing DNS error)
* **Typography:**
  * `--font-display`: `Newsreader` (serif weight 400, tight display tracking `-0.025em`, balanced wrapping)
  * `--font-body`: `Inter` (16px default, 1.5 leading; labels one step smaller in sentence case, **never** tracked uppercase)
  * `--font-mono`: `JetBrains Mono` (strictly reserved for domain telemetry, DNS TXT payloads, SMTP logs, latency numbers, and spintax expressions)
* **Radii & Controls:** Cards `24px` (`--radius-cards`), Inputs `16px`, Buttons `9999px` (`--radius-buttons`), shared `44px` control height on marketing, `36px` on dense app tables.

---

### 4.2 Track 1 — Public Landing Page & PLG Acquisition Funnel

#### Files Touched
* `lead_generation_system/app/landing-page-client.tsx` (refactored into clean sections + modular preview widgets)
* `lead_generation_system/components/landing/interactive-workbench.tsx` (new)
* `lead_generation_system/components/landing/sequence-demo-panel.tsx` (new)
* `lead_generation_system/app/api/b2b-database/search/route.ts` (add `?preview=true` projection & masking, plus `excludeTech` negative filtering)
* `lead_generation_system/app/login/page.tsx` & `lead_generation_system/app/signup/page.tsx` (preserve `?claim=<query>` through registration & redirect to `/dashboard/database?q=<query>`)

#### Functional & Visual Mechanics
1. **Masthead (`nav`):** Single edge-aligned transparent bar (`height: 64px`), `GhostLogo` + wordmark left, 3 concise section links center (`Directory`, `Sequences`, `Deliverability`), 1 action right (`Sign in` ghost link + `Start free` primary pill). No blur-heavy glass clutter, no status dots.
2. **Hero Stage (Fits 1280×800 without scrolling):**
   * **Headline:** *"Find verified buyers. Land in primary."* (6 words, `Newsreader` 400, roman, no italic inline word, `text-wrap: balance`).
   * **Subhead:** One sentence ($\le 14$ words) explaining the unified B2B search, SMTP proof, and outbound engine.
   * **Primary Action + Inline Search Hook:** Direct Apollo-style live search input (`"Dentists in Miami"`, `"HVAC in Austin"`) paired with a `44px` primary pill CTA (`Search live directory`), plus a secondary ghost CTA (`Sign in`).
   * **Interactive Workbench (`InteractiveWorkbench`):** Positioned cleanly inside the hero/stage fold as a single floating product frame (never a card-inside-card, never drawn OS window chrome).
     * Calls `GET /api/b2b-database/search?q=...&limit=5&preview=true` and `GET /api/b2b-database/facets` in real time.
     * Unauthenticated `preview=true` responses mask emails (`j***@company.com`) and last 4 phone digits (`+1 (305) ***-**42`) on the server so private contact data is never leaked in network payloads, while displaying genuine company names, categories, cities, lead scores, and detected tech gaps.
     * Clicking `Unlock 50 free leads` routes to `/signup?claim=<encodedQuery>` (which opens `/login?mode=signup&claim=<encodedQuery>`); after registration completes, the user lands directly on `/dashboard/database?q=<encodedQuery>` pre-filtered so they can inspect Apollo-style facets and selectively claim leads.
3. **Scroll-Choreographed Product Proof Sections (Lenis + GSAP ScrollTrigger):**
   * **Section 2 — Waterfall & SMTP Proof:** Interactive 3-step inspector showing how Ghost discovers, infers patterns, and executes live MX/SMTP handshakes without sending spam.
   * **Section 3 — Visual Sequence & Spintax Studio (`SequenceDemoPanel`):** Live interactive Spintax variation roller powered directly by `spinText()` from `lib/email/spintax.ts`, paired with an interactive SVG sequence branch preview and live DNS health sample.
   * **Section 4 — Footer & Closing Action:** Clean editorial close repeating the primary `Start free` signup action.
4. **Progressive Visibility & Reduced Motion:** Reveal classes are scoped under `.js-ready` (added via inline script/effect) or animate from initial visible opacity with `@starting-style`; `gsap.matchMedia()` disables scroll transforms under `prefers-reduced-motion: reduce`.

---

### 4.3 Track 2 — Apollo-Style Prospector, Instant Facet Rail & Split-Pane Dossier

#### Files Touched
* `lead_generation_system/components/b2b/b2b-database-explorer.tsx` (refactored + reads `?q=` URL parameter on mount)
* `lead_generation_system/components/b2b/command-search-modal.tsx` (new `Cmd+K` / `Ctrl+K` quick-filter overlay)
* `lead_generation_system/components/crm/company-inspector-drawer.tsx` (upgraded with live Waterfall & SMTP Proof tab)
* `lead_generation_system/lib/b2b/types.ts`, `lib/b2b/search-engine.ts`, `app/api/b2b-database/search/route.ts` (support `excludeTech` negative filtering)
* `lead_generation_system/app/dashboard/scraper/page.tsx` + `components/scraper/waterfall-source-matrix.tsx` (new) + `components/scraper/live-telemetry-panel.tsx` (new)

#### Functional & Visual Mechanics
1. **Command Search Bar (`Cmd+K`) + Instant Facet Pill Strip:**
   * Pressing `Cmd+K` (or clicking the search bar) opens a keyboard-navigable filter modal allowing users to jump straight to Industry, Tech Stack inclusion or gap (e.g., *Missing Meta Pixel* via `excludeTech`), Country/State, or Verification Status.
   * Facet pills display real counts from `GET /api/b2b-database/facets` (`facets.industries`, `facets.countries`, `facets.techStack`) plus live query latency (`executionTimeMs` in monospace).
2. **Unified Split-Pane Verification Dossier (`CompanyInspectorDrawer`):**
   * Selecting any row in `B2BDatabaseExplorer` (or `Leads CRM`) slides open the split-pane inspector without losing table scroll position.
   * **4 Tabs:**
     1. *Overview*: Executive identity, verified contact, quick actions (`Claim to CRM`, `Copy Email`, `Book Meeting`).
     2. *Waterfall & SMTP Proof*: Live **"Verify & Trace"** trigger calling `POST /api/enrichment/waterfall` and `POST /api/leads/verify-email`, rendering the exact provider cascade (`Hunter → Apollo → SerpApi → Pattern`) and raw SMTP response codes (`MX resolved`, `HELO 250`, `RCPT TO 250 / Catch-All / 550`).
     3. *Tech Signals*: Live scanner (`POST /api/leads/detect-tech`) showing installed vs. missing conversion pixels (`Meta Pixel`, `GA4`, `Google Ads`, CMS) and generated sales hook.
     4. *ICP Scoring*: `LeadScoreGauge` + interactive `LeadScoreSimulator`.
3. **Modularized Scraper Hub (`/dashboard/scraper`):**
   * Extract the 1,049-line page into clean subcomponents: `WaterfallSourceMatrix` (source selection cards with yield/proxy status from `/api/backend-health`) and `LiveTelemetryPanel` (streaming log console from `/api/backend-logs` with pause/copy controls).

---

### 4.4 Track 3 — Lemlist-Style Visual Sequence Builder, Dynamic Personalization & Deliverability Cockpit

#### Files Touched & Created
* `lead_generation_system/prisma/schema.prisma` + new migration (`SuppressedEmail` model + warmup ramp fields on `InboxAccount`: `warmupEnabled`, `warmupStartQuota`, `warmupStepPerDay`, `warmupTargetQuota`)
* `lead_generation_system/app/dashboard/email/page.tsx` (slim shell orchestrator, <350 lines)
* `lead_generation_system/components/email/sequence-flowchart-builder.tsx` (new)
* `lead_generation_system/components/email/dynamic-personalization-preview.tsx` (new)
* `lead_generation_system/components/email/deliverability-health-cockpit.tsx` (replaces/extends `multi-inbox-cockpit.tsx`)
* `lead_generation_system/components/email/campaign-preflight-modal.tsx` (new)
* `lead_generation_system/app/api/sequences/route.ts` & `app/api/sequences/[id]/route.ts` (new Sequence CRUD)
* `lead_generation_system/app/api/email-engine/dns-check/route.ts` (new)
* `lead_generation_system/app/api/webhooks/resend/route.ts` (add bounce/complaint flywheel + optional `RESEND_WEBHOOK_SECRET` verification)
* `lead_generation_system/lib/email/sequence-types.ts` (new shared step/branch types)
* `lead_generation_system/lib/email/suppression.ts` & `lib/store.ts` (persist suppression to Prisma `SuppressedEmail` with in-memory fallback, plus Sequence & InboxAccount warmup helpers)

#### Functional & Visual Mechanics
1. **Visual Flowchart Sequence Builder (`sequence-flowchart-builder.tsx`):**
   * Replaces linear form-only setup with an interactive node graph rendered using clean CSS Flexbox/Grid and responsive SVG orthogonal Bezier connectors:
     * **Trigger Node:** Selected Email List / CRM Stage (`new`, `qualified`).
     * **Step Nodes:** Sequential email steps with inline delay controls (`Wait 2 days`), Spintax variation badge (`countSpintaxVariations()`), and AI Icebreaker toggle.
     * **Conditional Branch Node:** Visual split for **If Replied** (route to `Ghost Closer` AI reply handler / mark `engaged`), **If Opened $\ge 2\times$** (send case-study bump), and **If Bounced** (suppress globally).
   * **Execution Scope (Decision Confirmed):** Persists the full sequence graph cleanly to the existing Prisma `Sequence.steps` JSON field via `/api/sequences` + `lib/store.ts` and executes **Step 1** via the existing synchronous campaign sender, with conditional **Replied** and **Bounced** actions driven by inbound webhooks (`/api/webhooks/incoming-reply` and `/api/webhooks/resend`). Full autonomous multi-day background delay queues remain out of scope for this phase.
2. **Dynamic Visual Personalization Card Preview (`dynamic-personalization-preview.tsx`):**
   * **Scope (Decision Confirmed):** In-composer visual previewer embedded beside the email editor + optional clean table-based HTML audit snippet inserted into email bodies (no headless image server or public OG image route).
   * Composites a prospect's real `businessName`, `city`, `website`, and top missing conversion signal (e.g., *"No Meta Retargeting Pixel Detected"*) onto a crisp customizable preview card so reps verify every `{{variable}}` and Spintax variant on a real selected lead before launching.
3. **Deliverability Health Cockpit (`deliverability-health-cockpit.tsx`):**
   * **Custom SVG 0–100 Radial Deliverability Dial:** Calculated transparently from weighted real signals:
     * 40 pts: Domain DNS health (MX present +10, SPF valid +10, DMARC enforced +10, DKIM selector found +10).
     * 35 pts: Active inbox pool headroom & low daily utilization (`sentToday / dailyQuota`).
     * 25 pts: Historical bounce/complaint hygiene (`100% - bounceRate` from campaign logs/suppression list).
   * **Live DNS Auditor (`POST /api/email-engine/dns-check`):** Uses Node `node:dns/promises` (`resolveMx`, `resolveTxt`) to inspect the sender domain's actual `MX`, `v=spf1`, `_dmarc.<domain>`, and common DKIM selectors (`google._domainkey`, `resend._domainkey`, `default._domainkey`, or user-supplied selector). Displays exact returned DNS records and concrete remediation text if any check fails.
   * **Warmup Ramp Config:** Stores `warmupEnabled`, `warmupStartQuota`, `warmupStepPerDay`, `warmupTargetQuota` on `InboxAccount` in Prisma.
   * **Pre-Flight Launch Gate (`campaign-preflight-modal.tsx`):** Before dispatching any bulk campaign, checks: (a) Suppression list exclusions, (b) Unverified recipients warning, (c) DNS audit status, (d) Spintax permutation count, and (e) Inbox pool quota capacity.
4. **Automated Bounce Flywheel (`app/api/webhooks/resend/route.ts`):**
   * Validates Svix/Resend signature headers when `RESEND_WEBHOOK_SECRET` is configured.
   * Handles `email.bounced` and `email.complained`: persists the email to Prisma `SuppressedEmail` (via `lib/email/suppression.ts`), updates matching `Lead.isEmailVerified = false` in DB/store when `leadId` or email matches, and logs a high-visibility activity entry.

---

## 5. Data Contracts & Verification Plan

### New / Updated API Contracts
1. `GET /api/b2b-database/search`:
   * Unauthenticated callers are permitted **only** when `preview=true`, capped at `limit <= 5`, and returned records have `email` masked (`a***@domain.com`) and `phone` masked (`***-***-1234`). Full unmasked records require a valid JWT session.
   * Supports `excludeTech` comma-separated parameter (e.g., `?excludeTech=meta_pixel`).
2. `GET /api/b2b-database/facets`:
   * Remains unauthenticated (returns aggregate category/country/tech counts only, zero PII) so the landing page live workbench can render real industry/tech counts.
3. `POST /api/sequences` & `GET/PATCH/DELETE /api/sequences/[id]`:
   * Authenticated CRUD persisting visual flowchart nodes, edges, and branches into `Sequence.steps`.
4. `POST /api/email-engine/dns-check`:
   * Input: `{ domain: string, dkimSelector?: string }` (validated against strict hostname regex—rejects IP literals, whitespace, and invalid TLDs to prevent DNS/SSRF abuse).
   * Output: `{ domain, scoreContribution, checks: { mx, spf, dmarc, dkim } }` with `status: 'pass' | 'warn' | 'fail'` and raw record excerpts.
5. `POST /api/webhooks/resend`:
   * Optional `RESEND_WEBHOOK_SECRET` verification; handles `email.opened`, `email.clicked`, `email.replied`, `email.bounced`, `email.complained`.

### Automated Verification Strategy (TDD & Regression Gates)
* **Unit Tests (`lead_generation_system/tests/unit/`):**
  * `preview-masking.test.ts`: Verify server-side email & phone masking in `preview=true` mode, JWT enforcement when `preview !== 'true'`, and limit clamping (`<= 5`).
  * `dns-auditor.test.ts`: Verify hostname validation, SPF/DMARC/DKIM TXT parsing logic, and deliverability score calculation edge cases.
  * `sequence-flowchart.test.ts`: Verify node/branch serialization, conditional routing validation, and backward compatibility with single-step campaigns.
  * `bounce-flywheel.test.ts`: Verify `email.bounced` and `email.complained` webhook handling persists to suppression store and marks `Lead.isEmailVerified = false`.
* **Build & Type Checks:** `npx tsc --noEmit`, `npm run lint`, and `npx tsx scripts/run-all-tests.ts` must exit `0` after every track.
* **Hallmark Craft Audit:** Inspect all modified CSS/TSX files to verify 0 literal hex colors outside `:root`, 0 `transition: all`, 0 eyebrows/middle-dots, `prefers-reduced-motion` parity, and visual browser check on desktop (`1280×800`, `1440×900`) and mobile (`375px`).

---

## 6. Architectural Calls Settled During Design Review
1. **CSS Token Backward Compatibility (`app/globals.css`):** Keep existing `:root` aliases (`--color-void`, `--color-carbon`, `.button-primary`) mapped cleanly while adding `--surface-*`, `--ink-*`, `--signal-*`, and `Newsreader` `--font-display` so untouched pages (`/dashboard/pipeline`, `/dashboard/brain`, `/admin`) do not regress visually.
2. **Public Facet Endpoint Scope:** Keep `GET /api/b2b-database/facets` public because it exposes only aggregate counts with zero PII, enabling the landing page live workbench while keeping unmasked search records JWT-protected.
3. **Negative Tech-Gap Filtering (`excludeTech`):** Route queries containing `excludeTech` directly through the TypeScript `GlobalLeadSearchEngine` fallback rather than modifying the Rust `ghost-search` binary, preserving Rust daemon stability.

---

## 7. Left to the Builder (Implementation Phase Details)
* Exact GSAP ScrollTrigger stagger offsets and Framer Motion spring parameters (within `prefers-reduced-motion` guardrails).
* Exact SVG connector geometry coordinates for the visual flowchart canvas.
* Exact wording of interactive placeholder examples inside the landing workbench (keeping all copy authentic to Ghost Lead Hunter's actual dental/HVAC/SaaS taxonomies without buzzwords).
