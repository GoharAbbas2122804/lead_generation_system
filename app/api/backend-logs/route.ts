// app/api/backend-logs/route.ts — Live proxy to Ghost Scraper Backend Terminal Logs

import { NextResponse } from 'next/server';
import { fetchBackendLogs } from '@/lib/backend-client';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const logs = await fetchBackendLogs();
    return NextResponse.json({ logs });
  } catch (error: any) {
    return NextResponse.json({ logs: [], error: error.message });
  }
}
