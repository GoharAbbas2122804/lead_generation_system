-- Usage Metering Ledger & Per-Tenant Kill-Switch Controls with Supabase RLS
-- Target: Supabase PostgreSQL 15+

CREATE TABLE IF NOT EXISTS "UsageLedger" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT,
  "userId" TEXT,
  "kind" TEXT NOT NULL,
  "units" INTEGER NOT NULL,
  "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "metadata" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UsageLedger_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "UsageLedger_userId_createdAt_idx" ON "UsageLedger"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "UsageLedger_organizationId_createdAt_idx" ON "UsageLedger"("organizationId", "createdAt");

CREATE TABLE IF NOT EXISTS "TenantControl" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT,
  "userId" TEXT,
  "outboundPaused" BOOLEAN NOT NULL DEFAULT false,
  "pauseReason" TEXT,
  "monthlyCreditLimit" INTEGER NOT NULL DEFAULT 10000,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantControl_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TenantControl_organizationId_key" ON "TenantControl"("organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "TenantControl_userId_key" ON "TenantControl"("userId");

-- ─────────────────────────────────────────────────────────────────────────────
-- Supabase Row-Level Security (RLS) Policies
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE "UsageLedger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantControl" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    DROP POLICY IF EXISTS "Members view own usage ledger" ON "UsageLedger";
    CREATE POLICY "Members view own usage ledger"
      ON "UsageLedger" FOR SELECT
      USING (
        "userId" = auth.uid()::text
        OR "organizationId" IN (
          SELECT "organizationId" FROM "OrganizationMember"
          WHERE "userId" = auth.uid()::text
            AND "role" IN ('agency_owner', 'campaign_manager')
        )
      );

    DROP POLICY IF EXISTS "Super Admins Full Access UsageLedger" ON "UsageLedger";
    CREATE POLICY "Super Admins Full Access UsageLedger"
      ON "UsageLedger" FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM "User"
          WHERE "User"."id" = auth.uid()::text AND "User"."role" = 'admin'
        )
      );

    DROP POLICY IF EXISTS "Members view own tenant control" ON "TenantControl";
    CREATE POLICY "Members view own tenant control"
      ON "TenantControl" FOR SELECT
      USING (
        "userId" = auth.uid()::text
        OR "organizationId" IN (
          SELECT "organizationId" FROM "OrganizationMember"
          WHERE "userId" = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Super Admins Full Access TenantControl" ON "TenantControl";
    CREATE POLICY "Super Admins Full Access TenantControl"
      ON "TenantControl" FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM "User"
          WHERE "User"."id" = auth.uid()::text AND "User"."role" = 'admin'
        )
      );
  END IF;
END $$;
