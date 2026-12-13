// lib/b2b/pg-ingest.ts — Durable PostgreSQL GlobalLead Batch Upsert (ON CONFLICT)
import { Prisma } from '@prisma/client';
import { db, isDbConfigured } from '@/lib/db';
import { calculateLeadScore } from '@/lib/scoring';
import {
  generateDedupHash,
  normalizeCountry,
  normalizeDomain,
  normalizeNiche,
  normalizeState,
} from './taxonomy';
import type { GlobalLeadRecord, RawLeadIngestInput } from './types';

export interface NormalizedGlobalLeadInput {
  id: string;
  dedupHash: string;
  businessName: string;
  domain: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  emails: string[];
  isEmailVerified: boolean;
  nicheSlug: string;
  parentIndustry: string;
  subCategory: string;
  categoryDisplayName: string;
  countryCode: string;
  stateCode: string;
  city: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviewCount: number | null;
  leadScore: number;
  techStack: string[];
  summary: string | null;
  linkedin: string | null;
  source: string;
  meta: Record<string, unknown> | null;
}

export function normalizeForGlobalLead(raw: RawLeadIngestInput): NormalizedGlobalLeadInput {
  const countryCode = normalizeCountry(raw.country);
  const stateCode = normalizeState(raw.state);
  const city = (raw.city || 'Metropolitan Area').trim();
  const domain = normalizeDomain(raw.website);
  const dedupHash = generateDedupHash(raw.businessName, domain || raw.website, raw.phone, countryCode);
  const niche = normalizeNiche(raw.category);

  const emailList: string[] = [];
  if (raw.email) emailList.push(raw.email.trim().toLowerCase());
  if (Array.isArray(raw.emails)) {
    for (const e of raw.emails) {
      const norm = e.trim().toLowerCase();
      if (norm && !emailList.includes(norm)) emailList.push(norm);
    }
  }
  const primaryEmail = emailList[0] ?? null;
  // Verification runs explicitly from the CRM, never at scrape/ingest time.
  const isEmailVerified = false;

  const techStack = Array.from(
    new Set((raw.techStack || []).map((t) => t.trim().toLowerCase()).filter(Boolean))
  );

  const cms = techStack.find((t) => ['wordpress', 'shopify', 'nextjs', 'webflow', 'squarespace', 'wix'].includes(t));
  const analytics = techStack.filter((t) => ['meta_pixel', 'ga4', 'google_ads', 'tiktok_pixel', 'hubspot'].includes(t));

  const { score: leadScore } = calculateLeadScore({
    email: primaryEmail ?? undefined,
    isEmailVerified,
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

  return {
    id: `glead_${dedupHash.slice(0, 16)}_${Date.now().toString(36)}`,
    dedupHash,
    businessName: raw.businessName.trim(),
    domain: domain || null,
    website: raw.website || null,
    phone: raw.phone || null,
    email: primaryEmail,
    emails: emailList,
    isEmailVerified,
    nicheSlug: niche.slug,
    parentIndustry: niche.parentIndustry,
    subCategory: niche.subCategory,
    categoryDisplayName: niche.displayName,
    countryCode,
    stateCode,
    city,
    address: raw.address || null,
    latitude: raw.latitude ?? null,
    longitude: raw.longitude ?? null,
    rating: raw.rating ?? null,
    reviewCount: raw.reviewCount ?? null,
    leadScore,
    techStack,
    summary: raw.summary || null,
    linkedin: raw.linkedin || null,
    source: raw.source || 'scraper_backend',
    meta: raw.meta ?? null,
  };
}

interface UpsertReturningRow {
  id: string;
  dedupHash: string;
  businessName: string;
  domain: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  emails: string[];
  isEmailVerified: boolean;
  nicheSlug: string;
  parentIndustry: string;
  subCategory: string | null;
  categoryDisplayName: string | null;
  countryCode: string;
  stateCode: string;
  city: string;
  address: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviewCount: number | null;
  leadScore: number;
  techStack: string[];
  claimedByUserIds: string[];
  summary: string | null;
  linkedin: string | null;
  source: string;
  meta: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  inserted: boolean;
}

export async function upsertGlobalLeadsToPostgres(inputs: RawLeadIngestInput[]): Promise<{
  inserted: number;
  updated: number;
  total: number;
  records: GlobalLeadRecord[];
}> {
  if (!isDbConfigured) {
    throw new Error('PostgreSQL database is not configured');
  }

  // Deduplicate within the same batch by dedupHash so ON CONFLICT never hits the same row twice in one statement
  const byHash = new Map<string, NormalizedGlobalLeadInput>();
  for (const raw of inputs) {
    if (!raw?.businessName?.trim()) continue;
    const norm = normalizeForGlobalLead(raw);
    const prev = byHash.get(norm.dedupHash);
    if (!prev) {
      byHash.set(norm.dedupHash, norm);
    } else {
      byHash.set(norm.dedupHash, {
        ...prev,
        email: norm.email ?? prev.email,
        emails: Array.from(new Set([...prev.emails, ...norm.emails])),
        isEmailVerified: prev.isEmailVerified || norm.isEmailVerified,
        phone: norm.phone ?? prev.phone,
        website: norm.website ?? prev.website,
        domain: norm.domain ?? prev.domain,
        rating: norm.rating ?? prev.rating,
        reviewCount: norm.reviewCount ?? prev.reviewCount,
        leadScore: Math.max(prev.leadScore, norm.leadScore),
        techStack: Array.from(new Set([...prev.techStack, ...norm.techStack])),
        summary: norm.summary ?? prev.summary,
        linkedin: norm.linkedin ?? prev.linkedin,
        meta: norm.meta ?? prev.meta,
      });
    }
  }

  const batch = Array.from(byHash.values());
  if (batch.length === 0) {
    const total = await db.globalLead.count();
    return { inserted: 0, updated: 0, total, records: [] };
  }

  const valuesSql = batch.map(
    (r) => Prisma.sql`(
      ${r.id},
      ${r.dedupHash},
      ${r.businessName},
      ${r.domain},
      ${r.website},
      ${r.phone},
      ${r.email},
      ${r.emails}::text[],
      ${r.isEmailVerified},
      ${r.nicheSlug},
      ${r.parentIndustry},
      ${r.subCategory},
      ${r.categoryDisplayName},
      ${r.countryCode},
      ${r.stateCode},
      ${r.city},
      ${r.address},
      ${r.latitude},
      ${r.longitude},
      ${r.rating},
      ${r.reviewCount},
      ${r.leadScore},
      ${r.techStack}::text[],
      ARRAY[]::text[],
      ${r.summary},
      ${r.linkedin},
      ${r.source},
      ${r.meta ? JSON.stringify(r.meta) : null}::jsonb,
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    )`
  );

  const rows = await db.$queryRaw<UpsertReturningRow[]>(Prisma.sql`
    INSERT INTO "GlobalLead" (
      "id", "dedupHash", "businessName", "domain", "website", "phone",
      "email", "emails", "isEmailVerified",
      "nicheSlug", "parentIndustry", "subCategory", "categoryDisplayName",
      "countryCode", "stateCode", "city", "address", "latitude", "longitude",
      "rating", "reviewCount", "leadScore", "techStack", "claimedByUserIds",
      "summary", "linkedin", "source", "meta", "createdAt", "updatedAt"
    )
    VALUES ${Prisma.join(valuesSql)}
    ON CONFLICT ("dedupHash") DO UPDATE SET
      "email" = COALESCE(EXCLUDED."email", "GlobalLead"."email"),
      "emails" = ARRAY(SELECT DISTINCT e FROM unnest("GlobalLead"."emails" || EXCLUDED."emails") AS e),
      "isEmailVerified" = "GlobalLead"."isEmailVerified" OR EXCLUDED."isEmailVerified",
      "phone" = COALESCE(EXCLUDED."phone", "GlobalLead"."phone"),
      "website" = COALESCE(EXCLUDED."website", "GlobalLead"."website"),
      "domain" = COALESCE(EXCLUDED."domain", "GlobalLead"."domain"),
      "rating" = COALESCE(EXCLUDED."rating", "GlobalLead"."rating"),
      "reviewCount" = COALESCE(EXCLUDED."reviewCount", "GlobalLead"."reviewCount"),
      "leadScore" = GREATEST("GlobalLead"."leadScore", EXCLUDED."leadScore"),
      "techStack" = ARRAY(SELECT DISTINCT t FROM unnest("GlobalLead"."techStack" || EXCLUDED."techStack") AS t),
      "summary" = COALESCE(EXCLUDED."summary", "GlobalLead"."summary"),
      "linkedin" = COALESCE(EXCLUDED."linkedin", "GlobalLead"."linkedin"),
      "meta" = COALESCE("GlobalLead"."meta", '{}'::jsonb) || COALESCE(EXCLUDED."meta", '{}'::jsonb),
      "updatedAt" = CURRENT_TIMESTAMP
    RETURNING
      "id", "dedupHash", "businessName", "domain", "website", "phone",
      "email", "emails", "isEmailVerified",
      "nicheSlug", "parentIndustry", "subCategory", "categoryDisplayName",
      "countryCode", "stateCode", "city", "address", "postalCode",
      "latitude", "longitude", "rating", "reviewCount", "leadScore",
      "techStack", "claimedByUserIds", "summary", "linkedin", "source", "meta",
      "createdAt", "updatedAt",
      (xmax = 0) AS "inserted"
  `);

  let inserted = 0;
  let updated = 0;
  const records: GlobalLeadRecord[] = rows.map((row) => {
    if (row.inserted) inserted++;
    else updated++;
    return {
      id: row.id,
      dedupHash: row.dedupHash,
      businessName: row.businessName,
      domain: row.domain ?? undefined,
      website: row.website ?? undefined,
      phone: row.phone ?? undefined,
      email: row.email ?? undefined,
      emails: row.emails || [],
      isEmailVerified: row.isEmailVerified,
      nicheSlug: row.nicheSlug,
      parentIndustry: row.parentIndustry,
      subCategory: row.subCategory ?? '',
      categoryDisplayName: row.categoryDisplayName ?? '',
      countryCode: row.countryCode,
      stateCode: row.stateCode,
      city: row.city,
      address: row.address ?? undefined,
      postalCode: row.postalCode ?? undefined,
      latitude: row.latitude ?? undefined,
      longitude: row.longitude ?? undefined,
      rating: row.rating ?? undefined,
      reviewCount: row.reviewCount ?? undefined,
      leadScore: row.leadScore,
      techStack: row.techStack || [],
      claimedByUserIds: row.claimedByUserIds || [],
      summary: row.summary ?? undefined,
      linkedin: row.linkedin ?? undefined,
      source: row.source,
      meta: row.meta ?? undefined,
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  });

  const total = await db.globalLead.count();
  return { inserted, updated, total, records };
}
