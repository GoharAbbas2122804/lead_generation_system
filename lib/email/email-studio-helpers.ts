// lib/email/email-studio-helpers.ts — Client-side helpers & API dispatchers for Email Studio
import type {
  CampaignRecord,
  EmailListRecord,
  InboxAccountRecord,
  LeadRecord,
  SequenceRecord,
} from '@/lib/store';
import type { SecondBrainProfile } from '@/lib/brain-types';
import { formatBrainContextForAI } from '@/lib/brain-store';
import type { ColdEmailBrainResult } from '@/lib/ai/cold-email-brain';
import type { SequenceNode } from '@/lib/email/sequence-types';
import { createDefaultSequenceBranchNodes } from '@/components/email/sequence-flowchart-builder';
import type { ExecutionProgressState } from '@/components/email/campaign-review-step';

export function buildInitialSequenceNodes(subject: string, body: string): SequenceNode[] {
  const step1Id = 'step_initial_1';
  const branchNodes = createDefaultSequenceBranchNodes();
  return [
    {
      id: 'trigger_audience',
      type: 'trigger',
      label: 'Selected Audience List',
      nextNodeId: step1Id,
    },
    {
      id: step1Id,
      type: 'email',
      stepNumber: 1,
      label: 'Email Step 1',
      subject,
      body,
      delayDays: 0,
      nextNodeId: null,
      branches: branchNodes.map((b, idx) => ({
        id: `edge_${b.id}_${idx}`,
        condition: b.condition ?? 'default',
        label: b.label,
        targetNodeId: b.id,
        action: b.action,
        minOpenCount: b.minOpenCount,
      })),
      metadata: { aiIcebreaker: false },
    },
    ...branchNodes,
  ];
}

export function getAiOverrideConfig(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  const hfToken = localStorage.getItem('HF_TOKEN') || undefined;
  const hfSpaceUrl = localStorage.getItem('HF_SPACE_URL') || undefined;
  const hfModel = localStorage.getItem('HF_MODEL') || undefined;
  const nvidiaKey = localStorage.getItem('NVIDIA_API_KEY') || undefined;
  const aiGatewayKey = localStorage.getItem('AI_GATEWAY_KEY') || undefined;
  return {
    apiKey: hfToken || nvidiaKey || aiGatewayKey,
    hfSpaceUrl,
    model: hfModel,
    provider: hfToken || hfSpaceUrl ? ('huggingface' as const) : undefined,
  };
}

export function isLeadSuppressed(lead: LeadRecord, suppressedEmailSet: Set<string>): boolean {
  if (lead.tags?.some((t) => t === 'unsubscribed' || t === 'bounced' || t === 'suppressed')) {
    return true;
  }
  const email = (lead.email || lead.emails?.[0] || '').trim().toLowerCase();
  return Boolean(email && suppressedEmailSet.has(email));
}

export interface EmailStudioSnapshot {
  lists?: EmailListRecord[];
  gmailConnected?: boolean;
  gmailEmail?: string;
  campaigns?: CampaignRecord[];
  leads?: LeadRecord[];
  inboxes?: InboxAccountRecord[];
  sequences?: SequenceRecord[];
  suppressedEmails?: string[];
  suppressedBounceCount?: number;
}

