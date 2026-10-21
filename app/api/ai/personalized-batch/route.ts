// app/api/ai/personalized-batch/route.ts — Batch Cold Email Brain Personalizer
import { NextResponse } from 'next/server';
import { generatePersonalizedColdEmailBatch, type ColdEmailLeadInput } from '@/lib/ai/cold-email-brain';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      leads,
      serviceDescription,
      goal,
      tone,
      apiKey,
      provider,
      hfSpaceUrl,
      model,
      brainProfile,
      serviceId,
      wordCountLimit,
    } = body;

    if (!leads || !Array.isArray(leads) || leads.length === 0) {
      return NextResponse.json({ error: 'Array of leads is required for batch personalization.' }, { status: 400 });
    }

    // Limit batch to max 50 at once to avoid timeouts
    const targetLeads: ColdEmailLeadInput[] = leads.slice(0, 50);

    const drafts = await generatePersonalizedColdEmailBatch(
      targetLeads,
      {
        apiKey,
        provider,
        hfSpaceUrl,
        model,
        brainProfile,
        serviceId,
        customServicePitch: serviceDescription,
        goal,
        tone,
        wordCountLimit,
      }
    );

    return NextResponse.json({
      success: true,
      count: drafts.length,
      drafts,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to batch-personalize cold emails.';
    console.error('Error in /api/ai/personalized-batch:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
