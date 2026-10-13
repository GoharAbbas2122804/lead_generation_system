// lib/scraper/unified-scraper.ts — Unified Scraper Bridge (Delegates to Dedicated Obscura Backend)

import type { BusinessListing, ScraperOptions } from './types';
import { executeScrapeWithBackend } from '../backend-client';

/**
 * Universal Scraper Dispatcher
 * In accordance with system architecture, all scraping is strictly executed on the
 * dedicated backend service (scraper_backend) via Obscura headless browser.
 * No browser instances are spawned within Next.js.
 */
export async function runScraper(
  options: ScraperOptions,
  onProgress?: (count: number, currentItem?: string) => void
): Promise<BusinessListing[]> {
  const { results } = await executeScrapeWithBackend(options, onProgress);
  return results;
}
