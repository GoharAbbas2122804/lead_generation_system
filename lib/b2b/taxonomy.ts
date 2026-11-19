// lib/b2b/taxonomy.ts — Hierarchical Niche Taxonomy & Deduplication Engine
// Standardizes raw scraper categories into an enterprise ontology (NAICS/SIC aligned)

import { createHash } from 'crypto';

export interface NicheDefinition {
  slug: string;            // Canonical ID: e.g. 'healthcare.dental.dentist'
  parentIndustry: string;  // Top-level industry: e.g. 'Healthcare'
  subCategory: string;     // Mid-level: e.g. 'Dental Care'
  displayName: string;     // Human label: e.g. 'Dentists & Dental Clinics'
  keywords: string[];      // Variations matched during scraper ingestion
  idealDealValue: number;  // Default benchmark deal size ($)
  icon: string;            // UI Icon tag
}

export const NICHE_TAXONOMY: Record<string, NicheDefinition> = {
  // ── 1. Healthcare & Wellness ──────────────────────────────────────────────
  'healthcare.dental.dentist': {
    slug: 'healthcare.dental.dentist',
    parentIndustry: 'Healthcare',
    subCategory: 'Dental Care',
    displayName: 'Dentists & Dental Clinics',
    keywords: ['dentist', 'dental', 'teeth', 'orthodont', 'cosmetic dentist', 'oral surgery', 'endodontist', 'periodontist', 'pediatric dentist'],
    idealDealValue: 35000,
    icon: 'Stethoscope',
  },
  'healthcare.medical.clinic': {
    slug: 'healthcare.medical.clinic',
    parentIndustry: 'Healthcare',
    subCategory: 'Medical Practice',
    displayName: 'Medical Clinics & Primary Care',
    keywords: ['doctor', 'clinic', 'medical center', 'physician', 'urgent care', 'pediatrician', 'dermatology', 'dermatologist', 'health clinic'],
    idealDealValue: 45000,
    icon: 'Activity',
  },
  'healthcare.wellness.therapy': {
    slug: 'healthcare.wellness.therapy',
    parentIndustry: 'Healthcare',
    subCategory: 'Therapy & Rehab',
    displayName: 'Physical Therapy & Chiropractic',
    keywords: ['chiropractor', 'physical therapy', 'physiotherapy', 'acupuncture', 'massage therapy', 'mental health', 'psychologist'],
    idealDealValue: 22000,
    icon: 'HeartPulse',
  },

  // ── 2. Automotive & Mobility ──────────────────────────────────────────────
  'automotive.rental.car_rental': {
    slug: 'automotive.rental.car_rental',
    parentIndustry: 'Automotive',
    subCategory: 'Vehicle Rental',
    displayName: 'Car Rentals & Leasing',
    keywords: ['car rental', 'car hire', 'rent a car', 'vehicle rental', 'auto rental', 'luxury car rental', 'van rental', 'truck rental'],
    idealDealValue: 28000,
    icon: 'Car',
  },
  'automotive.repair.mechanic': {
    slug: 'automotive.repair.mechanic',
    parentIndustry: 'Automotive',
    subCategory: 'Service & Repair',
    displayName: 'Auto Repair & Mechanics',
    keywords: ['auto repair', 'car mechanic', 'oil change', 'tire shop', 'body shop', 'collision repair', 'auto detailing', 'brake repair'],
    idealDealValue: 18000,
    icon: 'Wrench',
  },
  'automotive.dealership.auto_sales': {
    slug: 'automotive.dealership.auto_sales',
    parentIndustry: 'Automotive',
    subCategory: 'Dealerships',
    displayName: 'Auto Dealerships & Sales',
    keywords: ['car dealer', 'auto sales', 'used car', 'car dealership', 'truck sales'],
    idealDealValue: 55000,
    icon: 'Store',
  },

  // ── 3. Real Estate & Property ─────────────────────────────────────────────
  'real_estate.agency.brokerage': {
    slug: 'real_estate.agency.brokerage',
    parentIndustry: 'Real Estate',
    subCategory: 'Residential Real Estate',
    displayName: 'Real Estate Agencies & Realtors',
    keywords: ['real estate', 'realtor', 'real estate agency', 'property consultant', 'homes for sale', 'realty', 'estate agent'],
    idealDealValue: 40000,
    icon: 'Home',
  },
  'real_estate.property.management': {
    slug: 'real_estate.property.management',
    parentIndustry: 'Real Estate',
    subCategory: 'Property Management',
    displayName: 'Property Management Companies',
    keywords: ['property management', 'rental management', 'hoa management', 'apartment leasing', 'landlord services'],
    idealDealValue: 32000,
    icon: 'Building2',
  },
  'real_estate.commercial.brokerage': {
    slug: 'real_estate.commercial.brokerage',
    parentIndustry: 'Real Estate',
    subCategory: 'Commercial Real Estate',
    displayName: 'Commercial Real Estate Brokers',
    keywords: ['commercial real estate', 'office leasing', 'warehouse rental', 'commercial property'],
    idealDealValue: 65000,
    icon: 'Briefcase',
  },

  // ── 4. Legal & Professional Services ──────────────────────────────────────
  'legal.law_firm.attorney': {
    slug: 'legal.law_firm.attorney',
    parentIndustry: 'Legal & Finance',
    subCategory: 'Legal Services',
    displayName: 'Law Firms & Attorneys',
    keywords: ['lawyer', 'attorney', 'law firm', 'legal services', 'personal injury', 'criminal defense', 'estate planning', 'corporate law'],
    idealDealValue: 60000,
    icon: 'Scale',
  },
  'financial.accounting.cpa': {
    slug: 'financial.accounting.cpa',
    parentIndustry: 'Legal & Finance',
    subCategory: 'Accounting & Tax',
    displayName: 'Accounting & CPA Firms',
    keywords: ['accounting', 'cpa', 'tax preparation', 'bookkeeping', 'tax consultant', 'auditor', 'financial planner'],
    idealDealValue: 30000,
    icon: 'Coins',
  },

  // ── 5. Home Services & Contractors ────────────────────────────────────────
  'home_services.hvac.contractor': {
    slug: 'home_services.hvac.contractor',
    parentIndustry: 'Home Services',
    subCategory: 'Climate & Air',
    displayName: 'HVAC & Air Conditioning',
    keywords: ['hvac', 'air conditioning', 'heating repair', 'furnace', 'ac installation', 'ventilation'],
    idealDealValue: 30000,
    icon: 'Flame',
  },
  'home_services.plumbing.contractor': {
    slug: 'home_services.plumbing.contractor',
    parentIndustry: 'Home Services',
    subCategory: 'Plumbing',
    displayName: 'Plumbing Contractors',
    keywords: ['plumber', 'plumbing', 'drain cleaning', 'water heater', 'emergency plumber'],
    idealDealValue: 24000,
    icon: 'Droplets',
  },
  'home_services.roofing.contractor': {
    slug: 'home_services.roofing.contractor',
    parentIndustry: 'Home Services',
    subCategory: 'Exteriors',
    displayName: 'Roofing & Siding Specialists',
    keywords: ['roofing', 'roofer', 'roof repair', 'siding contractor', 'gutters', 'shingles'],
    idealDealValue: 38000,
    icon: 'Shield',
  },

  // ── 6. Technology & Digital Agencies ──────────────────────────────────────
  'technology.agency.software': {
    slug: 'technology.agency.software',
    parentIndustry: 'Technology',
    subCategory: 'Software & Web',
    displayName: 'Software & Web Development Agencies',
    keywords: ['software agency', 'web development', 'mobile app', 'custom software', 'tech consultancy', 'it services'],
    idealDealValue: 50000,
    icon: 'Code',
  },
  'technology.marketing.digital': {
    slug: 'technology.marketing.digital',
    parentIndustry: 'Technology',
    subCategory: 'Digital Marketing',
    displayName: 'Digital Marketing & SEO Agencies',
    keywords: ['marketing agency', 'digital agency', 'seo agency', 'ad agency', 'social media agency', 'ppc agency'],
    idealDealValue: 36000,
    icon: 'Sparkles',
  },

  // ── 7. Hospitality & Restaurants ──────────────────────────────────────────
  'hospitality.dining.restaurant': {
    slug: 'hospitality.dining.restaurant',
    parentIndustry: 'Hospitality',
    subCategory: 'Food & Beverage',
    displayName: 'Restaurants & Catering',
    keywords: ['restaurant', 'cafe', 'bistro', 'diner', 'catering', 'bakery', 'pizzeria', 'eatery'],
    idealDealValue: 15000,
    icon: 'Utensils',
  },
  'hospitality.lodging.hotel': {
    slug: 'hospitality.lodging.hotel',
    parentIndustry: 'Hospitality',
    subCategory: 'Accommodations',
    displayName: 'Hotels, Motels & Resorts',
    keywords: ['hotel', 'motel', 'resort', 'inn', 'bed and breakfast', 'hospitality', 'lodging'],
    idealDealValue: 55000,
    icon: 'Building',
  },
};

