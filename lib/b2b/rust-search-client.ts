// lib/b2b/rust-search-client.ts — Client Bridge to Rust RoaringBitmap Engine (ghost-search)
import type { B2BSearchFilter, B2BSearchResult, GlobalLeadRecord } from './types';

const getGhostSearchUrl = () => process.env.GHOST_SEARCH_URL || 'http://127.0.0.1:5050';

export async function isRustSearchAvailable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 150);
    const res = await fetch(`${getGhostSearchUrl()}/health`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function searchViaRustEngine(filter: B2BSearchFilter): Promise<B2BSearchResult | null> {
  try {
    const params = new URLSearchParams();
    if (filter.query) params.set('q', filter.query);
    if (filter.parentIndustry) params.set('industry', filter.parentIndustry);
    if (filter.nicheSlug) params.set('niche', filter.nicheSlug);
    if (filter.countryCode) params.set('country', filter.countryCode);
    if (filter.stateCode) params.set('state', filter.stateCode);
    if (filter.city) params.set('city', filter.city);
    if (filter.techStack && filter.techStack.length > 0) params.set('tech', filter.techStack.join(','));
    if (filter.minScore !== undefined) params.set('minScore', String(filter.minScore));
    if (filter.isEmailVerified) params.set('verifiedOnly', 'true');
    if (filter.lat !== undefined) params.set('lat', String(filter.lat));
    if (filter.lng !== undefined) params.set('lng', String(filter.lng));
    if (filter.radiusMiles !== undefined) params.set('radiusMiles', String(filter.radiusMiles));
    if (filter.excludeClaimedByUserId) params.set('excludeClaimedByUserId', filter.excludeClaimedByUserId);
    if (filter.sortBy) params.set('sortBy', filter.sortBy);

    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 25));
    params.set('limit', String(limit));
    params.set('offset', String((page - 1) * limit));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const res = await fetch(`${getGhostSearchUrl()}/search?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;

    return {
      leads: data.leads || [],
      total: data.total || 0,
      page,
      limit,
      totalPages: Math.ceil((data.total || 0) / limit),
      executionTimeMs: data.executionTimeMs || 0.2,
      engine: data.engine || 'ghost-search-rust-roaring',
      facets: data.facets
        ? {
            totalLeads: data.facets.total || 0,
            industries: (data.facets.industries || []).map((i: any) => ({
              value: i.key,
              label: i.label,
              count: i.count,
            })),
            niches: (data.facets.niches || []).map((n: any) => ({
              value: n.key,
              label: n.label,
              count: n.count,
            })),
            countries: (data.facets.countries || []).map((c: any) => ({
              value: c.key,
              label: c.label,
              count: c.count,
            })),
            states: [],
            techStack: (data.facets.techSignals || []).map((t: any) => ({
              value: t.key,
              label: t.label,
              count: t.count,
            })),
            verifiedEmailsCount: 0,
            avgLeadScore: 0,
          }
        : undefined,
    };
  } catch {
    return null;
  }
}

export async function ingestToRustEngine(leads: GlobalLeadRecord[]): Promise<boolean> {
  if (leads.length === 0) return true;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${getGhostSearchUrl()}/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leads }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}
