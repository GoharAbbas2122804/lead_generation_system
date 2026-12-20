// lib/scraper/types.ts — Universal Scraper Definitions & Filter Types

export type DataSourceType =
  | 'google'
  | 'clutch'
  | 'g2'
  | 'crunchbase'
  | 'linkedin'
  | 'apollo'
  | 'indeed'
  | 'zillow'
  | 'yelp'
  | 'yellowpages'
  | 'tripadvisor'
  | 'linkedin_jobs';

export interface ScrapeFilters {
  minRating?: number;
  minReviews?: number;
  hasWebsite?: boolean;
  hasPhone?: boolean;
  hasEmail?: boolean;
  nameQuery?: string;
  locationQuery?: string;
  summaryQuery?: string;
  // B2B Agency filters (Clutch)
  hourlyRate?: string;
  minProjectSize?: string;
  // Decision maker filters (LinkedIn, Apollo)
  jobTitle?: string;
  seniority?: string;
  apolloApiKey?: string;
  // Funded startups (Crunchbase, Wellfound)
  fundingStage?: string;
  minFunding?: string;
  // High-intent hiring (Indeed, Glassdoor)
  hiringRole?: string;
  experienceLevel?: string;
  // Real Estate (Zillow, Realtor.com)
  propertyType?: string;
  minListings?: number;
}

export interface BusinessListing {
  name: string;
  rating: number;
  reviews: number;
  category: string;
  summary?: string;
  address: string;
  phone?: string;
  website?: string;
  emails: string[];
  mapsUrl: string;
  operatingHours?: string;
  socials?: {
    linkedin?: string;
    facebook?: string;
    instagram?: string;
    twitter?: string;
  };
  city?: string;
  state?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  tags?: string[];
  source?: string;
  notes?: string;
  leadScore?: number;
  isEmailVerified?: boolean;
  
  // Specific intelligence fields
  hourlyRate?: string;
  minProjectSize?: string;
  fundingStage?: string;
  fundingAmount?: string;
  jobTitle?: string;
  hiringFor?: string;
  listingCount?: number;
  employeeCount?: string;
}

export interface ScraperOptions {
  dataSource?: DataSourceType;
  location: string;
  businessType: string;
  radius?: string;
  maxResults?: number;
  targetLat?: number;
  targetLng?: number;
  filters?: ScrapeFilters;
  signal?: AbortSignal;
}