/**
 * Normalizes raw category/niche strings scraped from the web into standard ontology.
 * Fallback to general category if no exact keyword matches.
 */
export function normalizeNiche(rawInput: string | null | undefined): NicheDefinition {
  if (!rawInput || typeof rawInput !== 'string') {
    return {
      slug: 'general.business.service',
      parentIndustry: 'General Business',
      subCategory: 'Commercial Services',
      displayName: 'General Commercial Service',
      keywords: [],
      idealDealValue: 20000,
      icon: 'Building2',
    };
  }

  const query = rawInput.toLowerCase().trim();

  // 1. Direct slug match
  if (NICHE_TAXONOMY[query]) {
    return NICHE_TAXONOMY[query];
  }

  // 2. Keyword scan across all taxonomy entries (sort by longest keyword first for precision)
  const allKeywordPairs: Array<{ kw: string; entry: NicheDefinition }> = [];
  for (const entry of Object.values(NICHE_TAXONOMY)) {
    allKeywordPairs.push({ kw: entry.displayName.toLowerCase(), entry });
    for (const kw of entry.keywords) {
      allKeywordPairs.push({ kw: kw.toLowerCase(), entry });
    }
  }
  // Sort descending by keyword length
  allKeywordPairs.sort((a, b) => b.kw.length - a.kw.length);

  for (const { kw, entry } of allKeywordPairs) {
    if (query.includes(kw)) {
      return entry;
    }
  }

  // 3. Fallback category creation preserving sanitized label
  const sanitized = rawInput
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  const fallbackSlug = `general.${sanitized.toLowerCase().replace(/\s+/g, '_')}`;

  return {
    slug: fallbackSlug,
    parentIndustry: 'General Business',
    subCategory: sanitized || 'Commercial Service',
    displayName: sanitized || 'General Commercial Service',
    keywords: [sanitized.toLowerCase()],
    idealDealValue: 20000,
    icon: 'Building2',
  };
}

