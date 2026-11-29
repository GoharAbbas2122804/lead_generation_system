// lib/backend-client.ts — Bridge between Next.js Frontend and Ghost Scraper Dedicated Backend (Port 4000)

import type { BusinessListing, ScraperOptions } from './scraper/types';

const BACKEND_URL = process.env.SCRAPER_BACKEND_URL || 'http://localhost:4000';

export interface BackendHealthResponse {
  online: boolean;
  url: string;
  timestamp?: string;
  engine?: string;
  obscura?: {
    online: boolean;
    url: string;
    details?: any;
  };
  proxyPool?: {
    totalProxies: number;
    activeSessions: number;
    totalRotations: number;
    healthyCount: number;
  };
  activeSessions?: number;
  supportedSources?: string[];
  mode: 'standalone_backend';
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
      const data = (await res.json()) as any;
      return {
        online: true,
        url: BACKEND_URL,
        timestamp: data.timestamp,
        engine: data.engine || 'Obscura Headless Browser',
        obscura: data.obscura,
        proxyPool: data.proxyPool,
        activeSessions: data.activeSessions,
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
    mode: 'standalone_backend',
  };
}

/**
 * Fetches the recent real-time terminal logs from the backend scraper service
 */
export async function fetchBackendLogs(): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const res = await fetch(`${BACKEND_URL}/api/logs`, {
      method: 'GET',
      signal: controller.signal,
      cache: 'no-store',
    });

    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as { logs?: string[] };
      return data.logs || [];
    }
  } catch {
    // Backend offline or error
  }
  return [];
}

/**
 * Executes a scrape by sending the request strictly to the Ghost Scraper Backend (Port 4000).
 * Browser and scraper execution NEVER runs on the frontend/Next.js side.
 */
export async function executeScrapeWithBackend(
  options: ScraperOptions,
  onProgress?: (count: number, currentItem?: string) => void
): Promise<{ results: BusinessListing[]; executedVia: 'backend_api' }> {
  const source = options.dataSource || 'google';

  onProgress?.(0, `Connecting to Ghost Scraper Dedicated Backend at ${BACKEND_URL}...`);
  const health = await checkBackendHealth();

  if (!health.online) {
    const errorMsg =
      `Dedicated Scraper Backend on ${BACKEND_URL} is currently offline. ` +
      `Please ensure the backend server is running in "scraper_backend" (e.g., "bun run index.ts"). ` +
      `Scraping is exclusively handled on the backend via Obscura headless browser.`;
    onProgress?.(0, `❌ ${errorMsg}`);
    throw new Error(errorMsg);
  }

  const obscuraStatus = health.obscura?.online ? 'Connected' : 'Waiting for connection';
  onProgress?.(
    0,
    `Connected to Ghost Scraper Backend. Obscura Engine: ${obscuraStatus}. Dispatching [${source.toUpperCase()}] scrape brief...`
  );

  try {
    const controller = new AbortController();
    if (options.signal) {
      options.signal.addEventListener('abort', () => controller.abort());
    }

    const response = await fetch(`${BACKEND_URL}/api/scrape`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        source,
        query: options.businessType,
        location: options.location,
        maxResults: options.maxResults || 20,
        radius: options.radius,
        filters: options.filters,
      }),
    });

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as { error?: string; suggestion?: string };
      const errDetails = errData.error || `Backend returned status ${response.status}`;
      const suggestion = errData.suggestion ? ` (${errData.suggestion})` : '';
      throw new Error(`${errDetails}${suggestion}`);
    }

    const data = (await response.json()) as { success: boolean; data?: any[]; count?: number };
    const rawResults = data.data || [];

    onProgress?.(rawResults.length, `Successfully received ${rawResults.length} leads from Obscura Backend.`);

    // Normalize into BusinessListing
    const normalizedResults: BusinessListing[] = rawResults.map((item: any) => ({
      name: item.name || 'Unnamed Business',
      rating: Number(item.rating) || 4.5,
      reviews: Number(item.reviews) || 10,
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
      mapsUrl: item.mapsUrl || item.yelpUrl || '',
      tags: item.tags || [`${source.toUpperCase()} Lead`, 'Obscura Scraped'],
      source: item.source || source,
      leadScore: item.leadScore || 85,
      isEmailVerified: Boolean(item.isEmailVerified),
      notes: item.notes || `Discovered on backend via Obscura headless browser (${source}).`,
    }));

    return { results: normalizedResults, executedVia: 'backend_api' };
  } catch (err: any) {
    onProgress?.(0, `Backend scrape execution failed: ${err.message}`);
    throw err;
  }
}

// -----------------------------------------------------------------------------
// LinkedIn In-App Integration Helpers (Connecting to Scraper Backend Port 4000)
// -----------------------------------------------------------------------------

export interface LinkedInStatus {
  connected: boolean;
  email?: string;
  name?: string;
  status: 'connected' | 'disconnected' | 'expired';
  connectedAt?: string;
  maskedCookie?: string;
}

export async function getLinkedInStatus(): Promise<LinkedInStatus> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/status`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    });
    if (res.ok) {
      return (await res.json()) as LinkedInStatus;
    }
  } catch {}
  return { connected: false, status: 'disconnected' };
}

export async function loginLinkedIn(credentials: { email: string; password: string }): Promise<{
  success: boolean;
  requires2FA?: boolean;
  challengeId?: string;
  challengeMessage?: string;
  cookie?: string;
  name?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to reach scraper backend.' };
  }
}

export async function launchInteractiveLinkedIn(): Promise<{
  success: boolean;
  cookie?: string;
  name?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/interactive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to launch desktop browser.' };
  }
}

export async function verifyLinkedIn2FA(data: { challengeId: string; pin: string }): Promise<{
  success: boolean;
  cookie?: string;
  name?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/verify-2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to verify PIN code.' };
  }
}

export async function saveLinkedInCookie(data: { cookie: string; email?: string }): Promise<{
  success: boolean;
  valid?: boolean;
  message?: string;
  name?: string;
  headline?: string;
  latencyMs?: number;
  error?: string;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/cookie`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save cookie.' };
  }
}

export async function testLinkedInConnection(cookie?: string): Promise<{
  success: boolean;
  valid: boolean;
  name?: string;
  headline?: string;
  latencyMs?: number;
  error?: string;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cookie }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, valid: false, error: err.message || 'Validation request failed.' };
  }
}

export async function disconnectLinkedIn(): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/integrations/linkedin/disconnect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return await res.json();
  } catch (err: any) {
    return { success: false };
  }
}
