# Implementation Plan: Separate CRM Lead Verification & AI Profiling

Date: 2026-12-13

## Goal
Stop marking/verifying leads at scrape/ingest time. Store scraped leads unverified (`isEmailVerified: false`) in the database, allow users to claim/push them into their CRM, and provide a dedicated CRM-level **Verify & Profile** workflow that:
1. Strips dummy, placeholder, disposable, syntax-invalid, and undeliverable emails (DNS MX + RFC-5321 SMTP handshake + catch-all detection via existing `lib/scraper/smtp-verifier.ts`).
2. Updates `lead.email`, `lead.emails`, `lead.isEmailVerified`, and logs verification outcomes via `updateLead` + `addActivity`.
3. Optionally generates a structured AI profile (who they are, business details, location, recommended services we can offer, outreach angle) via existing `analyzeLeadWithAIGateway` (`lib/ai/ai-gateway.ts` / NVIDIA NIM).

## Steps
1. **Disable scrape/ingest-time verification**
   - `lead_generation_system/lib/scraper/apollo-scraper.ts`: `isEmailVerified: false`
   - `scraper_backend/apollo-scraper.ts`: `isEmailVerified: false` (both places)
   - `lead_generation_system/lib/b2b/pg-ingest.ts`: `isEmailVerified = false`
   - `lead_generation_system/lib/b2b/search-engine.ts`: `isEmailVerified = false`
2. **Build reusable verification helper + API route**
   - New: `lead_generation_system/lib/leads/verify-lead.ts`
     - `isDummyOrPlaceholderEmail(email: string): boolean` (catches `example.com`, `test.com`, `domain.com`, `sample.com`, `placeholder`, `noreply@`, `no-reply@`, `donotreply@`, `sentry.io`, `wixpress.com`, etc.)
     - `verifyAndCleanLeadEmails(emails: string[], options?)`: strips dummy/invalid/disposable emails, verifies remaining via `verifyEmailDeep`, returns `{ validEmails, removedEmails, primaryEmail, isEmailVerified, details }`
   - New: `lead_generation_system/app/api/leads/verify/route.ts`
     - `POST` accepting `{ leadIds?: string[], mode?: 'unverified' | 'all' | 'selected', skipSmtpSocket?: boolean, runAiProfile?: boolean, apiKey?: string, model?: string, limit?: number }`
     - Uses `getLeadById` / `getLeadsFiltered` (never full JS scan for single/selected)
     - Updates each lead via `updateLead` (`email`, `emails`, `isEmailVerified`, optional `summary`, `offeredServices`, `aiNotes`) + `addActivity`
     - Returns per-lead results and aggregate counts (`verified`, `emailsRemoved`, `profiled`, `failed`)
3. **Add CRM Verify & Profile Modal + wire into CRM page**
   - New: `lead_generation_system/components/crm/lead-verify-dialog.tsx`
     - Matches dark zinc/amber UI style of existing `BatchAiProfilerDialog`
     - Controls: target scope (`unverified` / `all`), SMTP deep socket toggle, "Generate AI profile (who they are, business details, location, offered services)" checkbox, batch limit
     - Live result summary showing verified count, dummy/invalid emails stripped, AI profiles generated, and per-lead outcome list
   - Update: `lead_generation_system/app/dashboard/leads/page.tsx`
     - Add "Verify & Profile" button beside existing toolbar actions
     - Wire modal open state & refresh leads on completion
4. **Verify**
   - Unit test for `isDummyOrPlaceholderEmail` + `verifyAndCleanLeadEmails` (mock/offline with `skipSmtpSocket: true`)
   - `npx tsc --noEmit` (confirm 0 new errors)
   - Report any live DB/SMTP caveats clearly
