import { NextResponse } from 'next/server';
import { getScrapeJobs } from '@/lib/store';

export async function GET() {
  try {
    const jobs = await getScrapeJobs();
    return NextResponse.json({ jobs });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch jobs.' }, { status: 500 });
  }
}
