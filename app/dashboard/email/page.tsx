'use client';

import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  CheckCircle2, History, Info, Loader2, Mail, Send, Sparkles, Brain, ArrowRight,
  ExternalLink, Plus, Trash2, Edit3, Check, Copy, AlertCircle, Settings,
  ShieldCheck, Layers, ListPlus, Users, Play, Pause, RefreshCw, FileText,
  CheckSquare, Square, Search, Zap, Key, AtSign, Globe, Clock, Sliders, ChevronRight
} from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
import type { LeadRecord, EmailListRecord, CampaignRecord, CampaignLogRecord } from '@/lib/store';
import { getStoredSecondBrain, formatBrainContextForAI } from '@/lib/brain-store';
import type { SecondBrainProfile, BrainServiceItem, BrainEmailTemplate } from '@/lib/brain-types';

type ActiveEngineTab = 'campaign-studio' | 'lead-lists' | 'second-brain' | 'gmail' | 'history' | 'single';

export default function EmailEnginePage() {
  // Navigation
  const [activeTab, setActiveTab] = useState<ActiveEngineTab>('campaign-studio');

  // Leads & Lists
  const [allLeads, setAllLeads] = useState<LeadRecord[]>([]);
  const [lists, setLists] = useState<EmailListRecord[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [leadSearch, setLeadSearch] = useState<string>('');

  // Second Brain
  const [brain, setBrain] = useState<SecondBrainProfile | null>(null);
  const [useBrain, setUseBrain] = useState<boolean>(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  // Gmail Connection
  const [gmailConnected, setGmailConnected] = useState<boolean>(false);
  const [gmailEmail, setGmailEmail] = useState<string>('');
  const [gmailModalOpen, setGmailModalOpen] = useState<boolean>(false);
  const [gmailForm, setGmailForm] = useState({ email: '', appPassword: '' });
  const [gmailTesting, setGmailTesting] = useState<boolean>(false);
  const [gmailStatusMessage, setGmailStatusMessage] = useState<string>('');

  // Campaign Studio Form
  const [campaignName, setCampaignName] = useState<string>('B2B High-Ticket Outreach Sprint');
  const [subjectTemplate, setSubjectTemplate] = useState<string>('Quick observation regarding {{businessName}}');
  const [bodyTemplate, setBodyTemplate] = useState<string>(
    `Hi {{businessName}} team,\n\nI was looking into local services in {{city}} and came across {{businessName}}. Your reviews ({{rating}} stars) are impressive, but I noticed a major conversion opportunity:\n\n{{servicePitch}}\n\nWould you be open to a 5-minute walkthrough of how we fixed this for similar practices?\n\nBest regards,\n{{senderName}}\nFounder & Lead Architect\n{{portfolio}}`
  );
  const [servicePitch, setServicePitch] = useState<string>('Your current site takes 4.2s to load on mobile and misses direct booking capture.');
  const [campaignNotes, setCampaignNotes] = useState<string>('Targeted at clinic directors and practice managers. Focus on instant calendar bookings and local search dominance.');
  const [provider, setProvider] = useState<'gmail' | 'resend' | 'simulated'>('gmail');
  const [delaySeconds, setDelaySeconds] = useState<number>(5);
  const [generatingAiCopy, setGeneratingAiCopy] = useState<boolean>(false);

  // Campaign Execution & Progress
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [executionCancelled, setExecutionCancelled] = useState<boolean>(false);
  const [executionProgress, setExecutionProgress] = useState<{
    current: number;
    total: number;
    activeLeadName: string;
    statusText: string;
    logs: Array<{ leadName: string; email: string; status: 'sent' | 'failed'; message?: string }>;
  } | null>(null);

  // Lead Lists Manager Form
  const [newListModalOpen, setNewListModalOpen] = useState<boolean>(false);
  const [newListForm, setNewListForm] = useState({
    name: '',
    description: '',
    notes: '',
    selectedLeads: [] as string[],
  });
  const [activeListNotes, setActiveListNotes] = useState<string>('');
  const [savingNotes, setSavingNotes] = useState<boolean>(false);

  // Campaigns & Logs
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [viewingLogs, setViewingLogs] = useState<CampaignLogRecord[] | null>(null);
  const [selectedCampaignForLogs, setSelectedCampaignForLogs] = useState<CampaignRecord | null>(null);

  // Single Compose Tab State
  const [singleLeadId, setSingleLeadId] = useState<string>('');
  const [singleSubject, setSingleSubject] = useState<string>('');
  const [singleBody, setSingleBody] = useState<string>('');
  const [singleSending, setSingleSending] = useState<boolean>(false);

  // General Notification
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 6000);
  };

  // ── Load All Data ──────────────────────────────────────────
  const refreshData = useCallback(async () => {
    try {
      const [leadsRes, listsRes, gmailRes, campaignsRes] = await Promise.all([
        fetch('/api/leads', { cache: 'no-store' }),
        fetch('/api/email-engine/lists', { cache: 'no-store' }),
        fetch('/api/email-engine/gmail', { cache: 'no-store' }),
        fetch('/api/email-engine/campaigns', { cache: 'no-store' }),
      ]);

      const [leadsData, listsData, gmailData, campaignsData] = await Promise.all([
        leadsRes.json(),
        listsRes.json(),
        gmailRes.json(),
        campaignsRes.json(),
      ]);

      const contactLeads = (leadsData.leads || []).filter(
        (lead: LeadRecord) => lead.email || (lead.emails && lead.emails.length > 0)
      );
      setAllLeads(contactLeads);

      const loadedLists: EmailListRecord[] = listsData.lists || [];
      setLists(loadedLists);

      if (loadedLists.length > 0 && !selectedListId) {
        setSelectedListId(loadedLists[0].id);
        setActiveListNotes(loadedLists[0].notes || '');
        // Default select all leads in the first list
        setSelectedLeadIds(new Set(loadedLists[0].leadIds));
      }

      if (gmailData.success && gmailData.connected && gmailData.account) {
        setGmailConnected(true);
        setGmailEmail(gmailData.account.email);
        setProvider('gmail');
      } else {
        setGmailConnected(false);
        setGmailEmail('');
        setProvider('resend');
      }

      setCampaigns(campaignsData.campaigns || []);
    } catch (err) {
      notify('Failed to load email outreach engine data', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedListId]);

  useEffect(() => {
    void refreshData();
    const storedBrain = getStoredSecondBrain();
    setBrain(storedBrain);
    if (storedBrain.services.length > 0) {
      setSelectedServiceId(storedBrain.services[0].id);
      setServicePitch(storedBrain.services[0].pitchHook || storedBrain.services[0].description);
    }
    if (storedBrain.emailTemplates.length > 0) {
      setSelectedTemplateId(storedBrain.emailTemplates[0].id);
    }
  }, [refreshData]);

  // When selected list changes, sync selected leads & notes
  const currentList = useMemo(() => {
    return lists.find((l) => l.id === selectedListId) || null;
  }, [lists, selectedListId]);

  useEffect(() => {
    if (currentList) {
      setActiveListNotes(currentList.notes || '');
      setSelectedLeadIds(new Set(currentList.leadIds));
    }
  }, [currentList]);

  // Leads in currently active list
  const leadsInActiveList = useMemo(() => {
    if (!currentList) return allLeads;
    const set = new Set(currentList.leadIds);
    return allLeads.filter((l) => set.has(l.id));
  }, [allLeads, currentList]);

  // Filtered leads based on search
  const visibleLeadsInList = useMemo(() => {
    if (!leadSearch.trim()) return leadsInActiveList;
    const q = leadSearch.toLowerCase();
    return leadsInActiveList.filter(
      (l) =>
        l.businessName.toLowerCase().includes(q) ||
        l.email?.toLowerCase().includes(q) ||
        l.city?.toLowerCase().includes(q) ||
        l.category?.toLowerCase().includes(q)
    );
  }, [leadsInActiveList, leadSearch]);

  // Selection toggle helpers
  const handleToggleLead = (id: string) => {
    const next = new Set(selectedLeadIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedLeadIds(next);
  };

  const handleSelectAll = () => {
    const allIds = visibleLeadsInList.map((l) => l.id);
    setSelectedLeadIds(new Set(allIds));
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
    if (visibleLeadsInList.length === 0) {
      return notify('Please select a list with at least one lead.', 'error');
    }
    setGeneratingAiCopy(true);
    try {
      const sampleLead = visibleLeadsInList[0];
      const brainContext = brain
        ? formatBrainContextForAI(brain, {
            serviceId: selectedServiceId,
            templateId: selectedTemplateId,
            leadName: sampleLead.businessName,
          })
        : undefined;

      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead: sampleLead,
          serviceDescription: servicePitch,
          goal: 'Schedule a 15-minute high-value strategy breakdown',
          tone: brain?.personal.toneOfVoice || 'direct, value-first, authoritative',
          brainContext,
          senderName: brain?.personal.name || 'Gohar Abbas',
          senderRole: brain?.personal.role || 'Full-Stack Solutions Architect',
          portfolioUrl: brain?.socials.portfolio,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate draft.');

      if (data.draft?.subject) setSubjectTemplate(data.draft.subject);
      if (data.draft?.body) {
        // Generalized template with variable replacements
        const generalizedBody = data.draft.body
          .replace(new RegExp(sampleLead.businessName, 'g'), '{{businessName}}')
          .replace(new RegExp(sampleLead.city || 'XYZ', 'g'), '{{city}}');
        setBodyTemplate(generalizedBody);
      }
      notify('AI Second Brain crafted personalized campaign template!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Draft generation failed', 'error');
    } finally {
      setGeneratingAiCopy(false);
    }
  };

  // ── Gmail Connection Handlers ──────────────────────────────
  const handleConnectGmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailForm.email.includes('@') || gmailForm.appPassword.length < 8) {
      return notify('Please provide a valid Gmail address and 16-character App Password.', 'error');
    }

    setGmailTesting(true);
    setGmailStatusMessage('Initiating TLS handshake with smtp.gmail.com:465…');

    try {
      const res = await fetch('/api/email-engine/gmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gmailForm),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Connection verification failed.');

      setGmailConnected(true);
      setGmailEmail(data.account.email);
      setProvider('gmail');
      setGmailModalOpen(false);
      setGmailForm({ email: '', appPassword: '' });
      notify(data.message || 'Gmail connected successfully!');
      void refreshData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect Gmail';
      setGmailStatusMessage(msg);
      notify(msg, 'error');
    } finally {
      setGmailTesting(false);
    }
  };

  const handleDisconnectGmail = async () => {
    if (!confirm('Disconnect your Gmail account from the engine?')) return;
    try {
      const res = await fetch('/api/email-engine/gmail', { method: 'DELETE' });
      if (res.ok) {
        setGmailConnected(false);
        setGmailEmail('');
        setProvider('resend');
        notify('Gmail account disconnected.');
        void refreshData();
      }
    } catch {
      notify('Failed to disconnect Gmail', 'error');
    }
  };

  // ── Lead List Management ──────────────────────────────────
  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListForm.name.trim()) return notify('List title is required.', 'error');

    try {
      const res = await fetch('/api/email-engine/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newListForm.name,
          description: newListForm.description,
          notes: newListForm.notes,
          leadIds: newListForm.selectedLeads,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create list');

      notify(`List "${data.list.name}" created with ${data.list.leadCount} leads!`);
      setNewListModalOpen(false);
      setNewListForm({ name: '', description: '', notes: '', selectedLeads: [] });
      await refreshData();
      setSelectedListId(data.list.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error creating list', 'error');
    }
  };

  const handleSaveListNotes = async () => {
    if (!selectedListId) return;
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/email-engine/lists/${selectedListId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: activeListNotes }),
      });

      if (!res.ok) throw new Error('Failed to save list notes.');
      notify('Campaign strategy notes saved for this lead list!');
      void refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save notes', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDeleteList = async (id: string, name: string) => {
    if (!confirm(`Delete list "${name}"? Leads will remain in your database.`)) return;
    try {
      const res = await fetch(`/api/email-engine/lists/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete list.');
      notify(`List "${name}" deleted.`);
      void refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  // ── Launch Email Automation Campaign ──────────────────────
  const handleLaunchCampaign = async () => {
    const targetIds = Array.from(selectedLeadIds);
    if (targetIds.length === 0) {
      return notify('Please select at least one lead from the list to launch.', 'error');
    }

    if (provider === 'gmail' && !gmailConnected) {
      setGmailModalOpen(true);
      return notify('Connect your Gmail account first, or select Resend / Simulation.', 'error');
    }

    if (!campaignName.trim() || !subjectTemplate.trim() || !bodyTemplate.trim()) {
      return notify('Campaign name, subject template, and body template are required.', 'error');
    }

    // 1. Initialize campaign on backend
    try {
      const initRes = await fetch('/api/email-engine/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campaignName.trim(),
          listId: selectedListId || undefined,
          selectedLeadIds: targetIds,
          subject: subjectTemplate.trim(),
          bodyTemplate: bodyTemplate.trim(),
          servicePitch: servicePitch.trim(),
          notes: campaignNotes.trim(),
          provider,
          delaySeconds,
        }),
      });

      const initData = await initRes.json();
      if (!initRes.ok) throw new Error(initData.error || 'Failed to initialize campaign.');

      const campaign: CampaignRecord = initData.campaign;
      setIsExecuting(true);
      setExecutionCancelled(false);

      const logs: Array<{ leadName: string; email: string; status: 'sent' | 'failed'; message?: string }> = [];
      setExecutionProgress({
        current: 0,
        total: targetIds.length,
        activeLeadName: 'Preparing dispatch sequence…',
        statusText: `Campaign "${campaign.name}" initialized. Dispatched via ${provider.toUpperCase()}`,
        logs,
      });

      // 2. Sequential execution with throttle delay
      for (let i = 0; i < targetIds.length; i++) {
        const leadId = targetIds[i];
        const lead = allLeads.find((l) => l.id === leadId);
        const leadName = lead?.businessName || `Lead #${i + 1}`;
        const leadEmail = lead?.email || (lead?.emails && lead?.emails[0]) || '';

        setExecutionProgress({
          current: i,
          total: targetIds.length,
          activeLeadName: leadName,
          statusText: `Dispatching email (${i + 1}/${targetIds.length}) to ${leadEmail}…`,
          logs,
        });

        try {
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
            }),
          });

          const sendData = await sendRes.json();
          if (sendRes.ok && sendData.success) {
            logs.unshift({
              leadName,
              email: leadEmail,
              status: 'sent',
              message: sendData.isSimulated ? 'Simulated dispatch' : `Message ID: ${sendData.messageId || 'Delivered'}`,
            });
          } else {
            logs.unshift({
              leadName,
              email: leadEmail,
              status: 'failed',
              message: sendData.error || 'Dispatch error',
            });
          }
        } catch (dispatchErr) {
          logs.unshift({
            leadName,
            email: leadEmail,
            status: 'failed',
            message: dispatchErr instanceof Error ? dispatchErr.message : 'Network error',
          });
        }

        setExecutionProgress({
          current: i + 1,
          total: targetIds.length,
          activeLeadName: leadName,
          statusText: i + 1 === targetIds.length ? 'Campaign execution completed!' : `Cooldown ${delaySeconds}s for safety…`,
          logs: [...logs],
        });

        // Delay between dispatches unless last item
        if (i < targetIds.length - 1 && delaySeconds > 0) {
          await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
        }
      }

      notify(`Campaign "${campaign.name}" completed! All target leads processed.`);
      void refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Campaign launch failed', 'error');
      setIsExecuting(false);
    }
  };

  // View campaign logs modal
  const handleViewCampaignLogs = async (camp: CampaignRecord) => {
    setSelectedCampaignForLogs(camp);
    try {
      const res = await fetch(`/api/email-engine/campaigns/${camp.id}`);
      const data = await res.json();
      if (res.ok) {
        setViewingLogs(data.logs || []);
      }
    } catch {
      notify('Failed to load campaign logs', 'error');
    }
  };

  return (
    <div className="page-stack">
      {/* ── Page Heading ── */}
      <section className="page-heading" data-reveal="title">
        <div>
          <p className="eyebrow" data-reveal="eyebrow">Outreach Engine · Second Brain Mesh</p>
          <h1>Autonomous Email Outreach & Campaign Engine</h1>
          <p data-reveal="body">
            Harness your AI Second Brain, curated lead lists, and direct Gmail SMTP connections to launch high-converting B2B outreach at scale.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5" data-reveal="actions">
          {/* Second Brain Pill */}
          {brain && (
            <button
              type="button"
              onClick={() => setActiveTab('second-brain')}
              className="text-xs px-3 py-1.5 rounded-lg border border-purple-500/30 bg-purple-950/20 hover:bg-purple-900/30 text-purple-200 flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              title="Inspect Second Brain Configuration"
            >
              <Brain size={13} className="text-purple-300 animate-pulse" />
              <span>Brain: <b>{brain.personal.name}</b></span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">Active</span>
            </button>
          )}

          {/* Gmail Status Pill */}
          <button
            type="button"
            onClick={() => {
              if (gmailConnected) {
                setActiveTab('gmail');
              } else {
                setGmailModalOpen(true);
              }
            }}
            className={`text-xs px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer ${
              gmailConnected
                ? 'border-emerald-500/30 bg-emerald-950/20 hover:bg-emerald-900/30 text-emerald-200'
                : 'border-amber-500/30 bg-amber-950/20 hover:bg-amber-900/30 text-amber-200'
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${gmailConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>{gmailConnected ? `Gmail: ${gmailEmail}` : 'Connect Gmail'}</span>
          </button>

          <span className="live-badge">
            <span className="status-dot" />
            {allLeads.length} contact-ready leads
          </span>
        </div>
      </section>

      {/* ── Notification Banner ── */}
      {notification && (
        <div className={notification.type === 'success' ? 'notice-banner' : 'alert-error'}>
          {notification.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{notification.text}</span>
        </div>
      )}

      {/* ── Sub Navigation Tabs ── */}
      <div className="flex items-center gap-1 border-b border-[var(--color-glass-edge)] pb-2 overflow-x-auto text-xs font-medium">
        <button
          type="button"
          onClick={() => setActiveTab('campaign-studio')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'campaign-studio'
              ? 'bg-white/10 text-white font-semibold shadow-inner'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <Play size={13} className="text-purple-400" />
          <span>Campaign Studio</span>
          {selectedLeadIds.size > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-purple-500/30 text-purple-200 text-[10px]">
              {selectedLeadIds.size}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lead-lists')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'lead-lists'
              ? 'bg-white/10 text-white font-semibold shadow-inner'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <ListPlus size={13} className="text-blue-400" />
          <span>Lead Lists & Notes ({lists.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('second-brain')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'second-brain'
              ? 'bg-white/10 text-white font-semibold shadow-inner'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <Brain size={13} className="text-purple-400" />
          <span>Second Brain Config</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gmail')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'gmail'
              ? 'bg-white/10 text-white font-semibold shadow-inner'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <AtSign size={13} className="text-red-400" />
          <span>Gmail Integration {gmailConnected && '✓'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'history'
              ? 'bg-white/10 text-white font-semibold shadow-inner'
              : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
          }`}
        >
          <History size={13} className="text-emerald-400" />
          <span>Campaign History ({campaigns.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('single')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ml-auto ${
            activeTab === 'single'
              ? 'bg-white/10 text-white font-semibold'
              : 'text-[var(--color-fog-veil)] hover:text-white hover:bg-white/5'
          }`}
        >
          <Send size={12} />
          <span>1-on-1 Fast Compose</span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: CAMPAIGN STUDIO (Main Outreach Launcher)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'campaign-studio' && (
        <div className="space-y-6">
          {/* Top Bar: List Picker & Quick Notes Ribbon */}
          <div className="surface-card p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[var(--color-fog-veil)] uppercase tracking-wider">
                  Select Lead List:
                </span>
                <select
                  value={selectedListId}
                  onChange={(e) => setSelectedListId(e.target.value)}
                  className="bg-black/60 border border-[var(--color-glass-edge)] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 min-w-[240px]"
                >
                  <option value="">-- All Discovered Leads ({allLeads.length}) --</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.leadCount} leads)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setNewListModalOpen(true)}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white flex items-center gap-1 border border-[var(--color-glass-edge)] cursor-pointer"
                >
                  <Plus size={12} />
                  <span>New List</span>
                </button>
              </div>

              {/* Quick Strategy Notes Bar */}
              <div className="flex items-center gap-2 text-xs">
                <FileText size={13} className="text-purple-400" />
                <span className="text-[var(--color-fog-veil)] truncate max-w-xs md:max-w-md">
                  {currentList?.notes ? `Strategy: "${currentList.notes}"` : 'No custom notes for this list yet.'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('lead-lists')}
                  className="text-purple-300 hover:underline text-[11px] ml-1"
                >
                  Edit Notes
                </button>
              </div>
            </div>
          </div>

          {/* Grid Layout: Left Lead Selector & Right Campaign Settings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Lead Selection Panel (5 cols) */}
            <div className="lg:col-span-5 surface-card p-4 space-y-4 flex flex-col h-[760px]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <Users size={15} className="text-blue-400" />
                    Target Lead Selection
                  </h3>
                  <p className="text-[11px] text-[var(--color-fog-veil)]">
                    Select / unselect leads to receive this campaign.
                  </p>
                </div>
                <div className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {selectedLeadIds.size} / {leadsInActiveList.length} Selected
                </div>
              </div>

              {/* Search & Bulk Toggle Controls */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={13} className="absolute left-2.5 top-2.5 text-[var(--color-fog-veil)]" />
                  <input
                    type="text"
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search by name, city, email…"
                    className="w-full bg-black/40 border border-[var(--color-glass-edge)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-[var(--color-fog-veil)] focus:outline-none focus:border-purple-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--color-moon-mist)] border border-[var(--color-glass-edge)] cursor-pointer"
                  title="Select All"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--color-moon-mist)] border border-[var(--color-glass-edge)] cursor-pointer"
                  title="Deselect All"
                >
                  None
                </button>
              </div>

              {/* Scrollable Lead List */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {visibleLeadsInList.length === 0 ? (
                  <div className="empty-state p-8 text-center text-xs text-[var(--color-fog-veil)]">
                    <Info size={24} className="mx-auto mb-2 opacity-50" />
                    <p>No leads found in this list.</p>
                  </div>
                ) : (
                  visibleLeadsInList.map((lead) => {
                    const isSelected = selectedLeadIds.has(lead.id);
                    const leadEmail = lead.email || (lead.emails && lead.emails[0]);

                    return (
                      <div
                        key={lead.id}
                        onClick={() => handleToggleLead(lead.id)}
                        className={`p-3 rounded-lg border transition-all cursor-pointer flex items-start gap-3 select-none ${
                          isSelected
                            ? 'bg-purple-950/20 border-purple-500/40 shadow-sm'
                            : 'bg-black/30 border-[var(--color-glass-edge)] hover:bg-white/5 opacity-75'
                        }`}
                      >
                        <div className="pt-0.5">
                          {isSelected ? (
                            <CheckSquare size={16} className="text-purple-400" />
                          ) : (
                            <Square size={16} className="text-[var(--color-fog-veil)]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-white truncate">
                              {lead.businessName}
                            </span>
                            {lead.rating && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 font-mono">
                                ★ {lead.rating}
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-[var(--color-moon-mist)] truncate mt-0.5 flex items-center gap-1.5">
                            <Mail size={11} className="text-[var(--color-fog-veil)]" />
                            <span className="truncate">{leadEmail || 'No email discovered'}</span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px] text-[var(--color-fog-veil)] mt-1">
                            {lead.category && <span>{lead.category}</span>}
                            {lead.city && <span>· {lead.city}</span>}
                            {lead.stage && (
                              <span className="px-1.5 py-0.2 rounded bg-white/5 uppercase tracking-wider text-[9px]">
                                {lead.stage}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Campaign Configuration & Brain Settings (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {/* Card 1: Second Brain Alignment Card */}
              <div className="surface-card p-4 space-y-3 bg-gradient-to-br from-purple-950/20 via-black to-black border border-purple-500/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Brain size={16} className="text-purple-400" />
                    <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                      AI Second Brain Mesh Connection
                    </h3>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-purple-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBrain}
                      onChange={(e) => setUseBrain(e.target.checked)}
                      className="rounded accent-purple-400"
                    />
                    <span>Active Brain Guidance</span>
                  </label>
                </div>

                {brain && useBrain && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <label className="block text-[11px] text-[var(--color-fog-veil)] mb-1">
                        Select Brain Pitch Hook / Service:
                      </label>
                      <select
                        value={selectedServiceId}
                        onChange={(e) => handleServiceChange(e.target.value)}
                        className="w-full bg-black/60 border border-purple-500/30 rounded-lg px-2.5 py-1.5 text-xs text-purple-100 focus:outline-none"
                      >
                        {brain.services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title} ({s.pricing})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[var(--color-fog-veil)] mb-1">
                        Tone & Authority Persona:
                      </label>
                      <div className="p-1.5 rounded-lg bg-black/40 border border-purple-500/20 text-[11px] text-purple-200 truncate">
                        {brain.personal.name} · {brain.personal.toneOfVoice}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Card 2: Campaign Composer & Live Variable Inserter */}
              <div className="surface-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Campaign Blueprint</h3>
                    <p className="text-[11px] text-[var(--color-fog-veil)]">
                      Variables: <code className="text-purple-300">{'{{businessName}}'}</code>, <code className="text-purple-300">{'{{city}}'}</code>, <code className="text-purple-300">{'{{rating}}'}</code>, <code className="text-purple-300">{'{{servicePitch}}'}</code>, <code className="text-purple-300">{'{{senderName}}'}</code>
                    </p>
                  </div>

                  <PearlButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleGenerateBrainDraft}
                    disabled={generatingAiCopy}
                    icon={generatingAiCopy ? <Loader2 className="spin" size={13} /> : <Sparkles size={13} className="text-purple-400" />}
                    label={generatingAiCopy ? 'Synthesizing with Brain…' : 'Synthesize AI Copy'}
                  />
                </div>

                {/* Campaign Name */}
                <div>
                  <label className="field-label text-xs">Campaign Name</label>
                  <input
                    type="text"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g. NYC Dental Mobile Optimization Blitz"
                    className="w-full text-xs"
                  />
                </div>

                {/* Subject Template */}
                <div>
                  <label className="field-label text-xs">Subject Line Template</label>
                  <input
                    type="text"
                    value={subjectTemplate}
                    onChange={(e) => setSubjectTemplate(e.target.value)}
                    placeholder="e.g. Quick question regarding {{businessName}}"
                    className="w-full text-xs font-mono"
                  />
                </div>

                {/* Service Pitch Injector */}
                <div>
                  <label className="field-label text-xs">Service Pitch Hook (injected at {'{{servicePitch}}'})</label>
                  <input
                    type="text"
                    value={servicePitch}
                    onChange={(e) => setServicePitch(e.target.value)}
                    className="w-full text-xs"
                  />
                </div>

                {/* Body Template */}
                <div>
                  <label className="field-label text-xs">Message Body Template</label>
                  <textarea
                    rows={8}
                    value={bodyTemplate}
                    onChange={(e) => setBodyTemplate(e.target.value)}
                    className="w-full text-xs font-mono leading-relaxed"
                  />
                </div>

                {/* Campaign Strategy Notes */}
                <div>
                  <label className="field-label text-xs flex items-center gap-1.5">
                    <FileText size={12} className="text-purple-400" />
                    <span>Campaign Strategy & Audience Notes</span>
                  </label>
                  <textarea
                    rows={2}
                    value={campaignNotes}
                    onChange={(e) => setCampaignNotes(e.target.value)}
                    placeholder="Add notes for this campaign sequence (e.g. key objections, timing, follow-up angle)..."
                    className="w-full text-xs"
                  />
                </div>

                {/* Dispatch Controls Ribbon */}
                <div className="p-3 rounded-lg bg-black/40 border border-[var(--color-glass-edge)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="field-label text-[11px] mb-1">Sending Channel</label>
                    <select
                      value={provider}
                      onChange={(e) => setProvider(e.target.value as 'gmail' | 'resend' | 'simulated')}
                      className="w-full text-xs"
                    >
                      <option value="gmail">
                        {gmailConnected ? `Connected Gmail (${gmailEmail})` : 'Connected Gmail (Requires setup)'}
                      </option>
                      <option value="resend">Resend Cloud API</option>
                      <option value="simulated">Dry Run / Simulation</option>
                    </select>
                  </div>

                  <div>
                    <label className="field-label text-[11px] mb-1">Throttle Cadence (Cooldown)</label>
                    <select
                      value={delaySeconds}
                      onChange={(e) => setDelaySeconds(Number(e.target.value))}
                      className="w-full text-xs"
                    >
                      <option value={3}>3 seconds between leads (Quick sprint)</option>
                      <option value={5}>5 seconds between leads (Recommended)</option>
                      <option value={10}>10 seconds between leads (Safe deliverability)</option>
                      <option value={20}>20 seconds between leads (Ultra safe)</option>
                    </select>
                  </div>
                </div>

                {/* Launch Button */}
                <PearlButton
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={handleLaunchCampaign}
                  disabled={isExecuting || selectedLeadIds.size === 0}
                  icon={isExecuting ? <Loader2 className="spin" size={17} /> : <Zap size={17} className="text-yellow-300" />}
                  label={
                    isExecuting
                      ? 'Executing Email Campaign…'
                      : `Launch Campaign to ${selectedLeadIds.size} Selected Leads`
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: LEAD LISTS & NOTES MANAGER
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'lead-lists' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Email Automation Lead Lists & Notes</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Create dedicated segments, attach campaign strategies, and manage curated batches for outreach.
              </p>
            </div>
            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => setNewListModalOpen(true)}
              icon={<Plus size={15} />}
              label="Create New List"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {lists.map((list) => {
              const isSelected = list.id === selectedListId;
              return (
                <div
                  key={list.id}
                  className={`surface-card p-4 space-y-3 transition-all flex flex-col justify-between ${
                    isSelected ? 'border-purple-500/40 shadow-md ring-1 ring-purple-500/20' : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-purple-300">
                          {list.leadCount} leads included
                        </span>
                        <h3 className="text-sm font-semibold text-white truncate">{list.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteList(list.id, list.name)}
                        className="text-[var(--color-fog-veil)] hover:text-red-400 p-1 transition-colors cursor-pointer"
                        title="Delete List"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <p className="text-xs text-[var(--color-moon-mist)] line-clamp-2">
                      {list.description || 'No description provided.'}
                    </p>

                    {/* Notes Box */}
                    <div className="p-2.5 rounded-lg bg-black/40 border border-[var(--color-glass-edge)] text-xs space-y-1">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-purple-300">
                        <FileText size={10} />
                        <span>Campaign Strategy Notes</span>
                      </div>
                      <p className="text-[11px] text-[var(--color-fog-veil)] italic line-clamp-3">
                        {list.notes || 'No notes added yet. Add notes to guide copy tone and target objections.'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--color-glass-edge)] flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedListId(list.id);
                        setActiveTab('campaign-studio');
                      }}
                      className="text-purple-300 hover:text-purple-100 flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <span>Load in Studio</span>
                      <ArrowRight size={12} />
                    </button>
                    <span className="text-[10px] text-[var(--color-fog-veil)]">
                      {new Date(list.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active List Notes Editor */}
          {currentList && (
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <FileText size={15} className="text-purple-400" />
                    Strategy Notes for: <b>{currentList.name}</b>
                  </h3>
                  <p className="text-xs text-[var(--color-fog-veil)]">
                    Notes will persist with this list and be referenced by the AI Second Brain during copywriting.
                  </p>
                </div>
                <PearlButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleSaveListNotes}
                  disabled={savingNotes}
                  icon={savingNotes ? <Loader2 className="spin" size={13} /> : <Check size={13} />}
                  label={savingNotes ? 'Saving…' : 'Save Notes'}
                />
              </div>

              <textarea
                rows={4}
                value={activeListNotes}
                onChange={(e) => setActiveListNotes(e.target.value)}
                placeholder="Enter audience pain points, objection handling, pitch angles, or follow-up schedules..."
                className="w-full text-xs font-mono"
              />
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: SECOND BRAIN CONFIGURATION DISPLAY
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'second-brain' && brain && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Brain size={18} className="text-purple-400" />
                Active AI Second Brain Neural Configuration
              </h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                The engine uses this neural blueprint to personalize cold outreach pitch hooks and case study references.
              </p>
            </div>
            <Link
              href="/dashboard/brain"
              className="text-xs px-3.5 py-2 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-200 border border-purple-500/30 flex items-center gap-1.5 transition-all"
            >
              <span>Open Deep Brain Studio</span>
              <ExternalLink size={12} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Left: Persona Identity */}
            <div className="md:col-span-5 surface-card p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 font-bold text-lg">
                  {brain.personal.name.split(' ').map((n) => n[0]).join('')}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">{brain.personal.name}</h3>
                  <p className="text-xs text-purple-300">{brain.personal.role}</p>
                  <p className="text-[11px] text-[var(--color-fog-veil)]">{brain.personal.company}</p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-[var(--color-fog-veil)]">Value Proposition</span>
                  <p className="text-xs text-[var(--color-moon-mist)] mt-0.5">{brain.personal.valueProposition}</p>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[var(--color-fog-veil)]">Tone of Voice</span>
                  <p className="text-xs text-purple-200 mt-0.5">{brain.personal.toneOfVoice}</p>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[var(--color-fog-veil)]">Target ICP</span>
                  <p className="text-xs text-[var(--color-moon-mist)] mt-0.5">{brain.personal.targetAudience}</p>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[var(--color-fog-veil)]">Email Sign-Off</span>
                  <pre className="text-[11px] text-[var(--color-fog-veil)] bg-black/40 p-2 rounded-lg whitespace-pre-wrap font-sans mt-0.5">
                    {brain.personal.signOff}
                  </pre>
                </div>
              </div>

              {/* Social Links */}
              <div className="pt-3 border-t border-[var(--color-glass-edge)] space-y-1.5 text-xs">
                <span className="text-[10px] uppercase font-semibold text-[var(--color-fog-veil)]">Collateral Links</span>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {brain.socials.portfolio && (
                    <a
                      href={brain.socials.portfolio}
                      target="_blank"
                      rel="noreferrer"
                      className="text-purple-300 hover:underline flex items-center gap-1"
                    >
                      <Globe size={11} /> Portfolio
                    </a>
                  )}
                  {brain.socials.bookingLink && (
                    <a
                      href={brain.socials.bookingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="text-purple-300 hover:underline flex items-center gap-1"
                    >
                      <Clock size={11} /> Calendar Booking
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Active Services & Pitches */}
            <div className="md:col-span-7 space-y-4">
              <div className="surface-card p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sparkles size={15} className="text-purple-400" />
                  Second Brain Service Offers & Pitch Hooks ({brain.services.length})
                </h3>

                <div className="space-y-3">
                  {brain.services.map((srv) => (
                    <div
                      key={srv.id}
                      className="p-3.5 rounded-lg bg-black/40 border border-[var(--color-glass-edge)] space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{srv.title}</span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                          {srv.pricing}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--color-moon-mist)]">{srv.description}</p>
                      <div className="p-2 rounded bg-purple-950/20 border border-purple-500/20 text-[11px] text-purple-200">
                        <span className="font-semibold text-purple-300">Hook: </span>
                        "{srv.pitchHook}"
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 4: GMAIL CONNECTION & SMTP INTEGRATION
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'gmail' && (
        <div className="space-y-6">
          <div className="surface-card p-6 space-y-4 max-w-2xl mx-auto">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                <AtSign size={24} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Gmail Account Engine Connection</h2>
                <p className="text-xs text-[var(--color-fog-veil)]">
                  Connect your Google Workspace or personal Gmail account to dispatch cold outreach directly from your inbox.
                </p>
              </div>
            </div>

            {gmailConnected ? (
              <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <span className="text-xs font-semibold text-emerald-200">Gmail Connected & Verified</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                    Direct SMTP Active
                  </span>
                </div>

                <div className="text-xs text-white">
                  Connected Sender Address: <b>{gmailEmail}</b>
                </div>

                <p className="text-[11px] text-emerald-300/80">
                  All outreach campaigns with provider set to "Gmail" will now deliver directly through your authenticated Google SMTP transport.
                </p>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDisconnectGmail}
                    className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 cursor-pointer"
                  >
                    Disconnect Gmail Account
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-2 text-xs text-amber-200">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Key size={14} /> How to obtain a 16-character Google App Password:
                  </p>
                  <ol className="list-decimal pl-4 space-y-1 text-[11px] text-amber-300/90">
                    <li>Go to your Google Account (<a href="https://myaccount.google.com/security" target="_blank" rel="noreferrer" className="underline">myaccount.google.com/security</a>).</li>
                    <li>Ensure <b>2-Step Verification</b> is turned ON.</li>
                    <li>In the search bar at the top, type <b>"App passwords"</b>.</li>
                    <li>Create an app name (e.g. <code>Lead Engine</code>) and copy the 16-character code.</li>
                    <li>Paste below. Your normal Google password is never stored or used.</li>
                  </ol>
                </div>

                <form onSubmit={handleConnectGmail} className="space-y-3">
                  <div>
                    <label className="field-label text-xs">Gmail Address</label>
                    <input
                      type="email"
                      value={gmailForm.email}
                      onChange={(e) => setGmailForm({ ...gmailForm, email: e.target.value })}
                      placeholder="your.email@gmail.com"
                      className="w-full text-xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="field-label text-xs">16-Character Google App Password</label>
                    <input
                      type="password"
                      value={gmailForm.appPassword}
                      onChange={(e) => setGmailForm({ ...gmailForm, appPassword: e.target.value })}
                      placeholder="abcd efgh ijkl mnop"
                      className="w-full text-xs font-mono"
                      required
                    />
                  </div>

                  {gmailStatusMessage && (
                    <p className="text-xs text-amber-300">{gmailStatusMessage}</p>
                  )}

                  <PearlButton
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={gmailTesting}
                    icon={gmailTesting ? <Loader2 className="spin" size={14} /> : <Zap size={14} />}
                    label={gmailTesting ? 'Verifying with Google SMTP…' : 'Test & Connect Gmail'}
                  />
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 5: CAMPAIGN HISTORY & DELIVERY LOGS
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Campaign Dispatch Trail & Audit</h2>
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

          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-glass-edge)] bg-white/5 text-[var(--color-fog-veil)]">
                    <th className="p-3">Campaign Name</th>
                    <th className="p-3">Channel</th>
                    <th className="p-3">Progress</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Started</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-glass-edge)]">
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-xs text-[var(--color-fog-veil)]">
                        No campaigns launched yet. Start in Campaign Studio!
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((camp) => (
                      <tr key={camp.id} className="hover:bg-white/5 transition-colors">
                        <td className="p-3">
                          <div className="font-semibold text-white">{camp.name}</div>
                          <div className="text-[11px] text-[var(--color-fog-veil)] truncate max-w-xs">
                            {camp.subject}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/5 uppercase">
                            {camp.provider}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="text-emerald-300 font-semibold">{camp.sentCount}</span> / {camp.totalLeads} sent
                          {camp.failedCount > 0 && (
                            <span className="text-red-400 ml-1.5">({camp.failedCount} failed)</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                              camp.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : camp.status === 'running'
                                ? 'bg-purple-500/20 text-purple-300 animate-pulse'
                                : 'bg-white/10 text-[var(--color-moon-mist)]'
                            }`}
                          >
                            {camp.status}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-[var(--color-fog-veil)]">
                          {camp.startedAt ? new Date(camp.startedAt).toLocaleString() : 'N/A'}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleViewCampaignLogs(camp)}
                            className="text-xs text-purple-300 hover:text-purple-100 hover:underline cursor-pointer"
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
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 6: SINGLE OUTREACH (Fast 1-on-1 Compose)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 surface-card p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Target Lead</h3>
            <select
              value={singleLeadId}
              onChange={(e) => setSingleLeadId(e.target.value)}
              className="w-full text-xs"
            >
              <option value="">-- Choose recipient lead --</option>
              {allLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.businessName} · {l.email || (l.emails && l.emails[0])}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-8 surface-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Direct Message Compose</h3>
            <div>
              <label className="field-label text-xs">Subject</label>
              <input
                type="text"
                value={singleSubject}
                onChange={(e) => setSingleSubject(e.target.value)}
                placeholder="Subject line"
                className="w-full text-xs"
              />
            </div>
            <div>
              <label className="field-label text-xs">Body</label>
              <textarea
                rows={10}
                value={singleBody}
                onChange={(e) => setSingleBody(e.target.value)}
                placeholder="Write your email body..."
                className="w-full text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: LIVE CAMPAIGN EXECUTION PROGRESS OVERLAY
          ───────────────────────────────────────────────────────────── */}
      {executionProgress && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card max-w-lg w-full p-6 space-y-4 border border-purple-500/40 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap size={18} className="text-yellow-300 animate-pulse" />
                <h3 className="text-sm font-semibold text-white">Email Campaign Execution Monitor</h3>
              </div>
              <span className="text-xs font-mono text-purple-300">
                {executionProgress.current} / {executionProgress.total} Leads
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-white/10 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-purple-500 to-emerald-400 h-2.5 transition-all duration-300"
                style={{
                  width: `${Math.round((executionProgress.current / executionProgress.total) * 100)}%`,
                }}
              />
            </div>

            <p className="text-xs text-[var(--color-moon-mist)] flex items-center gap-2">
              <Loader2 className="spin" size={13} />
              <span>{executionProgress.statusText}</span>
            </p>

            {/* Live Logs Stream */}
            <div className="p-3 rounded-lg bg-black/60 border border-[var(--color-glass-edge)] h-48 overflow-y-auto space-y-1.5 text-xs font-mono">
              {executionProgress.logs.map((lg, i) => (
                <div key={i} className="flex items-center justify-between text-[11px]">
                  <span className="truncate max-w-[240px] text-white">
                    {lg.leadName} ({lg.email})
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] ${
                      lg.status === 'sent'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {lg.status === 'sent' ? 'Sent ✓' : 'Failed ✕'}
                  </span>
                </div>
              ))}
            </div>

            {/* Footer Buttons */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <PearlButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setExecutionProgress(null)}
                label="Dismiss Monitor"
              />
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: CREATE NEW LEAD LIST
          ───────────────────────────────────────────────────────────── */}
      {newListModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card max-w-md w-full p-6 space-y-4 border border-[var(--color-glass-edge)] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <ListPlus size={16} className="text-blue-400" />
                Create Email Automation List
              </h3>
              <button
                type="button"
                onClick={() => setNewListModalOpen(false)}
                className="text-[var(--color-fog-veil)] hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateList} className="space-y-3 text-xs">
              <div>
                <label className="field-label text-xs">List Name</label>
                <input
                  type="text"
                  value={newListForm.name}
                  onChange={(e) => setNewListForm({ ...newListForm, name: e.target.value })}
                  placeholder="e.g. Austin HVAC Companies"
                  className="w-full text-xs"
                  required
                />
              </div>

              <div>
                <label className="field-label text-xs">Description</label>
                <input
                  type="text"
                  value={newListForm.description}
                  onChange={(e) => setNewListForm({ ...newListForm, description: e.target.value })}
                  placeholder="e.g. Verified HVAC contractors with under 50 reviews"
                  className="w-full text-xs"
                />
              </div>

              <div>
                <label className="field-label text-xs">Campaign Strategy Notes</label>
                <textarea
                  rows={3}
                  value={newListForm.notes}
                  onChange={(e) => setNewListForm({ ...newListForm, notes: e.target.value })}
                  placeholder="Enter strategic notes, objections, or angles..."
                  className="w-full text-xs"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewListModalOpen(false)}
                  className="text-xs px-3 py-1.5 text-[var(--color-fog-veil)] hover:text-white"
                >
                  Cancel
                </button>
                <PearlButton type="submit" variant="primary" size="sm" label="Create List" />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: CAMPAIGN LOGS MODAL
          ───────────────────────────────────────────────────────────── */}
      {selectedCampaignForLogs && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card max-w-xl w-full p-6 space-y-4 border border-[var(--color-glass-edge)] shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Logs for: {selectedCampaignForLogs.name}
                </h3>
                <p className="text-[11px] text-[var(--color-fog-veil)]">
                  {selectedCampaignForLogs.sentCount} sent · {selectedCampaignForLogs.failedCount} failed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCampaignForLogs(null)}
                className="text-[var(--color-fog-veil)] hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-lg bg-black/60 border border-[var(--color-glass-edge)] max-h-72 overflow-y-auto space-y-2 text-xs font-mono">
              {!viewingLogs || viewingLogs.length === 0 ? (
                <p className="text-[var(--color-fog-veil)] text-center py-4">No logs recorded for this campaign.</p>
              ) : (
                viewingLogs.map((log) => (
                  <div key={log.id} className="p-2 rounded bg-white/5 border border-white/5 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white font-semibold">{log.recipient}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] ${
                          log.status === 'sent'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {log.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--color-fog-veil)] truncate">Subject: {log.subject}</div>
                    {log.error && <div className="text-[10px] text-red-400">Error: {log.error}</div>}
                    <div className="text-[9px] text-[var(--color-smoke-gray)]">
                      {new Date(log.sentAt).toLocaleString()} · ID: {log.messageId || 'N/A'}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCampaignForLogs(null)}
                className="text-xs px-3.5 py-1.5 rounded-lg bg-white/10 text-white hover:bg-white/15"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
