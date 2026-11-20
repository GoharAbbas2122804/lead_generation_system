// lib/agents/ghost-scout.ts — Ghost Scout Autonomous Lead Enrichment Agent
import { AgentRunner } from './agent-runner';
import { GhostScoutInput, AgentRunResult, AgentStep } from './types';

export async function runGhostScout(
  input: GhostScoutInput,
  onStep?: (step: AgentStep) => void
): Promise<AgentRunResult> {
  const runner = new AgentRunner({
    name: 'Ghost Scout (Deep Lead Researcher)',
    systemPrompt:
      'You are Ghost Scout, an autonomous B2B researcher. You investigate target companies, discover executive decision-makers, verify direct corporate email deliverability, and extract technical sales opportunities.',
    tools: [
      'fetch_web_content',
      'extract_leadership',
      'verify_email_deliverability',
      'detect_tech_opportunities',
      'update_crm_lead',
    ],
    maxTurns: 5,
    onStep,
  });

  const goal = `Investigate [${input.companyName}] (${input.website}). Find primary decision maker, verify corporate email, and discover high-converting technical pain points.`;

  return runner.run(goal, {
    leadId: input.leadId,
    companyName: input.companyName,
    website: input.website,
    niche: input.niche,
    location: input.location,
  });
}
