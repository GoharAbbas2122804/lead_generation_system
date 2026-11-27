# Track 1: Obsidian Token Lock, Landing Page & PLG Acquisition Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify the Obsidian Command-Center CSS token system and rebuild the public landing page + `/signup?claim=` funnel with a real server-masked B2B search preview, live Spintax/Sequence demo, GSAP/Framer Motion choreography, and zero Hallmark Floor violations.

**Architecture:** Formalize all Obsidian tokens in `design.md` and `app/globals.css` while aliasing legacy `--color-void` / `--color-carbon` variables so existing dashboard pages remain intact. Expose a rate-safe `?preview=true` projection on `/api/b2b-database/search` that masks PII server-side while keeping `/api/b2b-database/facets` public, then wire `InteractiveWorkbench` and `SequenceDemoPanel` into `landing-page-client.tsx` and preserve `?claim=<query>` through `/signup` → `/login` → `/dashboard/database?q=<query>`.

**Tech Stack:** Next.js 16, React 19, TypeScript 5, Tailwind CSS v4, GSAP + ScrollTrigger, Lenis, Framer Motion, Lucide React, `tsx` test runner.

**Spec:** `lead_generation_system/docs/superpowers/specs/2026-11-27-apollo-lemlist-ux-design.md`

## Global Constraints
- Zero literal hex colors or `font-family` literals outside `:root` / `@theme` in refactored or newly created CSS/TSX files (`--surface-void: #0a0c0f`, `--surface-carbon: #121316`, `--surface-obsidian: #181b20`, `--ink-primary: #f3f4f6`, `--ink-secondary: #9ca3af`, `--ink-tertiary: #6b7280`, `--signal-emerald: #34d399`, `--signal-emerald-ink: #052e16`, `--signal-amber: #fbbf24`, `--signal-crimson: #f87171`).
- Zero AI slop: no purple-to-blue gradients, no eyebrows above headings, no tracked-uppercase labels under 16px, no middle-dot (`·`) joined meta strings or arrows glued to link text, no invented testimonials/metrics/logos, no card-in-card nesting, no `transition: all`.
- Animate `transform` and `opacity` only; include `:focus-visible` instant rings and `prefers-reduced-motion: reduce` fallbacks; scope initial reveal opacity under `.js-ready` so SSR/no-JS renders visible content.
- Keep `app/api/b2b-database/facets` public (aggregate counts only); enforce JWT auth on `GET /api/b2b-database/search` whenever `preview !== 'true'`.

## Review Focus
- **Unauthenticated Data Leak on `/api/b2b-database/search`:** Calling `GET /api/b2b-database/search` without a valid session cookie and without `preview=true` must return HTTP `401`; calling with `?preview=true&limit=100` must clamp `limit <= 5` and mask `email`, `emails[]`, and `phone` on every record. (Pinned to Task 2)
- **Empty / No-Match Preview Query in `InteractiveWorkbench`:** Searching a gibberish niche (`"zzzznonexistent"`) must render an intentional empty state with a reset control rather than crashing or falling back to fake hardcoded businesses. (Pinned to Task 4)
- **XSS / Open-Redirect via `?claim=` Query Param:** Passing `?claim=http://evil.com` or oversized strings through `/signup?claim=...` → `/login` must only populate a relative `/dashboard/database?q=...` redirect and safely URL-encode the query. (Pinned to Task 3)
- **Reduced Motion & No-JS Blank Screen:** When `prefers-reduced-motion: reduce` is enabled or JS reveal triggers have not fired, all landing sections remain at `opacity: 1` and readable without GSAP blocking layout. (Pinned to Task 5)
- **Control Height & Mobile 375px Overflow:** Hero headline, search bar, pill CTAs, and `InteractiveWorkbench` must not trigger horizontal overflow at `375px` (`overflow-x: clip` on `html` & `body`). (Pinned to Task 5)

---

### Task 1: Token Lock in `design.md` & `app/globals.css`

**Files:**
- Modify: `lead_generation_system/design.md:1-409`
- Modify: `lead_generation_system/app/globals.css:1-185`

