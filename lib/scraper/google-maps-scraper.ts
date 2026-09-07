import { chromium, type Browser, type Page } from 'playwright';
import { discoverEmailsFromWebsite } from './email-discovery';

export interface ScrapeFilters {
  minRating?: number;
  minReviews?: number;
  hasWebsite?: boolean;
  hasPhone?: boolean;
  hasEmail?: boolean;
  nameQuery?: string;
  locationQuery?: string;
  summaryQuery?: string;
}

export interface ScraperOptions {
  location: string;
  businessType: string;
  radius?: string;
  maxResults?: number;
  targetLat?: number;
  targetLng?: number;
  filters?: ScrapeFilters;
  signal?: AbortSignal;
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
  latitude?: number;
  longitude?: number;
}

type RawListing = Omit<BusinessListing, 'emails'>;

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)] || USER_AGENTS[0];
}

function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new Error('Scrape job was cancelled.');
}

function normalizeText(value?: string): string {
  return value?.replace(/\s+/g, ' ').trim() || '';
}

function normalizeUrl(value?: string): string {
  const url = normalizeText(value);
  return url.startsWith('/') ? `https://www.google.com${url}` : url;
}

export function parseAddressLocation(address: string): { city: string; state: string } {
  const parts = normalizeText(address)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length < 2) return { city: '', state: '' };

  const countryPattern = /^(?:United States|United States of America|USA)$/i;
  if (countryPattern.test(parts.at(-1) || '')) parts.pop();
  if (parts.length < 2) return { city: '', state: '' };

  const stateIndex = parts.findIndex((part, index) => index > 0 && /^[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?$/i.test(part));
  if (stateIndex > 0) {
    const statePart = parts[stateIndex] || '';
    const state = statePart.match(/^([A-Z]{2})/i)?.[1]?.toUpperCase() || statePart;
    return { city: parts[stateIndex - 1] || '', state };
  }

  return {
    city: parts.at(-2) || '',
    state: parts.at(-1) || '',
  };
}

function listingKey(listing: Pick<RawListing, 'name' | 'address' | 'mapsUrl'>): string {
  return normalizeUrl(listing.mapsUrl) || `${normalizeText(listing.name).toLowerCase()}|${normalizeText(listing.address).toLowerCase()}`;
}

