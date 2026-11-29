# Track 3: Lemlist-Style Visual Sequence Builder, Dynamic Personalization & Deliverability Cockpit Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Decompose the 2,146-line `/dashboard/email` monolith into a Lemlist-style outbound studio with persisted Visual Flowchart Sequences, an in-composer Dynamic Personalization Audit Card Preview, a 0–100 Deliverability Health Cockpit backed by real `node:dns/promises` checks and `InboxAccount` warmup configuration, and a persistent Prisma Bounce Flywheel.

**Architecture:** Add `SuppressedEmail` and `InboxAccount` warmup fields to `prisma/schema.prisma`, persist suppression & `Sequence` CRUD in `lib/store.ts` + `lib/email/suppression.ts` (with in-memory fallback for test/offline runs), wire real DNS auditing (`MX`/`SPF`/`DMARC`/`DKIM`) in `/api/email-engine/dns-check`, close the bounce flywheel in `/api/webhooks/resend`, and compose 4 focused UI modules inside `app/dashboard/email/page.tsx`.

**Tech Stack:** Next.js 16, React 19, Prisma 7, Node `node:dns/promises`, Framer Motion, SVG/Canvas, Lucide React, Tailwind CSS v4 (Obsidian tokens).

**Spec:** `lead_generation_system/docs/superpowers/specs/2026-11-27-apollo-lemlist-ux-design.md`

## Global Constraints
- Zero third-party flowchart dependencies (`reactflow` / `@xyflow/react`) or headless image servers; use lightweight CSS + SVG Bezier connectors and in-composer Canvas/HTML card preview.
- Keep `Sequence` execution scope to persisting full multi-step + branch graphs (`Sequence.steps`) and running Step 1 synchronously via existing campaign execution, with `email.replied` and `email.bounced` driven by webhooks.
- Never show fabricated DNS status or fake deliverability scores; every check must reflect actual `node:dns/promises` output, inbox quota telemetry, and suppression/bounce records.
- Use Obsidian `:root` CSS tokens across all new and refactored email components; eliminate `#121316` and raw hex literals.

## Review Focus
- **DNS SSRF / Invalid Hostname Abuse on `/api/email-engine/dns-check`:** Passing an IP literal (`127.0.0.1`), `localhost`, empty string, or shell/whitespace characters must return HTTP `400` before any DNS lookup executes. (Pinned to Task 2)
- **Bounce Flywheel Persistence & Signature Check (`/api/webhooks/resend`):** Receiving `email.bounced` or `email.complained` must persist to `SuppressedEmail` (and fallback memory set), mark matching `Lead.isEmailVerified = false`, and reject tampered signatures when `RESEND_WEBHOOK_SECRET` is set while remaining testable when unset. (Pinned to Task 3)
- **Backward Compatibility for Single-Step Campaigns:** Launching a campaign with no added secondary flowchart steps must produce a valid 1-step `SequenceStep[]` payload and dispatch normally via `send-lead`. (Pinned to Task 4)
- **DNS Timeout / NXDOMAIN Handling:** If a domain has no `_dmarc` TXT record or times out on DKIM selector lookup, `dns-check` must return partial `warn`/`fail` statuses with remediation text rather than throwing a 500 error. (Pinned to Task 2)
- **Pre-Flight Launch Blocking on Unhealthy State:** Attempting to launch a campaign with `0` connected inboxes or `100%` suppressed recipients must block launch inside `CampaignPreFlightModal` with clear actionable guidance. (Pinned to Task 5)

---

### Task 1: Prisma Schema Migration, Persistent Suppression & Sequence Store CRUD

**Files:**
- Modify: `lead_generation_system/prisma/schema.prisma`
- Modify: `lead_generation_system/lib/email/suppression.ts:1-85`
- Modify: `lead_generation_system/lib/store.ts`
- Create: `lead_generation_system/lib/email/sequence-types.ts`
- Create: `lead_generation_system/app/api/sequences/route.ts`
- Create: `lead_generation_system/app/api/sequences/[id]/route.ts`
- Test: `lead_generation_system/tests/unit/sequence-flowchart.test.ts`

