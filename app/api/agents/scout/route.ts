// app/api/agents/scout/route.ts — Ghost Scout Autonomous Enrichment API
import { NextRequest, NextResponse } from 'next/server';
import { runGhostScout } from '@/lib/agents/ghost-scout';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { companyName, website, niche, location, leadId } = body;

    if (!companyName || !website) {
      return NextResponse.json(
        { error: 'Missing required parameters: companyName and website' },
        { status: 400 }
      );
    }

    const result = await runGhostScout({
      companyName,
      website,
      niche,
      location,
      leadId,
    });

    return NextResponse.json({
      success: result.success,
      agentName: result.agentName,
      goal: result.goal,
      finalAnswer: result.finalAnswer,
      steps: result.steps,
      totalLatencyMs: result.totalLatencyMs,
      data: result.data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Ghost Scout agent execution failure';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
