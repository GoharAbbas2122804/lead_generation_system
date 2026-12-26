// lib/security/rate-limit.ts — Dual-mode rate limiter (Redis atomic INCR/PEXPIRE + in-memory fallback)
import { incrementRateWindow } from '@/lib/cache/redis';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = buckets.get(key);
  const timestamps = existing ? existing.filter((ts) => ts > windowStart) : [];

  if (timestamps.length >= limit) {
    buckets.set(key, timestamps);
    const resetAt = timestamps[0] + windowMs;
    return {
      allowed: false,
      remaining: 0,
      resetAt,
    };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  const resetAt = timestamps[0] + windowMs;
  return {
    allowed: true,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt,
  };
}

/**
 * Distributed rate limiter backed by Redis when connected; falls back seamlessly to in-memory window.
 */
export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const redisRes = await incrementRateWindow(key, windowMs);
  if (redisRes) {
    const allowed = redisRes.count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - redisRes.count),
      resetAt: Date.now() + redisRes.ttlMs,
    };
  }
  return checkRateLimit(key, limit, windowMs);
}

export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function resetRateLimitForTest(): void {
  buckets.clear();
}
