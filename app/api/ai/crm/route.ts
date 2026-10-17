// app/api/ai/crm/route.ts — AI CRM Intelligence, Meeting Follow-up, and Copilot API

import { NextResponse } from 'next/server';
import { getLeads } from '@/lib/store';
import {
  generateMeetingIntelligence,
  analyzeDealHealth,
  runPipelineOptimization,
  chatWithPipelineCopilot,
} from '@/lib/ai/crm-engine';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    if (!action) {
      return NextResponse.json({ error: 'Action parameter is required.' }, { status: 400 });
    }

    if (action === 'meeting_followup') {
      const { lead, mode, meetingTime, tone, persona, notes } = body;
      if (!lead || !lead.businessName) {
        return NextResponse.json({ error: 'Lead details required for meeting follow-up generation.' }, { status: 400 });
      }

      const result = await generateMeetingIntelligence({
        lead,
        mode: mode || 'briefing',
        meetingTime: meetingTime || lead.meetingTime,
        tone: tone || 'direct',
        persona: persona || 'sales',
        notes: notes || lead.notes,
      });

      return NextResponse.json({ success: true, ...result });
    }

    if (action === 'deal_health') {
      const { lead } = body;
      if (!lead || !lead.id) {
        return NextResponse.json({ error: 'Lead required for health analysis.' }, { status: 400 });
      }
      const result = analyzeDealHealth(lead);
      return NextResponse.json({ success: true, analysis: result });
    }

    if (action === 'pipeline_optimization') {
      const leads = await getLeads();
      const result = runPipelineOptimization(leads);
      return NextResponse.json({ success: true, optimization: result });
    }

    if (action === 'copilot_chat') {
      const { query } = body;
      if (!query || typeof query !== 'string') {
        return NextResponse.json({ error: 'Query text required for Copilot.' }, { status: 400 });
      }
      const leads = await getLeads();
      const reply = await chatWithPipelineCopilot(query, leads);
      return NextResponse.json({ success: true, reply });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to process AI CRM request.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