export async function fetchEmailStudioSnapshot(): Promise<EmailStudioSnapshot> {
  const [listsRes, gmailRes, campsRes, leadsRes, inboxesRes, seqRes, suppRes] =
    await Promise.all([
      fetch('/api/email-engine/lists', { cache: 'no-store' }),
      fetch('/api/email-engine/gmail', { cache: 'no-store' }),
      fetch('/api/email-engine/campaigns', { cache: 'no-store' }),
      fetch('/api/leads?limit=500', { cache: 'no-store' }),
      fetch('/api/email-engine/inboxes', { cache: 'no-store' }),
      fetch('/api/sequences', { cache: 'no-store' }),
      fetch('/api/email-engine/suppression', { cache: 'no-store' }),
    ]);

  const snapshot: EmailStudioSnapshot = {};
  if (listsRes.ok) snapshot.lists = (await listsRes.json()).lists || [];
  if (gmailRes.ok) {
    const data = await gmailRes.json();
    snapshot.gmailConnected = Boolean(data.connected);
    snapshot.gmailEmail = data.account?.email || '';
  }
  if (campsRes.ok) snapshot.campaigns = (await campsRes.json()).campaigns || [];
  if (leadsRes.ok) snapshot.leads = (await leadsRes.json()).leads || [];
  if (inboxesRes.ok) snapshot.inboxes = (await inboxesRes.json()).inboxes || [];
  if (seqRes.ok) snapshot.sequences = (await seqRes.json()).sequences || [];
  if (suppRes.ok) {
    const suppData = await suppRes.json();
    const emails: string[] = suppData.emails || [];
    const records: Array<{ reason?: string }> = suppData.records || [];
    snapshot.suppressedEmails = emails.map((e) => e.trim().toLowerCase());
    snapshot.suppressedBounceCount = records.filter((r) => r.reason === 'bounce').length;
  }
  return snapshot;
}

export async function saveSequenceRequest(params: {
  id: string | null;
  name: string;
  steps: SequenceNode[];
}): Promise<SequenceRecord> {
  const endpoint = params.id ? `/api/sequences/${params.id}` : '/api/sequences';
  const method = params.id ? 'PATCH' : 'POST';
  const res = await fetch(endpoint, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: params.name.trim() || 'Outbound Sequence',
      steps: params.steps,
      status: 'active',
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.sequence) {
    throw new Error(data.error || 'Failed to save sequence.');
  }
  return data.sequence;
}

export async function generateStep1BrainDraft(params: {
  brain: SecondBrainProfile;
  selectedServiceId: string;
  servicePitch: string;
}): Promise<{ subject: string; body: string }> {
  const srv =
    params.brain.services.find((s) => s.id === params.selectedServiceId) ||
    params.brain.services[0];
  const res = await fetch('/api/ai/draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lead: {
        businessName: '{{businessName}}',
        category: '{{category}}',
        city: '{{city}}',
        rating: 4.9,
        reviewCount: 150,
      },
      serviceDescription: params.servicePitch || srv?.description,
      goal: 'Schedule a 15-minute growth session',
      tone: params.brain.personal.toneOfVoice || 'direct, value-first',
      brainContext: formatBrainContextForAI(params.brain, {
        serviceId: params.selectedServiceId,
        leadName: '{{businessName}}',
      }),
      senderName: params.brain.personal.name || 'Gohar Abbas',
      ...getAiOverrideConfig(),
    }),
  });
  const data = await res.json();
  if (!data?.draft) throw new Error(data?.error || 'Failed to generate draft');
  return { subject: data.draft.subject, body: data.draft.body };
}

