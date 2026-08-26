import { NextResponse } from 'next/server';
import { cancelScrapeJob, getScrapeJobs } from '@/lib/store';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const jobId = new URL(req.url).searchParams.get('jobId');
    const jobs = await getScrapeJobs();
    if (jobId) {
      const job = jobs.find((item) => item.id === jobId) || null;
      return NextResponse.json({ job, logs: job?.logs || (job?.progressMessage ? [job.progressMessage] : []) });
    }
    return NextResponse.json({ jobs });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch jobs.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json() as { jobId?: unknown };
    const jobId = typeof body.jobId === 'string' ? body.jobId : '';
    if (!jobId) return NextResponse.json({ error: 'Job ID is required.' }, { status: 400 });
    const cancelled = await cancelScrapeJob(jobId);
    if (!cancelled) return NextResponse.json({ error: 'Scrape job not found.' }, { status: 404 });
    return NextResponse.json({ success: true, status: 'cancelled' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to cancel job.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
