// app/api/agents/orchestrate/route.ts — Authenticated bridge to Ghost agent-orchestrator (:4100)
import { NextRequest, NextResponse } from 'next/server';
import {
  ORCHESTRATOR_AGENTS,
  OrchestratorUnavailableError,
  checkOrchestratorHealth,
  enqueueOrchestratorAgent,
  runOrchestratorAgent,
  type OrchestratorAgentName,
} from '@/lib/agents/orchestrator-client';
import { getAuthUser } from '@/lib/auth/jwt';
import { recordApiLatency } from '@/lib/observability/metrics';
import { extractOrCreateTrace } from '@/lib/observability/tracing';
import { isOutboundPaused } from '@/lib/security/kill-switch';
import { getTenantUsageSummary } from '@/lib/security/usage-budget';

export const dynamic = 'force-dynamic';

const ROUTE_LABEL = '/api/agents/orchestrate';
const VALID_AGENTS = new Set<string>(ORCHESTRATOR_AGENTS);

function jsonWithTrace(
  body: unknown,
  status: number,
  traceparent: string,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      traceparent,
      ...extraHeaders,
    },
  });
}

export async function GET(req: NextRequest) {
  const startedAt = performance.now();
  const trace = extractOrCreateTrace(req.headers);
  let status = 200;

  try {
    const user = await getAuthUser(req);
    if (!user) {
      status = 401;
      return jsonWithTrace({ error: 'Unauthorized' }, status, trace.traceparent);
    }

    const health = await checkOrchestratorHealth();
    return jsonWithTrace(health, status, trace.traceparent, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  } finally {
    recordApiLatency(ROUTE_LABEL, performance.now() - startedAt, status >= 500);
  }
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  const trace = extractOrCreateTrace(req.headers);
  let status = 500;

  try {
    const user = await getAuthUser(req);
    if (!user) {
      status = 401;
      return jsonWithTrace({ error: 'Unauthorized' }, status, trace.traceparent);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      status = 400;
      return jsonWithTrace({ error: 'Invalid JSON request body' }, status, trace.traceparent);
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      status = 400;
      return jsonWithTrace({ error: 'Request body must be a JSON object' }, status, trace.traceparent);
    }

    const raw = body as Record<string, unknown>;
    const agent = typeof raw.agent === 'string' ? raw.agent.trim() : '';
    if (!VALID_AGENTS.has(agent)) {
      status = 400;
      return jsonWithTrace(
        { error: `Invalid agent. Expected one of: ${ORCHESTRATOR_AGENTS.join(', ')}` },
        status,
        trace.traceparent
      );
    }

    const mode = raw.mode === undefined ? 'sync' : raw.mode;
    if (mode !== 'sync' && mode !== 'async') {
      status = 400;
      return jsonWithTrace(
        { error: 'Invalid mode. Expected "sync" or "async".' },
        status,
        trace.traceparent
      );
    }

    if (
      raw.payload !== undefined &&
      (!raw.payload || typeof raw.payload !== 'object' || Array.isArray(raw.payload))
    ) {
      status = 400;
      return jsonWithTrace({ error: 'payload must be a JSON object' }, status, trace.traceparent);
    }

    const payload = (raw.payload as Record<string, unknown> | undefined) ?? {};
    const tenantId = user.sub;

    // Enforce real server-side budget and kill switch before forwarding
    const [usage, killState] = await Promise.all([
      getTenantUsageSummary(tenantId),
      Promise.resolve(isOutboundPaused(tenantId)),
    ]);

    if (killState.paused && agent === 'outreach') {
      status = 423;
      return jsonWithTrace(
        {
          error: killState.reason || `Outbound paused (${killState.scope ?? 'tenant'} kill switch)`,
          scope: killState.scope,
          traceId: trace.traceId,
        },
        status,
        trace.traceparent
      );
    }

    if (usage.remaining <= 0) {
      status = 402;
      return jsonWithTrace(
        {
          error: `Tenant credit budget exhausted (${usage.used}/${usage.limit} used).`,
          remaining: usage.remaining,
          limit: usage.limit,
          traceId: trace.traceId,
        },
        status,
        trace.traceparent
      );
    }

    const params = {
      agent: agent as OrchestratorAgentName,
      tenantId,
      userId: user.sub,
      remainingCredits: usage.remaining,
      outboundPaused: killState.paused,
      payload,
      traceparent: trace.traceparent,
    };

    const result =
      mode === 'async'
        ? await enqueueOrchestratorAgent(params)
        : await runOrchestratorAgent(params);

    status = result.status;
    return jsonWithTrace(
      result.data,
      status,
      result.traceparent || trace.traceparent
    );
  } catch (err) {
    if (err instanceof OrchestratorUnavailableError) {
      status = 503;
      return jsonWithTrace(
        {
          error: err.message,
          traceId: trace.traceId,
        },
        status,
        trace.traceparent
      );
    }
    status = 500;
    const message = err instanceof Error ? err.message : 'Orchestration request failed';
    return jsonWithTrace({ error: message, traceId: trace.traceId }, status, trace.traceparent);
  } finally {
    recordApiLatency(ROUTE_LABEL, performance.now() - startedAt, status >= 500);
  }
}
