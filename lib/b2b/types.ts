// lib/b2b/types.ts — Core Data Contracts for Decoupled Global Lead Directory & Tenant CRM

export interface GlobalLeadRecord {
  id: string;
  dedupHash: string;                  // SHA-256 Idempotent Key
  businessName: string;
  domain?: string;
  website?: string;
  phone?: string;
  email?: string;
  emails: string[];                   // All verified or discovered emails
  isEmailVerified: boolean;

  // Taxonomy & Categorization
  nicheSlug: string;                 // Hierarchical slug (e.g. 'healthcare.dental.dentist')
  parentIndustry: string;            // Top level (e.g. 'Healthcare')
  subCategory: string;               // Mid level (e.g. 'Dental Care')
  categoryDisplayName: string;

  // Geographic Hierarchy
  countryCode: string;               // ISO 2-letter (e.g. 'US')
  stateCode: string;                 // 2-letter (e.g. 'NY')
  city: string;
  address?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;

  // Digital Maturity & Signals
  rating?: number;
  reviewCount?: number;
  leadScore: number;                 // Precomputed 0-100 ICP fit score
  techStack: string[];               // e.g. ['wordpress', 'meta_pixel', 'ga4']

  // Profiles & Metadata
  summary?: string;
  linkedin?: string;
  source: string;                    // 'google_maps', 'clutch', 'scraper_backend'
  claimedByUserIds: string[];        // Array of userIds who claimed this lead to their private CRM
  meta?: Record<string, unknown>;

  createdAt: string;
  updatedAt: string;
}

export interface UserCrmLeadRecord {
  id: string;
  userId: string;
  globalLeadId: string;
  stage:
    | 'new'
    | 'contacted'
    | 'engaged'
    | 'qualified'
    | 'meeting'
    | 'proposal'
    | 'negotiation'
    | 'won'
    | 'lost';
  dealValue: number;
  winProbability: number;
  notes?: string;
  tags: string[];
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface B2BSearchFilter {
  query?: string;                    // Free-text query (business name, domain)
  nicheSlug?: string;                // Specific niche (e.g. 'healthcare.dental.dentist')
  parentIndustry?: string;           // Industry level (e.g. 'Healthcare')
  countryCode?: string;              // ISO code (e.g. 'US')
  stateCode?: string;                // State code (e.g. 'CA')
  city?: string;
  minScore?: number;                 // Minimum ICP Lead Score (0-100)
  maxScore?: number;
  isEmailVerified?: boolean;
  hasWebsite?: boolean;
  hasPhone?: boolean;
  techStack?: string[];              // e.g. ['shopify'] or ['wordpress', 'meta_pixel']
  excludeTechStack?: string[];       // Negative tech signals for conversion-gap discovery (e.g. ['meta_pixel'])
  minRating?: number;
  minReviews?: number;
  excludeClaimedByUserId?: string;   // Hide leads already in this user's CRM
  lat?: number;                      // Geospatial radius latitude
  lng?: number;                      // Geospatial radius longitude
  radiusMiles?: number;              // Radius in miles
  sortBy?: 'score_desc' | 'rating_desc' | 'reviews_desc' | 'newest';
  page?: number;
  limit?: number;
}

export interface B2BFacetCount {
  value: string;
  label: string;
  count: number;
}

export interface B2BFacets {
  totalLeads: number;
  industries: B2BFacetCount[];
  niches: B2BFacetCount[];
  countries: B2BFacetCount[];
  states: B2BFacetCount[];
  techStack: B2BFacetCount[];
  verifiedEmailsCount: number;
  avgLeadScore: number;
}

export interface B2BSearchResult {
  leads: GlobalLeadRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  executionTimeMs: number;
  engine?: string;
  facets?: B2BFacets;
}

export interface RawLeadIngestInput {
  businessName: string;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  emails?: string[];
  category?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
  reviewCount?: number | null;
  techStack?: string[];
  summary?: string | null;
  linkedin?: string | null;
  source?: string;
  meta?: Record<string, unknown>;
}