**Interfaces:**
- Produces:
  - Prisma models `SuppressedEmail` (`id`, `email @unique`, `reason`, `leadId?`, `createdAt`) and `InboxAccount` fields (`warmupEnabled Boolean @default(false)`, `warmupStartQuota Int @default(5)`, `warmupStepPerDay Int @default(3)`, `warmupTargetQuota Int @default(40)`).
  - `lib/email/sequence-types.ts`: `SequenceNode`, `SequenceBranchCondition`, `SequenceGraph`, `validateSequenceGraph(graph: SequenceGraph): { valid: boolean; errors: string[] }`, `normalizeStepsForCampaign(steps: SequenceNode[]): SequenceNode[]`.
  - `lib/store.ts`: `getSequences(userId)`, `upsertSequence(input)`, `deleteSequence(id, userId)`.
  - `lib/email/suppression.ts`: `suppressEmail(email, reason, leadId)` persisting to Prisma `SuppressedEmail` + memory cache and setting `isEmailVerified: false` on bounce/complaint, plus `isEmailSuppressedAsync(email)` / `loadSuppressedEmails()`.

- [ ] **Step 1: Write failing unit tests in `tests/unit/sequence-flowchart.test.ts`**
Assert:
- `validateSequenceGraph` rejects an empty steps array and accepts a valid Trigger $\rightarrow$ Email Step $\rightarrow$ Delay $\rightarrow$ Conditional Branch (`if_replied` / `if_opened` / `if_bounced`) graph.
- `normalizeStepsForCampaign` converts a single-step legacy subject/body into a valid 1-step `SequenceNode[]`.
- `serializeSequenceSteps` / `parseSequenceSteps` round-trips JSON cleanly without losing branch edges.

- [ ] **Step 2: Run test to verify it fails**
Run: `cd lead_generation_system && npx tsx tests/unit/sequence-flowchart.test.ts`
Expected: FAIL (`lib/email/sequence-types` not found).

- [ ] **Step 3: Update `prisma/schema.prisma`, generate client & create SQL/Prisma migration**
Add `SuppressedEmail` model and warmup ramp columns on `InboxAccount` in `prisma/schema.prisma`. Run `npx prisma generate` (and `npx prisma migrate dev --name add_suppression_and_warmup` if local DB is reachable, or create the SQL migration file cleanly alongside `prisma generate` so offline/CI environments stay consistent).

- [ ] **Step 4: Implement `lib/email/sequence-types.ts`, update `lib/email/suppression.ts`, `lib/store.ts`, and `/api/sequences` routes**
Implement validation/serialization in `sequence-types.ts`; update `suppressEmail` to upsert into `prisma.suppressedEmail` (catching cleanly when DB is offline) and set `isEmailVerified: false` when `reason === 'bounce' || reason === 'complaint'`; add `Sequence` CRUD in `lib/store.ts` and authenticated `/api/sequences` + `/api/sequences/[id]` endpoints.

- [ ] **Step 5: Register `sequence-flowchart.test.ts` in `scripts/run-all-tests.ts` and verify pass**
Run: `cd lead_generation_system && npx tsx scripts/run-all-tests.ts`
Expected: PASS, 0 failed.

- [ ] **Step 6: Commit schema, sequence API, and suppression persistence**
```bash
cd lead_generation_system && git add prisma/ lib/email/sequence-types.ts lib/email/suppression.ts lib/store.ts app/api/sequences/ tests/unit/sequence-flowchart.test.ts scripts/run-all-tests.ts && git commit -m "feat(email-core): add persistent SuppressedEmail, InboxAccount warmup fields, and Sequence CRUD API"
```

---

### Task 2: Live DNS Auditor API (`POST /api/email-engine/dns-check`) & Deliverability Scoring

**Files:**
- Create: `lead_generation_system/lib/email/dns-auditor.ts`
- Create: `lead_generation_system/app/api/email-engine/dns-check/route.ts`
- Test: `lead_generation_system/tests/unit/dns-auditor.test.ts`

**Interfaces:**
- Produces:
  - `isValidAuditDomain(domain: string): boolean`
  - `evaluateSpfRecords(txtRecords: string[][]): DnsCheckItem`
  - `evaluateDmarcRecords(txtRecords: string[][]): DnsCheckItem`
  - `calculateDeliverabilityScore(input: { dnsChecks: DnsAuditChecks; totalQuota: number; sentToday: number; bounceRatePct: number }): number`
  - `auditDomainDns(domain: string, dkimSelector?: string): Promise<DnsAuditReport>`

- [ ] **Step 1: Write failing unit tests in `tests/unit/dns-auditor.test.ts`**
Assert:
- `isValidAuditDomain` rejects `'127.0.0.1'`, `'localhost'`, `'http://evil.com'`, `'bad domain.com'`, and accepts `'mail.company.io'`.
- `evaluateSpfRecords([['v=spf1 include:_spf.google.com ~all']])` returns `status: 'pass'`; empty records return `status: 'fail'`.
- `evaluateDmarcRecords([['v=DMARC1; p=none;']])` returns `status: 'warn'` (monitoring only), while `p=quarantine` or `p=reject` returns `status: 'pass'`.
- `calculateDeliverabilityScore` returns `100` for full DNS pass + healthy quota headroom + 0% bounce rate, and drops proportionally on missing DMARC or high bounce rates.

