// lib/cache/redis.ts — Dual-tier Redis + bounded in-memory TTL cache with singleflight coalescing
// Connects lazily to REDIS_URL when configured; gracefully falls back to bounded memory cache offline.

import Redis from 'ioredis';

const MAX_MEMORY_ENTRIES = 500;
const DEFAULT_TTL_SECONDS = 60;

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

export interface CacheHealth {
  mode: 'redis' | 'memory';
  configured: boolean;
  connected: boolean;
  hits: number;
  misses: number;
  coalesced: number;
  memoryEntries: number;
  lastError: string | null;
}

export interface CacheLookupResult<T> {
  value: T;
  status: 'HIT' | 'MISS' | 'COALESCED';
}

const memoryStore = new Map<string, MemoryEntry>();
const inFlight = new Map<string, Promise<unknown>>();
const stats = {
  hits: 0,
  misses: 0,
  coalesced: 0,
  lastError: null as string | null,
};

let redisClient: Redis | null = null;
let redisReady = false;
let redisAttempted = false;

function getRedisUrl(): string | null {
  const url = process.env.REDIS_URL?.trim();
  return url && url.length > 0 ? url : null;
}

function getClient(): Redis | null {
  const url = getRedisUrl();
  if (!url) return null;

  if (!redisAttempted) {
    redisAttempted = true;
    try {
      const client = new Redis(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 2000,
        retryStrategy: (times) => (times > 3 ? null : Math.min(times * 500, 2000)),
      });

      client.on('ready', () => {
        redisReady = true;
        stats.lastError = null;
      });
      client.on('end', () => {
        redisReady = false;
      });
      client.on('error', (err) => {
        redisReady = false;
        stats.lastError = err?.message || 'Redis connection error';
      });

      client.connect().catch((err) => {
        redisReady = false;
        stats.lastError = err?.message || 'Redis connect failed';
      });

      redisClient = client;
    } catch (err) {
      stats.lastError = err instanceof Error ? err.message : 'Redis init failed';
      redisClient = null;
    }
  }

  return redisClient;
}

function evictExpiredAndOverflow(): void {
  const now = Date.now();
  for (const [k, entry] of memoryStore) {
    if (entry.expiresAt <= now) {
      memoryStore.delete(k);
    }
  }
  while (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey === undefined) break;
    memoryStore.delete(oldestKey);
  }
}

function memoryGet(key: string): string | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(key);
    return null;
  }
  // Refresh insertion order for simple LRU behavior
  memoryStore.delete(key);
  memoryStore.set(key, entry);
  return entry.value;
}

function memorySet(key: string, value: string, ttlSeconds: number): void {
  evictExpiredAndOverflow();
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + safeTtl * 1000,
  });
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getClient();
  if (client && redisReady) {
    try {
      const raw = await client.get(key);
      if (raw !== null) {
        stats.hits += 1;
        return JSON.parse(raw) as T;
      }
      return null;
    } catch (err) {
      stats.lastError = err instanceof Error ? err.message : 'Redis GET error';
    }
  }

  const rawMem = memoryGet(key);
  if (rawMem !== null) {
    stats.hits += 1;
    return JSON.parse(rawMem) as T;
  }
  return null;
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): Promise<void> {
  const serialized = JSON.stringify(value);
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));

  const client = getClient();
  if (client && redisReady) {
    try {
      await client.set(key, serialized, 'EX', safeTtl);
    } catch (err) {
      stats.lastError = err instanceof Error ? err.message : 'Redis SET error';
    }
  }

  memorySet(key, serialized, safeTtl);
}

export async function cacheDel(...keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  for (const key of keys) {
    memoryStore.delete(key);
  }

  const client = getClient();
  if (client && redisReady) {
    try {
      await client.del(...keys);
    } catch (err) {
      stats.lastError = err instanceof Error ? err.message : 'Redis DEL error';
    }
  }
}

export async function cacheDelPrefix(prefix: string): Promise<number> {
  let deleted = 0;
  for (const key of Array.from(memoryStore.keys())) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
      deleted += 1;
    }
  }

  const client = getClient();
  if (client && redisReady) {
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await client.del(...keys);
          deleted += keys.length;
        }
      } while (cursor !== '0');
    } catch (err) {
      stats.lastError = err instanceof Error ? err.message : 'Redis SCAN/DEL error';
    }
  }

  return deleted;
}

/**
 * Fetch through cache with singleflight request coalescing to prevent cache stampedes.
 */
export async function cacheWrap<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<CacheLookupResult<T>> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) {
    return { value: cached, status: 'HIT' };
  }

  const existingFlight = inFlight.get(key) as Promise<T> | undefined;
  if (existingFlight) {
    stats.coalesced += 1;
    const value = await existingFlight;
    return { value, status: 'COALESCED' };
  }

  stats.misses += 1;
  const promise = (async () => {
    try {
      const fresh = await fetcher();
      await cacheSet(key, fresh, ttlSeconds);
      return fresh;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  const value = await promise;
  return { value, status: 'MISS' };
}

/**
 * Atomic Redis fixed-window counter for distributed rate limiting.
 * Returns null if Redis is unavailable so caller falls back to in-memory limiter.
 */
export async function incrementRateWindow(
  key: string,
  windowMs: number
): Promise<{ count: number; ttlMs: number } | null> {
  const client = getClient();
  if (!client || !redisReady) return null;

  try {
    const namespaced = `rl:${key}`;
    const count = await client.incr(namespaced);
    if (count === 1) {
      await client.pexpire(namespaced, windowMs);
      return { count, ttlMs: windowMs };
    }
    const ttlMs = await client.pttl(namespaced);
    return { count, ttlMs: ttlMs > 0 ? ttlMs : windowMs };
  } catch (err) {
    stats.lastError = err instanceof Error ? err.message : 'Redis INCR error';
    return null;
  }
}

export function getCacheHealth(): CacheHealth {
  const configured = Boolean(getRedisUrl());
  if (configured && !redisAttempted) {
    getClient();
  }
  return {
    mode: redisReady ? 'redis' : 'memory',
    configured,
    connected: redisReady,
    hits: stats.hits,
    misses: stats.misses,
    coalesced: stats.coalesced,
    memoryEntries: memoryStore.size,
    lastError: stats.lastError,
  };
}

export function resetCacheForTest(): void {
  memoryStore.clear();
  inFlight.clear();
  stats.hits = 0;
  stats.misses = 0;
  stats.coalesced = 0;
  stats.lastError = null;
}
