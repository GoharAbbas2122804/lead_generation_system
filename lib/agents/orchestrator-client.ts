// lib/agents/orchestrator-client.ts — Resilient HTTP bridge to Ghost agent-orchestrator (:4100)
import { CircuitBreaker, CircuitOpenError, type CircuitSnapshot } from '@/lib/resilience/circuit-breaker';
import { fetchWithTimeout } from '@/lib/resilience/fetch-with-timeout';

export type OrchestratorAgentName = 'prospector' | 'qualifier' | 'outreach' | 'triage';

export const ORCHESTRATOR_AGENTS: readonly OrchestratorAgentName[] = [
  'prospector',
  'qualifier',
  'outreach',
  'triage',
];

export const orchestratorCircuitBreaker = new CircuitBreaker({
  name: 'agent-orchestrator',
  failureThreshold: 3,
  cooldownMs: 30_000,
});

export class OrchestratorUnavailableError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'OrchestratorUnavailableError';
  }
}

export interface OrchestratorHealthResponse {
  online: boolean;
  url: string;
  status?: string;
  service?: string;
  agents?: string[];
  queue?: Record<string, unknown>;
  uptimeSeconds?: number;
  circuit: CircuitSnapshot;
}

export interface OrchestratorAgentParams {
  agent: OrchestratorAgentName;
  tenantId: string;
  userId?: string;
  remainingCredits?: number;
  outboundPaused?: boolean;
  payload: Record<string, unknown>;
  traceparent?: string;
  requestId?: string;
}

export interface OrchestratorHttpResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T;
  traceparent?: string;
}

function getBaseUrl(): string {
  return (process.env.AGENT_ORCHESTRATOR_URL || 'http://localhost:4100').replace(/\/+$/, '');
}

function buildHeaders(traceparent?: string, includeJsonContentType = true): Headers {
  const headers = new Headers();
  if (includeJsonContentType) {
    headers.set('Content-Type', 'application/json');
  }
  const token = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const trimmedTrace = traceparent?.trim();
  if (trimmedTrace) {
    headers.set('traceparent', trimmedTrace);
  }
  return headers;
}

async function requestOrchestrator<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number
): Promise<OrchestratorHttpResult<T>> {
  const url = `${getBaseUrl()}${path}`;
  let res: Response;
  try {
    res = await orchestratorCircuitBreaker.execute(() =>
      fetchWithTimeout(url, { ...init, cache: 'no-store' }, timeoutMs)
    );
  } catch (err) {
    if (err instanceof CircuitOpenError) {
      throw new OrchestratorUnavailableError(err.message, err);
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new OrchestratorUnavailableError(
      `Agent orchestrator at ${getBaseUrl()} is unreachable: ${detail}`,
      err
    );
  }

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = { error: `Agent orchestrator returned non-JSON response (${res.status})` };
  }

  return {
    ok: res.ok,
    status: res.status,
    data: data as T,
    traceparent: res.headers.get('traceparent') ?? undefined,
  };
}

export async function checkOrchestratorHealth(): Promise<OrchestratorHealthResponse> {
  const url = getBaseUrl();
  try {
    const res = await orchestratorCircuitBreaker.execute(() =>
      fetchWithTimeout(
        `${url}/health`,
        {
          method: 'GET',
          headers: buildHeaders(undefined, false),
          cache: 'no-store',
        },
        2_000
      )
    );

    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      return {
        online: true,
        url,
        status: typeof data.status === 'string' ? data.status : 'ok',
        service: typeof data.service === 'string' ? data.service : 'agent-orchestrator',
        agents: Array.isArray(data.agents) ? (data.agents as string[]) : undefined,
        queue: data.queue && typeof data.queue === 'object' ? (data.queue as Record<string, unknown>) : undefined,
        uptimeSeconds: typeof data.uptimeSeconds === 'number' ? data.uptimeSeconds : undefined,
        circuit: orchestratorCircuitBreaker.getSnapshot(),
      };
    }
  } catch {
    // Orchestrator offline, timeout, or circuit breaker open
  }

  return {
    online: false,
    url,
    circuit: orchestratorCircuitBreaker.getSnapshot(),
  };
}

export async function runOrchestratorAgent(
  params: OrchestratorAgentParams
): Promise<OrchestratorHttpResult> {
  return requestOrchestrator(
    `/agents/${encodeURIComponent(params.agent)}/run`,
    {
      method: 'POST',
      headers: buildHeaders(params.traceparent),
      body: JSON.stringify({
        tenantId: params.tenantId,
        userId: params.userId,
        requestId: params.requestId,
        traceparent: params.traceparent,
        remainingCredits: params.remainingCredits,
        outboundPaused: params.outboundPaused,
        payload: params.payload,
      }),
    },
    20_000
  );
}

export async function enqueueOrchestratorAgent(
  params: OrchestratorAgentParams
): Promise<OrchestratorHttpResult<{ jobId: string; status: string }>> {
  return requestOrchestrator<{ jobId: string; status: string }>(
    `/agents/${encodeURIComponent(params.agent)}/enqueue`,
    {
      method: 'POST',
      headers: buildHeaders(params.traceparent),
      body: JSON.stringify({
        tenantId: params.tenantId,
        userId: params.userId,
        requestId: params.requestId,
        traceparent: params.traceparent,
        remainingCredits: params.remainingCredits,
        outboundPaused: params.outboundPaused,
        payload: params.payload,
      }),
    },
    5_000
  );
}

export async function getOrchestratorJob(
  jobId: string,
  traceparent?: string
): Promise<OrchestratorHttpResult> {
  return requestOrchestrator(
    `/jobs/${encodeURIComponent(jobId)}`,
    {
      method: 'GET',
      headers: buildHeaders(traceparent, false),
    },
    5_000
  );
}
