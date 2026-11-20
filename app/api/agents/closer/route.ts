// app/api/agents/closer/route.ts — Ghost Closer Autonomous Inbound SDR API
import { NextRequest, NextResponse } from 'next/server';
import { runGhostCloser } from '@/lib/agents/ghost-closer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { leadId, companyName, leadName, incomingReplyText, threadHistory } = body;

    if (!leadId || !incomingReplyText) {
      return NextResponse.json(
        { error: 'Missing required parameters: leadId and incomingReplyText' },
        { status: 400 }
      );
    }

    const result = await runGhostCloser({
      leadId,
      companyName,
      leadName,
      incomingReplyText,
      threadHistory,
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
    const message = err instanceof Error ? err.message : 'Ghost Closer agent execution failure';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
