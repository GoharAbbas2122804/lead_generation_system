'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CampaignRecord,
  EmailListRecord,
  InboxAccountRecord,
  LeadRecord,
  SequenceRecord,
} from '@/lib/store';
import { getStoredSecondBrain } from '@/lib/brain-store';
import type { SecondBrainProfile } from '@/lib/brain-types';
import type { ColdEmailBrainResult } from '@/lib/ai/cold-email-brain';
import type { DnsAuditReport } from '@/lib/email/deliverability-score';
import { countSpintaxVariations } from '@/lib/email/spintax';
import { parseSequenceSteps, type SequenceNode } from '@/lib/email/sequence-types';
import type { ExecutionProgressState } from '@/components/email/campaign-review-step';
import {
  buildInitialSequenceNodes,
  dispatchStep1Campaign,
  fetchEmailStudioSnapshot,
  generateBatchBrainDrafts,
  generateSingleBrainDraft,
  generateStep1BrainDraft,
  isLeadSuppressed,
  saveSequenceRequest,
} from '@/lib/email/email-studio-helpers';

export type ActiveEngineTab = 'campaign-studio' | 'single' | 'history' | 'settings';
export type CampaignStep = 1 | 2 | 3;

export function useEmailStudio() {
  const [activeTab, setActiveTab] = useState<ActiveEngineTab>('campaign-studio');
  const [campaignStep, setCampaignStep] = useState<CampaignStep>(1);

  const [lists, setLists] = useState<EmailListRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [allLeads, setAllLeads] = useState<LeadRecord[]>([]);
  const [inboxPool, setInboxPool] = useState<InboxAccountRecord[]>([]);
  const [sequences, setSequences] = useState<SequenceRecord[]>([]);
  const [suppressedEmailSet, setSuppressedEmailSet] = useState<Set<string>>(new Set());
  const [suppressedBounceCount, setSuppressedBounceCount] = useState<number>(0);

  const [selectedListId, setSelectedListId] = useState<string>('');
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [leadSearch, setLeadSearch] = useState<string>('');

  const [brain, setBrain] = useState<SecondBrainProfile | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [servicePitch, setServicePitch] = useState<string>('');
  const [autonomousBrainMode, setAutonomousBrainMode] = useState<boolean>(false);
  const [personalizedDrafts, setPersonalizedDrafts] = useState<Record<string, ColdEmailBrainResult>>({});
  const [isPersonalizeDrawerOpen, setIsPersonalizeDrawerOpen] = useState<boolean>(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState<boolean>(false);
  const [generatingSingleLeadId, setGeneratingSingleLeadId] = useState<string | null>(null);
  const [generatingAiCopy, setGeneratingAiCopy] = useState<boolean>(false);
  const [showSpintaxStudio, setShowSpintaxStudio] = useState<boolean>(false);

  const [activeSequenceId, setActiveSequenceId] = useState<string | null>(null);
  const [sequenceName, setSequenceName] = useState<string>('Outbound Sequence');
  const [sequenceNodes, setSequenceNodes] = useState<SequenceNode[]>(() =>
    buildInitialSequenceNodes(
      '{Quick question|Observation} for {{businessName}}',
      '{Hi|Hello} {{contactPerson|there}},\n\nNoticed {{businessName}} in {{city}}.\n\n{{servicePitch}}\n\nOpen to a 2-minute walkthrough?'
    )
  );
  const [selectedStepId, setSelectedStepId] = useState<string | null>('step_initial_1');
  const [savingSequence, setSavingSequence] = useState<boolean>(false);

  const [provider, setProvider] = useState<'inbox_pool' | 'gmail' | 'resend' | 'simulated'>('inbox_pool');
  const [delaySeconds, setDelaySeconds] = useState<number>(5);
  const [dnsReport, setDnsReport] = useState<DnsAuditReport | null>(null);
  const [preflightOpen, setPreflightOpen] = useState<boolean>(false);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [executionProgress, setExecutionProgress] = useState<ExecutionProgressState | null>(null);

  const [gmailConnected, setGmailConnected] = useState<boolean>(false);
  const [gmailEmail, setGmailEmail] = useState<string>('');
  const [gmailModalOpen, setGmailModalOpen] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const hasInitializedRef = useRef<boolean>(false);

  const notify = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type });
    window.setTimeout(() => setNotification(null), 4000);
  }, []);

  const loadStudioData = useCallback(async (): Promise<{ hasLoadedSavedSequence: boolean }> => {
    let hasLoadedSavedSequence = false;
    try {
      const snap = await fetchEmailStudioSnapshot();
      const isInitialLoad = !hasInitializedRef.current;

      if (snap.inboxes) {
        setInboxPool(snap.inboxes);
      }
      if (snap.lists) setLists(snap.lists);
      if (snap.gmailConnected !== undefined) setGmailConnected(snap.gmailConnected);
      if (snap.gmailEmail !== undefined) setGmailEmail(snap.gmailEmail);

      if (isInitialLoad) {
        if (snap.inboxes && snap.inboxes.length > 0) {
          setProvider('inbox_pool');
        } else if (snap.gmailConnected && snap.gmailEmail) {
          setProvider('gmail');
        }
      }

      if (snap.campaigns) setCampaigns(snap.campaigns);
      if (snap.leads) {
        const leads = snap.leads;
        setAllLeads(leads);
        if (isInitialLoad) {
          setSelectedLeadIds(
            new Set(leads.filter((l) => Boolean(l.email || l.emails?.[0])).map((l) => l.id))
          );
        }
      }
      if (snap.sequences) {
        setSequences(snap.sequences);
        if (isInitialLoad && snap.sequences.length > 0) {
          const latest = snap.sequences[0];
          const parsed = parseSequenceSteps(latest.steps);
          if (parsed.length > 0) {
            setActiveSequenceId(latest.id);
            setSequenceName(latest.name);
            setSequenceNodes(parsed);
            setSelectedStepId(parsed.find((n) => n.type === 'email')?.id ?? null);
            hasLoadedSavedSequence = true;
          }
        }
      }
      if (snap.suppressedEmails) setSuppressedEmailSet(new Set(snap.suppressedEmails));
      if (snap.suppressedBounceCount !== undefined) setSuppressedBounceCount(snap.suppressedBounceCount);

      hasInitializedRef.current = true;
    } catch {
      notify('Failed to load email engine dependencies.', 'error');
    }
    return { hasLoadedSavedSequence };
  }, [notify]);

  const refreshData = useCallback(async (): Promise<void> => {
    await loadStudioData();
  }, [loadStudioData]);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const stored = getStoredSecondBrain();
      const { hasLoadedSavedSequence } = await loadStudioData();
      if (!active) return;
      setBrain(stored);
      if (stored.services.length > 0) {
        const srv = stored.services.find((s) => s.isActive) || stored.services[0];
        setSelectedServiceId(srv.id);
        setServicePitch(srv.pitchHook || srv.description);
      }
      if (!hasLoadedSavedSequence && stored.emailTemplates.length > 0) {
        const tpl = stored.emailTemplates.find((t) => t.isDefault) || stored.emailTemplates[0];
        setSequenceNodes((prev) => {
          const firstEmailId = prev.find((n) => n.type === 'email')?.id;
          if (!firstEmailId) return prev;
          return prev.map((n) =>
            n.id === firstEmailId ? { ...n, subject: tpl.subject, body: tpl.body } : n
          );
        });
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, [loadStudioData]);

  const visibleLeadsInList = useMemo(() => {
    const byList = selectedListId
      ? allLeads.filter((l) => (l as LeadRecord & { listId?: string }).listId === selectedListId)
      : allLeads;
    const q = leadSearch.toLowerCase().trim();
    if (!q) return byList;
    return byList.filter(
      (l) =>
        l.businessName.toLowerCase().includes(q) ||
        l.city?.toLowerCase().includes(q) ||
        l.email?.toLowerCase().includes(q) ||
        l.category?.toLowerCase().includes(q)
    );
  }, [allLeads, leadSearch, selectedListId]);

  const selectedLeads = useMemo(() => allLeads.filter((l) => selectedLeadIds.has(l.id)), [allLeads, selectedLeadIds]);
  const eligibleLeads = useMemo(
    () => selectedLeads.filter((l) => Boolean(l.email || l.emails?.[0]) && !isLeadSuppressed(l, suppressedEmailSet)),
    [selectedLeads, suppressedEmailSet]
  );
  const suppressedExcludedCount = useMemo(
    () => selectedLeads.filter((l) => isLeadSuppressed(l, suppressedEmailSet)).length,
    [selectedLeads, suppressedEmailSet]
  );
  const missingEmailCount = useMemo(
    () =>
      selectedLeads.filter(
        (l) => !isLeadSuppressed(l, suppressedEmailSet) && !l.email && !(l.emails && l.emails[0])
      ).length,
    [selectedLeads, suppressedEmailSet]
  );
  const unverifiedRecipientCount = useMemo(() => eligibleLeads.filter((l) => !l.isEmailVerified).length, [eligibleLeads]);

  const emailStepNodes = useMemo(
    () => sequenceNodes.filter((n) => n.type === 'email').sort((a, b) => (a.stepNumber ?? 0) - (b.stepNumber ?? 0)),
    [sequenceNodes]
  );
  const step1Node = emailStepNodes[0] ?? null;
  const spintaxPermutations = useMemo(
    () => countSpintaxVariations(`${step1Node?.subject ?? ''} ${step1Node?.body ?? ''}`),
    [step1Node]
  );

  const bounceMetrics = useMemo(() => {
    const totalSentCount = campaigns.reduce((sum, c) => sum + (c.sentCount || 0), 0);
    const bouncedCount = Math.max(allLeads.filter((l) => l.tags?.includes('bounced')).length, suppressedBounceCount);
    const denom = totalSentCount + bouncedCount;
    return { totalSentCount, bouncedCount, bounceRatePct: denom > 0 ? (bouncedCount / denom) * 100 : 0 };
  }, [allLeads, campaigns, suppressedBounceCount]);

  const sampleLead = useMemo(
    () => eligibleLeads[0] ?? selectedLeads[0] ?? allLeads[0] ?? null,
    [allLeads, eligibleLeads, selectedLeads]
  );

  const handleSaveSequence = async () => {
    setSavingSequence(true);
    try {
      const saved = await saveSequenceRequest({ id: activeSequenceId, name: sequenceName, steps: sequenceNodes });
      setActiveSequenceId(saved.id);
      notify(`Sequence "${saved.name}" saved.`);
      await refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save sequence.', 'error');
    } finally {
      setSavingSequence(false);
    }
  };

  const handleSelectSavedSequence = (id: string) => {
    const found = sequences.find((s) => s.id === id);
    if (!found) return;
    const parsed = parseSequenceSteps(found.steps);
    setActiveSequenceId(found.id);
    setSequenceName(found.name);
    if (parsed.length > 0) {
      setSequenceNodes(parsed);
      setSelectedStepId(parsed.find((n) => n.type === 'email')?.id ?? null);
    }
  };

  const handleCreateNewSequence = () => {
    setActiveSequenceId(null);
    setSequenceName('New Outbound Sequence');
    setSequenceNodes(buildInitialSequenceNodes('Quick question for {{businessName}}', 'Hi {{contactPerson|there}},\n\n{{servicePitch}}'));
    setSelectedStepId('step_initial_1');
  };

  const handleGenerateBrainDraft = async () => {
    if (!brain || !step1Node) return notify('Second Brain profile not found.', 'error');
    setGeneratingAiCopy(true);
    try {
      const draft = await generateStep1BrainDraft({ brain, selectedServiceId, servicePitch });
      setSequenceNodes((prev) =>
        prev.map((n) => (n.id === step1Node.id ? { ...n, subject: draft.subject, body: draft.body } : n))
      );
      notify('AI Second Brain updated Step 1 copy.');
    } catch {
      notify('Unable to generate draft from AI endpoint.', 'error');
    } finally {
      setGeneratingAiCopy(false);
    }
  };

  const handleBatchPersonalize = async () => {
    const targets = eligibleLeads.length > 0 ? eligibleLeads : visibleLeadsInList;
    if (targets.length === 0) return notify('Select at least one lead first.', 'error');
    setIsBatchGenerating(true);
    try {
      const res = await generateBatchBrainDrafts({ leads: targets, servicePitch, brain, selectedServiceId });
      const next = { ...personalizedDrafts };
      for (const d of res.drafts) if (d.leadId) next[d.leadId] = d;
      setPersonalizedDrafts(next);
      notify(`Synthesized personalized emails for ${res.count} leads.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Batch personalization error', 'error');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  const handleSinglePersonalize = async (leadId: string) => {
    const lead = allLeads.find((l) => l.id === leadId);
    if (!lead) return;
    setGeneratingSingleLeadId(leadId);
    try {
      const draft = await generateSingleBrainDraft({ lead, servicePitch, brain, selectedServiceId });
      setPersonalizedDrafts((prev) => ({ ...prev, [leadId]: draft }));
      notify(`Personalized email crafted for ${lead.businessName}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error personalizing lead', 'error');
    } finally {
      setGeneratingSingleLeadId(null);
    }
  };

  const handleConfirmLaunch = async () => {
    const subjectTemplate = step1Node?.subject?.trim() || 'Quick question for {{businessName}}';
    const bodyTemplate = step1Node?.body?.trim() || '';
    if (eligibleLeads.length === 0) return notify('0 eligible recipients remain.', 'error');
    if (!bodyTemplate) return notify('Step 1 email body cannot be empty.', 'error');

    setPreflightOpen(false);
    setIsExecuting(true);
    try {
      const name = await dispatchStep1Campaign({
        campaignName: sequenceName,
        listId: selectedListId,
        eligibleLeads,
        subjectTemplate,
        bodyTemplate,
        servicePitch,
        provider,
        delaySeconds,
        brain,
        autonomousBrainMode,
        personalizedDrafts,
        onProgress: setExecutionProgress,
      });
      notify(`Campaign "${name}" completed.`);
      await refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Campaign launch failed', 'error');
    } finally {
      setIsExecuting(false);
    }
  };

  return {
    activeTab, setActiveTab, campaignStep, setCampaignStep,
    lists, campaigns, allLeads, inboxPool, sequences, suppressedEmailSet,
    selectedListId, setSelectedListId, selectedLeadIds, setSelectedLeadIds, leadSearch, setLeadSearch,
    brain, selectedServiceId, setSelectedServiceId, servicePitch, setServicePitch,
    autonomousBrainMode, setAutonomousBrainMode, personalizedDrafts, setPersonalizedDrafts,
    isPersonalizeDrawerOpen, setIsPersonalizeDrawerOpen, isBatchGenerating, generatingSingleLeadId,
    generatingAiCopy, showSpintaxStudio, setShowSpintaxStudio,
    activeSequenceId, sequenceName, setSequenceName, sequenceNodes, setSequenceNodes,
    selectedStepId, setSelectedStepId, savingSequence,
    provider, setProvider, delaySeconds, setDelaySeconds, dnsReport, setDnsReport,
    preflightOpen, setPreflightOpen, isExecuting, executionProgress,
    gmailConnected, gmailEmail, gmailModalOpen, setGmailModalOpen, notification, setNotification,
    visibleLeadsInList, selectedLeads, eligibleLeads, suppressedExcludedCount, missingEmailCount, unverifiedRecipientCount,
    emailStepNodes, spintaxPermutations, bounceMetrics, sampleLead,
    notify, refreshData, handleSaveSequence, handleSelectSavedSequence, handleCreateNewSequence,
    handleGenerateBrainDraft, handleBatchPersonalize, handleSinglePersonalize, handleConfirmLaunch,
  };
}
