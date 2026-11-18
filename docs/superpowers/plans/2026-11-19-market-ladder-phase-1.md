# Phase 1 Implementation Plan: Real Extraction, Multi-Inbox Outreach & Persistent Second Brain

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Ghost Lead Hunter into a high-tier B2B market competitor by replacing synthetic scrapers with live search engine X-Ray extraction, implementing multi-inbox account pooling with nested Spintax, and persisting AI Second Brain context in PostgreSQL.

**Architecture:** 
1. `scraper_backend` provides a resilient Search Engine X-Ray engine that scrapes live Google/Bing dork results for gated platforms (Clutch, Crunchbase, Apollo, LinkedIn) and deep-enriches website contact info.
2. `lead_generation_system` extends the Prisma schema with `InboxAccount` and `SecondBrain` models.
3. Cold Email engine integrates nested Spintax syntax parsing and round-robin multi-inbox dispatch.
4. UI adheres strictly to Hallmark design constraints (tokenized colors, no `transition: all`, accessible focus, reduced-motion).

**Tech Stack:** Next.js 16 (Turbopack), TypeScript 5, Prisma 7, PostgreSQL (Supabase), Playwright, Express/Bun, Tailwind CSS v4, Lucide React.

**Spec:** [docs/superpowers/specs/2026-11-19-market-ladder-phase-1.md](file:///home/goharabbas/Desktop/FYP/lead_generation_system/docs/superpowers/specs/2026-11-19-market-ladder-phase-1.md)

## Global Constraints

- No synthetic mock fallback data in production scrapers.
- Do not break existing in-memory store fallback when DB is disconnected.
- Hallmark UI Floor: tokenized `:root` colors, no `transition: all`, `:focus-visible` on interactive elements, no generic AI styling tropes.
- Karpathy Principles: Surgical edits, zero unrequested bloat, verifiable tests for every feature.

---

### Task 1: Spintax Engine & Unit Tests

**Files:**
- Create: `lead_generation_system/lib/email/spintax.ts`
- Create: `lead_generation_system/lib/email/spintax.test.ts`

- [x] Write `parseSpintax(text: string): string` with recursive handling of `{option1|option2|{sub1|sub2}}`.
- [x] Add `hasSpintax(text: string): boolean` and variable interpolation safely.
- [x] Write unit test file `spintax.test.ts` covering flat spintax, nested spintax, escaped pipes, and invalid syntax resilience.
- [x] Run test with `bun test` or `npx tsx` and verify 100% pass.

---

### Task 2: Prisma Schema & Store Updates for Multi-Inbox & Second Brain

**Files:**
- Modify: `lead_generation_system/prisma/schema.prisma`
- Modify: `lead_generation_system/lib/store.ts`

- [x] Add `InboxAccount` model to `schema.prisma` with `userId`, `email`, `provider`, `smtpHost`, `smtpPort`, `appPassword`, `dailyQuota`, `sentToday`, `status`.
- [x] Add `SecondBrain` model to `schema.prisma` with `userId`, `personalInfo`, `socials`, `services`, `resume`, `customKnowledge`.
- [x] Run `npx prisma generate` to refresh the Prisma Client types.
- [x] Add store methods in `lib/store.ts`:
  - `getInboxAccounts(userId?: string): Promise<InboxAccountRecord[]>`
  - `createInboxAccount(data: any): Promise<InboxAccountRecord>`
  - `updateInboxAccount(id: string, data: any): Promise<InboxAccountRecord | null>`
  - `deleteInboxAccount(id: string): Promise<boolean>`
  - `getSecondBrainDb(userId?: string): Promise<SecondBrainProfile | null>`
  - `saveSecondBrainDb(userId: string, profile: SecondBrainProfile): Promise<SecondBrainProfile>`
- [x] Verify TypeScript compiles with no errors.

---

### Task 3: PostgreSQL Persistent Second Brain API & Frontend Sync

**Files:**
- Modify: `lead_generation_system/app/api/brain/route.ts`
- Modify: `lead_generation_system/lib/brain-store.ts`
- Modify: `lead_generation_system/app/dashboard/brain/page.tsx`

- [x] Update `app/api/brain/route.ts` to handle `GET` (fetch from DB or fallback) and `PUT`/`POST` (persist to DB).
- [x] Update `lib/brain-store.ts` to fetch from `/api/brain` and keep `localStorage` as an offline cache.
- [x] Update `app/dashboard/brain/page.tsx` to save directly through the API with cloud sync indicators.
- [x] Verify cloud persistence via curl/fetch test.

---

### Task 4: Multi-Inbox Account Pooling & Campaign Dispatcher

**Files:**
- Create: `lead_generation_system/app/api/email-engine/inboxes/route.ts`
- Create: `lead_generation_system/app/api/email-engine/inboxes/[id]/route.ts`
- Modify: `lead_generation_system/lib/email/gmail-client.ts`
- Modify: `lead_generation_system/app/api/email-engine/campaigns/send-lead/route.ts`
- Modify: `lead_generation_system/app/dashboard/email/page.tsx`

- [x] Create API routes for listing, creating, testing, and deleting `InboxAccount` records.
- [x] Implement round-robin account selection in `send-lead/route.ts` that picks an active inbox under its `dailyQuota`.
- [x] Integrate `parseSpintax` on the subject and body before dispatch.
- [x] Add an "Inbox Pool Manager" card in `app/dashboard/email/page.tsx` showing connected inboxes, daily quota gauges, and connect modal.
- [x] Ensure UI strictly respects Hallmark constraints (clean tokens, no `transition: all`, accessible focus).

---

### Task 5: Real Search Engine X-Ray & Deep Enrichment in Scraper Backend

**Files:**
- Create: `scraper_backend/search-xray.ts`
- Modify: `scraper_backend/clutch-scraper.ts`
- Modify: `scraper_backend/crunchbase-scraper.ts`
- Modify: `scraper_backend/apollo-scraper.ts`
- Modify: `scraper_backend/scraper.ts`
- Modify: `scraper_backend/g2-scraper.ts`
- Modify: `scraper_backend/indeed-scraper.ts`

- [x] Implement `searchGoogleXRay({ site, query, location, num })` in `search-xray.ts` using Obscura stealth browser to fetch real Google search result cards.
- [x] Upgrade `clutch-scraper.ts` to query `site:clutch.co/profile` and parse real agency names, domains, ratings, and locations.
- [x] Upgrade `crunchbase-scraper.ts` to query `site:crunchbase.com/organization` and parse real companies, funding details, and live URLs.
- [x] Upgrade `apollo-scraper.ts` to extract live executive profiles and verified work contacts.
- [x] Upgrade `scraper.ts` Google Maps to use live search dorks instead of static synthetic data when the Maps feed is throttled.

---

### Task 6: Comprehensive Verification & Build Proof

**Files:**
- Create: `lead_generation_system/scripts/verify-phase1.ts`

- [x] Run test suite for Spintax parser.
- [x] Run verification script querying live X-Ray scrapers on Clutch, Crunchbase, and Maps to verify real URLs and companies.
- [x] Test inbox pool dispatch with spintax interpolation.
- [x] Run `next build` / `npm run build` in `lead_generation_system` to confirm zero build errors or type failures.