export async function generateBatchBrainDrafts(params: {
  leads: LeadRecord[];
  servicePitch: string;
  brain: SecondBrainProfile | null;
  selectedServiceId: string;
}): Promise<{ drafts: ColdEmailBrainResult[]; count: number }> {
  const res = await fetch('/api/ai/personalized-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      leads: params.leads,
      serviceDescription: params.servicePitch,
      goal: 'Schedule a 15-minute strategy breakdown',
      tone: params.brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
      brainProfile: params.brain,
      serviceId: params.selectedServiceId,
      ...getAiOverrideConfig(),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Batch personalization failed');
  return { drafts: data.drafts || [], count: data.count || 0 };
}

export async function generateSingleBrainDraft(params: {
  lead: LeadRecord;
  servicePitch: string;
  brain: SecondBrainProfile | null;
  selectedServiceId: string;
}): Promise<ColdEmailBrainResult> {
  const res = await fetch('/api/ai/draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lead: params.lead,
      serviceDescription: params.servicePitch,
      goal: 'Schedule a 15-minute strategy breakdown',
      tone: params.brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
      brainProfile: params.brain,
      serviceId: params.selectedServiceId,
      ...getAiOverrideConfig(),
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.draft) throw new Error(data.error || 'Failed to personalize lead');
  return { ...data.draft, leadId: params.lead.id };
}

export async function dispatchStep1Campaign(params: {
  campaignName: string;
  listId: string;
  eligibleLeads: LeadRecord[];
  subjectTemplate: string;
  bodyTemplate: string;
  servicePitch: string;
  provider: 'inbox_pool' | 'gmail' | 'resend' | 'simulated';
  delaySeconds: number;
  brain: SecondBrainProfile | null;
  autonomousBrainMode: boolean;
  personalizedDrafts: Record<string, ColdEmailBrainResult>;
  onProgress: (progress: ExecutionProgressState) => void;
}): Promise<string> {
  const targetIds = params.eligibleLeads.map((l) => l.id);
  const initRes = await fetch('/api/email-engine/campaigns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: params.campaignName.trim() || `Outreach Sequence ${new Date().toLocaleDateString()}`,
      listId: params.listId || null,
      selectedLeadIds: targetIds,
      subject: params.subjectTemplate,
      bodyTemplate: params.bodyTemplate,
      provider: params.provider,
      servicePitch: params.servicePitch,
      delaySeconds: params.delaySeconds,
    }),
  });
  const initData = await initRes.json();
  if (!initRes.ok || !initData.campaign) {
    throw new Error(initData.error || 'Failed to initialize campaign.');
  }

  const logs: ExecutionProgressState['logs'] = [];
  params.onProgress({
    current: 0,
    total: targetIds.length,
    statusText: `Campaign "${initData.campaign.name}" initialized via ${params.provider}`,
    logs,
  });

  const aiConfig = getAiOverrideConfig();
  for (let i = 0; i < params.eligibleLeads.length; i++) {
    const lead = params.eligibleLeads[i];
    const leadEmail = lead.email || lead.emails?.[0] || '';
    const preDraft = params.personalizedDrafts[lead.id];
    try {
      const sendRes = await fetch('/api/email-engine/campaigns/send-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: initData.campaign.id,
          leadId: lead.id,
          subjectTemplate: params.subjectTemplate,
          bodyTemplate: params.bodyTemplate,
          servicePitch: params.servicePitch,
          provider: params.provider,
          senderName: params.brain?.personal.name || 'Gohar Abbas',
          portfolioUrl: params.brain?.socials.portfolio,
          bookingUrl: params.brain?.socials.bookingLink,
          useAutonomousBrain: params.autonomousBrainMode,
          personalizedSubject: preDraft?.subject,
          personalizedBody: preDraft?.body,
          brainProfile: params.brain,
          apiKey: aiConfig.apiKey,
          tone: params.brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
        }),
      });
      const sendData = await sendRes.json();
      logs.unshift({
        leadName: lead.businessName,
        email: leadEmail,
        status: sendRes.ok && sendData.success ? 'sent' : 'failed',
        message:
          sendRes.ok && sendData.success
            ? sendData.isSimulated
              ? 'Simulated dispatch'
              : sendData.messageId || 'Delivered'
            : sendData.error || 'Dispatch error',
      });
    } catch (err) {
      logs.unshift({
        leadName: lead.businessName,
        email: leadEmail,
        status: 'failed',
        message: err instanceof Error ? err.message : 'Network error',
      });
    }

    params.onProgress({
      current: i + 1,
      total: params.eligibleLeads.length,
      statusText:
        i + 1 === params.eligibleLeads.length
          ? 'Step 1 dispatch completed'
          : `Throttle pause (${params.delaySeconds}s)...`,
      logs: [...logs],
    });
    if (i < params.eligibleLeads.length - 1 && params.delaySeconds > 0) {
      await new Promise((r) => setTimeout(r, params.delaySeconds * 1000));
    }
  }

  return initData.campaign.name as string;
}
