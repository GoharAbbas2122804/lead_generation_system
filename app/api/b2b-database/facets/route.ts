// app/api/b2b-database/facets/route.ts — Facet Counts & Taxonomy Tree for UI Dropdowns
import { NextResponse } from 'next/server';
import { globalB2BSearchEngine } from '@/lib/b2b/search-engine';
import { NICHE_TAXONOMY } from '@/lib/b2b/taxonomy';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const facets = globalB2BSearchEngine.calculateFacets();

    // Group taxonomy into hierarchical industry buckets for frontend selectors
    const industryGroups: Record<string, typeof NICHE_TAXONOMY[string][]> = {};
    for (const niche of Object.values(NICHE_TAXONOMY)) {
      if (!industryGroups[niche.parentIndustry]) {
        industryGroups[niche.parentIndustry] = [];
      }
      industryGroups[niche.parentIndustry].push(niche);
    }

    return NextResponse.json({
      success: true,
      facets,
      taxonomyGroups: industryGroups,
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