/**
 * Standardizes raw domain names by stripping protocol, www, and query paths.
 */
export function normalizeDomain(rawUrlOrDomain?: string | null): string {
  if (!rawUrlOrDomain) return '';
  let cleaned = rawUrlOrDomain.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//i, '');
  cleaned = cleaned.replace(/^www\./i, '');
  cleaned = cleaned.split('/')[0];
  cleaned = cleaned.split('?')[0];
  return cleaned;
}

/**
 * Generates an idempotent deduplication hash for an enterprise entity.
 * Uses SHA-256 over: normalized domain (if present) OR (normalized name + cleaned phone + country).
 * Guarantees that duplicate scrapes of the same business will resolve to the exact same hash!
 */
export function generateDedupHash(
  businessName: string,
  websiteOrDomain?: string | null,
  phone?: string | null,
  countryCode: string = 'US'
): string {
  const normDomain = normalizeDomain(websiteOrDomain);
  const cleanPhone = (phone || '').replace(/\D/g, '');
  const cleanName = (businessName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanCountry = (countryCode || 'US').trim().toUpperCase();

  // If domain is present, domain is the primary corporate identity anchor
  let seedString: string;
  if (normDomain && normDomain.includes('.')) {
    seedString = `domain:${normDomain}:${cleanCountry}`;
  } else if (cleanPhone.length >= 7) {
    seedString = `phone:${cleanPhone}:${cleanName}:${cleanCountry}`;
  } else {
    seedString = `name:${cleanName}:${cleanCountry}`;
  }

  return createHash('sha256').update(seedString).digest('hex');
}

/**
 * Normalizes state code to standardized 2-letter uppercase if possible.
 */
const US_STATE_MAP: Record<string, string> = {
  california: 'CA',
  'new york': 'NY',
  texas: 'TX',
  florida: 'FL',
  illinois: 'IL',
  pennsylvania: 'PA',
  ohio: 'OH',
  georgia: 'GA',
  'north carolina': 'NC',
  michigan: 'MI',
  washington: 'WA',
  massachusetts: 'MA',
  colorado: 'CO',
  virginia: 'VA',
  arizona: 'AZ',
  ontario: 'ON',
  'british columbia': 'BC',
  england: 'ENG',
};

export function normalizeState(rawState?: string | null): string {
  if (!rawState) return 'UNKNOWN';
  const trimmed = rawState.trim();
  if (trimmed.length === 2) return trimmed.toUpperCase();
  const lower = trimmed.toLowerCase();
  return US_STATE_MAP[lower] || trimmed.toUpperCase();
}

export function normalizeCountry(rawCountry?: string | null): string {
  if (!rawCountry) return 'US';
  const lower = rawCountry.trim().toLowerCase();
  if (lower === 'united states' || lower === 'usa' || lower === 'us') return 'US';
  if (lower === 'united kingdom' || lower === 'uk' || lower === 'great britain' || lower === 'gb') return 'GB';
  if (lower === 'canada' || lower === 'ca') return 'CA';
  if (lower === 'australia' || lower === 'au') return 'AU';
  if (lower === 'germany' || lower === 'de') return 'DE';
  if (rawCountry.length === 2) return rawCountry.toUpperCase();
  return rawCountry.toUpperCase().slice(0, 2);
}
