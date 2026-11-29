// app/api/scraper/start/route.ts — Database-First Lead Discovery & Dedicated Obscura Backend Dispatcher

import { after, NextResponse } from 'next/server';
import {
  addScrapedLeads,
  createScrapeJob,
  findMatchingLeads,
  registerJobController,
  unregisterJobController,
  updateScrapeJobProgress,
} from '@/lib/store';
import type { DataSourceType, ScrapeFilters } from '@/lib/scraper';
import { executeScrapeWithBackend } from '@/lib/backend-client';

export const runtime = 'nodejs';
export const maxDuration = 300;

type StartBody = {
  dataSource?: unknown;
  location?: unknown;
  businessType?: unknown;
  radius?: unknown;
  maxResults?: unknown;
  targetLat?: unknown;
  targetLng?: unknown;
  filters?: unknown;
  forceScrape?: unknown; // Optional override to bypass cache if user explicitly wants fresh scrape
};

function numberInRange(value: unknown, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(Math.max(Math.floor(parsed), min), max) : fallback;
}

function optionalNumber(value: unknown, min: number, max: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(Math.max(parsed, min), max) : undefined;
}

function optionalText(value: unknown, max = 120) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;
}

const VALID_DATA_SOURCES: Set<string> = new Set([
  'google',
  'yelp',
  'yellowpages',
  'tripadvisor',
  'clutch',
  'g2',
  'crunchbase',
  'linkedin',
  'apollo',
  'indeed',
  'zillow',
]);

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StartBody;
    const rawDataSource = typeof body.dataSource === 'string' ? body.dataSource.toLowerCase().trim() : 'google';
    const dataSource: DataSourceType = VALID_DATA_SOURCES.has(rawDataSource)
      ? (rawDataSource as DataSourceType)
      : 'google';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const businessType = typeof body.businessType === 'string' ? body.businessType.trim() : '';
    const radiusKm = numberInRange(body.radius, 5, 1, 100);
    const radius = typeof body.radius === 'string' ? body.radius.trim() : `${radiusKm}km`;
    const maxResults = numberInRange(body.maxResults, 20, 1, 100);
    const targetLat = optionalNumber(body.targetLat, -90, 90);
    const targetLng = optionalNumber(body.targetLng, -180, 180);
    const forceScrape = body.forceScrape === true;
    const rawFilters = body.filters && typeof body.filters === 'object' ? (body.filters as Record<string, unknown>) : {};

    const filters: ScrapeFilters = {
      minRating: optionalNumber(rawFilters.minRating, 0, 5),
      minReviews: optionalNumber(rawFilters.minReviews, 0, 1_000_000),
      hasWebsite: rawFilters.hasWebsite === true,
      hasPhone: rawFilters.hasPhone === true,
      hasEmail: rawFilters.hasEmail === true,
      nameQuery: optionalText(rawFilters.nameQuery),
      locationQuery: optionalText(rawFilters.locationQuery),
      summaryQuery: optionalText(rawFilters.summaryQuery),
      hourlyRate: optionalText(rawFilters.hourlyRate),
      minProjectSize: optionalText(rawFilters.minProjectSize),
      jobTitle: optionalText(rawFilters.jobTitle),
      fundingStage: optionalText(rawFilters.fundingStage),
      hiringRole: optionalText(rawFilters.hiringRole),
      propertyType: optionalText(rawFilters.propertyType),
      apolloApiKey: optionalText(rawFilters.apolloApiKey) || optionalText(rawFilters.apiKey) || process.env.APOLLO_API_KEY,
    };

    if (!location || !businessType) {
      return NextResponse.json({ error: 'Location and search target / business type are required.' }, { status: 400 });
    }
    if (location.length > 120 || businessType.length > 120) {
      return NextResponse.json({ error: 'Parameters must be 120 characters or fewer.' }, { status: 400 });
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // STEP 1: DATABASE-FIRST CHECK
    // If matching leads exist in the database satisfying user filters, provide them!
    // ─────────────────────────────────────────────────────────────────────────────
    const existingDbLeads = await findMatchingLeads({
      dataSource,
      businessType,
      location,
      filters,
    });

    console.log(
      `[DATABASE-FIRST CHECK] Found ${existingDbLeads.length} matching leads in database ` +
      `for [${dataSource.toUpperCase()}] "${businessType}" in "${location}" (Goal: ${maxResults})`
    );

    // If we have enough leads in database and forceScrape is not requested, return immediately!
    if (!forceScrape && existingDbLeads.length >= maxResults) {
      const deliveredLeads = existingDbLeads.slice(0, maxResults);
      console.log(`[DATABASE HIT] Satisfied ${deliveredLeads.length}/${maxResults} leads directly from DB cache. No scraper triggered.`);

      // Create an instant completed job record so frontend UI seamlessly registers it
      const completedJob = await createScrapeJob({
        query: `[${dataSource.toUpperCase()}] ${businessType} in ${location}`,
        location,
        radius,
        businessType,
        targetLat,
        targetLng,
        filters,
      });

      await updateScrapeJobProgress(completedJob.id, {
        status: 'completed',
        resultsCount: deliveredLeads.length,
        progressMessage: `Database Hit: Retrieved ${deliveredLeads.length} existing leads matching all filters from database cache.`,
        completedAt: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        fromDatabase: true,
        count: deliveredLeads.length,
        message: `Found ${deliveredLeads.length} matching leads directly in database.`,
        leads: deliveredLeads,
        job: {
          ...completedJob,
          status: 'completed',
          resultsCount: deliveredLeads.length,
          progressMessage: `Retrieved ${deliveredLeads.length} leads directly from database.`,
        },
      });
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // STEP 2: CACHE MISS / INSUFFICIENT LEADS -> RUN BACKEND SCRAPER
    // Scraper runs strictly on the backend (scraper_backend port 4000) using Obscura.
    // ─────────────────────────────────────────────────────────────────────────────
    const missingCount = maxResults - existingDbLeads.length;
    const initialLog = existingDbLeads.length > 0
      ? `Found ${existingDbLeads.length} matching leads in database. Dispatching Obscura backend scraper for ${missingCount} additional leads...`
      : `No sufficient leads found in database. Dispatching Obscura backend scraper on Port 4000...`;

    const job = await createScrapeJob({
      query: `[${dataSource.toUpperCase()}] ${businessType} in ${location}`,
      location,
      radius,
      businessType,
      targetLat,
      targetLng,
      filters,
    });

    await updateScrapeJobProgress(job.id, {
      progressMessage: initialLog,
    });

    const controller = new AbortController();
    registerJobController(job.id, controller);

    // Dispatch async execution to backend
    after(async () => {
      try {
        const { results } = await executeScrapeWithBackend(
          {
            dataSource,
            location,
            businessType,
            radius,
            maxResults,
            targetLat,
            targetLng,
            filters,
            signal: controller.signal,
          },
          (count, currentItem) => {
            void updateScrapeJobProgress(job.id, {
              resultsCount: count,
              progressMessage: currentItem || `Scraping ${count} leads via Obscura Backend...`,
            });
          }
        );

        if (controller.signal.aborted) return;

        // Save newly scraped leads to database with automatic deduplication
        const savedLeads = await addScrapedLeads(job.id, results, dataSource);
        const duplicatesFiltered = Math.max(0, results.length - savedLeads.length);
        const progressMsg = duplicatesFiltered > 0
          ? `Completed via Obscura Backend: ${savedLeads.length} unique leads saved (${duplicatesFiltered} duplicate records filtered out by CRM deduplication).`
          : `Completed via Obscura Backend: ${savedLeads.length} fresh leads extracted and stored in database.`;

        await updateScrapeJobProgress(job.id, {
          status: 'completed',
          resultsCount: savedLeads.length,
          progressMessage: progressMsg,
          completedAt: new Date().toISOString(),
        });
      } catch (error) {
        const cancelled = controller.signal.aborted;
        const message = error instanceof Error ? error.message : 'Unknown scraping error.';
        await updateScrapeJobProgress(job.id, {
          status: cancelled ? 'cancelled' : 'failed',
          progressMessage: cancelled ? 'Scrape cancelled.' : `Job failed: ${message}`,
          completedAt: new Date().toISOString(),
        });
        if (!cancelled) console.error('Backend scraper job error:', error);
      } finally {
        unregisterJobController(job.id);
      }
    });

    return NextResponse.json({
      success: true,
      fromDatabase: false,
      existingDbCount: existingDbLeads.length,
      neededCount: missingCount,
      job,
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to process lead discovery request.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
