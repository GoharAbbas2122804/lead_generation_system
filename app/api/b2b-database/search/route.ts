// app/api/b2b-database/search/route.ts — Sub-10ms Multi-Faceted B2B Directory Search
import { NextRequest, NextResponse } from 'next/server';
import { globalB2BSearchEngine } from '@/lib/b2b/search-engine';
import { searchViaRustEngine } from '@/lib/b2b/rust-search-client';
import { B2BSearchFilter } from '@/lib/b2b/types';
import {
  projectLeadForPreview,
  resolveSearchRequestAccess,
} from '@/lib/b2b/preview-mask';
import { cacheWrap } from '@/lib/cache/redis';
import { recordApiLatency } from '@/lib/observability/metrics';
import { extractOrCreateTrace } from '@/lib/observability/tracing';

export const dynamic = 'force-dynamic';

function parseTechListParam(value: string | null): string[] | undefined {
  if (!value) return undefined;
  const parsed = value
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : undefined;
}

function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseOptionalInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseOptionalFloat(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const trace = extractOrCreateTrace(request.headers);
  try {
    const { searchParams } = new URL(request.url);
    const previewParam = searchParams.get('preview');
    const requestedLimit = searchParams.get('limit')
      ? parseInt(searchParams.get('limit')!, 10)
      : 25;

    const access = await resolveSearchRequestAccess(
      request,
      previewParam,
      requestedLimit
    );
    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Authentication required for full B2B directory search. Pass preview=true for public preview.',
        },
        { status: 401 }
      );
    }

    const query = searchParams.get('q') || searchParams.get('search') || undefined;
    const nicheSlug = searchParams.get('niche') || undefined;
    const parentIndustry = searchParams.get('industry') || undefined;
    const countryCode = searchParams.get('country') || undefined;
    const stateCode = searchParams.get('state') || undefined;
    const city = searchParams.get('city') || undefined;
    const minScore = parseOptionalInt(searchParams.get('minScore'));
    const maxScore = parseOptionalInt(searchParams.get('maxScore'));
    const isEmailVerified = searchParams.get('verifiedOnly') === 'true';
    const hasWebsite = searchParams.get('hasWebsite') === 'true';
    const hasPhone = searchParams.get('hasPhone') === 'true';
    const minRating = parseOptionalFloat(searchParams.get('minRating'));
    const minReviews = parseOptionalInt(searchParams.get('minReviews'));

    // Tech stack filters (comma-separated: e.g. 'shopify,meta_pixel')
    const techStack = parseTechListParam(searchParams.get('tech'));
    const excludeTechStack = parseTechListParam(searchParams.get('excludeTech'));

    const sortBy = (searchParams.get('sortBy') as B2BSearchFilter['sortBy']) || 'score_desc';
    const page = access.isPreview ? 1 : parsePositiveInt(searchParams.get('page'), 1);
    const limit = access.clampedLimit;
    const excludeClaimedByUserId = searchParams.get('excludeClaimed') || undefined;
    const lat = parseOptionalFloat(searchParams.get('lat'));
    const lng = parseOptionalFloat(searchParams.get('lng'));
    const radiusMiles = parseOptionalFloat(searchParams.get('radiusMiles'));

    const filter: B2BSearchFilter = {
      query,
      nicheSlug,
      parentIndustry,
      countryCode,
      stateCode,
      city,
      minScore,
      maxScore,
      isEmailVerified,
      hasWebsite,
      hasPhone,
      minRating,
      minReviews,
      techStack,
      excludeTechStack,
      lat,
      lng,
      radiusMiles,
      sortBy,
      page,
      limit,
      excludeClaimedByUserId,
    };

    const runSearch = async () => {
      // Route to Rust RoaringBitmap daemon if online, fallback to TS Inverted Index
      // Bypass Rust when excludeTechStack is set since ghost-search does not support negative tech filtering
      const rustResult = filter.excludeTechStack?.length
        ? null
        : await searchViaRustEngine(filter);
      const result = rustResult || globalB2BSearchEngine.search(filter);
      const leads = access.isPreview
        ? result.leads.map(projectLeadForPreview)
        : result.leads;

      return {
        success: true,
        ...result,
        leads,
        isPreview: access.isPreview,
      };
    };

    // Skip shared cache for user-specific exclusion filters
    if (filter.excludeClaimedByUserId) {
      const payload = await runSearch();
      recordApiLatency('/api/b2b-database/search', performance.now() - startedAt, false);
      return NextResponse.json(payload, {
        headers: { 'X-Cache': 'BYPASS', traceparent: trace.traceparent },
      });
    }

    const cacheKey = `b2b:search:${access.isPreview ? 'p' : 'f'}:${JSON.stringify(filter)}`;
    const { value: payload, status } = await cacheWrap(cacheKey, 30, runSearch);

    recordApiLatency('/api/b2b-database/search', performance.now() - startedAt, false);
    return NextResponse.json(payload, {
      headers: {
        'X-Cache': status,
        'Cache-Control': access.isPreview
          ? 'public, s-maxage=30, stale-while-revalidate=60'
          : 'private, max-age=15, stale-while-revalidate=30',
        traceparent: trace.traceparent,
      },
    });
  } catch (error) {
    recordApiLatency('/api/b2b-database/search', performance.now() - startedAt, true);
    console.error('Error during B2B lead search:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal B2B search error',
      },
      { status: 500 }
    );
  }
}
