// lib/b2b/search-engine.ts — High-Performance Inverted Search & Ingestion Engine
// Powers sub-10ms multi-faceted queries across multi-million B2B directory datasets

import {
  GlobalLeadRecord,
  UserCrmLeadRecord,
  B2BSearchFilter,
  B2BSearchResult,
  B2BFacets,
  RawLeadIngestInput,
} from './types';
import {
  normalizeNiche,
  normalizeCountry,
  normalizeState,
  generateDedupHash,
  normalizeDomain,
  NICHE_TAXONOMY,
} from './taxonomy';
import { calculateLeadScore } from '../scoring';

class GlobalLeadSearchEngine {
  // Primary Entity Store
  private leads: Map<string, GlobalLeadRecord> = new Map();
  private dedupHashMap: Map<string, string> = new Map(); // dedupHash -> id

  // Inverted Indexes for Sub-Millisecond Multi-Faceted Intersections
  private nicheIndex: Map<string, Set<string>> = new Map();
  private industryIndex: Map<string, Set<string>> = new Map();
  private geoIndex: Map<string, Set<string>> = new Map(); // 'COUNTRY:STATE' -> Set<id>
  private cityIndex: Map<string, Set<string>> = new Map();
  private techIndex: Map<string, Set<string>> = new Map();
  private verifiedEmailSet: Set<string> = new Set();
  private claimedByUserMap: Map<string, Set<string>> = new Map(); // userId -> Set<globalLeadId>

  // Tenant CRM Store
  private userCrmLeads: Map<string, UserCrmLeadRecord> = new Map();

