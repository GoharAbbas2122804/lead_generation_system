// lib/backend-client.ts — Bridge between Next.js Frontend and Ghost Scraper Dedicated Backend (Port 4000)

import type { BusinessListing, DataSourceType, ScraperOptions } from './scraper/types';
import { scraperCircuitBreaker } from './resilience/circuit-breaker';
import { fetchWithTimeout } from './resilience/fetch-with-timeout';

export type BackendSourceType = DataSourceType | 'tripadvisor' | 'linkedin_jobs';

export const SUPPORTED_BACKEND_SOURCES: readonly BackendSourceType[] = [
  'google',
  'yelp',
  'yellowpages',
  'tripadvisor',
  'clutch',
  'g2',
  'crunchbase',
  'linkedin',
  'apollo',
  'indeed',
  'zillow',
  'linkedin_jobs',
];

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
    const res = await scraperCircuitBreaker.execute(() =>
      fetchWithTimeout(
        `${BACKEND_URL}/api/health`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
        },
        2000
      )
    );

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
    // Backend offline or circuit breaker open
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
    const res = await scraperCircuitBreaker.execute(() =>
      fetchWithTimeout(
        `${BACKEND_URL}/api/logs`,
        {
          method: 'GET',
          cache: 'no-store',
        },
        2000
      )
    );

    if (res.ok) {
      const data = (await res.json()) as { logs?: string[] };
      return data.logs || [];
    }
  } catch {
    // Backend offline, timeout, or circuit breaker open
  }
  return [];
}

export interface BackendScraperOptions extends Omit<ScraperOptions, 'dataSource'> {
  dataSource?: BackendSourceType;
}

function normalizeBackendListing(item: any, source: string, location?: string): BusinessListing {
  const parsedRating = Number(item.rating);
  const parsedReviews = Number(item.reviews);
  const parsedScore = Number(item.leadScore);
  const emails = Array.isArray(item.emails)
    ? item.emails.filter((e: unknown): e is string => typeof e === 'string' && e.trim().length > 0)
    : typeof item.email === 'string' && item.email.trim().length > 0
      ? [item.email.trim()]
      : [];

  return {
    name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'Unnamed Business',
    rating: Number.isFinite(parsedRating) ? parsedRating : 0,
    reviews: Number.isFinite(parsedReviews) ? parsedReviews : 0,
    category: item.category || `${source.toUpperCase()} Opportunity`,
    summary: item.summary || item.notes || '',
    address: item.address || location || '',
    city: item.city || location?.split(',')[0]?.trim() || '',
    state: item.state || '',
    country: typeof item.country === 'string' ? item.country : '',
    phone: item.phone || '',
    website: item.website || '',
    emails,
    mapsUrl: item.mapsUrl || item.yelpUrl || item.url || '',
    tags: Array.isArray(item.tags) ? item.tags : [`${source.toUpperCase()} Lead`, 'Obscura Scraped'],
    source: item.source || source,
    leadScore: Number.isFinite(parsedScore) ? parsedScore : undefined,
    isEmailVerified: Boolean(item.isEmailVerified),
    notes: item.notes || `Discovered on backend via Obscura headless browser (${source}).`,
    ...(item.email ? { email: item.email } : {}),
  } as BusinessListing;
}

