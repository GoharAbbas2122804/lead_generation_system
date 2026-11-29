// app/api/integrations/apollo/test/route.ts — Live Apollo.io API Key Validation & Health Check
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const apiKey = (body.apiKey || process.env.APOLLO_API_KEY || '').trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: 'No Apollo API key provided. Please enter your Apollo.io API key.',
        },
        { status: 400 }
      );
    }

    // Call Apollo.io mixed_people/search with limit 1 to accurately verify the API key
    const response = await fetch('https://api.apollo.io/v1/mixed_people/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'X-Api-Key': apiKey,
      },
      body: JSON.stringify({
        api_key: apiKey,
        page: 1,
        per_page: 1,
      }),
      signal: AbortSignal.timeout(6000),
    });

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage =
        errorData?.error_details?.message ||
        errorData?.message ||
        errorData?.error ||
        (response.status === 401
          ? 'Invalid Apollo API key. Please check your credentials in Apollo Settings.'
          : response.status === 429
          ? 'Apollo rate limit reached. Please try again shortly.'
          : `Apollo returned status ${response.status}`);

      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: errorMessage,
          latencyMs,
          status: response.status,
        },
        { status: 200 }
      );
    }

    const data = await response.json().catch(() => ({}));
    const totalEntries = data?.total_entries ?? data?.pagination?.total_entries;

    return NextResponse.json({
      success: true,
      valid: true,
      message: 'Apollo.io account connected successfully. Key is verified and active.',
      latencyMs,
      details: {
        totalIndexedContacts: totalEntries,
        isSearchReady: true,
      },
    });
  } catch (err: unknown) {
    const latencyMs = Date.now() - startTime;
    return NextResponse.json(
      {
        success: false,
        valid: false,
        error: err instanceof Error ? err.message : 'Network request to Apollo.io timed out or failed.',
        latencyMs,
      },
      { status: 200 }
    );
  }
}
