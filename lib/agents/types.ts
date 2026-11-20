// lib/agents/types.ts — Autonomous Agent Types & Step Telemetry
export interface AgentToolParam {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  required?: boolean;
}

export interface AgentTool {
  name: string;
  description: string;
  parameters: Record<string, AgentToolParam>;
  execute: (args: any) => Promise<any>;
}

export interface AgentStep {
  stepIndex: number;
  thought: string;
  toolCall?: {
    name: string;
    args: Record<string, any>;
  };
  observation?: string;
  latencyMs: number;
  timestamp: string;
}

export interface AgentRunResult {
  success: boolean;
  agentName: string;
  goal: string;
  finalAnswer: string;
  steps: AgentStep[];
  totalLatencyMs: number;
  data?: Record<string, any>;
}

export interface GhostScoutInput {
  leadId?: string;
  companyName: string;
  website: string;
  niche?: string;
  location?: string;
}

export interface GhostCloserInput {
  leadId: string;
  leadName?: string;
  companyName?: string;
  incomingReplyText: string;
  threadHistory?: Array<{ sender: 'prospect' | 'user'; body: string; timestamp: string }>;
}
