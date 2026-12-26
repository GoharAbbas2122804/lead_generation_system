// lib/resilience/idempotency.ts — Redis/memory-backed Idempotency-Key guard for mutating endpoints
import { cacheGet, cacheSet } from '@/lib/cache/redis';

export interface StoredIdempotencyResult<T> {
  status: number;
  body: T;
  createdAt: string;
}

const DEFAULT_TTL_SECONDS = 24 * 60 * 60; // 24 hours

export function readIdempotencyKey(headers: Headers): string | null {
  const raw = headers.get('idempotency-key') || headers.get('x-idempotency-key');
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 128) return null;
  return cleaned;
}

export async function getIdempotentResponse<T>(
  scope: string,
  key: string
): Promise<StoredIdempotencyResult<T> | null> {
  return cacheGet<StoredIdempotencyResult<T>>(`idem:${scope}:${key}`);
}

export async function saveIdempotentResponse<T>(
  scope: string,
  key: string,
  status: number,
  body: T,
  ttlSeconds = DEFAULT_TTL_SECONDS
): Promise<void> {
  await cacheSet<StoredIdempotencyResult<T>>(
    `idem:${scope}:${key}`,
    {
      status,
      body,
      createdAt: new Date().toISOString(),
    },
    ttlSeconds
  );
}