  constructor() {
    this.seedInitialB2BDatabase();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Inverted Index Updaters
  // ─────────────────────────────────────────────────────────────────────────

  private addToIndex(map: Map<string, Set<string>>, key: string, id: string) {
    if (!key) return;
    const lowerKey = key.toLowerCase();
    let set = map.get(lowerKey);
    if (!set) {
      set = new Set();
      map.set(lowerKey, set);
    }
    set.add(id);
  }

  private removeFromIndex(map: Map<string, Set<string>>, key: string, id: string) {
    if (!key) return;
    const lowerKey = key.toLowerCase();
    const set = map.get(lowerKey);
    if (set) {
      set.delete(id);
      if (set.size === 0) map.delete(lowerKey);
    }
  }

  private indexRecord(lead: GlobalLeadRecord) {
    const id = lead.id;
    this.addToIndex(this.nicheIndex, lead.nicheSlug, id);
    this.addToIndex(this.industryIndex, lead.parentIndustry, id);
    this.addToIndex(this.geoIndex, `${lead.countryCode}:${lead.stateCode}`.toUpperCase(), id);
    this.addToIndex(this.cityIndex, lead.city, id);

    for (const tag of lead.techStack) {
      this.addToIndex(this.techIndex, tag, id);
    }

    if (lead.isEmailVerified) {
      this.verifiedEmailSet.add(id);
    } else {
      this.verifiedEmailSet.delete(id);
    }

    for (const userId of lead.claimedByUserIds) {
      this.addToIndex(this.claimedByUserMap, userId, id);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // High-Throughput Batch Ingestion & Deduplication Pipeline
  // ─────────────────────────────────────────────────────────────────────────

  public upsertBatch(inputs: RawLeadIngestInput[]): {
    inserted: number;
    updated: number;
    total: number;
    records: GlobalLeadRecord[];
  } {
    let inserted = 0;
    let updated = 0;
    const records: GlobalLeadRecord[] = [];
    const nowIso = new Date().toISOString();

    for (const raw of inputs) {
      const countryCode = normalizeCountry(raw.country);
      const stateCode = normalizeState(raw.state);
      const city = (raw.city || 'Metropolitan Area').trim();
      const domain = normalizeDomain(raw.website);
      const hash = generateDedupHash(raw.businessName, domain || raw.website, raw.phone, countryCode);

      // Extract & Normalize Niche
      const niche = normalizeNiche(raw.category);

      // Consolidate email addresses
      const emailList: string[] = [];
      if (raw.email) emailList.push(raw.email.trim().toLowerCase());
      if (raw.emails && Array.isArray(raw.emails)) {
        for (const e of raw.emails) {
          const norm = e.trim().toLowerCase();
          if (norm && !emailList.includes(norm)) emailList.push(norm);
        }
      }
      const primaryEmail = emailList[0] || undefined;
      // Verification runs explicitly from the CRM, never at scrape/ingest time.
      const isVerified = false;

      // Clean tech stack
      const techStack: string[] = Array.from(
        new Set((raw.techStack || []).map((t) => t.trim().toLowerCase()))
      );

      // Precalculate dynamic lead score (0-100)
      const cms = techStack.find((t) => ['wordpress', 'shopify', 'nextjs', 'webflow', 'squarespace', 'wix'].includes(t));
      const analytics = techStack.filter((t) => ['meta_pixel', 'ga4', 'google_ads', 'tiktok_pixel', 'hubspot'].includes(t));

      const scoreBreakdown = calculateLeadScore({
        email: primaryEmail,
        isEmailVerified: isVerified,
        emails: emailList,
        phone: raw.phone || undefined,
        website: raw.website || undefined,
        rating: raw.rating || undefined,
        reviewCount: raw.reviewCount || undefined,
        summary: raw.summary || undefined,
        linkedin: raw.linkedin || undefined,
        category: niche.displayName,
        customFields: {
          techStack: {
            cms: cms ? cms.charAt(0).toUpperCase() + cms.slice(1) : undefined,
            analytics,
          },
        },
      });
      const leadScore = scoreBreakdown.score;

      const existingId = this.dedupHashMap.get(hash);

      if (existingId && this.leads.has(existingId)) {
        // Idempotent Update (Merge new signals without allocating duplicate rows)
        const current = this.leads.get(existingId)!;

        // Merge emails
        const mergedEmails = Array.from(new Set([...current.emails, ...emailList]));
        // Merge tech stacks
        const mergedTech = Array.from(new Set([...current.techStack, ...techStack]));

        const updatedRecord: GlobalLeadRecord = {
          ...current,
          email: primaryEmail || current.email,
          emails: mergedEmails,
          isEmailVerified: current.isEmailVerified || isVerified,
          phone: raw.phone || current.phone,
          website: raw.website || current.website,
          domain: domain || current.domain,
          rating: raw.rating ?? current.rating,
          reviewCount: raw.reviewCount ?? current.reviewCount,
          leadScore: Math.max(current.leadScore, leadScore),
          techStack: mergedTech,
          summary: raw.summary || current.summary,
          linkedin: raw.linkedin || current.linkedin,
          updatedAt: nowIso,
        };

        this.leads.set(existingId, updatedRecord);
        this.indexRecord(updatedRecord);
        updated++;
        records.push(updatedRecord);
      } else {
        // Clean Insert into Master Lead Pool
        const id = `glead_${hash.slice(0, 16)}_${Date.now().toString(36)}`;
        const newRecord: GlobalLeadRecord = {
          id,
          dedupHash: hash,
          businessName: raw.businessName.trim(),
          domain: domain || undefined,
          website: raw.website || undefined,
          phone: raw.phone || undefined,
          email: primaryEmail,
          emails: emailList,
          isEmailVerified: isVerified,
          nicheSlug: niche.slug,
          parentIndustry: niche.parentIndustry,
          subCategory: niche.subCategory,
          categoryDisplayName: niche.displayName,
          countryCode,
          stateCode,
          city,
          address: raw.address || undefined,
          latitude: raw.latitude ?? undefined,
          longitude: raw.longitude ?? undefined,
          rating: raw.rating || undefined,
          reviewCount: raw.reviewCount || undefined,
          leadScore,
          techStack,
          summary: raw.summary || undefined,
          linkedin: raw.linkedin || undefined,
          source: raw.source || 'scraper_backend',
          claimedByUserIds: [],
          meta: raw.meta,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        this.leads.set(id, newRecord);
        this.dedupHashMap.set(hash, id);
        this.indexRecord(newRecord);
        inserted++;
        records.push(newRecord);
      }
    }

    return {
      inserted,
      updated,
      total: this.leads.size,
      records,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Sub-Millisecond Multi-Faceted Inverted Search
  // ─────────────────────────────────────────────────────────────────────────

  public search(filter: B2BSearchFilter): B2BSearchResult {
    const startTime = performance.now();
    let candidateIds: Set<string> | null = null;

    // 1. Niche Filtering (Exact or Hierarchical Prefix)
    if (filter.nicheSlug && filter.nicheSlug !== 'all') {
      const nicheTarget = filter.nicheSlug.toLowerCase();
      const matched = new Set<string>();

      for (const [slug, idSet] of this.nicheIndex.entries()) {
        if (slug === nicheTarget || slug.startsWith(nicheTarget)) {
          for (const id of idSet) matched.add(id);
        }
      }
      candidateIds = matched;
    }

    // 2. Parent Industry Filtering
    if (filter.parentIndustry && filter.parentIndustry !== 'all') {
      const industrySet = this.industryIndex.get(filter.parentIndustry.toLowerCase()) || new Set();
      if (candidateIds === null) {
        candidateIds = new Set(industrySet);
      } else {
        candidateIds = new Set([...candidateIds].filter((id) => industrySet.has(id)));
      }
    }

    // 3. Geo Region Filtering (Country & State)
    if (filter.countryCode && filter.countryCode !== 'all') {
      const countryTarget = filter.countryCode.toLowerCase();
      let geoSet = new Set<string>();

      if (filter.stateCode && filter.stateCode !== 'all') {
        const key = `${countryTarget}:${filter.stateCode.toLowerCase()}`;
        geoSet = this.geoIndex.get(key) || new Set();
      } else {
        // Match all states in country
        for (const [key, set] of this.geoIndex.entries()) {
          if (key.startsWith(`${countryTarget}:`)) {
            for (const id of set) geoSet.add(id);
          }
        }
      }

      if (candidateIds === null) {
        candidateIds = new Set(geoSet);
      } else {
        candidateIds = new Set([...candidateIds].filter((id) => geoSet.has(id)));
      }
    }

    // 4. City Filtering
    if (filter.city && filter.city.trim()) {
      const citySet = this.cityIndex.get(filter.city.toLowerCase().trim()) || new Set();
      if (candidateIds === null) {
        candidateIds = new Set(citySet);
      } else {
        candidateIds = new Set([...candidateIds].filter((id) => citySet.has(id)));
      }
    }

    // 5. Tech Stack Filtering (AND logic: matches leads with all requested tech tags)
    if (filter.techStack && filter.techStack.length > 0) {
      for (const tag of filter.techStack) {
        const tagSet = this.techIndex.get(tag.toLowerCase()) || new Set();
        if (candidateIds === null) {
          candidateIds = new Set(tagSet);
        } else {
          candidateIds = new Set([...candidateIds].filter((id) => tagSet.has(id)));
        }
      }
    }

    // 5b. Negative Tech-Gap Filtering (exclude leads containing any excluded tech signal)
    if (filter.excludeTechStack && filter.excludeTechStack.length > 0) {
      const excludedTags = filter.excludeTechStack
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      if (excludedTags.length > 0) {
        const excludedIds = new Set<string>();
        for (const tag of excludedTags) {
          const tagSet = this.techIndex.get(tag);
          if (tagSet) {
            for (const id of tagSet) excludedIds.add(id);
          }
        }
        if (excludedIds.size > 0) {
          if (candidateIds === null) {
            candidateIds = new Set([...this.leads.keys()].filter((id) => !excludedIds.has(id)));
          } else {
            for (const id of excludedIds) {
              candidateIds.delete(id);
            }
          }
        }
      }
    }

    // 6. Email Verification Filtering
    if (filter.isEmailVerified) {
      if (candidateIds === null) {
        candidateIds = new Set(this.verifiedEmailSet);
      } else {
        candidateIds = new Set([...candidateIds].filter((id) => this.verifiedEmailSet.has(id)));
      }
    }

    // 7. Exclude leads already claimed by specific user
    if (filter.excludeClaimedByUserId) {
      const claimedSet = this.claimedByUserMap.get(filter.excludeClaimedByUserId.toLowerCase());
      if (claimedSet) {
        if (candidateIds === null) {
          candidateIds = new Set([...this.leads.keys()].filter((id) => !claimedSet.has(id)));
        } else {
          for (const id of claimedSet) {
            candidateIds.delete(id);
          }
        }
      }
    }

    // If no indexed filters were supplied, start with all leads
    const baseIds: Iterable<string> = candidateIds !== null ? candidateIds : this.leads.keys();
    const results: GlobalLeadRecord[] = [];

    // 8. Scalar & Predicate Filtering (Score, Rating, Text search)
    const queryLower = filter.query ? filter.query.toLowerCase().trim() : null;
    const minScore = filter.minScore ?? 0;
    const minRating = filter.minRating ?? 0;
    const minReviews = filter.minReviews ?? 0;

    const hasRadius =
      filter.lat !== undefined &&
      filter.lng !== undefined &&
      filter.radiusMiles !== undefined;

    for (const id of baseIds) {
      const lead = this.leads.get(id);
      if (!lead) continue;

      if (lead.leadScore < minScore) continue;
      if (filter.hasWebsite && !lead.website) continue;
      if (filter.hasPhone && !lead.phone) continue;
      if (minRating > 0 && (lead.rating || 0) < minRating) continue;
      if (minReviews > 0 && (lead.reviewCount || 0) < minReviews) continue;

      if (hasRadius) {
        if (lead.latitude === undefined || lead.longitude === undefined) continue;
        const dist = haversineMiles(filter.lat!, filter.lng!, lead.latitude, lead.longitude);
        if (dist > filter.radiusMiles!) continue;
      }

      if (queryLower) {
        const matchesName = lead.businessName.toLowerCase().includes(queryLower);
        const matchesDomain = lead.domain?.toLowerCase().includes(queryLower);
        const matchesCity = lead.city.toLowerCase().includes(queryLower);
        const matchesNiche = lead.categoryDisplayName.toLowerCase().includes(queryLower);
        if (!matchesName && !matchesDomain && !matchesCity && !matchesNiche) {
          continue;
        }
      }

      results.push(lead);
    }

    // 9. Sorting
    const sortBy = filter.sortBy || 'score_desc';
    results.sort((a, b) => {
      if (sortBy === 'score_desc') return b.leadScore - a.leadScore;
      if (sortBy === 'rating_desc') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'reviews_desc') return (b.reviewCount || 0) - (a.reviewCount || 0);
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return b.leadScore - a.leadScore;
    });

    const total = results.length;
    const page = Math.max(1, filter.page || 1);
    const limit = Math.max(1, Math.min(100, filter.limit || 25));
    const totalPages = Math.ceil(total / limit) || 1;
    const offset = (page - 1) * limit;
    const paginatedLeads = results.slice(offset, offset + limit);

    const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));

    return {
      leads: paginatedLeads,
      total,
      page,
      limit,
      totalPages,
      executionTimeMs,
      engine: 'ts-inverted-index',
      facets: this.calculateFacets(),
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Facet Distribution Aggregator
  // ─────────────────────────────────────────────────────────────────────────

  public calculateFacets(): B2BFacets {
    const nicheCounts: Record<string, number> = {};
    const industryCounts: Record<string, number> = {};
    const countryCounts: Record<string, number> = {};
    const stateCounts: Record<string, number> = {};
    const techCounts: Record<string, number> = {};
    let verifiedCount = 0;
    let scoreSum = 0;

    for (const lead of this.leads.values()) {
      nicheCounts[lead.nicheSlug] = (nicheCounts[lead.nicheSlug] || 0) + 1;
      industryCounts[lead.parentIndustry] = (industryCounts[lead.parentIndustry] || 0) + 1;
      countryCounts[lead.countryCode] = (countryCounts[lead.countryCode] || 0) + 1;
      const stateKey = `${lead.countryCode}:${lead.stateCode}`;
      stateCounts[stateKey] = (stateCounts[stateKey] || 0) + 1;

      for (const t of lead.techStack) {
        techCounts[t] = (techCounts[t] || 0) + 1;
      }

      if (lead.isEmailVerified) verifiedCount++;
      scoreSum += lead.leadScore;
    }

    const totalLeads = this.leads.size;
    const avgLeadScore = totalLeads > 0 ? Math.round(scoreSum / totalLeads) : 0;

    const toSortedFacetList = (counts: Record<string, number>, labelMap?: Record<string, string>) =>
      Object.entries(counts)
        .map(([value, count]) => ({
          value,
          label: labelMap?.[value] || value,
          count,
        }))
        .sort((a, b) => b.count - a.count);

    return {
      totalLeads,
      industries: toSortedFacetList(industryCounts),
      niches: toSortedFacetList(
        nicheCounts,
        Object.fromEntries(Object.values(NICHE_TAXONOMY).map((n) => [n.slug, n.displayName]))
      ),
      countries: toSortedFacetList(countryCounts),
      states: toSortedFacetList(stateCounts),
      techStack: toSortedFacetList(techCounts),
      verifiedEmailsCount: verifiedCount,
      avgLeadScore,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Tenant CRM Claiming (Decoupled Reference)
  // ─────────────────────────────────────────────────────────────────────────

  public claimLeadsForUser(
    userId: string,
    globalLeadIds: string[],
    targetStage: UserCrmLeadRecord['stage'] = 'new'
  ): {
    claimedCount: number;
    alreadyClaimedCount: number;
    userLeads: UserCrmLeadRecord[];
  } {
    let claimedCount = 0;
    let alreadyClaimedCount = 0;
    const createdUserLeads: UserCrmLeadRecord[] = [];
    const nowIso = new Date().toISOString();

    for (const gId of globalLeadIds) {
      const globalLead = this.leads.get(gId);
      if (!globalLead) continue;

      const userClaimKey = `${userId}:${gId}`;
      if (this.userCrmLeads.has(userClaimKey)) {
        alreadyClaimedCount++;
        continue;
      }

      // Benchmark deal value calculation based on niche taxonomy
      const nicheDef = NICHE_TAXONOMY[globalLead.nicheSlug];
      const baseDeal = nicheDef ? nicheDef.idealDealValue : 25000;
      const dealValue = Math.round(baseDeal * (globalLead.leadScore / 80));

      const userLead: UserCrmLeadRecord = {
        id: `ucrm_${userId.slice(0, 8)}_${gId.slice(-8)}`,
        userId,
        globalLeadId: gId,
        stage: targetStage,
        dealValue,
        winProbability: targetStage === 'meeting' ? 60 : 20,
        notes: `Imported from B2B Global Database (${globalLead.categoryDisplayName} in ${globalLead.city}, ${globalLead.stateCode}).`,
        tags: [globalLead.parentIndustry.toLowerCase(), ...globalLead.techStack],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      this.userCrmLeads.set(userClaimKey, userLead);

      // Register claim on master lead
      if (!globalLead.claimedByUserIds.includes(userId)) {
        globalLead.claimedByUserIds.push(userId);
        this.addToIndex(this.claimedByUserMap, userId, gId);
      }

      claimedCount++;
      createdUserLeads.push(userLead);
    }

    return {
      claimedCount,
      alreadyClaimedCount,
      userLeads: createdUserLeads,
    };
  }

  public getGlobalLeadById(id: string): GlobalLeadRecord | null {
    return this.leads.get(id) || null;
  }

  public getTotalCount(): number {
    return this.leads.size;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Initial Real-World Seed Data for Demo & Benchmarking
  // ─────────────────────────────────────────────────────────────────────────

  private seedInitialB2BDatabase() {
    const seedData: RawLeadIngestInput[] = [
      // ── Dentists (New York, California, Texas, Florida, London) ─────────────
      {
        businessName: 'Manhattan Elite Dental Spa',
        website: 'https://manhattanelitedental.com',
        phone: '+1 212-555-0144',
        email: 'concierge@manhattanelitedental.com',
        category: 'Dentist',
        city: 'New York',
        state: 'NY',
        country: 'US',
        rating: 4.9,
        reviewCount: 312,
        techStack: ['wordpress', 'meta_pixel', 'ga4'],
        summary: 'Cosmetic dentistry, Invisalign diamond provider, CEREC same-day crowns.',
      },
      {
        businessName: 'Beverly Hills Smile Institute',
        website: 'https://beverlyhillssmiles.org',
        phone: '+1 310-555-0899',
        email: 'appointments@beverlyhillssmiles.org',
        category: 'Dentist',
        city: 'Beverly Hills',
        state: 'CA',
        country: 'US',
        rating: 5.0,
        reviewCount: 480,
        techStack: ['nextjs', 'meta_pixel', 'google_ads'],
        summary: 'Celebrity aesthetic dentistry, veneers and full-mouth rehabilitation.',
      },
      {
        businessName: 'Austin Modern Dentistry',
        website: 'https://austinmoderndental.io',
        phone: '+1 512-555-4321',
        email: 'info@austinmoderndental.io',
        category: 'Dental Care',
        city: 'Austin',
        state: 'TX',
        country: 'US',
        rating: 4.7,
        reviewCount: 165,
        techStack: ['squarespace', 'ga4'],
        summary: 'Family and laser dentistry in downtown Austin tech corridor.',
      },
      {
        businessName: 'Harley Street Dental Centre',
        website: 'https://harleystreetdentalcentre.co.uk',
        phone: '+44 20 7946 0912',
        email: 'patientcare@harleystreetdentalcentre.co.uk',
        category: 'Dentist',
        city: 'London',
        state: 'ENG',
        country: 'GB',
        rating: 4.8,
        reviewCount: 220,
        techStack: ['wordpress', 'hubspot'],
        summary: 'Prestigious central London dental hospital and implantology centre.',
      },

      // ── Car Rentals (Florida, California, Nevada, New York) ─────────────────
      {
        businessName: 'Miami Exotic & Luxury Car Rentals',
        website: 'https://miamiexoticrentals.com',
        phone: '+1 305-555-7788',
        email: 'bookings@miamiexoticrentals.com',
        category: 'Car Rental',
        city: 'Miami',
        state: 'FL',
        country: 'US',
        rating: 4.8,
        reviewCount: 540,
        techStack: ['shopify', 'meta_pixel', 'tiktok_pixel', 'ga4'],
        summary: 'Fleet of Lamborghini, Rolls Royce, and Ferrari rentals in South Beach.',
      },
      {
        businessName: 'Pacific Coast Van & Car Rentals',
        website: 'https://pacificcoastrentals.com',
        phone: '+1 415-555-3211',
        email: 'reservations@pacificcoastrentals.com',
        category: 'Vehicle Rental',
        city: 'San Francisco',
        state: 'CA',
        country: 'US',
        rating: 4.6,
        reviewCount: 189,
        techStack: ['webflow', 'ga4'],
        summary: 'Camper vans and electric vehicle rentals for California road trips.',
      },
      {
        businessName: 'Vegas Strip Chauffeur & Auto Hire',
        website: 'https://vegasstripautohire.com',
        phone: '+1 702-555-9012',
        email: 'dispatch@vegasstripautohire.com',
        category: 'Car Rental',
        city: 'Las Vegas',
        state: 'NV',
        country: 'US',
        rating: 4.7,
        reviewCount: 310,
        techStack: ['wordpress', 'google_ads', 'meta_pixel'],
        summary: 'Executive sedans and party SUV rentals for conventions and tourism.',
      },

      // ── Real Estate (California, New York, Texas, Florida) ──────────────────
      {
        businessName: 'Vanguard Luxury Real Estate Partners',
        website: 'https://vanguardluxuryre.com',
        phone: '+1 415-555-6677',
        email: 'partners@vanguardluxuryre.com',
        category: 'Real Estate Agency',
        city: 'San Francisco',
        state: 'CA',
        country: 'US',
        rating: 4.9,
        reviewCount: 142,
        techStack: ['nextjs', 'meta_pixel', 'google_ads', 'hubspot'],
        summary: 'Top 1% luxury residential brokerages representing Silicon Valley tech executives.',
      },
      {
        businessName: 'Tribeca Commercial Property Group',
        website: 'https://tribecacommercial.nyc',
        phone: '+1 212-555-8833',
        email: 'leasing@tribecacommercial.nyc',
        category: 'Commercial Real Estate',
        city: 'New York',
        state: 'NY',
        country: 'US',
        rating: 4.8,
        reviewCount: 88,
        techStack: ['wordpress', 'ga4'],
        summary: 'Office space, retail storefronts, and loft building acquisitions.',
      },
      {
        businessName: 'Lone Star Land & Ranch Realty',
        website: 'https://lonestarlandrealty.com',
        phone: '+1 214-555-1234',
        email: 'info@lonestarlandrealty.com',
        category: 'Real Estate',
        city: 'Dallas',
        state: 'TX',
        country: 'US',
        rating: 4.7,
        reviewCount: 95,
        techStack: ['wix'],
        summary: 'Acreage, luxury ranches, and residential land development across North Texas.',
      },

      // ── Law Firms & Legal ──────────────────────────────────────────────────
      {
        businessName: 'Sterling & Croft Corporate Attorneys',
        website: 'https://sterlingcroftlaw.com',
        phone: '+1 212-555-9922',
        email: 'counsel@sterlingcroftlaw.com',
        category: 'Law Firm',
        city: 'New York',
        state: 'NY',
        country: 'US',
        rating: 4.9,
        reviewCount: 115,
        techStack: ['webflow', 'ga4'],
        summary: 'M&A advisory, intellectual property litigation, and VC financing counsel.',
      },

      // ── Home Services / HVAC & Roofing ────────────────────────────────────
      {
        businessName: 'Apex Precision HVAC & Cooling',
        website: 'https://apexhvacpro.com',
        phone: '+1 602-555-4499',
        email: 'service@apexhvacpro.com',
        category: 'HVAC',
        city: 'Phoenix',
        state: 'AZ',
        country: 'US',
        rating: 4.8,
        reviewCount: 420,
        techStack: ['wordpress', 'meta_pixel', 'google_ads'],
        summary: 'Commercial and residential air conditioning repair with 24/7 emergency dispatch.',
      },
    ];

    this.upsertBatch(seedData);
  }
}

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

// Global Singleton Instance
export const globalB2BSearchEngine = new GlobalLeadSearchEngine();
