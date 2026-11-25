// app/api/enrichment/waterfall/route.ts — Multi-Vendor Waterfall Enrichment API
import { NextRequest, NextResponse } from 'next/server';
import { runWaterfallEnrichment } from '@/lib/enrichment/waterfall';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { companyName, domain, contactName, city, keys, skipSmtpSocket } = body;

    if (!companyName || !domain) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: companyName and domain' },
        { status: 400 }
      );
    }

    const result = await runWaterfallEnrichment({
      companyName,
      domain,
      contactName,
      city,
      keys,
      skipSmtpSocket,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Waterfall enrichment failed' },
      { status: 500 }
    );
  }
}
