// lib/scraper/unified-scraper.ts — Unified Multi-Source Lead Generation Dispatcher

import type { BusinessListing, ScraperOptions, DataSourceType } from './types';
import { GoogleMapsScraper } from './google-maps-scraper';
import { ClutchScraper } from './clutch-scraper';
import { G2Scraper } from './g2-scraper';
import { CrunchbaseScraper } from './crunchbase-scraper';
import { LinkedInScraper } from './linkedin-scraper';
import { ApolloScraper } from './apollo-scraper';
import { IndeedScraper } from './indeed-scraper';
import { ZillowScraper } from './zillow-scraper';

export async function runScraper(
  options: ScraperOptions,
  onProgress?: (count: number, currentItem?: string) => void
): Promise<BusinessListing[]> {
  const source: DataSourceType = options.dataSource || 'google';

  switch (source) {
    case 'clutch': {
      const scraper = new ClutchScraper(options);
      return scraper.run(onProgress);
    }

    case 'g2': {
      const scraper = new G2Scraper(options);
      return scraper.run(onProgress);
    }

    case 'crunchbase': {
      const scraper = new CrunchbaseScraper(options);
      return scraper.run(onProgress);
    }

    case 'linkedin': {
      const scraper = new LinkedInScraper(options);
      return scraper.run(onProgress);
    }

    case 'apollo': {
      const scraper = new ApolloScraper(options);
      return scraper.run(onProgress);
    }

    case 'indeed': {
      const scraper = new IndeedScraper(options);
      return scraper.run(onProgress);
    }

    case 'zillow': {
      const scraper = new ZillowScraper(options);
      return scraper.run(onProgress);
    }

    case 'google':
    case 'yelp':
    case 'yellowpages':
    default: {
      const scraper = new GoogleMapsScraper({
        location: options.location,
        businessType: options.businessType,
        radius: options.radius,
        maxResults: options.maxResults,
        targetLat: options.targetLat,
        targetLng: options.targetLng,
        filters: options.filters,
        signal: options.signal,
      });
      return scraper.run(onProgress);
    }
  }
}
