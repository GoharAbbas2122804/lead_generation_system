import { NextResponse } from 'next/server';
import { createScrapeJob, updateScrapeJobProgress, addScrapedLeads } from '@/lib/store';
import { GoogleMapsScraper } from '@/lib/scraper/google-maps-scraper';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { location, businessType, radius = '5km', maxResults = 25, filters = {} } = body;

    if (!location || !businessType) {
      return NextResponse.json({ error: 'Location and Business Type are required.' }, { status: 400 });
    }

    const query = `${businessType} in ${location}`;
    const job = await createScrapeJob({
      query,
      location,
      radius,
      businessType,
      filters,
    });

    // Run scraper asynchronously
    (async () => {
      try {
        const scraper = new GoogleMapsScraper({
          location,
          businessType,
          radius,
          maxResults: Number(maxResults),
          filters,
        });

        const results = await scraper.run(async (count, currentItem) => {
          await updateScrapeJobProgress(job.id, {
            resultsCount: count,
            progressMessage: currentItem || `Scraped ${count} listings so far...`,
          });
        });

        const savedLeads = await addScrapedLeads(job.id, results);

        await updateScrapeJobProgress(job.id, {
          status: 'completed',
          resultsCount: savedLeads.length,
          progressMessage: `Completed! Successfully scraped and enriched ${savedLeads.length} leads.`,
          completedAt: new Date().toISOString(),
        });
      } catch (err: any) {
        console.error('Async scraper job error:', err);
        await updateScrapeJobProgress(job.id, {
          status: 'failed',
          progressMessage: `Job failed: ${err.message || 'Unknown scraping error'}`,
          completedAt: new Date().toISOString(),
        });
      }
    })();

    return NextResponse.json({ success: true, job });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to start scraping job.' }, { status: 500 });
  }
}
