// lib/email/sequence-types.ts — Flowchart Sequence Graph Types, Validation & Serialization

export type SequenceNodeType = 'trigger' | 'email' | 'delay' | 'branch' | 'action';

export type SequenceBranchCondition =
  | 'if_replied'
  | 'if_opened'
  | 'if_bounced'
  | 'if_not_opened'
  | 'if_clicked'
  | 'default';

export type SequenceActionType =
  | 'route_ghost_closer'
  | 'follow_up'
  | 'global_suppress'
  | 'pause'
  | 'continue';

export interface SequenceBranchEdge {
  id: string;
  condition: SequenceBranchCondition;
  label?: string;
  targetNodeId: string;
  action?: SequenceActionType;
  minOpenCount?: number;
}

export interface SequenceNode {
  id: string;
  type: SequenceNodeType;
  stepNumber?: number;
  label?: string;
  subject?: string;
  body?: string;
  delayDays?: number;
  delayHours?: number;
  condition?: SequenceBranchCondition;
  minOpenCount?: number;
  action?: SequenceActionType;
  nextNodeId?: string | null;
  branches?: SequenceBranchEdge[];
  position?: { x: number; y: number };
  metadata?: Record<string, unknown>;
}

export interface SequenceGraphEdge {
  id?: string;
  from: string;
  to: string;
  condition?: SequenceBranchCondition;
  label?: string;
}

export interface SequenceGraph {
  id?: string;
  name?: string;
  steps: SequenceNode[];
  edges?: SequenceGraphEdge[];
}

export interface LegacyCampaignStepInput {
  subject?: string;
  body?: string;
  bodyTemplate?: string;
  delayDays?: number;
  stepNumber?: number;
  label?: string;
  template?: {
    serviceDescription?: string;
    goal?: string;
    tone?: string;
  };
}

const VALID_NODE_TYPES = new Set<SequenceNodeType>(['trigger', 'email', 'delay', 'branch', 'action']);
const VALID_BRANCH_CONDITIONS = new Set<SequenceBranchCondition>([
  'if_replied',
  'if_opened',
  'if_bounced',
  'if_not_opened',
  'if_clicked',
  'default',
]);

function hasExplicitTypeField(item: unknown): item is SequenceNode {
  return (
    Boolean(item) &&
    typeof item === 'object' &&
    'type' in (item as Record<string, unknown>) &&
    (item as { type?: unknown }).type !== undefined
  );
}

function toLegacyEmailNode(item: LegacyCampaignStepInput, index: number): SequenceNode {
  const stepNumber = item.stepNumber ?? index + 1;
  const fallbackBody = item.template
    ? [item.template.serviceDescription, item.template.goal].filter(Boolean).join(' — ')
    : '';
  const body = (item.body ?? item.bodyTemplate ?? fallbackBody ?? '').trim();
  const subject = (item.subject ?? (item.template?.serviceDescription ? `Quick idea: ${item.template.serviceDescription}` : '')).trim();
  const delayDays = typeof item.delayDays === 'number' && Number.isFinite(item.delayDays) && item.delayDays >= 0
    ? item.delayDays
    : 0;

  return {
    id: `step_${stepNumber}`,
    type: 'email',
    stepNumber,
    label: item.label || `Email Step ${stepNumber}`,
    subject,
    body,
    delayDays,
  };
}

/**
 * Validates a flowchart SequenceGraph for structural integrity, required fields,
 * valid branch conditions, dangling target references, and cycles.
 */
