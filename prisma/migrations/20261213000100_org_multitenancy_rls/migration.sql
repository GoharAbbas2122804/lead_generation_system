-- Multi-Tenant Organizations, RBAC Memberships, Audit Logging & Supabase RLS
-- Target: Supabase PostgreSQL 15+

CREATE TABLE IF NOT EXISTS "Organization" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "plan" TEXT NOT NULL DEFAULT 'pro',
  "stripeCustomerId" TEXT,
  "subscriptionId" TEXT,
  "subscriptionStatus" TEXT NOT NULL DEFAULT 'active',
  "monthlyScrapeQuota" INTEGER NOT NULL DEFAULT 2500,
  "scrapesUsedThisMonth" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Organization_slug_key" ON "Organization"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "Organization_stripeCustomerId_key" ON "Organization"("stripeCustomerId");
CREATE UNIQUE INDEX IF NOT EXISTS "Organization_subscriptionId_key" ON "Organization"("subscriptionId");

CREATE TABLE IF NOT EXISTS "OrganizationMember" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'campaign_manager',
  "invitedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrganizationMember_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrganizationMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "OrganizationMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "OrganizationMember_organizationId_userId_key" ON "OrganizationMember"("organizationId", "userId");
CREATE INDEX IF NOT EXISTS "OrganizationMember_userId_idx" ON "OrganizationMember"("userId");

CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT,
  "userId" TEXT,
  "action" TEXT NOT NULL,
  "targetResource" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "metadata" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AuditLog_organizationId_createdAt_idx" ON "AuditLog"("organizationId", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

ALTER TABLE "ScrapeJob" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "Sequence" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ScrapeJob_organizationId_fkey') THEN
    ALTER TABLE "ScrapeJob" ADD CONSTRAINT "ScrapeJob_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Lead_organizationId_fkey') THEN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Sequence_organizationId_fkey') THEN
    ALTER TABLE "Sequence" ADD CONSTRAINT "Sequence_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Lead_organizationId_stage_idx" ON "Lead"("organizationId", "stage");

-- ─────────────────────────────────────────────────────────────────────────────
-- Supabase Row-Level Security (RLS) Policies
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE "Lead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrganizationMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    DROP POLICY IF EXISTS "Members view org leads" ON "Lead";
    CREATE POLICY "Members view org leads"
      ON "Lead" FOR SELECT
      USING (
        "userId" = auth.uid()::text
        OR "organizationId" IN (
          SELECT "organizationId" FROM "OrganizationMember"
          WHERE "userId" = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Managers insert leads" ON "Lead";
    CREATE POLICY "Managers insert leads"
      ON "Lead" FOR INSERT
      WITH CHECK (
        "userId" = auth.uid()::text
        OR EXISTS (
          SELECT 1 FROM "OrganizationMember"
          WHERE "OrganizationMember"."organizationId" = "Lead"."organizationId"
            AND "OrganizationMember"."userId" = auth.uid()::text
            AND "OrganizationMember"."role" IN ('agency_owner', 'campaign_manager')
        )
      );

    DROP POLICY IF EXISTS "Super Admins Full Access" ON "Lead";
    CREATE POLICY "Super Admins Full Access"
      ON "Lead" FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM "User"
          WHERE "User"."id" = auth.uid()::text AND "User"."role" = 'admin'
        )
      );

    DROP POLICY IF EXISTS "Members view own org" ON "Organization";
    CREATE POLICY "Members view own org"
      ON "Organization" FOR SELECT
      USING (
        "id" IN (
          SELECT "organizationId" FROM "OrganizationMember"
          WHERE "userId" = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Members view own memberships" ON "OrganizationMember";
    CREATE POLICY "Members view own memberships"
      ON "OrganizationMember" FOR SELECT
      USING ("userId" = auth.uid()::text);

    DROP POLICY IF EXISTS "Members view org audit logs" ON "AuditLog";
    CREATE POLICY "Members view org audit logs"
      ON "AuditLog" FOR SELECT
      USING (
        "userId" = auth.uid()::text
        OR "organizationId" IN (
          SELECT "organizationId" FROM "OrganizationMember"
          WHERE "userId" = auth.uid()::text
            AND "role" IN ('agency_owner', 'campaign_manager')
        )
      );
  END IF;
END $$;
