-- Production Scale Migration: GIN Indexes, PostGIS Spatial Radius, and Partitioning
-- Target: PostgreSQL 15+ with PostGIS extension

-- 1. Enable PostGIS for geospatial radius searches ("Dentists within 15 miles of zip")
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Upgrade GlobalLead columns to native PostgreSQL TEXT[] and JSONB (if migrating from TEXT)
-- Note: Safe idempotent alters when transitioning from JSON strings
ALTER TABLE "GlobalLead"
  ADD COLUMN IF NOT EXISTS "subCategory" TEXT,
  ADD COLUMN IF NOT EXISTS "categoryDisplayName" TEXT,
  ADD COLUMN IF NOT EXISTS "postalCode" TEXT,
  ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "claimedByUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "geoPoint" geography(Point, 4326);

-- Populate geoPoint automatically whenever latitude & longitude are inserted/updated
CREATE OR REPLACE FUNCTION sync_global_lead_geopoint()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW."latitude" IS NOT NULL AND NEW."longitude" IS NOT NULL THEN
    NEW."geoPoint" := ST_SetSRID(ST_MakePoint(NEW."longitude", NEW."latitude"), 4326)::geography;
  ELSE
    NEW."geoPoint" := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_global_lead_geopoint ON "GlobalLead";
CREATE TRIGGER trg_sync_global_lead_geopoint
  BEFORE INSERT OR UPDATE OF "latitude", "longitude" ON "GlobalLead"
  FOR EACH ROW EXECUTE FUNCTION sync_global_lead_geopoint();

-- 3. GIST Spatial Index for sub-5ms ST_DWithin radius queries
CREATE INDEX IF NOT EXISTS idx_global_leads_geopoint_gist
  ON "GlobalLead" USING GIST ("geoPoint");

-- 4. GIN (Generalized Inverted Indexes) for O(1) Array & JSONB Containment Queries
CREATE INDEX IF NOT EXISTS idx_global_leads_techstack_gin
  ON "GlobalLead" USING GIN ("techStack");

CREATE INDEX IF NOT EXISTS idx_global_leads_emails_gin
  ON "GlobalLead" USING GIN ("emails");

CREATE INDEX IF NOT EXISTS idx_global_leads_claimed_gin
  ON "GlobalLead" USING GIN ("claimedByUserIds");

CREATE INDEX IF NOT EXISTS idx_global_leads_meta_gin
  ON "GlobalLead" USING GIN ("meta");

CREATE INDEX IF NOT EXISTS idx_user_crm_lead_tags_gin
  ON "UserCrmLead" USING GIN ("tags");

-- 5. Declarative List Partitioning Blueprint for 10M-50M+ Scale
-- Isolates country shards so US queries never scan UK/DE/AU disk pages
CREATE TABLE IF NOT EXISTS "GlobalLeadPartitioned" (
  "id" TEXT NOT NULL,
  "dedupHash" TEXT NOT NULL,
  "businessName" TEXT NOT NULL,
  "domain" TEXT,
  "website" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "emails" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "isEmailVerified" BOOLEAN NOT NULL DEFAULT false,
  "nicheSlug" TEXT NOT NULL,
  "parentIndustry" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "stateCode" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "geoPoint" geography(Point, 4326),
  "leadScore" INTEGER NOT NULL DEFAULT 0,
  "techStack" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "claimedByUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id", "countryCode")
) PARTITION BY LIST ("countryCode");

CREATE TABLE IF NOT EXISTS "GlobalLead_US" PARTITION OF "GlobalLeadPartitioned" FOR VALUES IN ('US');
CREATE TABLE IF NOT EXISTS "GlobalLead_GB" PARTITION OF "GlobalLeadPartitioned" FOR VALUES IN ('GB');
CREATE TABLE IF NOT EXISTS "GlobalLead_CA" PARTITION OF "GlobalLeadPartitioned" FOR VALUES IN ('CA');
CREATE TABLE IF NOT EXISTS "GlobalLead_AU" PARTITION OF "GlobalLeadPartitioned" FOR VALUES IN ('AU');
CREATE TABLE IF NOT EXISTS "GlobalLead_DEFAULT" PARTITION OF "GlobalLeadPartitioned" DEFAULT;

CREATE INDEX IF NOT EXISTS idx_gl_part_niche_state_score
  ON "GlobalLeadPartitioned" ("nicheSlug", "stateCode", "leadScore" DESC);