export function validateSequenceGraph(graph: SequenceGraph): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!graph || !Array.isArray(graph.steps) || graph.steps.length === 0) {
    return { valid: false, errors: ['Sequence must contain at least one step.'] };
  }

  const nodeIds = new Set<string>();
  for (let i = 0; i < graph.steps.length; i++) {
    const node = graph.steps[i];
    if (!node || typeof node !== 'object') {
      errors.push(`Node at index ${i} must be an object.`);
      continue;
    }
    if (!node.id || typeof node.id !== 'string' || !node.id.trim()) {
      errors.push(`Node at index ${i} is missing a valid id.`);
      continue;
    }
    if (nodeIds.has(node.id)) {
      errors.push(`Duplicate node id "${node.id}".`);
    }
    nodeIds.add(node.id);
  }

  let emailNodeCount = 0;
  const adjacency = new Map<string, string[]>();
  for (const id of nodeIds) {
    adjacency.set(id, []);
  }

  for (let i = 0; i < graph.steps.length; i++) {
    const node = graph.steps[i];
    if (!node || typeof node !== 'object') continue;
    const nodeLabel = node.id || `index_${i}`;

    if (!VALID_NODE_TYPES.has(node.type)) {
      errors.push(`Node "${nodeLabel}" has unsupported type "${String((node as { type?: unknown }).type)}".`);
      continue;
    }

    if (node.type === 'email') {
      emailNodeCount++;
      if (!node.subject || typeof node.subject !== 'string' || !node.subject.trim()) {
        errors.push(`Email node "${nodeLabel}" requires a non-empty subject.`);
      }
      if (!node.body || typeof node.body !== 'string' || !node.body.trim()) {
        errors.push(`Email node "${nodeLabel}" requires a non-empty body.`);
      }
    }

    if (node.delayDays !== undefined && (typeof node.delayDays !== 'number' || !Number.isFinite(node.delayDays) || node.delayDays < 0)) {
      errors.push(`Node "${nodeLabel}" has invalid delayDays.`);
    }
    if (node.delayHours !== undefined && (typeof node.delayHours !== 'number' || !Number.isFinite(node.delayHours) || node.delayHours < 0)) {
      errors.push(`Node "${nodeLabel}" has invalid delayHours.`);
    }

    if (node.type === 'branch') {
      if (node.condition !== undefined && !VALID_BRANCH_CONDITIONS.has(node.condition)) {
        errors.push(`Branch node "${nodeLabel}" has invalid condition "${String(node.condition)}".`);
      }
      if ((!node.branches || node.branches.length === 0) && !node.condition && !node.nextNodeId) {
        errors.push(`Branch node "${nodeLabel}" must define at least one branch condition or target.`);
      }
    }

    if (node.nextNodeId) {
      if (node.nextNodeId === node.id) {
        errors.push(`Node "${nodeLabel}" cannot link to itself.`);
      } else if (!nodeIds.has(node.nextNodeId)) {
        errors.push(`Node "${nodeLabel}" references missing nextNodeId "${node.nextNodeId}".`);
      } else {
        adjacency.get(node.id)?.push(node.nextNodeId);
      }
    }

    if (Array.isArray(node.branches)) {
      for (const branch of node.branches) {
        if (!branch || typeof branch !== 'object') {
          errors.push(`Branch entry on "${nodeLabel}" must be an object.`);
          continue;
        }
        if (!VALID_BRANCH_CONDITIONS.has(branch.condition)) {
          errors.push(`Branch edge "${branch.id || 'unknown'}" on "${nodeLabel}" has invalid condition "${String(branch.condition)}".`);
        }
        if (branch.targetNodeId) {
          if (branch.targetNodeId === node.id) {
            errors.push(`Branch edge "${branch.id || branch.condition}" on "${nodeLabel}" cannot target itself.`);
          } else if (!nodeIds.has(branch.targetNodeId)) {
            errors.push(`Branch edge "${branch.id || branch.condition}" on "${nodeLabel}" references missing target "${branch.targetNodeId}".`);
          } else {
            adjacency.get(node.id)?.push(branch.targetNodeId);
          }
        }
      }
    }
  }

  if (emailNodeCount === 0) {
    errors.push('Sequence must include at least one email step.');
  }

  if (Array.isArray(graph.edges)) {
    for (const edge of graph.edges) {
      if (!edge || typeof edge !== 'object') {
        errors.push('Sequence edge entry must be an object.');
        continue;
      }
      if (!nodeIds.has(edge.from)) {
        errors.push(`Edge references missing source node "${edge.from}".`);
      }
      if (!nodeIds.has(edge.to)) {
        errors.push(`Edge references missing target node "${edge.to}".`);
      }
      if (edge.from === edge.to) {
        errors.push(`Edge from "${edge.from}" cannot target itself.`);
      }
      if (edge.condition !== undefined && !VALID_BRANCH_CONDITIONS.has(edge.condition)) {
        errors.push(`Edge from "${edge.from}" has invalid condition "${String(edge.condition)}".`);
      }
      if (nodeIds.has(edge.from) && nodeIds.has(edge.to) && edge.from !== edge.to) {
        adjacency.get(edge.from)?.push(edge.to);
      }
    }
  }

  // Cycle detection (3-state DFS: 0 = unvisited, 1 = visiting, 2 = visited)
  const state = new Map<string, number>();
  const hasCycle = (id: string): boolean => {
    const cur = state.get(id) ?? 0;
    if (cur === 1) return true;
    if (cur === 2) return false;
    state.set(id, 1);
    for (const next of adjacency.get(id) ?? []) {
      if (hasCycle(next)) return true;
    }
    state.set(id, 2);
    return false;
  };

  for (const id of nodeIds) {
    if (hasCycle(id)) {
      errors.push('Sequence graph contains a cycle.');
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Normalizes either an existing SequenceNode[] graph or a legacy single-step
 * subject/body campaign payload into a valid SequenceNode[] array.
 */
export function normalizeStepsForCampaign(
  input: SequenceNode[] | LegacyCampaignStepInput | LegacyCampaignStepInput[]
): SequenceNode[] {
  if (!input) return [];

  if (!Array.isArray(input)) {
    return [toLegacyEmailNode(input, 0)];
  }

  if (input.length === 0) return [];

  if (input.every((item) => hasExplicitTypeField(item))) {
    return input.map((node) => ({
      ...node,
      branches: Array.isArray(node.branches)
        ? node.branches.map((b) => (b && typeof b === 'object' ? { ...b } : b))
        : undefined,
      position: node.position ? { ...node.position } : undefined,
      metadata: node.metadata ? { ...node.metadata } : undefined,
    }));
  }

  const converted = input.map((item, idx) =>
    hasExplicitTypeField(item) ? { ...item } : toLegacyEmailNode(item as LegacyCampaignStepInput, idx)
  );

  for (let i = 0; i < converted.length - 1; i++) {
    if (!converted[i].nextNodeId) {
      converted[i].nextNodeId = converted[i + 1].id;
    }
  }

  return converted;
}

/**
 * Serializes SequenceNode[] into a JSON string for Prisma Sequence.steps persistence.
 */
export function serializeSequenceSteps(steps: SequenceNode[]): string {
  return JSON.stringify(Array.isArray(steps) ? steps : []);
}

/**
 * Parses stored Sequence.steps JSON (or legacy step arrays) back into SequenceNode[],
 * preserving all branch edges and returning [] safely on malformed input.
 */
export function parseSequenceSteps(raw: string | SequenceNode[] | null | undefined): SequenceNode[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return normalizeStepsForCampaign(raw);
  }
  if (typeof raw !== 'string') return [];

  const trimmed = raw.trim();
  if (!trimmed) return [];

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return normalizeStepsForCampaign(parsed as SequenceNode[] | LegacyCampaignStepInput[]);
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { steps?: unknown }).steps)) {
      return normalizeStepsForCampaign(
        (parsed as { steps: SequenceNode[] | LegacyCampaignStepInput[] }).steps
      );
    }
    return [];
  } catch {
    return [];
  }
}