**Interfaces:**
- Produces: CSS `:root` tokens `--surface-void`, `--surface-carbon`, `--surface-obsidian`, `--surface-hairline`, `--ink-primary`, `--ink-secondary`, `--ink-tertiary`, `--signal-emerald`, `--signal-emerald-ink`, `--signal-amber`, `--signal-crimson`, `--font-display`, `--font-body`, `--font-mono`, and `.js-ready .reveal-up` progressive reveal rule. Preserves legacy aliases (`--color-void`, `--color-carbon`, `--color-obsidian`, `.button-primary`).

- [ ] **Step 1: Update `design.md` to formalize Obsidian Command-Center tokens**
Rewrite `lead_generation_system/design.md` to document Approach A tokens (`#0a0c0f` void, `#121316` carbon, `#181b20` obsidian, `#f3f4f6` bone ink, `#9ca3af` slate ink, `#34d399` emerald signal with `#052e16` paired ink, `Newsreader` display serif weight 400, `Inter` body sans, `JetBrains Mono` telemetry-only, `24px` card radius, `9999px` button radius) and Hallmark Floor constraints.

- [ ] **Step 2: Add Obsidian `:root` tokens, `@theme` mappings, and `.js-ready` reveal rules in `app/globals.css`**
Define all new `--surface-*`, `--ink-*`, `--signal-*`, `--font-display`, `--font-body`, `--font-mono` tokens inside `:root` and `@theme`, update `html`/`body` to use `overflow-x: clip` and `var(--surface-void)` / `var(--ink-primary)`, map legacy aliases (`--color-void: var(--surface-void)`, `--color-carbon: var(--surface-carbon)`, `--color-obsidian: var(--surface-obsidian)`) so untouched dashboard pages stay intact, and add `@media (prefers-reduced-motion: reduce)` parity.

- [ ] **Step 3: Verify TypeScript and Next.js CSS compilation**
Run: `cd lead_generation_system && npx tsc --noEmit`
Expected: Exit code `0`, no errors.

- [ ] **Step 4: Commit token unification**
```bash
cd lead_generation_system && git add design.md app/globals.css && git commit -m "style(tokens): lock Obsidian Command-Center CSS tokens and design.md"
```

---

### Task 2: Public Preview Masking & Auth Guard on B2B Search API

**Files:**
- Create: `lead_generation_system/lib/b2b/preview-mask.ts`
- Modify: `lead_generation_system/app/api/b2b-database/search/route.ts:1-81`
- Test: `lead_generation_system/tests/unit/preview-masking.test.ts`
- Modify: `lead_generation_system/scripts/run-all-tests.ts`

**Interfaces:**
- Produces:
  - `maskEmailForPreview(email: string): string`
  - `maskPhoneForPreview(phone: string): string`
  - `projectLeadForPreview(lead: GlobalLeadRecord): GlobalLeadRecord`
  - `resolveSearchRequestAccess(req: NextRequest, previewParam: string | null, requestedLimit: number): Promise<{ allowed: boolean; isPreview: boolean; clampedLimit: number }>`

- [ ] **Step 1: Write the failing unit tests in `tests/unit/preview-masking.test.ts`**
Include assertions covering:
- `maskEmailForPreview('dr.sarah@miamismiles.com')` returns `'d***@miamismiles.com'` and preserves domain.
- `maskPhoneForPreview('+1 (305) 555-8492')` masks trailing digits (e.g., `'+1 (305) 555-****'`).
- `resolveSearchRequestAccess` returns `{ allowed: false }` when unauthenticated (`getAuthUser` null) and `preview !== 'true'`.
- `resolveSearchRequestAccess` returns `{ allowed: true, isPreview: true, clampedLimit: 5 }` when unauthenticated, `preview === 'true'`, and `requestedLimit === 50`.
- `resolveSearchRequestAccess` returns `{ allowed: true, isPreview: false, clampedLimit: 25 }` when authenticated even if `preview` is omitted.

- [ ] **Step 2: Run test to verify it fails**
Run: `cd lead_generation_system && npx tsx tests/unit/preview-masking.test.ts`
Expected: FAIL with module not found (`lib/b2b/preview-mask`).

