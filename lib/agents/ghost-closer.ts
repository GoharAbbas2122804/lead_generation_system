// lib/agents/ghost-closer.ts — Ghost Closer Autonomous Inbound SDR Agent
import { AgentRunner } from './agent-runner';
import { GhostCloserInput, AgentRunResult, AgentStep } from './types';

export async function runGhostCloser(
  input: GhostCloserInput,
  onStep?: (step: AgentStep) => void
): Promise<AgentRunResult> {
  const runner = new AgentRunner({
    name: 'Ghost Closer (Autonomous Inbound SDR)',
    systemPrompt:
      'You are Ghost Closer, an autonomous inbound SDR. You triage prospect replies, answer pricing & objections using the Second Brain, generate booking proposals, and advance CRM pipeline stages.',
    tools: [
      'search_second_brain',
      'check_calendar_slots',
      'update_crm_lead',
    ],
    maxTurns: 4,
    onStep,
  });

  const goal = `Triage inbound email from prospect regarding [${input.companyName || 'Lead'}]. Handle questions/objections using Second Brain and propose consultation times.`;

  return runner.run(goal, {
    leadId: input.leadId,
    leadName: input.leadName,
    companyName: input.companyName,
    incomingReplyText: input.incomingReplyText,
    threadHistory: input.threadHistory,
  });
}
