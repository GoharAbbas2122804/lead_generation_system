import { after, NextResponse } from 'next/server';
import { addScrapedLeads, createScrapeJob, registerJobController, unregisterJobController, updateScrapeJobProgress } from '@/lib/store';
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
  'clutch',
  'g2',
  'crunchbase',
  'linkedin',
  'apollo',
  'indeed',
  'zillow',
  'yelp',
  'yellowpages',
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
    const maxResults = numberInRange(body.maxResults, 25, 1, 100);
    const targetLat = optionalNumber(body.targetLat, -90, 90);
    const targetLng = optionalNumber(body.targetLng, -180, 180);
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
    };

    if (!location || !businessType) {
      return NextResponse.json({ error: 'Location and search target / business type are required.' }, { status: 400 });
    }
    if (location.length > 120 || businessType.length > 120) {
      return NextResponse.json({ error: 'Parameters must be 120 characters or fewer.' }, { status: 400 });
    }

    const job = await createScrapeJob({
      query: `[${dataSource.toUpperCase()}] ${businessType} in ${location}`,
      location,
      radius,
      businessType,
      targetLat,
      targetLng,
      filters,
    });

    const controller = new AbortController();
    registerJobController(job.id, controller);

    after(async () => {
      try {
        const { results, executedVia } = await executeScrapeWithBackend(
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
              progressMessage: currentItem || `Discovered ${count} leads from ${dataSource.toUpperCase()}...`,
            });
          }
        );

        if (controller.signal.aborted) return;
        const savedLeads = await addScrapedLeads(job.id, results, dataSource);
        const routeLabel = executedVia === 'backend_api' ? 'Dedicated Backend (Port 4000)' : 'Internal Engine';
        await updateScrapeJobProgress(job.id, {
          status: 'completed',
          resultsCount: savedLeads.length,
          progressMessage: `Completed via ${routeLabel}: ${savedLeads.length} leads saved from ${dataSource.toUpperCase()}.`,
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
        if (!cancelled) console.error('Async scraper job error:', error);
      } finally {
        unregisterJobController(job.id);
      }
    });

    return NextResponse.json({ success: true, job });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to start scraping job.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