- [ ] **Step 3: Implement `lib/b2b/preview-mask.ts` and wire into `app/api/b2b-database/search/route.ts`**
Implement the masking helpers and access gate using `getAuthUser` from `@/lib/auth/jwt`. In `search/route.ts`, return HTTP `401` when `!access.allowed`, pass `access.clampedLimit` into `B2BSearchFilter`, and map returned `leads` through `projectLeadForPreview` when `access.isPreview` is true. Keep `GET /api/b2b-database/facets` unchanged and public.

- [ ] **Step 4: Register suite in `scripts/run-all-tests.ts` and run tests**
Run: `cd lead_generation_system && npx tsx scripts/run-all-tests.ts`
Expected: All existing suites + `preview-masking` pass with `0 failed`.

- [ ] **Step 5: Commit API preview masking**
```bash
cd lead_generation_system && git add lib/b2b/preview-mask.ts app/api/b2b-database/search/route.ts tests/unit/preview-masking.test.ts scripts/run-all-tests.ts && git commit -m "feat(b2b-api): enforce JWT auth on full search and add server-masked preview mode"
```

---

### Task 3: PLG Claim Funnel Routing (`/signup?claim=` → `/login` → `/dashboard/database?q=`)

**Files:**
- Modify: `lead_generation_system/app/signup/page.tsx:1-7`
- Modify: `lead_generation_system/app/login/page.tsx:1-394`

**Interfaces:**
- Consumes: URL search params `mode=signup`, `claim=<query>`
- Produces: Safe relative redirect target `/dashboard/database?q=${encodeURIComponent(claim.slice(0, 120))}` on login/signup success when `claim` is present, styled with Obsidian `--surface-*` / `--ink-*` / `--signal-*` tokens.

- [ ] **Step 1: Update `app/signup/page.tsx` to preserve `claim` query param**
Accept `searchParams: Promise<{ claim?: string }>` in `SignupPage` and redirect to `/login?mode=signup` or `/login?mode=signup&claim=${encodeURIComponent(claim)}` when `claim` is provided.

- [ ] **Step 2: Update `app/login/page.tsx` for `?mode=signup`, `?claim=`, and Obsidian tokens**
Read `useSearchParams()` inside `app/login/page.tsx`: initialize `isSignUp` to `true` when `mode === 'signup'`; display a concise context notice when `claim` is present (*"Create a free account to unlock leads matching: …"*); sanitize `claim` (`slice(0, 120)`, strip control chars) and navigate to `/dashboard/database?q=${encodeURIComponent(cleanClaim)}` after successful login/register instead of hardcoded `/dashboard`. Replace literal hex colors in `app/login/page.tsx` with `var(--surface-*)`, `var(--ink-*)`, `var(--signal-*)` tokens.

- [ ] **Step 3: Verify typecheck**
Run: `cd lead_generation_system && npx tsc --noEmit`
Expected: Exit code `0`.

- [ ] **Step 4: Commit PLG claim routing**
```bash
cd lead_generation_system && git add app/signup/page.tsx app/login/page.tsx && git commit -m "feat(auth): preserve landing search claim intent across signup and login"
```

---

### Task 4: Interactive Landing Workbench & Sequence/Spintax Demo Components

**Files:**
- Create: `lead_generation_system/components/landing/interactive-workbench.tsx`
- Create: `lead_generation_system/components/landing/sequence-demo-panel.tsx`

**Interfaces:**
- Consumes: `GET /api/b2b-database/search?preview=true&limit=5`, `GET /api/b2b-database/facets`, `spinText` & `countSpintaxVariations` from `@/lib/email/spintax`
- Produces:
  - `InteractiveWorkbench({ initialQuery?: string, onQueryChange?: (q: string) => void })`
  - `SequenceDemoPanel()`

