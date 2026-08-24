-- Globe targeting metadata and business summaries
ALTER TABLE "ScrapeJob" ADD COLUMN IF NOT EXISTS "targetLat" DOUBLE PRECISION;
ALTER TABLE "ScrapeJob" ADD COLUMN IF NOT EXISTS "targetLng" DOUBLE PRECISION;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "summary" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS "Lead_latitude_longitude_idx" ON "Lead"("latitude", "longitude");
