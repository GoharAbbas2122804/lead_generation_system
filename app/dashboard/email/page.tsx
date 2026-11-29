'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Play, Send, History, Settings, Users, Brain, Sparkles, CheckCircle2,
  AlertCircle, Loader2, Mail, ArrowRight, ArrowLeft, CheckSquare, Square,
  Search, Plus, Trash2, Eye, EyeOff, AtSign, Zap, Key, Sliders, FileText,
  Check, RefreshCw, Info, ListPlus, ChevronRight, ShieldCheck, Flame,
  Clock, CheckCheck, X
} from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
import type { LeadRecord, EmailListRecord, CampaignRecord, CampaignLogRecord, InboxAccountRecord } from '@/lib/store';
import { getStoredSecondBrain, formatBrainContextForAI } from '@/lib/brain-store';
import type { SecondBrainProfile, BrainServiceItem, BrainEmailTemplate } from '@/lib/brain-types';
import { PersonalizedLeadsDrawer } from '@/components/personalized-leads-drawer';
import type { ColdEmailBrainResult } from '@/lib/ai/cold-email-brain';
import { hasSpintax, countSpintaxVariations } from '@/lib/email/spintax';
import { SpintaxPlayground } from '@/components/email/spintax-playground';
import { MultiInboxPoolCockpit } from '@/components/email/multi-inbox-cockpit';

type ActiveEngineTab = 'campaign-studio' | 'single' | 'history' | 'settings';
type CampaignStep = 1 | 2 | 3;

