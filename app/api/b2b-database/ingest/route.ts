// app/api/b2b-database/ingest/route.ts — High-Throughput Scraper Deduplication Ingestion Route
import { NextRequest, NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { upsertGlobalLeadsToPostgres } from '@/lib/b2b/pg-ingest';
import { ingestToRustEngine } from '@/lib/b2b/rust-search-client';
import { RawLeadIngestInput } from '@/lib/b2b/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!isDbConfigured) {
      return NextResponse.json(
        { success: false, error: 'PostgreSQL database is not configured' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const leads: RawLeadIngestInput[] = Array.isArray(body)
      ? body
      : Array.isArray(body.leads)
      ? body.leads
      : [];

    if (leads.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Request body must contain an array of leads' },
        { status: 400 }
      );
    }

    const result = await upsertGlobalLeadsToPostgres(leads);
    // Sync to Rust RoaringBitmap search daemon as read accelerator after durable DB commit
    const rustSynced = await ingestToRustEngine(result.records);

    return NextResponse.json({
      success: true,
      storage: 'postgresql',
      inserted: result.inserted,
      updated: result.updated,
      totalInDatabase: result.total,
      rustEngineSynced: rustSynced,
    });
  } catch (error) {
    console.error('Error during B2B lead ingestion:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to ingest leads',
      },
      { status: 500 }
    );
  }
}
