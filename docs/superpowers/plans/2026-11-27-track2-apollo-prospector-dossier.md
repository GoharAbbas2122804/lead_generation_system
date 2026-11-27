# Track 2: Apollo-Style B2B Prospector, Instant Facet Rail & Split-Pane Dossier Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/dashboard/database`, `/dashboard/leads`, and `/dashboard/scraper` into an Apollo-grade prospecting workspace with `Cmd+K` instant filtering, negative tech-gap queries (*Missing Meta Pixel*), a unified 4-tab Split-Pane Verification Dossier (with live Waterfall & SMTP handshake trace), and a modularized Scraper Hub.

**Architecture:** Extend `B2BSearchFilter` and `GlobalLeadSearchEngine` to support negative `excludeTechStack` queries (bypassing the Rust `ghost-search` binary only when negative tech filters are active). Build `CommandSearchModal` (`Cmd+K`) and refactor `B2BDatabaseExplorer` to read `?q=` from the URL, display live facet pill counts, and open the upgraded `CompanyInspectorDrawer` side-by-side without losing scroll state. Decompose `app/dashboard/scraper/page.tsx` into `WaterfallSourceMatrix` and `LiveTelemetryPanel`.

**Tech Stack:** Next.js 16, React 19, TypeScript 5, Framer Motion, Lucide React, Tailwind CSS v4 (Obsidian tokens).

**Spec:** `lead_generation_system/docs/superpowers/specs/2026-11-27-apollo-lemlist-ux-design.md`

## Global Constraints
- Use exclusively Obsidian `:root` CSS tokens (`--surface-*`, `--ink-*`, `--signal-*`); remove literal brand hexes (`#1877F2`, `#4353FF`) and `#121316` literals in modified files.
- Keep Rust `ghost-search` untouched; route `excludeTechStack` queries cleanly through TypeScript `GlobalLeadSearchEngine`.
- Preserve keyboard accessibility (`Cmd+K` / `Ctrl+K`, `Escape` to close drawer/modal, `:focus-visible` instant rings) and `prefers-reduced-motion`.

## Review Focus
- **URL `?q=` Pre-Fill Race Condition on `/dashboard/database`:** Navigating from Track 1 (`/signup?claim=Dentists` $\rightarrow$ `/dashboard/database?q=Dentists`) must initialize `searchQuery` from `useSearchParams()` before the first `/api/b2b-database/search` fetch fires so the user does not see an unfiltered flash or stale results. (Pinned to Task 2)
- **Rust vs. TypeScript Tech-Gap Parity:** Passing `?excludeTech=meta_pixel` must bypass `searchViaRustEngine` and accurately exclude leads containing `'meta_pixel'` in `GlobalLeadSearchEngine`, even when combined with `techStack` positive filters. (Pinned to Task 1)
- **Waterfall & SMTP Verification Error Resilience:** Triggering "Verify & Trace" inside `CompanyInspectorDrawer` for a lead with no `website` or offline SMTP port 25 must show clear per-step trace status without hanging or throwing an unhandled rejection. (Pinned to Task 3)
- **Keyboard Shortcut Conflict in Inputs:** Pressing `Cmd+K` / `Ctrl+K` toggles `CommandSearchModal`, while typing `k` inside an `<input>` or `<textarea>` must never trigger modal actions, and `Escape` closes the topmost overlay cleanly. (Pinned to Task 2)
- **Scraper Backend Offline State:** When `scraper_backend` (port 4000) is offline, `WaterfallSourceMatrix` and `LiveTelemetryPanel` must display an explicit actionable offline indicator rather than empty spinners. (Pinned to Task 4)

---

### Task 1: Negative Tech-Gap Filtering (`excludeTechStack`) in B2B Search Engine & API

**Files:**
- Modify: `lead_generation_system/lib/b2b/types.ts:69-92`
- Modify: `lead_generation_system/lib/b2b/search-engine.ts`
- Modify: `lead_generation_system/app/api/b2b-database/search/route.ts:26-68`
- Test: `lead_generation_system/tests/unit/b2b-search-engine.test.ts`

**Interfaces:**
- Produces: `B2BSearchFilter.excludeTechStack?: string[]`, query param `?excludeTech=meta_pixel,ga4` in `GET /api/b2b-database/search`.

- [ ] **Step 1: Add failing unit test for `excludeTechStack` in `tests/unit/b2b-search-engine.test.ts`**
Write test verifying `globalB2BSearchEngine.search({ excludeTechStack: ['meta_pixel'] })` returns only leads whose `techStack` does not include `'meta_pixel'`, and works in combination with `techStack: ['wordpress']`.

