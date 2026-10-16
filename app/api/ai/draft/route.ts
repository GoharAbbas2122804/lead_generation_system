import { NextResponse } from 'next/server';
import { generateColdEmailWithNVIDIA } from '@/lib/ai/nvidia-nim';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      lead,
      serviceDescription,
      goal,
      tone,
      apiKey,
      brainContext,
      senderName,
      senderRole,
      portfolioUrl,
    } = body;

    if (!lead || !lead.businessName) {
      return NextResponse.json({ error: 'Lead details are required for AI draft generation.' }, { status: 400 });
    }

    const draft = await generateColdEmailWithNVIDIA(
      {
        ...lead,
        serviceDescription,
        goal,
        tone,
        brainContext,
        senderName,
        senderRole,
        portfolioUrl,
      },
      apiKey
    );

    return NextResponse.json({ success: true, draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate AI cold email draft.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
