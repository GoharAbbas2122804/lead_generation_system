// app/api/b2b-database/search/route.ts — Sub-10ms Multi-Faceted B2B Directory Search
import { NextRequest, NextResponse } from 'next/server';
import { globalB2BSearchEngine } from '@/lib/b2b/search-engine';
import { searchViaRustEngine } from '@/lib/b2b/rust-search-client';
import { B2BSearchFilter } from '@/lib/b2b/types';
import {
  projectLeadForPreview,
  resolveSearchRequestAccess,
} from '@/lib/b2b/preview-mask';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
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
    const minScore = searchParams.get('minScore') ? parseInt(searchParams.get('minScore')!, 10) : undefined;
    const maxScore = searchParams.get('maxScore') ? parseInt(searchParams.get('maxScore')!, 10) : undefined;
    const isEmailVerified = searchParams.get('verifiedOnly') === 'true';
    const hasWebsite = searchParams.get('hasWebsite') === 'true';
    const hasPhone = searchParams.get('hasPhone') === 'true';
    const minRating = searchParams.get('minRating') ? parseFloat(searchParams.get('minRating')!) : undefined;

    // Tech stack filter (comma-separated: e.g. 'shopify,meta_pixel')
    const techParam = searchParams.get('tech');
    const techStack = techParam
      ? techParam.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : undefined;

    const sortBy = (searchParams.get('sortBy') as B2BSearchFilter['sortBy']) || 'score_desc';
    const page = searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : 1;
    const limit = access.clampedLimit;
    const excludeClaimedByUserId = searchParams.get('excludeClaimed') || undefined;
    const lat = searchParams.get('lat') ? parseFloat(searchParams.get('lat')!) : undefined;
    const lng = searchParams.get('lng') ? parseFloat(searchParams.get('lng')!) : undefined;
    const radiusMiles = searchParams.get('radiusMiles') ? parseFloat(searchParams.get('radiusMiles')!) : undefined;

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
      techStack,
      lat,
      lng,
      radiusMiles,
      sortBy,
      page,
      limit,
      excludeClaimedByUserId,
    };

    // Route to Rust RoaringBitmap daemon if online, fallback to TS Inverted Index
    const rustResult = await searchViaRustEngine(filter);
    const result = rustResult || globalB2BSearchEngine.search(filter);
    const leads = access.isPreview
      ? result.leads.map(projectLeadForPreview)
      : result.leads;

    return NextResponse.json({
      success: true,
      ...result,
      leads,
      isPreview: access.isPreview,
    });
  } catch (error) {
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