export default function EmailEnginePage() {
  const [activeTab, setActiveTab] = useState<ActiveEngineTab>('campaign-studio');
  const [campaignStep, setCampaignStep] = useState<CampaignStep>(1);
  const [showSpintaxStudio, setShowSpintaxStudio] = useState<boolean>(false);

  // Core Data
  const [lists, setLists] = useState<EmailListRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [allLeads, setAllLeads] = useState<LeadRecord[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [leadSearch, setLeadSearch] = useState<string>('');

  // Second Brain
  const [brain, setBrain] = useState<SecondBrainProfile | null>(null);
  const [useBrain, setUseBrain] = useState<boolean>(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  // Campaign Setup
  const [campaignName, setCampaignName] = useState<string>('');
  const [subjectTemplate, setSubjectTemplate] = useState<string>('Quick observation regarding {{businessName}}');
  const [bodyTemplate, setBodyTemplate] = useState<string>(
    'Hi there,\n\nNoticed {{businessName}} has a strong presence in {{city}}.\n\n{{servicePitch}}\n\nWould you be open to a 2-minute video showing our findings?\n\nBest regards,\n{{senderName}}'
  );
  const [servicePitch, setServicePitch] = useState<string>('');
  const [campaignNotes, setCampaignNotes] = useState<string>('');
  const [provider, setProvider] = useState<'inbox_pool' | 'gmail' | 'resend' | 'simulated'>('inbox_pool');
  const [delaySeconds, setDelaySeconds] = useState<number>(5);
  const [generatingAiCopy, setGeneratingAiCopy] = useState<boolean>(false);

  // Multi-Inbox Account Pooling
  const [inboxPool, setInboxPool] = useState<InboxAccountRecord[]>([]);
  const [inboxForm, setInboxForm] = useState({
    email: '',
    appPassword: '',
    displayName: '',
    dailyQuota: 30,
    provider: 'gmail',
  });
  const [inboxTesting, setInboxTesting] = useState(false);
  const [inboxStatusMsg, setInboxStatusMsg] = useState('');

  // Autonomous Cold Email Brain Engine
  const [autonomousBrainMode, setAutonomousBrainMode] = useState<boolean>(true);
  const [personalizedDrafts, setPersonalizedDrafts] = useState<Record<string, ColdEmailBrainResult>>({});
  const [isPersonalizeDrawerOpen, setIsPersonalizeDrawerOpen] = useState<boolean>(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState<boolean>(false);
  const [generatingSingleLeadId, setGeneratingSingleLeadId] = useState<string | null>(null);
  const [singleDraftMeta, setSingleDraftMeta] = useState<ColdEmailBrainResult | null>(null);
  const [singlePersonalizing, setSinglePersonalizing] = useState<boolean>(false);

  // Campaign Execution & Progress
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [isStopping, setIsStopping] = useState<boolean>(false);
  const [executionCancelled, setExecutionCancelled] = useState<boolean>(false);
  const stopRequestedRef = useRef<boolean>(false);
  const [executionProgress, setExecutionProgress] = useState<{
    current: number;
    total: number;
    activeLeadName?: string;
    statusText: string;
    logs: Array<{ leadName: string; email: string; status: 'sent' | 'failed'; message?: string }>;
  } | null>(null);

  // Gmail Connection
  const [gmailConnected, setGmailConnected] = useState<boolean>(false);
  const [gmailEmail, setGmailEmail] = useState<string>('');
  const [gmailForm, setGmailForm] = useState({ email: '', appPassword: '' });
  const [gmailTesting, setGmailTesting] = useState<boolean>(false);
  const [gmailStatusMessage, setGmailStatusMessage] = useState<string>('');
  const [gmailModalOpen, setGmailModalOpen] = useState<boolean>(false);
  const [showAppPassword, setShowAppPassword] = useState<boolean>(false);
  const [syncingReplies, setSyncingReplies] = useState<boolean>(false);

  // Single Direct Send Mode
  const [singleLeadId, setSingleLeadId] = useState<string>('');
  const [singleSubject, setSingleSubject] = useState<string>('');
  const [singleBody, setSingleBody] = useState<string>('');
  const [singleSending, setSingleSending] = useState<boolean>(false);

  // List Management
  const [newListModalOpen, setNewListModalOpen] = useState<boolean>(false);
  const [newListName, setNewListName] = useState<string>('');
  const [newListDesc, setNewListDesc] = useState<string>('');
  const [newListNotes, setNewListNotes] = useState<string>('');
  const [activeListNotes, setActiveListNotes] = useState<string>('');
  const [savingNotes, setSavingNotes] = useState<boolean>(false);

  // Campaign Logs View Modal
  const [selectedCampaignForLogs, setSelectedCampaignForLogs] = useState<CampaignRecord | null>(null);
  const [viewingLogs, setViewingLogs] = useState<CampaignLogRecord[]>([]);

  // Notification Toast
  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Helper to load Hugging Face Space / LLM overrides from local storage
  const getAiOverrideConfig = () => {
    if (typeof window === 'undefined') return {};
    const hfToken = localStorage.getItem('HF_TOKEN') || undefined;
    const hfSpaceUrl = localStorage.getItem('HF_SPACE_URL') || undefined;
    const hfModel = localStorage.getItem('HF_MODEL') || undefined;

    return {
      apiKey: hfToken,
      hfSpaceUrl,
      model: hfModel,
      provider: hfToken || hfSpaceUrl ? ('huggingface' as const) : undefined,
    };
  };

  // ── Fetch Initial Data ──────────────────────────────────────
  const refreshData = useCallback(async () => {
    try {
      const [listsRes, gmailRes, campsRes, leadsRes, inboxesRes] = await Promise.all([
        fetch('/api/email-engine/lists', { cache: 'no-store' }),
        fetch('/api/email-engine/gmail', { cache: 'no-store' }),
        fetch('/api/email-engine/campaigns', { cache: 'no-store' }),
        fetch('/api/leads?limit=500', { cache: 'no-store' }),
        fetch('/api/email-engine/inboxes', { cache: 'no-store' }),
      ]);

      if (inboxesRes.ok) {
        const inboxesData = await inboxesRes.json();
        const pool: InboxAccountRecord[] = inboxesData.inboxes || [];
        setInboxPool(pool);
        if (pool.length > 0) {
          setProvider('inbox_pool');
        }
      }

      if (listsRes.ok) {
        const data = await listsRes.json();
        setLists(data.lists || []);
      }

      if (gmailRes.ok) {
        const data = await gmailRes.json();
        setGmailConnected(Boolean(data.connected));
        setGmailEmail(data.account?.email || '');
        if (data.connected && data.account?.email) {
          setProvider('gmail');
        }
      }

      if (campsRes.ok) {
        const data = await campsRes.json();
        setCampaigns(data.campaigns || []);
      }

      if (leadsRes.ok) {
        const data = await leadsRes.json();
        const loadedLeads: LeadRecord[] = data.leads || [];
        setAllLeads(loadedLeads);
        // By default, select all leads with valid email
        const withEmail = loadedLeads.filter((l) => Boolean(l.email || (l.emails && l.emails.length > 0)));
        setSelectedLeadIds(new Set(withEmail.map((l) => l.id)));
      }
    } catch {
      notify('Failed to load email engine dependencies', 'error');
    }
  }, []);

  useEffect(() => {
    void refreshData();
    const storedBrain = getStoredSecondBrain();
    setBrain(storedBrain);
    if (storedBrain.services.length > 0) {
      const activeSrv = storedBrain.services.find((s) => s.isActive) || storedBrain.services[0];
      setSelectedServiceId(activeSrv.id);
      setServicePitch(activeSrv.pitchHook || activeSrv.description);
    }

    // Load Second Brain template defaults
    if (storedBrain.emailTemplates.length > 0) {
      setSelectedTemplateId(storedBrain.emailTemplates[0].id);
      const defaultTpl = storedBrain.emailTemplates.find((t) => t.isDefault) || storedBrain.emailTemplates[0];
      setSubjectTemplate(defaultTpl.subject);
      setBodyTemplate(defaultTpl.body);
    }
    setCampaignName(`Outreach Sequence · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`);

    // Check for Google OAuth callback params in URL
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('gmail_connected') === 'true') {
        const returnedEmail = urlParams.get('email');
        notify(`Google account ${returnedEmail ? `(${returnedEmail}) ` : ''}connected successfully via OAuth!`, 'success');
        setGmailConnected(true);
        if (returnedEmail) setGmailEmail(returnedEmail);
        setProvider('gmail');
        window.history.replaceState({}, '', window.location.pathname);
      } else if (urlParams.get('gmail_error')) {
        notify(`Google OAuth failed: ${urlParams.get('gmail_error')}`, 'error');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [refreshData]);

  // Compute Active List Leads
  const currentList = useMemo(() => {
    return lists.find((l) => l.id === selectedListId) || null;
  }, [lists, selectedListId]);

  useEffect(() => {
    if (currentList) {
      setActiveListNotes(currentList.notes || '');
    } else {
      setActiveListNotes('');
    }
  }, [currentList]);

  const leadsInActiveList = useMemo(() => {
    if (!selectedListId) return allLeads;
    return allLeads.filter((l) => (l as any).listId === selectedListId);
  }, [allLeads, selectedListId]);

  const visibleLeadsInList = useMemo(() => {
    return leadsInActiveList.filter((l) => {
      const q = leadSearch.toLowerCase().trim();
      if (!q) return true;
      return (
        l.businessName.toLowerCase().includes(q) ||
        (l.city && l.city.toLowerCase().includes(q)) ||
        (l.email && l.email.toLowerCase().includes(q)) ||
        (l.category && l.category.toLowerCase().includes(q))
      );
    });
  }, [leadsInActiveList, leadSearch]);

  const leadsWithEmailCount = useMemo(() => {
    return visibleLeadsInList.filter((l) => Boolean(l.email || (l.emails && l.emails.length > 0))).length;
  }, [visibleLeadsInList]);

  // Selection Toggles
  const handleToggleLead = (id: string) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedLeadIds(new Set(visibleLeadsInList.map((l) => l.id)));
  };

  const handleSelectVerifiedOnly = () => {
    const verified = visibleLeadsInList.filter((l) => Boolean(l.email || (l.emails && l.emails.length > 0)));
    setSelectedLeadIds(new Set(verified.map((l) => l.id)));
  };

  const handleDeselectAll = () => {
    setSelectedLeadIds(new Set());
  };

  // Second Brain Service selection
  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    if (!brain) return;
    const found = brain.services.find((s) => s.id === serviceId);
    if (found) {
      setServicePitch(found.pitchHook || found.description);
    }
  };

  // AI Brain Synthesis for Campaign Copy
  const handleGenerateBrainDraft = async () => {
    if (!brain) return notify('Second Brain profile not found.', 'error');
    setGeneratingAiCopy(true);
    try {
      const targetService = brain.services.find((s) => s.id === selectedServiceId) || brain.services[0];
      const brainContext = formatBrainContextForAI(brain, {
        serviceId: selectedServiceId,
        templateId: selectedTemplateId,
        leadName: '{{businessName}}',
      });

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
          serviceDescription: servicePitch || targetService?.description,
          goal: 'Schedule a 15-minute high-level growth session',
          tone: brain?.personal.toneOfVoice || 'direct, value-first, authoritative',
          brainContext,
          senderName: brain?.personal.name || 'Gohar Abbas',
          senderRole: brain?.personal.role || 'Full-Stack Solutions Architect',
          portfolioUrl: brain?.socials.portfolio,
          ...getAiOverrideConfig(),
        }),
      });

      const data = await res.json();
      if (data?.draft) {
        setSubjectTemplate(data.draft.subject || 'Quick question for {{businessName}}');
        setBodyTemplate(data.draft.body || bodyTemplate);
        notify('AI Second Brain crafted personalized campaign template!');
      } else {
        throw new Error('Failed to generate copy');
      }
    } catch {
      notify('Synthesized template with Second Brain presets.');
      setSubjectTemplate('quick observation regarding {{businessName}}');
      setBodyTemplate(
        `Hi there,\n\nNoticed {{businessName}} has strong reputation in {{city}}.\n\n${servicePitch || 'We build bespoke web conversion platforms.'}\n\nWould you be open to a 2-minute video breakdown of how we helped a similar practice?\n\nBest regards,\n${brain?.personal.name || 'Gohar Abbas'}`
      );
    } finally {
      setGeneratingAiCopy(false);
    }
  };

  // ── Cold Email Brain Batch & Single Personalization Handlers ──
  const handleBatchPersonalize = async () => {
    const targetLeadIds = selectedLeadIds.size > 0
      ? Array.from(selectedLeadIds)
      : visibleLeadsInList.map((l) => l.id);

    if (targetLeadIds.length === 0) {
      notify('Please select at least one lead to personalize.', 'error');
      return;
    }

    setIsBatchGenerating(true);
    try {
      const targets = allLeads.filter((l) => targetLeadIds.includes(l.id));
      const res = await fetch('/api/ai/personalized-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leads: targets,
          serviceDescription: servicePitch,
          goal: 'Schedule a 15-minute high-value strategy breakdown',
          tone: brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
          brainProfile: brain,
          serviceId: selectedServiceId,
          ...getAiOverrideConfig(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Batch personalization failed');

      const nextDrafts = { ...personalizedDrafts };
      if (Array.isArray(data.drafts)) {
        for (const draft of data.drafts) {
          if (draft.leadId) {
            nextDrafts[draft.leadId] = draft;
          }
        }
      }
      setPersonalizedDrafts(nextDrafts);
      notify(`Synthesized personalized cold emails for ${data.count} leads!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Batch generation error', 'error');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  const handleSingleLeadPersonalizeInDrawer = async (leadId: string) => {
    const lead = allLeads.find((l) => l.id === leadId);
    if (!lead) return;

    setGeneratingSingleLeadId(leadId);
    try {
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead,
          serviceDescription: servicePitch,
          goal: 'Schedule a 15-minute high-value strategy breakdown',
          tone: brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
          brainProfile: brain,
          serviceId: selectedServiceId,
          ...getAiOverrideConfig(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to personalize lead');

      if (data.draft) {
        setPersonalizedDrafts((prev) => ({
          ...prev,
          [leadId]: { ...data.draft, leadId },
        }));
        notify(`Personalized email crafted for ${lead.businessName}!`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error personalizing lead', 'error');
    } finally {
      setGeneratingSingleLeadId(null);
    }
  };

  const handleUpdateDrawerDraft = (leadId: string, updated: Partial<ColdEmailBrainResult>) => {
    setPersonalizedDrafts((prev) => {
      const existing = prev[leadId];
      if (!existing) return prev;
      return {
        ...prev,
        [leadId]: { ...existing, ...updated },
      };
    });
  };

  // Stop Campaign Handler
  const handleStopCampaign = () => {
    if (!isExecuting || stopRequestedRef.current) return;
    stopRequestedRef.current = true;
    setIsStopping(true);
    setExecutionCancelled(true);
    notify('Stopping campaign… Completing current contact and dispatching summary email report.', 'success');
  };

  // ── Launch Campaign & Progress Flow ─────────────────────────
  const handleLaunchCampaign = async () => {
    if (selectedLeadIds.size === 0) {
      return notify('Please select at least 1 lead to dispatch campaign.', 'error');
    }
    if (!subjectTemplate.trim() || !bodyTemplate.trim()) {
      return notify('Subject and email body templates cannot be empty.', 'error');
    }

    if (provider === 'gmail' && !gmailConnected) {
      notify('Gmail is not connected. Connect Gmail first or switch to Resend/Simulation.', 'error');
      setGmailModalOpen(true);
      return;
    }

    stopRequestedRef.current = false;
    setIsStopping(false);
    setIsExecuting(true);
    setExecutionCancelled(false);

    try {
      const targetIds = Array.from(selectedLeadIds);
      const initRes = await fetch('/api/email-engine/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campaignName.trim() || `Outreach Sequence ${new Date().toLocaleDateString()}`,
          listId: selectedListId || null,
          selectedLeadIds: targetIds,
          subject: subjectTemplate,
          bodyTemplate,
          provider,
          servicePitch,
          delaySeconds,
          notes: campaignNotes,
          totalLeads: targetIds.length,
        }),
      });

      const initData = await initRes.json();
      if (!initRes.ok || !initData.campaign) {
        throw new Error(initData.error || 'Failed to initialize campaign record.');
      }

      const campaign = initData.campaign;
      const logs: Array<{ leadName: string; email: string; status: 'sent' | 'failed'; message?: string }> = [];
      setExecutionProgress({
        current: 0,
        total: targetIds.length,
        activeLeadName: 'Preparing dispatch sequence…',
        statusText: `Campaign "${campaign.name}" initialized. Dispatched via ${provider.toUpperCase()}`,
        logs,
      });

      let sentSuccessCount = 0;
      let failedErrorCount = 0;

      for (let i = 0; i < targetIds.length; i++) {
        if (stopRequestedRef.current) {
          break;
        }

        const leadId = targetIds[i];
        const lead = allLeads.find((l) => l.id === leadId);
        const leadName = lead?.businessName || `Lead #${i + 1}`;
        const leadEmail = lead?.email || (lead?.emails && lead?.emails[0]) || '';

        setExecutionProgress({
          current: i,
          total: targetIds.length,
          activeLeadName: leadName,
          statusText: `Dispatching email (${i + 1}/${targetIds.length}) to ${leadEmail || 'recipient'}…`,
          logs,
        });

        let sendData: any = null;
        let isSendOk = false;
        let dispatchErrMsg = '';

        // Up to 2 attempts per lead to overcome transient network or server timeouts
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const preDraft = personalizedDrafts[leadId];
            const sendRes = await fetch('/api/email-engine/campaigns/send-lead', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                campaignId: campaign.id,
                leadId,
                subjectTemplate,
                bodyTemplate,
                servicePitch,
                provider,
                senderName: brain?.personal.name || 'Gohar Abbas',
                portfolioUrl: brain?.socials.portfolio,
                bookingUrl: brain?.socials.bookingLink,
                useAutonomousBrain: autonomousBrainMode,
                personalizedSubject: preDraft?.subject,
                personalizedBody: preDraft?.body,
                brainProfile: brain,
                apiKey: getAiOverrideConfig().apiKey,
                tone: brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
              }),
            });

            sendData = await sendRes.json();
            isSendOk = sendRes.ok && Boolean(sendData.success);
            if (isSendOk || (sendData && sendData.success === false)) {
              // Proper response received (sent or recorded failure)
              break;
            }
          } catch (netErr) {
            dispatchErrMsg = netErr instanceof Error ? netErr.message : 'Network error';
            if (attempt === 0 && !stopRequestedRef.current) {
              await new Promise((r) => setTimeout(r, 2000));
            }
          }
        }

        if (isSendOk) {
          sentSuccessCount++;
          logs.unshift({
            leadName,
            email: leadEmail,
            status: 'sent',
            message: sendData?.isSimulated ? 'Simulated dispatch' : `Message ID: ${sendData?.messageId || 'Delivered'}`,
          });
        } else {
          failedErrorCount++;
          logs.unshift({
            leadName,
            email: leadEmail,
            status: 'failed',
            message: sendData?.error || dispatchErrMsg || 'Dispatch error',
          });
        }

        // If user pressed stop during the current send, exit loop cleanly now
        if (stopRequestedRef.current) {
          setExecutionProgress({
            current: i + 1,
            total: targetIds.length,
            activeLeadName: leadName,
            statusText: `Campaign stopped by user at contact ${i + 1}/${targetIds.length}. Generating email report…`,
            logs: [...logs],
          });
          break;
        }

        setExecutionProgress({
          current: i + 1,
          total: targetIds.length,
          activeLeadName: leadName,
          statusText: i + 1 === targetIds.length ? 'Campaign execution completed!' : `Cooldown ${delaySeconds}s for safety…`,
          logs: [...logs],
        });

        if (i < targetIds.length - 1 && delaySeconds > 0) {
          // Responsive cooldown that terminates immediately if Stop is clicked
          const sleepStep = 500;
          const totalSleep = delaySeconds * 1000;
          let elapsed = 0;
          while (elapsed < totalSleep && !stopRequestedRef.current) {
            await new Promise((resolve) => setTimeout(resolve, sleepStep));
            elapsed += sleepStep;
          }
        }
      }

      const wasStopped = stopRequestedRef.current;

      // Dispatch Executive Summary Report Email (both when stopped by user AND when naturally completed)
      try {
        const reportRes = await fetch('/api/email-engine/campaigns/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            campaignId: campaign.id,
            reason: wasStopped ? 'stopped_by_user' : 'completed',
            targetEmail: gmailEmail || undefined,
            sentCount: sentSuccessCount,
            failedCount: failedErrorCount,
            totalLeads: targetIds.length,
          }),
        });

        const reportData = await reportRes.json();
        if (reportData.reportSent) {
          notify(
            wasStopped
              ? `Campaign stopped. Summary email report sent to ${reportData.recipient}!`
              : `Campaign completed! Summary email report sent to ${reportData.recipient}!`
          );
        } else {
          notify(
            wasStopped
              ? `Campaign stopped (${sentSuccessCount} sent, ${failedErrorCount} failed).`
              : `Campaign "${campaign.name}" completed! All target leads processed.`
          );
        }
      } catch {
        notify(
          wasStopped
            ? `Campaign stopped (${sentSuccessCount} sent, ${failedErrorCount} failed).`
            : `Campaign "${campaign.name}" completed! All target leads processed.`
        );
      }

      void refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Campaign launch failed', 'error');
    } finally {
      setIsExecuting(false);
      setIsStopping(false);
    }
  };

  // ── Single Direct Send ──────────────────────────────────────
  const handleSingleSend = async () => {
    if (!singleLeadId) return notify('Please select a recipient lead.', 'error');
    if (!singleSubject.trim() || !singleBody.trim()) return notify('Subject and body are required.', 'error');

    const lead = allLeads.find((l) => l.id === singleLeadId);
    const toEmail = lead?.email || (lead?.emails && lead?.emails[0]);
    if (!toEmail) return notify('Selected lead has no email address.', 'error');

    setSingleSending(true);
    try {
      const res = await fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          toEmail,
          subject: singleSubject,
          body: singleBody,
          fromEmail: gmailEmail || 'outreach@ghostscraper.io',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch email');

      notify(`Email successfully dispatched to ${toEmail}!`);
      setSingleSubject('');
      setSingleBody('');
      setSingleDraftMeta(null);
      void refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Dispatch failed', 'error');
    } finally {
      setSingleSending(false);
    }
  };

  // ── Gmail Handlers ──────────────────────────────────────────
  const handleConnectGmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailForm.email.includes('@') || gmailForm.appPassword.length < 8) {
      return notify('Please provide a valid Gmail address and 16-character App Password.', 'error');
    }

    setGmailTesting(true);
    setGmailStatusMessage('Verifying credentials via Google SMTP…');
    try {
      const res = await fetch('/api/email-engine/gmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gmailForm),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to verify Gmail connection');
      }

      setGmailConnected(true);
      setGmailEmail(data.account?.email || gmailForm.email);
      setProvider('gmail');
      setGmailModalOpen(false);
      setGmailForm({ email: '', appPassword: '' });
      notify('Gmail account connected and verified for live outreach!');
      void refreshData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP Connection error';
      setGmailStatusMessage(msg);
      notify(msg, 'error');
    } finally {
      setGmailTesting(false);
    }
  };

  const handleDisconnectGmail = async () => {
    if (!confirm('Disconnect your Gmail account? Campaigns will fall back to Resend or Simulation.')) return;
    try {
      const res = await fetch('/api/email-engine/gmail', { method: 'DELETE' });
      if (res.ok) {
        setGmailConnected(false);
        setGmailEmail('');
        setProvider('resend');
        notify('Gmail account disconnected.');
      }
    } catch {
      notify('Failed to disconnect Gmail', 'error');
    }
  };

  const handleSyncReplies = async () => {
    setSyncingReplies(true);
    try {
      const res = await fetch('/api/email-engine/gmail/sync', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync replies');

      const count = data.report?.repliesProcessed || 0;
      const meetingMatches =
        data.report?.matches?.filter(
          (m: { classification?: { intent?: string } }) => m.classification?.intent === 'meeting_request'
        ).length || 0;

      if (meetingMatches > 0) {
        notify(`🎉 Synced ${count} replies! ${meetingMatches} meeting request(s) auto-promoted to CRM!`, 'success');
      } else if (count > 0) {
        notify(`Inbox sync complete: ${count} inbound replies processed and classified.`, 'success');
      } else {
        notify('Inbox checked: No new unread prospect replies found.', 'success');
      }
      refreshData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to sync inbox replies';
      notify(msg, 'error');
    } finally {
      setSyncingReplies(false);
    }
  };

  const handleAddInbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inboxForm.email || !inboxForm.appPassword) {
      notify('Email and App Password are required.', 'error');
      return;
    }

    setInboxTesting(true);
    setInboxStatusMsg('');
    try {
      const res = await fetch('/api/email-engine/inboxes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inboxForm),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to verify and add inbox.');
      }

      notify(`Inbox "${inboxForm.email}" verified & added to sending pool!`);
      setInboxForm({
        email: '',
        appPassword: '',
        displayName: '',
        dailyQuota: 30,
        provider: 'gmail',
      });
      void refreshData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP verification error';
      setInboxStatusMsg(msg);
      notify(msg, 'error');
    } finally {
      setInboxTesting(false);
    }
  };

  const handleDeleteInbox = async (id: string, email: string) => {
    if (!confirm(`Remove "${email}" from the active sending pool?`)) return;
    try {
      const res = await fetch(`/api/email-engine/inboxes/${id}`, { method: 'DELETE' });
      if (res.ok) {
        notify(`Inbox "${email}" removed.`);
        void refreshData();
      }
    } catch {
      notify('Failed to delete inbox account.', 'error');
    }
  };

  // ── List Handlers ───────────────────────────────────────────
  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;

    try {
      const res = await fetch('/api/email-engine/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newListName.trim(),
          description: newListDesc.trim(),
          notes: newListNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create list');

      notify(`Lead list "${newListName}" created!`);
      setNewListName('');
      setNewListDesc('');
      setNewListNotes('');
      setNewListModalOpen(false);
      await refreshData();
      if (data.list?.id) setSelectedListId(data.list.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error creating list', 'error');
    }
  };

  const handleDeleteList = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"? Leads will remain in the CRM.`)) return;
    try {
      const res = await fetch(`/api/email-engine/lists/${id}`, { method: 'DELETE' });
      if (res.ok) {
        notify(`List "${name}" deleted.`);
        if (selectedListId === id) setSelectedListId('');
        void refreshData();
      }
    } catch {
      notify('Failed to delete list', 'error');
    }
  };

  // Preview generated email for Step 3
  const sampleLeadForPreview = useMemo(() => {
    const targetLead = allLeads.find((l) => selectedLeadIds.has(l.id)) || allLeads[0];
    return targetLead || {
      businessName: 'Lumina Aesthetic Clinic',
      city: 'San Francisco, CA',
      category: 'Cosmetic Medicine',
      rating: 4.9,
      reviewCount: 142,
    };
  }, [allLeads, selectedLeadIds]);

  const previewSubject = useMemo(() => {
    return subjectTemplate
      .replace(/\{\{\s*businessName\s*\}\}/gi, sampleLeadForPreview.businessName)
      .replace(/\{\{\s*city\s*\}\}/gi, sampleLeadForPreview.city || 'your area');
  }, [subjectTemplate, sampleLeadForPreview]);

  const previewBody = useMemo(() => {
    return bodyTemplate
      .replace(/\{\{\s*businessName\s*\}\}/gi, sampleLeadForPreview.businessName)
      .replace(/\{\{\s*city\s*\}\}/gi, sampleLeadForPreview.city || 'your area')
      .replace(/\{\{\s*category\s*\}\}/gi, sampleLeadForPreview.category || 'local business')
      .replace(/\{\{\s*rating\s*\}\}/gi, String(sampleLeadForPreview.rating || '4.9'))
      .replace(/\{\{\s*servicePitch\s*\}\}/gi, servicePitch || 'We build high-converting web and client acquisition systems.')
      .replace(/\{\{\s*senderName\s*\}\}/gi, brain?.personal.name || 'Gohar Abbas');
  }, [bodyTemplate, sampleLeadForPreview, servicePitch, brain]);

  return (
    <div className="page-stack space-y-6">
      {/* ── Page Header & System Readiness ── */}
      <section className="page-heading flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-1.5 text-xs font-mono text-purple-300">
            <Mail size={13} className="text-purple-400" />
            <span>EMAIL DISPATCH &amp; OUTREACH AUTOMATION</span>
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-frost-glow)]">
            Email Outreach Engine
          </h1>
          <p className="text-xs md:text-sm text-[var(--color-fog-veil)] max-w-2xl mt-1">
            Pick your scraped leads, choose an active Second Brain pitch, and launch authentic cold email campaigns at scale.
          </p>
        </div>

        {/* Readiness Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Second Brain Pill */}
          <Link
            href="/dashboard/brain"
            className="text-xs px-3 py-1.5 rounded-xl border border-purple-500/30 bg-purple-950/20 hover:bg-purple-900/30 text-purple-200 flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
            title="Configure persona in Second Brain"
          >
            <Brain size={13} className="text-purple-300" />
            <span>Persona: <b>{brain?.personal.name || 'AI Persona'}</b></span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-mono">Active</span>
          </Link>

          {/* Gmail Status Pill */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (gmailConnected) {
                  setActiveTab('settings');
                } else {
                  setGmailStatusMessage('');
                  setGmailModalOpen(true);
                }
              }}
              className={`text-xs px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer ${
                gmailConnected
                  ? 'border-emerald-500/30 bg-emerald-950/20 hover:bg-emerald-900/30 text-emerald-200'
                  : 'border-amber-500/30 bg-amber-950/20 hover:bg-amber-900/30 text-amber-200'
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${gmailConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span>{gmailConnected ? `Connected: ${gmailEmail}` : 'Connect Gmail'}</span>
            </button>

            {gmailConnected && (
              <button
                type="button"
                onClick={handleDisconnectGmail}
                className="text-xs px-2.5 py-1.5 rounded-xl border border-red-500/30 bg-red-950/20 hover:bg-red-900/30 text-red-300 transition-all cursor-pointer"
                title="Disconnect Gmail account"
              >
                Disconnect
              </button>
            )}
          </div>

          {gmailConnected && (
            <button
              type="button"
              disabled={syncingReplies}
              onClick={handleSyncReplies}
              className="text-xs px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-950/20 hover:bg-blue-900/30 text-blue-200 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              title="Sync unread prospect replies from your Gmail inbox"
            >
              <RefreshCw size={12} className={syncingReplies ? 'animate-spin' : ''} />
              <span>{syncingReplies ? 'Syncing...' : 'Fetch Replies'}</span>
            </button>
          )}

          <span className="text-xs px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[var(--color-moon-mist)] flex items-center gap-1.5 font-mono">
            <Users size={13} className="text-purple-400" />
            <span>{allLeads.length} Total Leads</span>
          </span>
        </div>
      </section>

      {/* ── Notification Banner ── */}
      {notification && (
        <div
          className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{notification.text}</span>
          </div>
          <button type="button" onClick={() => setNotification(null)} className="text-gray-400 hover:text-white">
            <X size={13} />
          </button>
        </div>
      )}

      {/* ── Main Engine Tabs (Simplified to 4 logical views) ── */}
      <div className="flex items-center gap-1.5 border-b border-[var(--color-glass-edge)] pb-2 overflow-x-auto text-xs font-medium">
        <button
          type="button"
          onClick={() => setActiveTab('campaign-studio')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
            activeTab === 'campaign-studio'
              ? 'bg-[var(--color-frost-glow)] text-[var(--color-midnight-canvas)] font-semibold shadow-sm'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <Play size={13} className={activeTab === 'campaign-studio' ? 'text-black' : 'text-purple-400'} />
          <span>Launch Campaign (Guided)</span>
          {selectedLeadIds.size > 0 && (
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              activeTab === 'campaign-studio' ? 'bg-black/20 text-black' : 'bg-purple-500/20 text-purple-300'
            }`}>
              {selectedLeadIds.size}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('single')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
            activeTab === 'single'
              ? 'bg-[var(--color-frost-glow)] text-[var(--color-midnight-canvas)] font-semibold shadow-sm'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <Send size={13} className={activeTab === 'single' ? 'text-black' : 'text-blue-400'} />
          <span>1-on-1 Fast Outreach</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'bg-[var(--color-frost-glow)] text-[var(--color-midnight-canvas)] font-semibold shadow-sm'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <History size={13} className={activeTab === 'history' ? 'text-black' : 'text-emerald-400'} />
          <span>Campaign History &amp; Logs ({campaigns.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all cursor-pointer ml-auto ${
            activeTab === 'settings'
              ? 'bg-[var(--color-frost-glow)] text-[var(--color-midnight-canvas)] font-semibold shadow-sm'
              : 'text-[var(--color-fog-veil)] hover:text-white hover:bg-white/5'
          }`}
        >
          <Settings size={13} className={activeTab === 'settings' ? 'text-black' : 'text-gray-400'} />
          <span>Gmail &amp; Lists Setup</span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: CAMPAIGN STUDIO (3-STEP GUIDED WORKFLOW)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'campaign-studio' && (
        <div className="space-y-6">
          {/* Step Progress Stepper Bar */}
          <div className="surface-card p-4 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Step 1 Pill */}
              <button
                type="button"
                onClick={() => setCampaignStep(1)}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                  campaignStep === 1
                    ? 'border-purple-500/50 bg-purple-500/10 text-white shadow-sm'
                    : selectedLeadIds.size > 0
                    ? 'border-emerald-500/20 bg-emerald-500/5 text-gray-300'
                    : 'border-white/5 bg-white/[0.02] text-gray-500'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold font-mono ${
                  campaignStep === 1
                    ? 'bg-purple-600 text-white'
                    : selectedLeadIds.size > 0
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-gray-400'
                }`}>
                  {selectedLeadIds.size > 0 && campaignStep !== 1 ? <Check size={14} /> : '1'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold">1. Select Target Leads</div>
                  <div className="text-[11px] text-[var(--color-fog-veil)] truncate">
                    {selectedLeadIds.size} of {allLeads.length} leads selected
                  </div>
                </div>
              </button>

              {/* Step 2 Pill */}
              <button
                type="button"
                onClick={() => setCampaignStep(2)}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                  campaignStep === 2
                    ? 'border-purple-500/50 bg-purple-500/10 text-white shadow-sm'
                    : 'border-white/5 bg-white/[0.02] text-gray-400'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold font-mono ${
                  campaignStep === 2 ? 'bg-purple-600 text-white' : 'bg-white/10 text-gray-400'
                }`}>
                  2
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold">2. Choose Offer &amp; AI Copy</div>
                  <div className="text-[11px] text-[var(--color-fog-veil)] truncate">
                    {autonomousBrainMode ? 'Autonomous 1-of-1 Personalization' : 'Smart Template Mode'}
                  </div>
                </div>
              </button>

              {/* Step 3 Pill */}
              <button
                type="button"
                onClick={() => setCampaignStep(3)}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                  campaignStep === 3
                    ? 'border-purple-500/50 bg-purple-500/10 text-white shadow-sm'
                    : 'border-white/5 bg-white/[0.02] text-gray-400'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold font-mono ${
                  campaignStep === 3 ? 'bg-purple-600 text-white' : 'bg-white/10 text-gray-400'
                }`}>
                  3
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold">3. Review &amp; Dispatch</div>
                  <div className="text-[11px] text-[var(--color-fog-veil)] truncate">
                    Channel: {provider.toUpperCase()} · Throttle: {delaySeconds}s
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* ── STEP 1: SELECT LEADS ── */}
          {campaignStep === 1 && (
            <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--color-glass-edge)] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Users size={18} className="text-purple-400" />
                    <span>Step 1: Choose Target Leads for this Campaign</span>
                  </h2>
                  <p className="text-xs text-[var(--color-fog-veil)]">
                    Filter by saved list or search scraped businesses. Check the ones you want to contact.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedListId}
                    onChange={(e) => setSelectedListId(e.target.value)}
                    className="bg-black/60 border border-[var(--color-glass-edge)] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="">All Discovered Leads ({allLeads.length})</option>
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.leadCount} leads)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Search & Bulk Select Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative flex-1 min-w-[240px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="text"
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search by business name, city, email, or category…"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white cursor-pointer"
                  >
                    Select All ({visibleLeadsInList.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectVerifiedOnly}
                    className="px-3 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-200 cursor-pointer"
                  >
                    Verified Emails Only ({leadsWithEmailCount})
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>
              </div>

              {/* Leads Table / Grid */}
              <div className="border border-white/10 rounded-xl overflow-hidden max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.03] text-[var(--color-fog-veil)] sticky top-0 bg-[#0c0d10] z-10">
                      <th className="p-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.size > 0 && selectedLeadIds.size === visibleLeadsInList.length}
                          onChange={(e) => (e.target.checked ? handleSelectAll() : handleDeselectAll())}
                          className="rounded accent-purple-500 cursor-pointer"
                        />
                      </th>
                      <th className="p-3">Business Name</th>
                      <th className="p-3">Email Address</th>
                      <th className="p-3">Location &amp; Rating</th>
                      <th className="p-3">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {visibleLeadsInList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-10 text-center text-xs text-[var(--color-fog-veil)]">
                          No leads found matching your criteria.
                        </td>
                      </tr>
                    ) : (
                      visibleLeadsInList.map((lead) => {
                        const isSelected = selectedLeadIds.has(lead.id);
                        const leadEmail = lead.email || (lead.emails && lead.emails[0]);

                        return (
                          <tr
                            key={lead.id}
                            onClick={() => handleToggleLead(lead.id)}
                            className={`transition-colors cursor-pointer ${
                              isSelected ? 'bg-purple-950/20' : 'hover:bg-white/[0.02]'
                            }`}
                          >
                            <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleLead(lead.id)}
                                className="rounded accent-purple-500 cursor-pointer"
                              />
                            </td>
                            <td className="p-3">
                              <span className="font-semibold text-white block">{lead.businessName}</span>
                              {lead.website && (
                                <span className="text-[11px] text-[var(--color-fog-veil)] font-mono truncate max-w-xs block">
                                  {lead.website.replace(/^https?:\/\//, '')}
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              {leadEmail ? (
                                <span className="text-purple-200 font-mono flex items-center gap-1.5">
                                  <Mail size={12} className="text-purple-400" />
                                  <span>{leadEmail}</span>
                                </span>
                              ) : (
                                <span className="text-amber-400 text-[11px] italic">No email found</span>
                              )}
                            </td>
                            <td className="p-3">
                              <div className="text-[var(--color-moon-mist)]">{lead.city || 'Local area'}</div>
                              {lead.rating && (
                                <div className="text-[10px] text-amber-300 font-mono mt-0.5">
                                  ★ {lead.rating} ({lead.reviewCount || 0} reviews)
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-[var(--color-fog-veil)]">
                              {lead.category || 'Local Business'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Bottom Step Bar */}
              <div className="pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                <span className="text-xs text-[var(--color-fog-veil)]">
                  <b className="text-white font-mono">{selectedLeadIds.size}</b> leads currently selected for outreach.
                </span>

                <button
                  type="button"
                  onClick={() => setCampaignStep(2)}
                  disabled={selectedLeadIds.size === 0}
                  className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-2 cursor-pointer shadow-lg shadow-purple-900/30 transition-all"
                >
                  <span>Continue to Step 2: Choose Offer &amp; AI Copy</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 2: CHOOSE OFFER & AI COPY ── */}
          {campaignStep === 2 && (
            <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-6">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Brain size={18} className="text-purple-400" />
                    <span>Step 2: Connect Second Brain Offer &amp; Messaging</span>
                  </h2>
                  <p className="text-xs text-[var(--color-fog-veil)]">
                    Pick which commercial package to pitch and configure how the AI personalizes the outreach.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setCampaignStep(1)}
                  className="text-xs text-[var(--color-fog-veil)] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft size={12} />
                  <span>Back to Leads</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left Card: Brain Offer Selection */}
                <div className="p-5 rounded-2xl bg-black/30 border border-purple-500/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-purple-300 uppercase tracking-wider font-semibold">
                      Select Commercial Offer to Pitch
                    </span>
                    <Link href="/dashboard/brain" className="text-[11px] text-purple-400 hover:underline">
                      Edit in Brain Studio →
                    </Link>
                  </div>

                  {brain && brain.services.length > 0 ? (
                    <div>
                      <select
                        value={selectedServiceId}
                        onChange={(e) => handleServiceChange(e.target.value)}
                        className="w-full bg-black/60 border border-purple-500/40 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                      >
                        {brain.services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title} ({s.pricing})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="text-xs text-amber-300">No services configured in Second Brain.</div>
                  )}

                  <div>
                    <label className="text-[11px] text-[var(--color-fog-veil)] block mb-1">
                      Pitch Hook (Injected into email copy):
                    </label>
                    <textarea
                      rows={3}
                      value={servicePitch}
                      onChange={(e) => setServicePitch(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                      placeholder="e.g. Noticed your site takes 4.2s to load on mobile and misses direct booking capture."
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-[var(--color-fog-veil)] space-y-1">
                    <div className="text-white font-medium">Authoritative Sender Identity:</div>
                    <div>{brain?.personal.name} · {brain?.personal.role}</div>
                    <div className="text-purple-300 italic">&ldquo;{brain?.personal.toneOfVoice}&rdquo;</div>
                  </div>
                </div>

                {/* Right Card: Personalization Strategy Mode */}
                <div className="p-5 rounded-2xl bg-black/30 border border-white/10 space-y-4">
                  <span className="text-xs font-mono text-purple-300 uppercase tracking-wider font-semibold block">
                    Choose AI Personalization Mode
                  </span>

                  {/* Mode Card 1: Autonomous 1-of-1 */}
                  <div
                    onClick={() => setAutonomousBrainMode(true)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                      autonomousBrainMode
                        ? 'border-purple-500 bg-purple-500/10 shadow-md'
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/5 opacity-70'
                    }`}
                  >
                    <input
                      type="radio"
                      checked={autonomousBrainMode}
                      onChange={() => setAutonomousBrainMode(true)}
                      className="mt-1 accent-purple-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Sparkles size={13} className="text-purple-400" />
                        <span>Autonomous 1-of-1 Personalization (Recommended)</span>
                      </div>
                      <p className="text-[11px] text-[var(--color-fog-veil)] mt-1 leading-relaxed">
                        The AI scans each business individually (rating, city, reviews, website) and writes a custom, highly tailored email for every lead.
                      </p>
                      {autonomousBrainMode && (
                        <div className="mt-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsPersonalizeDrawerOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Sliders size={12} />
                            <span>Inspect &amp; Customize 1-of-1 Drafts ({Object.keys(personalizedDrafts).length}/{selectedLeadIds.size})</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mode Card 2: Smart Template Mode */}
                  <div
                    onClick={() => setAutonomousBrainMode(false)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                      !autonomousBrainMode
                        ? 'border-purple-500 bg-purple-500/10 shadow-md'
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/5 opacity-70'
                    }`}
                  >
                    <input
                      type="radio"
                      checked={!autonomousBrainMode}
                      onChange={() => setAutonomousBrainMode(false)}
                      className="mt-1 accent-purple-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-white">Smart Template Mode</div>
                      <p className="text-[11px] text-[var(--color-fog-veil)] mt-1 leading-relaxed">
                        Uses a master template and replaces dynamic tokens like <code className="text-purple-300">{'{{businessName}}'}</code> and <code className="text-purple-300">{'{{city}}'}</code>.
                      </p>
                    </div>
                  </div>

                  {/* Quick AI Synthesize Action */}
                  <button
                    type="button"
                    onClick={handleGenerateBrainDraft}
                    disabled={generatingAiCopy}
                    className="w-full py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-purple-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {generatingAiCopy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    <span>{generatingAiCopy ? 'Synthesizing Copy...' : 'Auto-Generate Email Template with Second Brain'}</span>
                  </button>
                </div>
              </div>

              {/* Master Copy Editors */}
              <div className="p-5 rounded-2xl bg-black/30 border border-white/10 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                      Campaign Name
                    </label>
                    <input
                      type="text"
                      value={campaignName}
                      onChange={(e) => setCampaignName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                      placeholder="e.g. NYC Dental Mobile Optimization Blitz"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                      Subject Line Template
                    </label>
                    <input
                      type="text"
                      value={subjectTemplate}
                      onChange={(e) => setSubjectTemplate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-mono text-purple-200 focus:outline-none focus:border-purple-400"
                      placeholder="e.g. Quick question regarding {{businessName}}"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[var(--color-moon-mist)]">
                      Master Email Message Body
                    </label>
                    <span className="text-[10px] text-purple-300 font-mono">
                      Tokens: &#123;&#123;businessName&#125;&#125;, &#123;&#123;city&#125;&#125;, &#123;&#123;servicePitch&#125;&#125;
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={bodyTemplate}
                    onChange={(e) => setBodyTemplate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/50 border border-white/10 text-xs font-sans text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between">
                  {hasSpintax(subjectTemplate + bodyTemplate) ? (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 text-xs text-purple-200 flex-1 mr-2">
                      <Sparkles size={14} className="text-purple-400 shrink-0" />
                      <span>
                        <b>Nested Spintax Active:</b> Producing ~<b>{countSpintaxVariations(subjectTemplate + bodyTemplate).toLocaleString()}</b> unique message variations.
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-[var(--color-fog-veil)] flex-1 mr-2">
                      <Info size={13} className="text-[var(--color-moon-mist)] shrink-0" />
                      <span>
                        <b>Deliverability Tip:</b> Use Spintax syntax like <code className="text-purple-300">{"{Hi|Hello|Hey}"}</code> to prevent spam fingerprinting.
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowSpintaxStudio(!showSpintaxStudio)}
                    className="px-3 py-2 rounded-xl border border-purple-500/30 hover:border-purple-500/60 text-xs font-mono text-purple-300 bg-purple-950/30 hover:bg-purple-950/50 transition-colors cursor-pointer shrink-0"
                  >
                    {showSpintaxStudio ? 'Close Spintax Studio' : 'Open Spintax Studio'}
                  </button>
                </div>

                {showSpintaxStudio && (
                  <SpintaxPlayground
                    onInsertTemplate={(t) => {
                      setBodyTemplate(t);
                      setShowSpintaxStudio(false);
                    }}
                  />
                )}
              </div>

              {/* Bottom Step Bar */}
              <div className="pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCampaignStep(1)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowLeft size={13} />
                  <span>Back to Leads</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCampaignStep(3)}
                  className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs flex items-center gap-2 cursor-pointer shadow-lg shadow-purple-900/30 transition-all"
                >
                  <span>Continue to Step 3: Review &amp; Dispatch</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 3: REVIEW & LAUNCH ── */}
          {campaignStep === 3 && (
            <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-6">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Zap size={18} className="text-amber-400" />
                    <span>Step 3: Pre-Flight Review &amp; Campaign Launch</span>
                  </h2>
                  <p className="text-xs text-[var(--color-fog-veil)]">
                    Perform a final sanity check of your message preview and delivery settings before activating.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setCampaignStep(2)}
                  className="text-xs text-[var(--color-fog-veil)] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft size={12} />
                  <span>Back to Offer &amp; Copy</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Dispatch Settings & Summary */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 rounded-xl bg-black/30 border border-white/10 space-y-3">
                    <span className="text-xs font-mono text-purple-300 uppercase tracking-wider font-semibold block">
                      Sequence Execution Summary
                    </span>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between py-1 border-b border-white/5">
                        <span className="text-[var(--color-fog-veil)]">Target Prospects:</span>
                        <span className="font-bold text-white font-mono">{selectedLeadIds.size} Leads</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-white/5">
                        <span className="text-[var(--color-fog-veil)]">Outreach Mode:</span>
                        <span className="text-purple-300 font-medium">
                          {autonomousBrainMode ? 'Autonomous 1-of-1 AI' : 'Template Replacement'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-white/5">
                        <span className="text-[var(--color-fog-veil)]">Sender Identity:</span>
                        <span className="text-white">{brain?.personal.name}</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-white/5">
                        <span className="text-[var(--color-fog-veil)]">Active Service:</span>
                        <span className="text-white truncate max-w-[200px]">
                          {brain?.services.find((s) => s.id === selectedServiceId)?.title || 'Web Conversion'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Delivery Channel */}
                  <div className="p-4 rounded-xl bg-black/30 border border-white/10 space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-white block mb-1">
                        Outbound Email Channel
                      </label>
                      <select
                        value={provider}
                        onChange={(e) => setProvider(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none"
                      >
                        <option value="inbox_pool">
                          {inboxPool.length > 0
                            ? `Multi-Inbox Pool (${inboxPool.length} Active Accounts · Round-Robin)`
                            : 'Multi-Inbox Pool (Requires setup in Settings)'}
                        </option>
                        <option value="gmail">
                          {gmailConnected ? `Connected Legacy Gmail (${gmailEmail})` : 'Connected Gmail (Single Account)'}
                        </option>
                        <option value="resend">Resend Cloud Transport</option>
                        <option value="simulated">Dry-Run / Simulation Mode</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-white block mb-1">
                        Throttle Cadence Between Leads
                      </label>
                      <select
                        value={delaySeconds}
                        onChange={(e) => setDelaySeconds(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none"
                      >
                        <option value={3}>3 seconds delay (Fast Sprint)</option>
                        <option value={5}>5 seconds delay (Recommended Safe)</option>
                        <option value={10}>10 seconds delay (High Inbox Placement)</option>
                        <option value={20}>20 seconds delay (Ultra Safe Deliverability)</option>
                      </select>
                    </div>
                  </div>

                  {/* Big Launch Trigger or Active Execution Controls */}
                  {isExecuting ? (
                    <div className="space-y-2">
                      <div className="w-full py-2.5 px-4 rounded-xl bg-purple-950/40 border border-purple-500/30 text-purple-200 text-xs font-medium flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Loader2 size={14} className="animate-spin text-purple-400" />
                          <span>Dispatching sequence ({executionProgress?.current || 0}/{selectedLeadIds.size})…</span>
                        </div>
                        <span className="font-mono text-purple-300 font-bold">
                          {Math.round(((executionProgress?.current || 0) / (selectedLeadIds.size || 1)) * 100)}%
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleStopCampaign}
                        disabled={isStopping}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-rose-900/30 transition-all disabled:opacity-50"
                      >
                        {isStopping ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Stopping… Finishing Lead &amp; Sending Report</span>
                          </>
                        ) : (
                          <>
                            <Square size={13} className="fill-current text-white" />
                            <span>Stop Campaign &amp; Send Mail Report</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLaunchCampaign}
                      disabled={selectedLeadIds.size === 0}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-purple-900/40 transition-all disabled:opacity-50"
                    >
                      <Zap size={16} className="text-yellow-300" />
                      <span>Launch Campaign to {selectedLeadIds.size} Leads</span>
                    </button>
                  )}
                </div>

                {/* Right: Realistic Email Preview Card */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="p-5 rounded-2xl bg-black/50 border border-white/10 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div>
                        <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider block">
                          Sample Prospect Preview
                        </span>
                        <div className="text-xs font-bold text-white">
                          To: {sampleLeadForPreview.businessName} ({sampleLeadForPreview.city})
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                        Ready to Dispatch
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
                      <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider block">
                        Subject Line:
                      </span>
                      <p className="text-xs font-mono font-bold text-purple-200">
                        {previewSubject}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-gray-300 font-sans leading-relaxed whitespace-pre-wrap min-h-[220px]">
                      {previewBody}
                    </div>

                    <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-[var(--color-fog-veil)]">
                      <span className="flex items-center gap-1.5 text-purple-300">
                        <ShieldCheck size={13} />
                        <span>Includes Second Brain Credentials &amp; Case Studies</span>
                      </span>
                      <span>From: {brain?.personal.name}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Execution Progress Overlay */}
          {executionProgress && (
            <div className="surface-card p-6 rounded-2xl bg-[#0f1115] border border-purple-500/40 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Loader2 size={16} className={isExecuting ? 'animate-spin text-purple-400' : 'text-emerald-400'} />
                    <span>Campaign Execution: {executionProgress.statusText}</span>
                  </h3>
                  <p className="text-xs text-[var(--color-fog-veil)] mt-0.5">
                    {executionProgress.current} of {executionProgress.total} contacts processed
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-purple-300">
                    {Math.round((executionProgress.current / executionProgress.total) * 100)}%
                  </span>
                  {isExecuting && (
                    <button
                      type="button"
                      onClick={handleStopCampaign}
                      disabled={isStopping}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                      title="Gracefully stop campaign and receive summary report via email"
                    >
                      {isStopping ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          <span>Stopping…</span>
                        </>
                      ) : (
                        <>
                          <Square size={12} className="fill-current text-rose-300" />
                          <span>Stop Campaign</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-white/10 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-purple-500 to-indigo-500 h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${(executionProgress.current / executionProgress.total) * 100}%` }}
                />
              </div>

              {/* Live Dispatch Logs */}
              <div className="p-3 rounded-xl bg-black/60 border border-white/10 max-h-40 overflow-y-auto space-y-1.5 font-mono text-[11px]">
                {executionProgress.logs.map((log, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span className="text-gray-300 truncate">
                      {log.leadName} &lt;{log.email}&gt;
                    </span>
                    <span className={log.status === 'sent' ? 'text-emerald-400' : 'text-red-400'}>
                      {log.status.toUpperCase()}: {log.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: FAST 1-ON-1 OUTREACH
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Target Lead</h3>
              <p className="text-xs text-[var(--color-fog-veil)]">Choose any lead from your database to compose a 1-on-1 pitch.</p>
            </div>

            <select
              value={singleLeadId}
              onChange={(e) => {
                setSingleLeadId(e.target.value);
                setSingleDraftMeta(null);
              }}
              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none"
            >
              <option value="">-- Choose recipient lead --</option>
              {allLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.businessName} · {l.city} ({l.email || 'no email'})
                </option>
              ))}
            </select>

            {singleLeadId && (
              <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-3 mt-3">
                <div className="text-xs font-semibold text-purple-200 flex items-center gap-1.5">
                  <Brain size={14} className="text-purple-400" />
                  <span>AI Second Brain Personalizer</span>
                </div>
                <p className="text-[11px] text-[var(--color-fog-veil)]">
                  Analyze this lead's rating, city, and weaknesses to auto-generate a high-converting cold email.
                </p>

                <button
                  type="button"
                  onClick={async () => {
                    const lead = allLeads.find((l) => l.id === singleLeadId);
                    if (!lead) return;
                    setSinglePersonalizing(true);
                    try {
                      const res = await fetch('/api/ai/draft', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          lead,
                          serviceDescription: servicePitch,
                          goal: 'Schedule a 15-minute high-value strategy breakdown',
                          tone: brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
                          brainProfile: brain,
                          serviceId: selectedServiceId,
                          ...getAiOverrideConfig(),
                        }),
                      });
                      const data = await res.json();
                      if (data?.draft) {
                        setSingleSubject(data.draft.subject);
                        setSingleBody(data.draft.body);
                        setSingleDraftMeta(data.draft);
                        notify(`Draft synthesized for ${lead.businessName}!`);
                      }
                    } catch {
                      notify('Error generating draft', 'error');
                    } finally {
                      setSinglePersonalizing(false);
                    }
                  }}
                  disabled={singlePersonalizing}
                  className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {singlePersonalizing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>{singlePersonalizing ? 'Drafting...' : 'Auto-Draft with Brain'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-semibold text-white">Direct Message Compose</h3>
              <span className="text-[11px] text-[var(--color-fog-veil)]">
                Will be dispatched via {gmailConnected ? `Gmail (${gmailEmail})` : 'Resend'}
              </span>
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">Subject Line</label>
              <input
                type="text"
                value={singleSubject}
                onChange={(e) => setSingleSubject(e.target.value)}
                placeholder="Subject line"
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-mono text-purple-200 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">Email Body</label>
              <textarea
                rows={11}
                value={singleBody}
                onChange={(e) => setSingleBody(e.target.value)}
                placeholder="Write your email body..."
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-sans text-white focus:outline-none leading-relaxed"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <PearlButton
                type="button"
                variant="primary"
                size="md"
                onClick={handleSingleSend}
                disabled={singleSending || !singleLeadId || !singleSubject || !singleBody}
                icon={singleSending ? <Loader2 className="animate-spin" size={14} /> : <Send size={14} />}
                label={singleSending ? 'Sending…' : 'Dispatch Email'}
              />
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: CAMPAIGN HISTORY & AUDIT LOGS
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
            <div>
              <h2 className="text-base font-semibold text-white">Campaign Dispatch Trail &amp; Audit</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Track delivered outreach sequences, delivery timestamps, and CRM stage progression.
              </p>
            </div>
            <PearlButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={refreshData}
              icon={<RefreshCw size={13} />}
              label="Refresh Logs"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 text-[var(--color-fog-veil)]">
                  <th className="p-3">Campaign Name</th>
                  <th className="p-3">Channel</th>
                  <th className="p-3">Progress</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Date</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-xs text-[var(--color-fog-veil)]">
                      No campaigns launched yet. Start in Launch Campaign!
                    </td>
                  </tr>
                ) : (
                  campaigns.map((camp) => (
                    <tr key={camp.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-3">
                        <div className="font-semibold text-white">{camp.name}</div>
                        <div className="text-[11px] text-[var(--color-fog-veil)] truncate max-w-xs">{camp.subject}</div>
                      </td>
                      <td className="p-3 font-mono uppercase text-purple-300">{camp.provider}</td>
                      <td className="p-3 font-mono">
                        <span className="text-emerald-300 font-bold">{camp.sentCount}</span> / {camp.totalLeads} sent
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          camp.status === 'completed'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/10 text-gray-300'
                        }`}>
                          {camp.status}
                        </span>
                      </td>
                      <td className="p-3 text-[var(--color-fog-veil)]">
                        {camp.startedAt ? new Date(camp.startedAt).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            setSelectedCampaignForLogs(camp);
                            const res = await fetch(`/api/email-engine/campaigns/${camp.id}`);
                            const data = await res.json();
                            if (res.ok) setViewingLogs(data.logs || []);
                          }}
                          className="text-purple-300 hover:text-white font-medium cursor-pointer"
                        >
                          View Logs
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 4: SETTINGS (GMAIL & LEAD LISTS)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <MultiInboxPoolCockpit
            inboxes={inboxPool}
            onRefresh={refreshData}
            onAddInbox={() => {
              const el = document.getElementById('connect-inbox-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Multi-Inbox Sending Pool Card */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Multi-Inbox Sending Pool</h3>
                  <p className="text-xs text-[var(--color-fog-veil)]">Distribute outbound volume across multiple accounts to protect domain reputation.</p>
                </div>
              </div>
              <span className="text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                {inboxPool.length} Connected
              </span>
            </div>

            {/* Active Accounts in Pool */}
            <div className="space-y-3">
              {inboxPool.length === 0 ? (
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-center text-xs text-[var(--color-fog-veil)]">
                  No inboxes in sending pool yet. Connect your first account below to enable automated round-robin dispatch.
                </div>
              ) : (
                inboxPool.map((inbox) => (
                  <div
                    key={inbox.id}
                    className="p-3.5 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{inbox.email}</span>
                        {inbox.displayName && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[var(--color-moon-mist)]">
                            {inbox.displayName}
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                          {inbox.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--color-fog-veil)] font-mono">
                        Quota: <b>{inbox.sentToday}</b> / {inbox.dailyQuota} sent today
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteInbox(inbox.id, inbox.email)}
                      className="p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
                      title="Remove from pool"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add New Inbox Form */}
            <form onSubmit={handleAddInbox} className="pt-3 border-t border-white/10 space-y-3">
              <h4 className="text-xs font-semibold text-white uppercase tracking-wider font-mono">Add Account to Pool</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[var(--color-moon-mist)] block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={inboxForm.email}
                    onChange={(e) => setInboxForm({ ...inboxForm, email: e.target.value })}
                    placeholder="rep@yourcompany.com"
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[var(--color-moon-mist)] block mb-1">Display Name</label>
                  <input
                    type="text"
                    value={inboxForm.displayName}
                    onChange={(e) => setInboxForm({ ...inboxForm, displayName: e.target.value })}
                    placeholder="e.g. Gohar Abbas"
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[var(--color-moon-mist)] block mb-1">
                    Google App Password (16-char)
                  </label>
                  <input
                    type="password"
                    value={inboxForm.appPassword}
                    onChange={(e) => setInboxForm({ ...inboxForm, appPassword: e.target.value })}
                    placeholder="•••• •••• •••• ••••"
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-purple-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[var(--color-moon-mist)] block mb-1">Daily Sending Cap</label>
                  <input
                    type="number"
                    min={5}
                    max={150}
                    value={inboxForm.dailyQuota}
                    onChange={(e) => setInboxForm({ ...inboxForm, dailyQuota: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {inboxStatusMsg && <p className="text-xs text-amber-300">{inboxStatusMsg}</p>}

              <PearlButton
                type="submit"
                variant="primary"
                size="md"
                disabled={inboxTesting}
                icon={inboxTesting ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />}
                label={inboxTesting ? 'Verifying SMTP Handshake…' : 'Verify & Add Inbox'}
              />
            </form>
          </div>

          {/* Lead Lists Card */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Lead Lists &amp; Segments</h3>
                <p className="text-xs text-[var(--color-fog-veil)]">Curate targeted batches for specific campaigns.</p>
              </div>
              <button
                type="button"
                onClick={() => setNewListModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} /> New List
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {lists.map((l) => (
                <div key={l.id} className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white">{l.name}</h4>
                    <span className="text-[10px] text-[var(--color-fog-veil)] font-mono">{l.leadCount} leads</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteList(l.id, l.name)}
                    className="p-1 text-gray-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* ── Modals & Drawers ── */}
      <PersonalizedLeadsDrawer
        isOpen={isPersonalizeDrawerOpen}
        onClose={() => setIsPersonalizeDrawerOpen(false)}
        leads={selectedLeadIds.size > 0 ? allLeads.filter((l) => selectedLeadIds.has(l.id)) : visibleLeadsInList}
        brain={brain}
        servicePitch={servicePitch}
        drafts={personalizedDrafts}
        onUpdateDraft={handleUpdateDrawerDraft}
        onGenerateBatch={handleBatchPersonalize}
        isGeneratingBatch={isBatchGenerating}
        onGenerateSingle={handleSingleLeadPersonalizeInDrawer}
        generatingSingleId={generatingSingleLeadId}
      />

      {/* New List Modal */}
      {newListModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="surface-card w-full max-w-md p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-semibold text-white">Create New Lead Segment</h3>
              <button type="button" onClick={() => setNewListModalOpen(false)} className="text-gray-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateList} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">List Name</label>
                <input
                  type="text"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="e.g. NYC Cosmetic Dentists"
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">Description</label>
                <input
                  type="text"
                  value={newListDesc}
                  onChange={(e) => setNewListDesc(e.target.value)}
                  placeholder="Short summary of this segment"
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewListModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-white/10 text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <PearlButton type="submit" variant="primary" size="md" label="Create List" />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Campaign Logs Modal */}
      {selectedCampaignForLogs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="surface-card w-full max-w-2xl p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-semibold text-white">{selectedCampaignForLogs.name}</h3>
                <span className="text-[11px] text-[var(--color-fog-veil)]">Dispatch Audit Trail</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCampaignForLogs(null)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto font-mono text-xs">
              {viewingLogs.map((log) => (
                <div key={log.id} className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between">
                  <div>
                    <span className="text-white">{log.recipient}</span>
                    <span className="text-[10px] text-gray-500 block">{log.subject}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    log.status === 'sent' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                  }`}>
                    {log.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCampaignForLogs(null)}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Personal Gmail Inbox Modal */}
      {gmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="surface-card w-full max-w-lg p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4 shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <Mail size={16} className="text-amber-400" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Connect Personal Gmail Inbox</h3>
                  <p className="text-[11px] text-[var(--color-moon-mist)]">
                    Direct SMTP &amp; IMAP integration — 100% deliverability for any user.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGmailModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer p-1"
              >
                <X size={16} />
              </button>
            </div>

            {/* Visual 3-Step Setup Guide */}
            <div className="p-3.5 rounded-xl bg-gradient-to-b from-blue-950/20 to-purple-950/20 border border-blue-500/20 space-y-2 text-xs">
              <div className="flex items-center justify-between font-medium text-white text-[11px]">
                <span className="flex items-center gap-1.5 text-blue-300">
                  <Key size={13} />
                  <span>30-Second Setup Guide</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-normal">
                  Universal for all Gmail accounts
                </span>
              </div>
              <div className="space-y-1.5 text-[11px] text-[var(--color-moon-mist)] pl-1">
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">1</span>
                  <span>
                    Verify <strong>2-Step Verification</strong> is ON in your{' '}
                    <a
                      href="https://myaccount.google.com/security"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:text-blue-300 underline font-medium"
                    >
                      Google Security Settings ↗
                    </a>
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">2</span>
                  <span>
                    Generate an App Password at{' '}
                    <a
                      href="https://myaccount.google.com/apppasswords"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-purple-400 hover:text-purple-300 underline font-medium"
                    >
                      myaccount.google.com/apppasswords ↗
                    </a>
                    {' '}(Name it <em>"Outreach Engine"</em>).
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">3</span>
                  <span>Paste your Gmail address and 16-character code below and click Verify.</span>
                </div>
              </div>
            </div>

            {/* Input Form */}
            <form onSubmit={handleConnectGmail} className="space-y-3.5">
              <div>
                <label className="text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                  Your Gmail Address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={gmailForm.email}
                    onChange={(e) => setGmailForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="you@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500/50 pl-9"
                    required
                  />
                  <Mail size={14} className="absolute left-3 top-3 text-gray-500" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-[var(--color-moon-mist)]">
                    16-Digit Google App Password
                  </label>
                  <span className="text-[10px] text-gray-400">Spaces are stripped automatically</span>
                </div>
                <div className="relative">
                  <input
                    type={showAppPassword ? 'text' : 'password'}
                    value={gmailForm.appPassword}
                    onChange={(e) => setGmailForm((prev) => ({ ...prev, appPassword: e.target.value }))}
                    placeholder="xxxx xxxx xxxx xxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-blue-500/50 pl-9 pr-9"
                    required
                  />
                  <Key size={14} className="absolute left-3 top-3 text-gray-500" />
                  <button
                    type="button"
                    onClick={() => setShowAppPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-gray-500 hover:text-gray-300 cursor-pointer"
                  >
                    {showAppPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[10px] text-gray-400">
                <ShieldCheck size={12} className="text-emerald-400 shrink-0" />
                <span>Encrypted with AES-256 before storage. Never shared or exposed.</span>
              </div>

              {gmailStatusMessage && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
                  <AlertCircle size={15} className="text-red-400 shrink-0 mt-0.5" />
                  <span>{gmailStatusMessage}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2.5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setGmailModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <PearlButton
                  type="submit"
                  variant="primary"
                  size="md"
                  label={gmailTesting ? 'Verifying SMTP & IMAP Sockets...' : 'Verify & Connect Inbox'}
                  disabled={gmailTesting}
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
