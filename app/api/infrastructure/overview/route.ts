// app/api/infrastructure/overview/route.ts — Fleet Overview & Real-Time Telemetry
import { NextResponse } from 'next/server';
import { infrastructureStore } from '@/lib/infrastructure-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const overview = infrastructureStore.getOverview();
    return NextResponse.json({
      success: true,
      data: overview,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve infrastructure overview';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