- [ ] **Step 2: Run test to verify it fails**
Run: `cd lead_generation_system && npx tsx tests/unit/b2b-search-engine.test.ts`
Expected: FAIL because `excludeTechStack` is ignored or not in type `B2BSearchFilter`.

- [ ] **Step 3: Implement `excludeTechStack` in `types.ts`, `search-engine.ts`, and `search/route.ts`**
Add `excludeTechStack?: string[]` to `B2BSearchFilter`; inside `GlobalLeadSearchEngine.search()`, subtract any ID present in `this.techIndex` for each excluded tag (or filter normalized lowercase `techStack` entries). In `app/api/b2b-database/search/route.ts`, parse `excludeTech` query param and bypass `searchViaRustEngine(filter)` whenever `filter.excludeTechStack?.length` is non-zero.

- [ ] **Step 4: Run test suite**
Run: `cd lead_generation_system && npx tsx scripts/run-all-tests.ts`
Expected: PASS, 0 failed.

- [ ] **Step 5: Commit negative tech-gap filter**
```bash
cd lead_generation_system && git add lib/b2b/types.ts lib/b2b/search-engine.ts app/api/b2b-database/search/route.ts tests/unit/b2b-search-engine.test.ts && git commit -m "feat(b2b-search): add negative excludeTechStack filtering for conversion gap discovery"
```

---

### Task 2: `Cmd+K` Command Search Modal & Apollo-Style Facet Rail in `B2BDatabaseExplorer`

**Files:**
- Create: `lead_generation_system/components/b2b/command-search-modal.tsx`
- Modify: `lead_generation_system/components/b2b/b2b-database-explorer.tsx:1-751`
- Modify: `lead_generation_system/app/dashboard/database/page.tsx:1-16`

**Interfaces:**
- Consumes: `GET /api/b2b-database/search`, `GET /api/b2b-database/facets`, `B2BFacets`
- Produces: `CommandSearchModal({ isOpen, onClose, facets, activeFilters, onApplyFilter })`, refactored `B2BDatabaseExplorer` reading `?q=` via `useSearchParams()` inside a `<Suspense>` boundary in `app/dashboard/database/page.tsx`.

- [ ] **Step 1: Create `components/b2b/command-search-modal.tsx`**
Build a keyboard-navigable (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) command palette overlay styled with `--surface-obsidian` and `--surface-hairline`:
- Quick actions for top Industries (with live `facets.industries` counts), top Tech Stack inclusions, **Missing Pixel Gaps** (e.g., *Missing Meta Pixel* $\rightarrow$ sets `excludeTechStack: ['meta_pixel']`), and *Verified Deliverable Only*.
- Focus trap and `Escape` dismissal without triggering when typing in unrelated inputs.

- [ ] **Step 2: Refactor `components/b2b/b2b-database-explorer.tsx` & wrap `database/page.tsx` in `<Suspense>`**
- Read initial `q` query param from `useSearchParams()` synchronously on initial state setup so navigating to `/dashboard/database?q=Dentists` executes a single filtered search immediately.
- Add global `Cmd+K` / `Ctrl+K` listener opening `CommandSearchModal`.
- Replace hardcoded tech hex colors (`#1877F2`, `#4353FF`) with Obsidian token styles.
- Add horizontal instant facet pill strip with live counts (`facets.industries`, `facets.verifiedEmailsCount`, active gap pills) + monospace `executionTimeMs` indicator.
- Clicking any lead row opens the Split-Pane Verification Dossier (`CompanyInspectorDrawer` from Task 3) rather than only triggering `AgentThoughtDrawer`.

- [ ] **Step 3: Verify typecheck and build**
Run: `cd lead_generation_system && npx tsc --noEmit && npm run lint`
Expected: Clean exit `0`.

- [ ] **Step 4: Commit `Cmd+K` & Facet Explorer**
```bash
cd lead_generation_system && git add components/b2b/command-search-modal.tsx components/b2b/b2b-database-explorer.tsx app/dashboard/database/page.tsx && git commit -m "feat(database-ui): add Cmd+K command search, tech-gap pills, and URL query sync"
```

---

### Task 3: Unified 4-Tab Split-Pane Verification Dossier (`CompanyInspectorDrawer`)

**Files:**
- Modify: `lead_generation_system/components/crm/company-inspector-drawer.tsx:1-578`
- Modify: `lead_generation_system/components/b2b/b2b-database-explorer.tsx`

