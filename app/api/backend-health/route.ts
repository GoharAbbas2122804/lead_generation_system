// app/api/backend-health/route.ts — Live status check of Ghost Scraper Backend

import { NextResponse } from 'next/server';
import { checkBackendHealth } from '@/lib/backend-client';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const health = await checkBackendHealth();
    return NextResponse.json(health);
  } catch (error: any) {
    return NextResponse.json({
      online: false,
      url: process.env.SCRAPER_BACKEND_URL || 'http://localhost:4000',
      mode: 'internal_engine',
      error: error.message,
    });
  }
}