- [ ] **Step 1: Build `components/landing/interactive-workbench.tsx`**
Create an Apollo-style live preview workbench inside one clean container (`--surface-carbon`, `24px` radius, hairline `--surface-hairline` border—zero fake browser traffic lights, zero nested cards):
- Search input (`44px` height, `--surface-obsidian`) + industry quick-filter pills hydrated from `GET /api/b2b-database/facets`.
- Live fetch to `GET /api/b2b-database/search?q=...&industry=...&limit=5&preview=true` with abort controller & loading skeleton.
- Displays 5 real masked records (`businessName`, `city`/`stateCode`, `leadScore`, masked `email`, detected missing pixels) with a single clear `Unlock 50 free leads` link to `/signup?claim=${encodeURIComponent(query)}`.
- Handles zero-match queries cleanly with a `Reset filters` button; uses only CSS token utilities and zero literal hex colors.

- [ ] **Step 2: Build `components/landing/sequence-demo-panel.tsx`**
Create a Lemlist-style interactive sequence & deliverability showcase powered by real `spinText()` from `@/lib/email/spintax`:
- Interactive SVG flowchart preview (Trigger $\rightarrow$ Email Step $\rightarrow$ Condition Branch: Opened / Replied) with accessible `aria-label` and Framer Motion state transitions respecting `useReducedMotion()`.
- Live Spintax variation cycler calling `spinText(template)` and `countSpintaxVariations(template)` with a one-click `Generate new variant` control.
- Personalized card preview sample showing how `{{businessName}}` and missing tech tags interpolate into an audit snippet.

- [ ] **Step 3: Verify typecheck and lint**
Run: `cd lead_generation_system && npx tsc --noEmit && npm run lint`
Expected: Clean pass with 0 errors.

- [ ] **Step 4: Commit landing interactive components**
```bash
cd lead_generation_system && git add components/landing/interactive-workbench.tsx components/landing/sequence-demo-panel.tsx && git commit -m "feat(landing): add live server-masked B2B workbench and Spintax sequence demo"
```

---

### Task 5: Hallmark Landing Page Reconstruction (`app/landing-page-client.tsx`)

**Files:**
- Modify: `lead_generation_system/app/landing-page-client.tsx:1-661`

**Interfaces:**
- Consumes: `InteractiveWorkbench`, `SequenceDemoPanel`, `GhostLogo`, GSAP ScrollTrigger, Lenis, Framer Motion
- Produces: Hallmark-compliant `LandingPageClient({ isAuthenticated }: { isAuthenticated?: boolean })`

- [ ] **Step 1: Rewrite `app/landing-page-client.tsx` with Hallmark Floor discipline & GSAP/Lenis choreography**
- Remove static `DIRECTORY_SPECIMENS` and every literal hex color (`#0a0c0f`, `#34d399`, `#f0f2f5`)—use exclusively CSS tokens (`bg-[var(--surface-void)]`, `text-[var(--ink-primary)]`, etc.).
- Remove all eyebrows, uppercase tracked labels, middle-dot separators, decorative pulsing dots, and glued arrow strings.
- Masthead (`height: 64px`): wordmark left, 3 plain sentence-case anchor links (`Directory`, `Sequences`, `Deliverability`), 1 ghost action (`Sign in` or `Open workspace`) + 1 primary emerald pill (`Start free`).
- Hero Stage (1280×800 above-the-fold): 6-word roman `Newsreader` `<h1>` (*"Find verified buyers. Land in primary."*), 1 concise sentence (`max-width: 58ch`), inline search/claim trigger + `InteractiveWorkbench` right inside the hero stage.
- Below-the-fold sections: `SequenceDemoPanel` + Verification Waterfall 3-step proof + clean closing band + minimal footer.
- GSAP + Lenis setup wrapped in `gsap.matchMedia()` for `(prefers-reduced-motion: no-preference)`, adding `.js-ready` only after mount so no-JS/SSR never leaves sections invisible.

- [ ] **Step 2: Run full verification (typecheck, lint, test suite, build)**
Run: `cd lead_generation_system && npx tsc --noEmit && npm run lint && npx tsx scripts/run-all-tests.ts && npm run build`
Expected: All commands exit `0`, 0 errors, all unit & system tests pass.

- [ ] **Step 3: Commit Track 1 completion**
```bash
cd lead_generation_system && git add app/landing-page-client.tsx && git commit -m "feat(landing): rebuild landing page with Hallmark tokens, GSAP choreography, and live workbench"
```
