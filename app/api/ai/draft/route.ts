import { NextResponse } from 'next/server';
import { generateColdEmailWithNVIDIA } from '@/lib/ai/nvidia-nim';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { lead, serviceDescription, goal, tone, apiKey } = body;

    if (!lead || !lead.businessName) {
      return NextResponse.json({ error: 'Lead details are required for AI draft generation.' }, { status: 400 });
    }

    const draft = await generateColdEmailWithNVIDIA(
      {
        ...lead,
        serviceDescription,
        goal,
        tone,
      },
      apiKey
    );

    return NextResponse.json({ success: true, draft });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to generate AI cold email draft.' }, { status: 500 });
  }
}