function parseCoordinates(url: string): { lat: number; lng: number } | null {
  const match = url.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) || url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function cleanWebsiteUrl(url: string): string {
  if (!url) return '';
  try {
    if (url.includes('google.com/url?') || url.includes('google.com/local/url?')) {
      const parsed = new URL(url);
      const q = parsed.searchParams.get('q');
      if (q) return q;
    }
  } catch {
    // Return original if parsing fails
  }
  return url;
}

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export class GoogleMapsScraper {
  private readonly options: Required<Pick<ScraperOptions, 'location' | 'businessType' | 'radius' | 'maxResults'>> & ScraperOptions;

  constructor(options: ScraperOptions) {
    const maxResults = Number.isFinite(Number(options.maxResults)) ? Math.min(Math.max(Math.floor(Number(options.maxResults)), 1), 100) : 30;
    this.options = {
      ...options,
      location: normalizeText(options.location),
      businessType: normalizeText(options.businessType),
      radius: normalizeText(options.radius) || '5km',
      maxResults,
    };
    if (!this.options.location || !this.options.businessType) throw new Error('Location and business type are required.');
  }

  async run(onProgress?: (count: number, currentItem?: string) => void): Promise<BusinessListing[]> {
    let browser: Browser | null = null;
    try {
      assertNotAborted(this.options.signal);
      browser = await chromium.launch({
        headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
        args: ['--disable-blink-features=AutomationControlled', '--no-sandbox', '--disable-setuid-sandbox', '--disable-infobars'],
      });
      const context = await browser.newContext({ userAgent: getRandomUserAgent(), viewport: { width: 1920, height: 1080 }, locale: 'en-US' });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('dialog', (dialog) => dialog.dismiss().catch(() => undefined));

      onProgress?.(0, `Resolving location: ${this.options.location}...`);
      const coordinates = Number.isFinite(this.options.targetLat) && Number.isFinite(this.options.targetLng)
        ? { lat: this.options.targetLat as number, lng: this.options.targetLng as number }
        : await this.resolveLocationCoordinates(page, this.options.location);
      
      assertNotAborted(this.options.signal);
      const searchUrl = coordinates
        ? `https://www.google.com/maps/search/${encodeURIComponent(this.options.businessType)}/@${coordinates.lat},${coordinates.lng},${this.calculateZoomLevel(this.options.radius)}z/?hl=en`
        : `https://www.google.com/maps/search/${encodeURIComponent(`${this.options.businessType} in ${this.options.location}`)}/?hl=en`;

      onProgress?.(0, coordinates ? `Searching around ${coordinates.lat}, ${coordinates.lng}...` : 'Searching with a text-based Maps query...');
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2000);
      await this.dismissConsent(page);

      const rawListings = await this.scrollAndExtractListings(page, onProgress);
      const filtered = this.applyPreFilters(rawListings).slice(0, this.options.maxResults);
      const enriched: BusinessListing[] = [];

      for (let index = 0; index < filtered.length; index += 1) {
        assertNotAborted(this.options.signal);
        const item = { ...filtered[index] };
        if ((!item.website || !item.phone || !item.address) && item.mapsUrl) {
          await this.enrichMapsDetail(page, item, onProgress);
        }
        
        onProgress?.(index + 1, `Discovering contact details for ${item.name}...`);
        const enrichment = item.website ? await discoverEmailsFromWebsite(item.website) : { emails: [], socials: {} };
        const finalItem: BusinessListing = { ...item, emails: enrichment.emails, socials: enrichment.socials };
        
        if (this.applyPostFilters(finalItem)) {
          enriched.push(finalItem);
        }
        
        await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 600));
      }

      return enriched;
    } catch (error) {
      if (this.options.signal?.aborted) throw new Error('Scrape job was cancelled.');
      const message = error instanceof Error ? error.message : 'Unknown scraper error.';
      throw new Error(`Google Maps scrape failed: ${message}`);
    } finally {
      if (browser) await browser.close().catch(() => undefined);
    }
  }

  private async dismissConsent(page: Page) {
    try {
      const consentButton = page.locator('button:has-text("Accept all"), button:has-text("I agree"), button:has-text("Accept")').first();
      if (await consentButton.isVisible({ timeout: 1500 })) await consentButton.click();
    } catch {
      // Consent is optional
    }
  }

  private async resolveLocationCoordinates(page: Page, location: string): Promise<{ lat: number; lng: number } | null> {
    try {
      await page.goto(`https://www.google.com/maps/place/${encodeURIComponent(location)}/?hl=en`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await this.dismissConsent(page);
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const coordinates = parseCoordinates(page.url());
        if (coordinates) return coordinates;
        await page.waitForTimeout(500);
      }
    } catch (error) {
      console.warn(`Unable to resolve coordinates for ${location}:`, error);
    }
    return null;
  }

  private calculateZoomLevel(radiusStr?: string): number {
    if (!radiusStr) return 12;
    const match = radiusStr.match(/(\d+(?:\.\d+)?)\s*(mi|mile|miles|km|k)?/i);
    if (!match) return 12;
    const value = Number(match[1]);
    const unit = (match[2] || 'mi').toLowerCase();
    const radiusInKm = unit.startsWith('mi') ? value * 1.60934 : value;
    if (!Number.isFinite(radiusInKm) || radiusInKm <= 0) return 12;
    return Math.max(10, Math.min(16, Math.round(15 - Math.log2(radiusInKm / 1.6))));
  }

  private parseRadiusKm(radiusStr?: string): number {
    if (!radiusStr) return 15;
    const match = radiusStr.match(/(\d+(?:\.\d+)?)\s*(mi|mile|miles|km|k)?/i);
    if (!match) return 15;
    const value = Number(match[1]);
    const unit = (match[2] || 'km').toLowerCase();
    return unit.startsWith('mi') ? value * 1.60934 : value;
  }

  private async scrollAndExtractListings(page: Page, onProgress?: (count: number, currentItem?: string) => void): Promise<RawListing[]> {
    const scrollContainer = page.locator('div[role="feed"]').first();
    if (!(await scrollContainer.count())) return this.extractFromPageDOM(page);

    const listings: RawListing[] = [];
    const seen = new Set<string>();
    let attemptsWithoutNew = 0;
    let previousScrollTop = -1;
    const scrollCap = this.options.filters ? Math.min(this.options.maxResults * 2.5, 100) : this.options.maxResults;

    while (listings.length < scrollCap && attemptsWithoutNew < 5) {
      const items = await this.extractCards(page);
      let added = 0;
      for (const item of items) {
        if (!item.name) continue;
        const key = listingKey(item);
        if (seen.has(key)) continue;
        seen.add(key);

        const website = item.website ? cleanWebsiteUrl(item.website) : '';
        const location = parseAddressLocation(item.address);
        const coordinates = parseCoordinates(normalizeUrl(item.mapsUrl));
        
        listings.push({ 
          ...item, 
          website,
          city: location.city, 
          state: location.state, 
          latitude: coordinates?.lat, 
          longitude: coordinates?.lng 
        });
        
        added += 1;
        onProgress?.(listings.length, `Found: ${item.name}`);
        if (listings.length >= scrollCap) break;
      }

      const scrollTop = await scrollContainer.evaluate('element => { element.scrollBy({ top: Math.max(element.clientHeight * 0.85, 900), behavior: "instant" }); return element.scrollTop; }') as number;
      await page.waitForTimeout(1300);
      attemptsWithoutNew = added === 0 && scrollTop === previousScrollTop ? attemptsWithoutNew + 1 : added === 0 ? attemptsWithoutNew + 1 : 0;
      previousScrollTop = scrollTop;
    }
    return listings;
  }

  private async extractCards(page: Page): Promise<RawListing[]> {
    return page.evaluate(`(() => {
      return Array.from(document.querySelectorAll('div.Nv2PK, div[role="article"]')).map((card) => {
        const text = (selector) => card.querySelector(selector)?.textContent?.trim() || '';
        const href = card.querySelector('a.hfpxzc, a[href*="/maps/place/"]')?.getAttribute('href') || '';
        const ratingText = text('.MW4etd');
        const reviewsText = text('.UY7F9').replace(/[()]/g, '');
        const address = text('.W4Efsd:nth-child(2) span') || text('[data-item-id="address"]');
        const summary = text('.W4Efsd:nth-child(3) span') || text('[data-item-id="description"]');
        const cardText = card.textContent || '';
        const phone = (cardText.match(/(?:\\+?\\d{1,3}[-.\\s]?)?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}/) || [])[0] || '';
        const website = Array.from(card.querySelectorAll('a')).map((link) => link.getAttribute('href') || '').find((url) => /^https?:\\/\\//i.test(url) && !url.includes('google.com') && !url.includes('ggpht.com')) || '';
        return {
          name: text('.qBF1Pd') || text('h3'),
          rating: parseFloat(ratingText) || 0,
          reviews: parseInt(reviewsText.replace(/,/g, ''), 10) || 0,
          category: text('.W4Efsd:nth-child(1) span') || 'Local Business',
          summary,
          address,
          mapsUrl: href,
          website,
          phone,
        };
      });
    })()`) as Promise<RawListing[]>;
  }

  private async extractFromPageDOM(page: Page): Promise<RawListing[]> {
    const items = await this.extractCards(page);
    return items.map((item) => {
      const location = parseAddressLocation(item.address);
      return { 
        ...item, 
        category: item.category || 'Local Business', 
        phone: item.phone || '', 
        website: item.website ? cleanWebsiteUrl(item.website) : '',
        city: location.city,
        state: location.state
      };
    });
  }

  private async enrichMapsDetail(page: Page, item: RawListing, onProgress?: (count: number, currentItem?: string) => void) {
    onProgress?.(0, `Opening Maps profile for ${item.name}...`);
    try {
      await page.goto(normalizeUrl(item.mapsUrl), { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(700);
      const website = await page.locator('a[data-item-id="authority-page"]').first().getAttribute('href').catch(() => null);
      const phoneId = await page.locator('button[data-item-id^="phone:tel:"]').first().getAttribute('data-item-id').catch(() => null);
      const phoneLabel = await page.locator('button[aria-label^="Phone:"]').first().getAttribute('aria-label').catch(() => null);
      const hours = await page.locator('button[data-item-id="oh"]').first().getAttribute('aria-label').catch(() => null);
      const summary = await page.locator('[data-item-id="description"]').first().getAttribute('aria-label').catch(() => null);
      const address = await page.locator('button[data-item-id="address"]').first().getAttribute('aria-label').catch(() => null);
      
      if (website) item.website = cleanWebsiteUrl(website);
      if (phoneId) item.phone = phoneId.replace('phone:tel:', '').trim();
      else if (phoneLabel) item.phone = phoneLabel.replace(/^Phone:\s*/i, '').trim();
      if (hours) item.operatingHours = hours.replace(/^(Schedule|Hours):\s*/i, '').trim();
      if (summary) item.summary = normalizeText(summary);
      if (address) {
        item.address = address.replace(/^Address:\s*/i, '').trim();
        const location = parseAddressLocation(item.address);
        item.city = location.city || item.city;
        item.state = location.state || item.state;
      }
    } catch (error) {
      console.warn(`Failed to enrich ${item.name}:`, error);
    }
  }

  private applyPreFilters(listings: RawListing[]): RawListing[] {
    const filters = this.options.filters;
    if (!filters) return listings;
    return listings.filter((listing) => {
      if (filters.minRating !== undefined && listing.rating < filters.minRating) return false;
      if (filters.minReviews !== undefined && listing.reviews < filters.minReviews) return false;
      if (filters.nameQuery && !listing.name.toLowerCase().includes(filters.nameQuery.trim().toLowerCase())) return false;
      return true;
    });
  }

  private applyPostFilters(listing: BusinessListing): boolean {
    const filters = this.options.filters;
    
    if (
      this.options.targetLat !== undefined &&
      this.options.targetLng !== undefined &&
      listing.latitude !== undefined &&
      listing.longitude !== undefined
    ) {
      const radiusLimit = this.parseRadiusKm(this.options.radius);
      const dist = getDistanceKm(this.options.targetLat, this.options.targetLng, listing.latitude, listing.longitude);
      if (dist > radiusLimit) return false;
    }

    if (!filters) return true;
    if (filters.hasPhone && !listing.phone) return false;
    if (filters.hasWebsite && !listing.website) return false;
    if (filters.hasEmail && listing.emails.length === 0) return false;
    if (filters.summaryQuery && !(listing.summary || '').toLowerCase().includes(filters.summaryQuery.trim().toLowerCase())) return false;
    
    const location = `${listing.address} ${listing.city || ''} ${listing.state || ''}`.toLowerCase();
    if (filters.locationQuery && !location.includes(filters.locationQuery.trim().toLowerCase())) return false;
    
    return true;
  }
}
