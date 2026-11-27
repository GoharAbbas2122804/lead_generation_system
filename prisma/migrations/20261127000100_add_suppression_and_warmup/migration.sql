-- Add global SuppressedEmail registry and InboxAccount warmup ramp configuration

CREATE TABLE IF NOT EXISTS "SuppressedEmail" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT 'unsubscribe',
    "leadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SuppressedEmail_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SuppressedEmail_email_key" ON "SuppressedEmail"("email");
CREATE INDEX IF NOT EXISTS "SuppressedEmail_leadId_idx" ON "SuppressedEmail"("leadId");

ALTER TABLE "InboxAccount" ADD COLUMN IF NOT EXISTS "warmupEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InboxAccount" ADD COLUMN IF NOT EXISTS "warmupStartQuota" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "InboxAccount" ADD COLUMN IF NOT EXISTS "warmupStepPerDay" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "InboxAccount" ADD COLUMN IF NOT EXISTS "warmupTargetQuota" INTEGER NOT NULL DEFAULT 40;