**Interfaces:**
- Consumes: `POST /api/enrichment/waterfall`, `POST /api/leads/verify-email`, `POST /api/leads/detect-tech`, `LeadScoreGauge`, `LeadScoreSimulator`
- Produces: 4-tab `CompanyInspectorDrawer` (`overview` | `verification` | `tech` | `icp`) supporting both `LeadRecord` (CRM) and adapted `GlobalLeadRecord` (B2B Directory) via an optional `onClaimLead?: (id: string) => void` prop.

- [ ] **Step 1: Upgrade `CompanyInspectorDrawer` with the `Waterfall & SMTP Proof` tab**
Add `'verification'` to `DrawerTab` (`'overview' | 'verification' | 'tech' | 'icp'`):
- Render current email verification status + **"Run Waterfall & SMTP Trace"** button.
- On click, call `POST /api/leads/verify-email` (when email exists) and/or `POST /api/enrichment/waterfall` (for domain discovery), gracefully catching missing websites or timeouts.
- Display step-by-step provider cascade trace (`Hunter` $\rightarrow$ `Apollo` $\rightarrow$ `SerpApi` $\rightarrow$ `Pattern`) and raw SMTP handshake stages (`MX Lookup`, `HELO`, `MAIL FROM`, `RCPT TO` status / catch-all indicator).
- Use Obsidian CSS tokens across the drawer surface.

- [ ] **Step 2: Wire `CompanyInspectorDrawer` into `B2BDatabaseExplorer`**
Adapt selected `GlobalLeadRecord` to `CompanyInspectorDrawer` when a table row is clicked, passing `onClaimLead` so users can inspect SMTP proof & tech gaps and claim directly from the split pane.

- [ ] **Step 3: Verify typecheck and existing unit tests**
Run: `cd lead_generation_system && npx tsc --noEmit && npx tsx scripts/run-all-tests.ts`
Expected: Exit `0`, all tests pass.

- [ ] **Step 4: Commit Split-Pane Verification Dossier**
```bash
cd lead_generation_system && git add components/crm/company-inspector-drawer.tsx components/b2b/b2b-database-explorer.tsx && git commit -m "feat(dossier): add live Waterfall & SMTP handshake trace tab to split-pane inspector"
```

---

### Task 4: Modularize Scraper Hub (`/dashboard/scraper`)

**Files:**
- Create: `lead_generation_system/components/scraper/waterfall-source-matrix.tsx`
- Create: `lead_generation_system/components/scraper/live-telemetry-panel.tsx`
- Modify: `lead_generation_system/app/dashboard/scraper/page.tsx:1-1049`

**Interfaces:**
- Consumes: `BackendHealthResponse` from `@/lib/backend-client`, `/api/backend-health`, `/api/backend-logs`, `DataSourceType`
- Produces: Focused `WaterfallSourceMatrix` and `LiveTelemetryPanel` components reducing `app/dashboard/scraper/page.tsx` below 450 lines.

- [ ] **Step 1: Extract `WaterfallSourceMatrix` and `LiveTelemetryPanel`**
- `WaterfallSourceMatrix`: Renders source selection cards (`Google Maps`, `Apollo`, `LinkedIn`, `Clutch`, `Crunchbase`, `G2`, `Indeed`, `Zillow`) paired with real proxy pool health (`healthyCount / totalProxies`, `activeSessions`) and Obscura engine status from `/api/backend-health`, clearly flagging when `scraper_backend` is offline.
- `LiveTelemetryPanel`: Displays streaming backend logs from `/api/backend-logs` with pause/resume polling toggle, auto-scroll control, and copy-log action using `--font-mono` tokens.

- [ ] **Step 2: Refactor `app/dashboard/scraper/page.tsx` to compose the extracted components**
Replace inline source grids and log terminal markup in `scraper/page.tsx` with `WaterfallSourceMatrix` and `LiveTelemetryPanel`, preserving all existing job submission, filter, cancellation, and result export behavior while replacing literal dark hexes with Obsidian tokens.

- [ ] **Step 3: Verify typecheck, lint, and full test suite**
Run: `cd lead_generation_system && npx tsc --noEmit && npm run lint && npx tsx scripts/run-all-tests.ts`
Expected: Exit `0`, all tests pass.

- [ ] **Step 4: Commit Scraper Hub modularization**
```bash
cd lead_generation_system && git add components/scraper/waterfall-source-matrix.tsx components/scraper/live-telemetry-panel.tsx app/dashboard/scraper/page.tsx && git commit -m "refactor(scraper): modularize source waterfall matrix and live telemetry panel"
```