- [ ] **Step 2: Run test to verify it fails**
Run: `cd lead_generation_system && npx tsx tests/unit/dns-auditor.test.ts`
Expected: FAIL (`lib/email/dns-auditor` not found).

- [ ] **Step 3: Implement `lib/email/dns-auditor.ts` and `app/api/email-engine/dns-check/route.ts`**
Use `node:dns/promises` (`resolveMx`, `resolveTxt`) with per-lookup 3,000ms timeouts so `NXDOMAIN` / `ENODATA` / `ETIMEOUT` gracefully resolve into structured `warn`/`fail` items with actionable remediation instructions. Require authenticated JWT in `POST /api/email-engine/dns-check` and return HTTP `400` on invalid hostnames.

- [ ] **Step 4: Register test in `scripts/run-all-tests.ts` and run suite**
Run: `cd lead_generation_system && npx tsx scripts/run-all-tests.ts`
Expected: PASS, 0 failed.

- [ ] **Step 5: Commit DNS auditor**
```bash
cd lead_generation_system && git add lib/email/dns-auditor.ts app/api/email-engine/dns-check/route.ts tests/unit/dns-auditor.test.ts scripts/run-all-tests.ts && git commit -m "feat(deliverability): add live MX/SPF/DMARC/DKIM DNS auditor and score calculator"
```

---

### Task 3: Automated Bounce Flywheel Webhook (`/api/webhooks/resend`)

**Files:**
- Modify: `lead_generation_system/app/api/webhooks/resend/route.ts:1-21`
- Test: `lead_generation_system/tests/unit/bounce-flywheel.test.ts`

**Interfaces:**
- Produces: `verifyResendWebhookSignature(rawBody: string, headers: Headers, secret?: string): boolean` and `processResendWebhookEvent(payload)` exported for clean unit testing alongside `POST`.

- [ ] **Step 1: Write failing unit tests in `tests/unit/bounce-flywheel.test.ts`**
Assert:
- `processResendWebhookEvent({ type: 'email.bounced', data: { to: ['bounced@example.com'], tags: { leadId: '...' } } })` adds `'bounced@example.com'` to `isEmailSuppressed` and flags the lead `isEmailVerified: false`.
- `processResendWebhookEvent({ type: 'email.complained', ... })` suppresses the address with reason `'complaint'`.
- `verifyResendWebhookSignature` returns `false` when `secret` is non-empty and signature headers are missing/invalid, and `true` when HMAC-SHA256 Svix signature matches.

