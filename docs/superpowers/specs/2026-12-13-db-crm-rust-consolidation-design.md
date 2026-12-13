# Design Spec: DB Unification, CRM SQL Filtering, Multi-Tenancy & Rust Merge

Date: 2026-12-13
Status: Approved via interactive interview

## Intent
Finish the final phase of Ghost AI by removing the B2B in-memory split-brain, eliminating full-table JS filtering in the CRM API, formalizing the PostGIS/GIN/multi-tenant RLS migrations for Supabase PostgreSQL, and consolidating the two standalone Rust crates into the existing frontend and scraper repos.

## Decisions
1. **Database Engine:** Supabase PostgreSQL (required for Prisma schema, PostGIS, GIN `TEXT[]`/`JSONB` indexes, declarative partitioning, and Row-Level Security).
2. **B2B Ingestion (`app/api/b2b-database/ingest/route.ts`):** Write directly to PostgreSQL `"GlobalLead"` using parameterized batched SQL `INSERT ... ON CONFLICT ("dedupHash") DO UPDATE`. Refresh Rust `ghost-search` daemon asynchronously after durable DB write. Keep the existing `lib/b2b/search-engine.ts` normalization helpers (`normalizeNiche`, `normalizeCountry`, `normalizeState`, `normalizeDomain`, `generateDedupHash`, `calculateLeadScore`) so business rules do not drift. No silent in-memory fallback for writes when `isDbConfigured` is true; return 503/500 on DB failure so split-brain cannot recur.
3. **CRM Filtering & Pagination (`app/api/leads/route.ts` + `lib/store.ts`):** Add `getLeadsFiltered()` in `lib/store.ts` that pushes `stage`, `category`, `source`, `search` (case-insensitive `contains` across business/city/state/email/phone/address/source), and cursor pagination (`limit` default 100, max 500, `cursor` on `id`) into Prisma `where` clauses. Return `{ leads, nextCursor, total }`. Update `PATCH /api/leads` to use `getLeadById(id)` instead of loading all leads.
4. **Scaling Migration & Multi-Tenancy (`schema.prisma` + `prisma/migrations/`):**
   - Add `Organization`, `OrganizationMember`, and `AuditLog` models matching `docs/SCHEMA_ROADMAP.md`, plus nullable `organizationId` relations on `ScrapeJob`, `Lead`, and `Sequence` (non-breaking).
   - Move loose `prisma/migrations/20261125_scale_gin_postgis_partitioning.sql` into `prisma/migrations/20261125000100_scale_gin_postgis_partitioning/migration.sql` so Prisma Migrate tracks it.
   - Add `prisma/migrations/20261213000100_org_multitenancy_rls/migration.sql` creating the new tables, indexes, and Supabase RLS policies (guarded cleanly with `auth.uid()` helper / Supabase role compatibility).
5. **Rust Consolidation:**
   - Move `ghost-search` to `lead_generation_system/rust/ghost-search`.
   - Move `ghost-sentry` to `scraper_backend/rust/ghost-sentry`.
   - Keep separate `Cargo.toml` manifests inside each subdir (zero cross-repo coupling).
   - Update unit tests `tests/unit/rust-search-bridge.test.ts` and `tests/unit/infrastructure-sentry.test.ts` to point to the new binary paths.
   - Remove standalone `ghost-search/` and `ghost-sentry/` directories only after `cargo check` / tests pass.

## Approaches Considered
- **PostgreSQL + Dual-write vs PostgreSQL-only ingest:** Chose PostgreSQL (`GlobalLead`) as the single durable source of truth, syncing `ghost-search` as a read accelerator after commit.
- **Prisma upsert loop vs batched raw SQL `ON CONFLICT`:** Chose parameterized SQL `INSERT ... ON CONFLICT ("dedupHash") DO UPDATE` for throughput and exact array/JSONB merging.
- **Single Rust workspace vs crate-per-repo:** Chose crate-per-repo (`lead_generation_system/rust/ghost-search`, `scraper_backend/rust/ghost-sentry`) to match the two target repos requested.

## Known Constraint
Live Supabase `DATABASE_URL` / `DIRECT_URL` currently fails with `(ENOTFOUND) tenant/user postgres.dmkhxkifcdcvtdpicvml not found`. Schema, SQL migrations, and application code will be fully validated locally via `prisma validate`, `prisma generate`, `tsc --noEmit`, `cargo check`, and unit tests. Applying migrations to Supabase requires restoring or updating the connection string in `.env`.
