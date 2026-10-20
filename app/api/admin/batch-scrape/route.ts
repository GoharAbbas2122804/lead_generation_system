import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { createScrapeJob, updateScrapeJobProgress, addScrapedLeads } from '@/lib/store';
import { executeScrapeWithBackend } from '@/lib/backend-client';
import type { DataSourceType } from '@/lib/scraper/types';

export interface BatchScrapeTaskInput {
  businessType: string;
  location: string;
  dataSource?: DataSourceType | 'all';
  maxResults?: number;
  radius?: string;
  filters?: {
    minRating?: number;
    hasWebsite?: boolean;
    hasPhone?: boolean;
    hasEmail?: boolean;
  };
}

export async function POST(req: Request) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Administrator credentials required to dispatch batch scraping tasks.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const tasks: BatchScrapeTaskInput[] = body.tasks;

    if (!Array.isArray(tasks) || tasks.length === 0) {
      return NextResponse.json(
        { error: 'Invalid request: "tasks" array is required and must not be empty.' },
        { status: 400 }
      );
    }

    const taskSummaries: Array<{
      businessType: string;
      location: string;
      dataSource: string;
      status: 'completed' | 'failed';
      leadsFound: number;
      jobId?: string;
      error?: string;
    }> = [];

    let totalLeadsAccumulated = 0;

    // Process tasks sequentially or in parallel chunks to avoid overwhelming the proxy pool
    for (const task of tasks) {
      const {
        businessType,
        location,
        dataSource = 'google',
        maxResults = 15,
        radius = '10km',
        filters = {},
      } = task;

      if (!businessType || !location) {
        taskSummaries.push({
          businessType: businessType || 'N/A',
          location: location || 'N/A',
          dataSource,
          status: 'failed',
          leadsFound: 0,
          error: 'Both businessType and location are mandatory.',
        });
        continue;
      }

      // Initialize DB scrape job record
      const job = await createScrapeJob({
        query: businessType,
        location,
        radius,
        businessType,
        filters: {
          minRating: filters.minRating || 0,
          hasWebsite: filters.hasWebsite ?? false,
          hasPhone: filters.hasPhone ?? false,
          hasEmail: filters.hasEmail ?? false,
        },
        progressMessage: `Admin batch scrape initialized via Obscura [${dataSource.toUpperCase()}]...`,
      });

      try {
        await updateScrapeJobProgress(job.id, {
          status: 'running',
          startedAt: new Date().toISOString(),
          progressMessage: `Obscura headless browser dispatching target [${businessType} in ${location}]...`,
        });

        const sourcesToScrape: DataSourceType[] =
          dataSource === 'all'
            ? ['google', 'yelp']
            : [dataSource as DataSourceType];

        let allTaskLeads: any[] = [];

        for (const src of sourcesToScrape) {
          const scrapeResult = await executeScrapeWithBackend(
            {
              businessType,
              location,
              radius,
              dataSource: src,
              maxResults: Math.ceil(maxResults / sourcesToScrape.length),
              filters: {
                minRating: filters.minRating || 0,
                hasWebsite: filters.hasWebsite ?? false,
                hasPhone: filters.hasPhone ?? false,
                hasEmail: filters.hasEmail ?? false,
              },
            },
            (count, msg) => {
              updateScrapeJobProgress(job.id, { progressMessage: msg });
            }
          );

          if (scrapeResult.results && scrapeResult.results.length > 0) {
            const saved = await addScrapedLeads(job.id, scrapeResult.results, src);
            allTaskLeads.push(...saved);
          }
        }

        await updateScrapeJobProgress(job.id, {
          status: 'completed',
          resultsCount: allTaskLeads.length,
          completedAt: new Date().toISOString(),
          progressMessage: `Batch task successfully captured ${allTaskLeads.length} leads and stored to DB.`,
        });

        totalLeadsAccumulated += allTaskLeads.length;

        taskSummaries.push({
          businessType,
          location,
          dataSource,
          status: 'completed',
          leadsFound: allTaskLeads.length,
          jobId: job.id,
        });
      } catch (scrapeErr: any) {
        console.error(`[Batch Scrape Task Failure for ${businessType} in ${location}]:`, scrapeErr);
        await updateScrapeJobProgress(job.id, {
          status: 'failed',
          progressMessage: `Scraping error: ${scrapeErr?.message || 'Execution error'}`,
          completedAt: new Date().toISOString(),
        });

        taskSummaries.push({
          businessType,
          location,
          dataSource,
          status: 'failed',
          leadsFound: 0,
          jobId: job.id,
          error: scrapeErr?.message || 'Scraper execution failure.',
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Batch run finished: Processed ${tasks.length} tasks and stored ${totalLeadsAccumulated} verified leads into the database.`,
      totalTasks: tasks.length,
      totalLeadsStored: totalLeadsAccumulated,
      tasks: taskSummaries,
    });
  } catch (error: any) {
    console.error('[API Admin Batch Scrape Fatal Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Fatal error processing batch scrape tasks.' },
      { status: 500 }
    );
  }
}