export async function cancelBackendJob(backendJobId: string): Promise<boolean> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/jobs/cancel/${encodeURIComponent(backendJobId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Scrape aborted.', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Scrape aborted.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Executes a scrape by sending the request strictly to the Ghost Scraper Backend (Port 4000).
 * Prefers the async distributed queue (/api/jobs/start, /api/jobs/:id, /api/jobs/cancel/:id)
 * for real progress and cancellation; falls back to synchronous /api/scrape only if the queue
 * endpoint is unavailable (404/405/501).
 */
export async function executeScrapeWithBackend(
  options: BackendScraperOptions,
  onProgress?: (count: number, currentItem?: string) => void
): Promise<{ results: BusinessListing[]; executedVia: 'backend_queue' | 'backend_api' }> {
  const source = options.dataSource || 'google';

  onProgress?.(0, `Connecting to Ghost Scraper Dedicated Backend at ${BACKEND_URL}...`);
  const health = await checkBackendHealth();

  if (!health.online) {
    const errorMsg =
      `Dedicated Scraper Backend on ${BACKEND_URL} is currently offline. ` +
      `Please ensure the backend server is running in "scraper_backend" (e.g., "bun run index.ts"). ` +
      `Scraping is exclusively handled on the backend via Obscura headless browser.`;
    onProgress?.(0, `ERROR: ${errorMsg}`);
    throw new Error(errorMsg);
  }

  const obscuraStatus = health.obscura?.online ? 'Connected' : 'Waiting for connection';
  onProgress?.(
    0,
    `Connected to Ghost Scraper Backend. Obscura Engine: ${obscuraStatus}. Dispatching [${source.toUpperCase()}] scrape brief...`
  );

  const payload = {
    source,
    query: options.businessType,
    location: options.location,
    maxResults: options.maxResults || 20,
    radius: options.radius,
    targetLat: options.targetLat,
    targetLng: options.targetLng,
    filters: options.filters,
  };

  let backendJobId: string | null = null;
  let useLegacySyncEndpoint = false;

  try {
    const startRes = await fetch(`${BACKEND_URL}/api/jobs/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: options.signal,
      body: JSON.stringify(payload),
    });

    if (startRes.status === 404 || startRes.status === 405 || startRes.status === 501) {
      useLegacySyncEndpoint = true;
    } else if (!startRes.ok) {
      const errData = (await startRes.json().catch(() => ({}))) as { error?: string; suggestion?: string };
      const errDetails = errData.error || `Backend returned status ${startRes.status}`;
      const suggestion = errData.suggestion ? ` (${errData.suggestion})` : '';
      throw new Error(`${errDetails}${suggestion}`);
    } else {
      const startData = (await startRes.json()) as { success?: boolean; jobId?: string; job?: { id?: string } };
      backendJobId = startData.jobId || startData.job?.id || null;
      if (!backendJobId) {
        useLegacySyncEndpoint = true;
      }
    }
  } catch (err: any) {
    if (options.signal?.aborted || err?.name === 'AbortError') {
      throw err;
    }
    throw err;
  }

  if (backendJobId && !useLegacySyncEndpoint) {
    const onAbort = () => {
      void cancelBackendJob(backendJobId!);
    };
    options.signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const maxPollDurationMs = 4 * 60 * 1000;
      const startedAt = Date.now();
      let lastMessage = '';

      while (Date.now() - startedAt < maxPollDurationMs) {
        if (options.signal?.aborted) {
          await cancelBackendJob(backendJobId);
          throw new DOMException('Scrape aborted.', 'AbortError');
        }

        const pollRes = await fetch(`${BACKEND_URL}/api/jobs/${encodeURIComponent(backendJobId)}`, {
          method: 'GET',
          signal: options.signal,
          cache: 'no-store',
        });

        if (!pollRes.ok) {
          throw new Error(`Backend job status check failed with status ${pollRes.status}`);
        }

        const pollData = (await pollRes.json()) as {
          job?: {
            status?: string;
            resultsCount?: number;
            progressMessage?: string;
            results?: any[];
            error?: string;
          };
        };

        const job = pollData.job;
        if (!job) {
          throw new Error('Backend returned empty job status payload.');
        }

        const count = Number(job.resultsCount) || 0;
        const message = job.progressMessage || '';
        if (message && message !== lastMessage) {
          lastMessage = message;
          onProgress?.(count, message);
        }

        if (job.status === 'completed') {
          const rawResults = Array.isArray(job.results) ? job.results : [];
          onProgress?.(rawResults.length, `Successfully received ${rawResults.length} leads from Obscura Backend.`);
          return {
            results: rawResults.map((item) => normalizeBackendListing(item, source, options.location)),
            executedVia: 'backend_queue',
          };
        }

        if (job.status === 'cancelled') {
          throw new DOMException(job.progressMessage || 'Job cancelled by user.', 'AbortError');
        }

        if (job.status === 'failed') {
          throw new Error(job.error || job.progressMessage || 'Backend queue job failed.');
        }

        await sleepWithAbort(1500, options.signal);
      }

      await cancelBackendJob(backendJobId);
      throw new Error('Backend queue job timed out waiting for completion.');
    } catch (err: any) {
      if (!options.signal?.aborted && err?.name !== 'AbortError') {
        onProgress?.(0, `Backend scrape execution failed: ${err.message}`);
      }
      throw err;
    } finally {
      options.signal?.removeEventListener('abort', onAbort);
    }
  }

  try {
    const controller = new AbortController();
    const forwardAbort = () => controller.abort();
    if (options.signal) {
      options.signal.addEventListener('abort', forwardAbort, { once: true });
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/scrape`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as { error?: string; suggestion?: string };
        const errDetails = errData.error || `Backend returned status ${response.status}`;
        const suggestion = errData.suggestion ? ` (${errData.suggestion})` : '';
        throw new Error(`${errDetails}${suggestion}`);
      }

      const data = (await response.json()) as { success: boolean; data?: any[]; count?: number };
      const rawResults = Array.isArray(data.data) ? data.data : [];

      onProgress?.(rawResults.length, `Successfully received ${rawResults.length} leads from Obscura Backend.`);

      return {
        results: rawResults.map((item) => normalizeBackendListing(item, source, options.location)),
        executedVia: 'backend_api',
      };
    } finally {
      if (options.signal) {
        options.signal.removeEventListener('abort', forwardAbort);
      }
    }
  } catch (err: any) {
    if (!options.signal?.aborted && err?.name !== 'AbortError') {
      onProgress?.(0, `Backend scrape execution failed: ${err.message}`);
    }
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
