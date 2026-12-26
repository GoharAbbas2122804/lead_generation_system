// lib/observability/tracing.ts — OpenTelemetry W3C Trace Context (traceparent) + span logger
import crypto from 'node:crypto';
import { logger } from './logger';

export interface TraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  traceparent: string;
}

const TRACEPARENT_REGEX = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/;

function randomHex(bytes: number): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function extractOrCreateTrace(headers: Headers): TraceContext {
  const incoming = headers.get('traceparent')?.trim().toLowerCase();
  const match = incoming ? TRACEPARENT_REGEX.exec(incoming) : null;

  const traceId = match ? match[1] : randomHex(16);
  const parentSpanId = match ? match[2] : undefined;
  const spanId = randomHex(8);

  return {
    traceId,
    spanId,
    parentSpanId,
    traceparent: `00-${traceId}-${spanId}-01`,
  };
}

export async function withSpan<T>(
  name: string,
  trace: TraceContext,
  fn: () => Promise<T>
): Promise<T> {
  const startedAt = performance.now();
  try {
    const result = await fn();
    logger.debug('span.ok', {
      span: name,
      traceId: trace.traceId,
      spanId: trace.spanId,
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
    });
    return result;
  } catch (err) {
    logger.error('span.error', {
      span: name,
      traceId: trace.traceId,
      spanId: trace.spanId,
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
