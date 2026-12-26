// app/api/b2b-database/facets/route.ts — Facet Counts & Taxonomy Tree for UI Dropdowns
import { NextResponse } from 'next/server';
import { globalB2BSearchEngine } from '@/lib/b2b/search-engine';
import { NICHE_TAXONOMY } from '@/lib/b2b/taxonomy';
import { cacheWrap } from '@/lib/cache/redis';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { value: payload, status } = await cacheWrap('b2b:facets', 120, async () => {
      const facets = globalB2BSearchEngine.calculateFacets();

      // Group taxonomy into hierarchical industry buckets for frontend selectors
      const industryGroups: Record<string, typeof NICHE_TAXONOMY[string][]> = {};
      for (const niche of Object.values(NICHE_TAXONOMY)) {
        if (!industryGroups[niche.parentIndustry]) {
          industryGroups[niche.parentIndustry] = [];
        }
        industryGroups[niche.parentIndustry].push(niche);
      }

      return {
        success: true,
        facets,
        taxonomyGroups: industryGroups,
      };
    });

    return NextResponse.json(payload, {
      headers: {
        'X-Cache': status,
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to calculate B2B facets',
      },
      { status: 500 }
    );
  }
}
