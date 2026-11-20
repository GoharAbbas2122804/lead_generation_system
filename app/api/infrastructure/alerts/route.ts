// app/api/infrastructure/alerts/route.ts — Resolve and manage deadman alerts
import { NextRequest, NextResponse } from 'next/server';
import { infrastructureStore } from '@/lib/infrastructure-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { alertId, action } = body;

    if (!alertId) {
      return NextResponse.json({ error: 'Missing alertId parameter' }, { status: 400 });
    }

    if (action === 'resolve' || !action) {
      const resolved = infrastructureStore.resolveAlert(alertId);
      if (!resolved) {
        return NextResponse.json({ error: 'Alert not found or already resolved' }, { status: 404 });
      }
      return NextResponse.json({ success: true, alertId, resolved: true });
    }

    return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to process alert action';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