- [ ] **Step 2: Run test to verify it fails**
Run: `cd lead_generation_system && npx tsx tests/unit/bounce-flywheel.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement bounce/complaint flywheel & signature verification in `app/api/webhooks/resend/route.ts`**
Read raw body text, verify Svix HMAC signature when `process.env.RESEND_WEBHOOK_SECRET` is configured (return `401` on failure), handle `email.bounced` and `email.complained` via `suppressEmail(recipient, reason, leadId)`, and record activity.

- [ ] **Step 4: Register in `scripts/run-all-tests.ts` and run suite**
Run: `cd lead_generation_system && npx tsx scripts/run-all-tests.ts`
Expected: PASS, 0 failed.

- [ ] **Step 5: Commit bounce flywheel**
```bash
cd lead_generation_system && git add app/api/webhooks/resend/route.ts tests/unit/bounce-flywheel.test.ts scripts/run-all-tests.ts && git commit -m "feat(webhooks): close bounce/complaint flywheel and add Svix signature verification"
```

---

### Task 4: Visual Sequence Flowchart Builder & Dynamic Personalization Preview Components

**Files:**
- Create: `lead_generation_system/components/email/sequence-flowchart-builder.tsx`
- Create: `lead_generation_system/components/email/dynamic-personalization-preview.tsx`

**Interfaces:**
- Consumes: `SequenceNode`, `SequenceBranchCondition` from `@/lib/email/sequence-types`, `countSpintaxVariations` & `spinText` from `@/lib/email/spintax`, `LeadRecord`
- Produces:
  - `SequenceFlowchartBuilder({ nodes, onChange, selectedStepId, onSelectStep, onSaveSequence, saving })`
  - `DynamicPersonalizationPreview({ lead, subjectTemplate, bodyTemplate, onInsertAuditSnippet })`

- [ ] **Step 1: Build `components/email/sequence-flowchart-builder.tsx`**
Render an interactive node-and-branch canvas using CSS layout + SVG orthogonal Bezier connectors (`aria-hidden="true"` on decorative connector paths):
- Trigger Node (selected list/audience count).
- Sequential Email Step Nodes (editable subject/delay, Spintax permutation badge, click-to-edit selection, add/remove step buttons).
- Conditional Branch Splits at bottom/side: `If Replied → Route to Ghost Closer`, `If Opened ≥ 2× → Follow-up Angle`, `If Bounced → Global Suppress`.
- Save Sequence button calling `POST /api/sequences`.

- [ ] **Step 2: Build `components/email/dynamic-personalization-preview.tsx`**
Render an in-composer interactive personalized audit card preview for a chosen `LeadRecord`:
- Interpolates `{{businessName}}`, `{{city}}`, `{{website}}`, and detected tech gaps (e.g., missing Meta Pixel / Google Ads) onto a clean SVG/HTML card preview with variant selector and an **"Insert clean HTML audit block"** button that appends an email-client-safe `<table>` snippet into the campaign body.

- [ ] **Step 3: Verify typecheck and lint**
Run: `cd lead_generation_system && npx tsc --noEmit && npm run lint`
Expected: Exit `0`.

- [ ] **Step 4: Commit sequence builder and dynamic preview**
```bash
cd lead_generation_system && git add components/email/sequence-flowchart-builder.tsx components/email/dynamic-personalization-preview.tsx && git commit -m "feat(email-ui): add visual sequence flowchart builder and dynamic personalization card preview"
```

---

### Task 5: Deliverability Health Cockpit, Pre-Flight Gate & Modularize `email/page.tsx`

**Files:**
- Create: `lead_generation_system/components/email/deliverability-health-cockpit.tsx`
- Create: `lead_generation_system/components/email/campaign-preflight-modal.tsx`
- Modify: `lead_generation_system/app/dashboard/email/page.tsx:1-2146`

**Interfaces:**
- Consumes: `POST /api/email-engine/dns-check`, `POST /api/email-engine/inboxes`, `InboxAccountRecord`, `SequenceFlowchartBuilder`, `DynamicPersonalizationPreview`, `MultiInboxPoolCockpit` (replaced/upgraded), `SpintaxPlayground`
- Produces: Slim `<400`-line `EmailEnginePage` composing the modular components with Obsidian CSS tokens.

- [ ] **Step 1: Build `components/email/deliverability-health-cockpit.tsx`**
- Custom SVG 0–100 Radial Deliverability Health Gauge calculated via `calculateDeliverabilityScore`.
- Live Domain DNS Auditor input calling `POST /api/email-engine/dns-check` and showing real MX, SPF, DMARC, DKIM statuses + remediation hints.
- Inbox pool cards with warmup ramp controls (`warmupEnabled`, `warmupStartQuota`, `warmupStepPerDay`, `warmupTargetQuota`) and zero hardcoded `#121316` hexes.

- [ ] **Step 2: Build `components/email/campaign-preflight-modal.tsx`**
Pre-launch gate checking: (a) Suppression exclusions count, (b) Unverified recipients warning, (c) DNS audit check result, (d) Spintax permutation count, and (e) Connected inbox daily capacity. Blocks launch cleanly when 0 inboxes are connected (when using `inbox_pool`) or 0 valid unsuppressed recipients remain.

- [ ] **Step 3: Refactor `app/dashboard/email/page.tsx` into a clean orchestrator**
Wire `SequenceFlowchartBuilder`, `DynamicPersonalizationPreview`, `DeliverabilityHealthCockpit`, and `CampaignPreFlightModal` into `email/page.tsx`, preserve backward compatibility for single-step Step 1 dispatch via `send-lead`, and replace literal hexes with Obsidian tokens.

- [ ] **Step 4: Full final verification (typecheck, lint, test suite, production build)**
Run: `cd lead_generation_system && npx tsc --noEmit && npm run lint && npx tsx scripts/run-all-tests.ts && npm run build`
Expected: Exit `0`, 0 errors, all unit and system tests passing.

- [ ] **Step 5: Commit Track 3 completion**
```bash
cd lead_generation_system && git add components/email/deliverability-health-cockpit.tsx components/email/campaign-preflight-modal.tsx app/dashboard/email/page.tsx && git commit -m "feat(email-studio): add Deliverability Health Cockpit, pre-flight gate, and modularize email studio"
```
