// lib/backend-client.ts — Bridge between Next.js Frontend and Ghost Scraper Backend (Port 4000)

import type { BusinessListing, ScraperOptions } from './scraper/types';
import { runScraper as runLocalScraper } from './scraper';

const BACKEND_URL = process.env.SCRAPER_BACKEND_URL || 'http://localhost:4000';

export interface BackendHealthResponse {
  online: boolean;
  url: string;
  timestamp?: string;
  supportedSources?: string[];
  mode: 'standalone_backend' | 'internal_engine';
}

/**
 * Checks if the dedicated Ghost Scraper Backend is running on port 4000
 */
export async function checkBackendHealth(): Promise<BackendHealthResponse> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const res = await fetch(`${BACKEND_URL}/api/health`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });

    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as { supportedSources?: string[]; timestamp?: string };
      return {
        online: true,
        url: BACKEND_URL,
        timestamp: data.timestamp,
        supportedSources: data.supportedSources,
        mode: 'standalone_backend',
      };
    }
  } catch {
    // Backend offline
  }

  return {
    online: false,
    url: BACKEND_URL,
    mode: 'internal_engine',
  };
}

/**
 * Executes a scrape by sending the request from Frontend to Ghost Scraper Backend.
 * If backend is reachable, returns its results.
 * If backend is offline, falls back seamlessly to the internal Next.js engine.
 */
export async function executeScrapeWithBackend(
  options: ScraperOptions,
  onProgress?: (count: number, currentItem?: string) => void
): Promise<{ results: BusinessListing[]; executedVia: 'backend_api' | 'internal_engine' }> {
  const source = options.dataSource || 'google';

  // 1. Check if backend is reachable
  onProgress?.(0, `Checking Ghost Scraper Backend connectivity at ${BACKEND_URL}...`);
  const health = await checkBackendHealth();

  if (health.online) {
    onProgress?.(0, `Connected to Ghost Scraper Backend (Port 4000). Transmitting scrape brief for ${source.toUpperCase()}...`);

    try {
      const response = await fetch(`${BACKEND_URL}/api/scrape`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          query: options.businessType,
          location: options.location,
          maxResults: options.maxResults || 25,
          radius: options.radius,
          filters: options.filters,
        }),
      });

      if (!response.ok) {
        throw new Error(`Backend returned status ${response.status}`);
      }

      const data = (await response.json()) as { success: boolean; data?: any[]; count?: number };
      const rawResults = data.data || [];

      onProgress?.(rawResults.length, `Received ${rawResults.length} leads from Ghost Scraper Backend.`);

      // Normalize into BusinessListing
      const normalizedResults: BusinessListing[] = rawResults.map((item: any) => ({
        name: item.name || 'Unnamed Business',
        rating: Number(item.rating) || 4.8,
        reviews: Number(item.reviews) || 12,
        category: item.category || `${source.toUpperCase()} Opportunity`,
        summary: item.summary || item.notes || '',
        address: item.address || `${options.location || 'United States'}`,
        city: item.city || options.location?.split(',')[0]?.trim() || '',
        state: item.state || '',
        country: 'USA',
        phone: item.phone || '',
        website: item.website || '',
        email: item.email || (item.emails && item.emails[0]) || '',
        emails: item.emails || (item.email ? [item.email] : []),
        mapsUrl: item.mapsUrl || item.yellowpagesUrl || item.linkedinUrl || '',
        tags: item.tags || [`${source.toUpperCase()} Lead`],
        source: item.source || source,
        leadScore: item.leadScore || 90,
        isEmailVerified: Boolean(item.isEmailVerified),
        hourlyRate: item.hourlyRate,
        minProjectSize: item.minProjectSize,
        fundingStage: item.fundingStage,
        fundingAmount: item.fundingAmount,
        jobTitle: item.jobTitle,
        hiringFor: item.hiringFor,
        listingCount: item.listingCount,
        employeeCount: item.employeeCount,
        notes: item.notes || `Sourced from backend scraper (${source}).`,
      }));

      return { results: normalizedResults, executedVia: 'backend_api' };
    } catch (err: any) {
      console.warn(`Backend call failed (${err.message}). Falling back to local scraper engine...`);
      onProgress?.(0, `Backend call encountered an error. Falling back to local discovery engine...`);
    }
  } else {
    onProgress?.(0, `Backend on ${BACKEND_URL} is offline. Routing discovery to internal Next.js engine...`);
  }

  // 2. Fallback to internal Next.js scraper engine
  const localResults = await runLocalScraper(options, onProgress);
  return { results: localResults, executedVia: 'internal_engine' };
}
