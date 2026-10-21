// app/api/ai/draft/route.ts — Cold Email Brain Draft Generator
import { NextResponse } from 'next/server';
import { generatePersonalizedColdEmail } from '@/lib/ai/cold-email-brain';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      lead,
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

    if (!lead || !lead.businessName) {
      return NextResponse.json({ error: 'Lead details (businessName) are required for AI draft generation.' }, { status: 400 });
    }

    const draft = await generatePersonalizedColdEmail(
      lead,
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

    return NextResponse.json({ success: true, draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate AI cold email draft.';
    console.error('Error in /api/ai/draft:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
