// app/api/infrastructure/heartbeat/route.ts — Ingestion Endpoint for ghost-sentry Telemetry
import { NextRequest, NextResponse } from 'next/server';
import { infrastructureStore } from '@/lib/infrastructure-store';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const configuredSecret = process.env.GHOST_SENTRY_SECRET;
    const isProduction = process.env.NODE_ENV === 'production';

    if (configuredSecret || isProduction) {
      if (!configuredSecret) {
        return NextResponse.json(
          { error: 'Server misconfiguration: GHOST_SENTRY_SECRET is not set' },
          { status: 500 }
        );
      }
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return NextResponse.json({ error: 'Unauthorized sentry token' }, { status: 401 });
      }
      const token = authHeader.slice('Bearer '.length).trim();
      if (token !== configuredSecret) {
        return NextResponse.json({ error: 'Unauthorized sentry token' }, { status: 401 });
      }
    } else if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token !== 'ghost-secret-2026') {
        return NextResponse.json({ error: 'Unauthorized sentry token' }, { status: 401 });
      }
    }

    const payload = await req.json();

    // Support single event or batch of events
    const events = Array.isArray(payload) ? payload : [payload];
    const results = [];

    for (const event of events) {
      const eventType = event.type || event.event;

      switch (eventType) {
        case 'node_heartbeat':
        case 'heartbeat': {
          const node = infrastructureStore.recordNodeHeartbeat({
            nodeId: event.node_id || event.nodeId || 'unknown-node',
            hostname: event.hostname,
            ipAddress: event.ip_address || event.ipAddress,
            cpuUsagePct: Number(event.cpu_usage_pct ?? event.cpuUsagePct ?? 0),
            memoryUsedMb: Number(event.memory_used_mb ?? event.memoryUsedMb ?? 0),
            totalMemoryMb: Number(event.total_memory_mb ?? event.totalMemoryMb ?? 1024),
            processCount: event.process_count || event.processCount,
            uptimeSeconds: event.uptime_seconds || event.uptimeSeconds,
            agentVersion: event.agent_version || event.agentVersion || 'ghost-sentry v0.1.0',
          });
          results.push({ type: 'heartbeat_recorded', nodeId: node.nodeId });
          break;
        }

        case 'job_start':
        case 'job_started': {
          const job = infrastructureStore.recordJobStart({
            jobId: event.job_id || event.jobId,
            name: event.name || event.job_id || event.jobId,
            command: event.command,
            nodeId: event.node_id || event.nodeId,
          });
          results.push({ type: 'job_started', jobId: job.jobId });
          break;
        }

        case 'job_finish':
        case 'job_completed':
        case 'job_status': {
          const job = infrastructureStore.recordJobFinish({
            jobId: event.job_id || event.jobId,
            nodeId: event.node_id || event.nodeId,
            status: event.status === 'failed' ? 'failed' : 'success',
            durationMs: Number(event.duration_ms ?? event.durationMs ?? 0),
            exitCode: Number(event.exit_code ?? event.exitCode ?? 0),
            errorSummary: event.error_summary || event.errorSummary || event.error_message || event.errorMessage,
          });
          results.push({ type: 'job_finished', jobId: job.jobId, status: job.lastStatus });
          break;
        }

        case 'log_event':
        case 'log_error': {
          const log = infrastructureStore.recordLog({
            nodeId: event.node_id || event.nodeId || 'unknown-node',
            level: event.level || 'ERROR',
            jobId: event.job_id || event.jobId,
            message: event.message || event.log_line || 'Unknown error occurred',
            matchedPattern: event.matched_pattern || event.matchedPattern,
          });
          results.push({ type: 'log_recorded', logId: log.id });
          break;
        }

        default:
          results.push({ type: 'ignored', reason: `Unknown event type: ${eventType}` });
      }
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
      serverTime: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid heartbeat payload';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
