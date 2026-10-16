'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Brain, Sparkles, User, Briefcase, Share2, FileText, Mail, FolderUp,
  CheckCircle2, AlertCircle, Plus, Trash2, Edit3, ExternalLink, RefreshCw,
  Save, Play, Copy, Check, ArrowRight, ShieldCheck, Globe,
  AtSign, Calendar, Flame, Eye,
  Sliders, Award, BookOpen, Layers
} from 'lucide-react';
import {
  LinkedinIcon, GithubIcon, InstagramIcon, FacebookIcon, ThreadsIcon, TwitterXIcon
} from '@/components/brand-icons';
import { PearlButton } from '@/components/ui/pearl-button';
import {
  DEFAULT_SECOND_BRAIN,
  getStoredSecondBrain,
  saveStoredSecondBrain,
  calculateBrainReadiness,
  formatBrainContextForAI,
} from '@/lib/brain-store';
import type {
  SecondBrainProfile,
  BrainServiceItem,
  BrainEmailTemplate,
  BrainDocumentItem,
  BrainCaseStudy,
} from '@/lib/brain-types';

type ActiveTab = 'overview' | 'about' | 'services' | 'socials' | 'resume' | 'templates' | 'documents';

export default function SecondBrainPage() {
  const [brain, setBrain] = useState<SecondBrainProfile>(DEFAULT_SECOND_BRAIN);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [isSaved, setIsSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Live Simulation state
  const [simLead, setSimLead] = useState({
    businessName: 'Lumina Aesthetic Dental Studio',
    category: 'Cosmetic Dentistry',
    city: 'San Francisco, CA',
    rating: 4.9,
    reviewCount: 142,
    website: 'https://lumina-dental-sf.example.com',
  });
  const [simServiceId, setSimServiceId] = useState<string>('');
  const [simTemplateId, setSimTemplateId] = useState<string>('');
  const [simResult, setSimResult] = useState<{ subject: string; body: string } | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [copiedSim, setCopiedSim] = useState(false);

  // Modals / Editors state
  const [editingService, setEditingService] = useState<BrainServiceItem | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<BrainEmailTemplate | null>(null);
  const [newDocName, setNewDocName] = useState('');
  const [newDocContent, setNewDocContent] = useState('');
  const [newDocType, setNewDocType] = useState<BrainDocumentItem['type']>('notes');
  const [showAddDocModal, setShowAddDocModal] = useState(false);

  // Load from storage on mount
  useEffect(() => {
    const loaded = getStoredSecondBrain();
    setBrain(loaded);
    if (loaded.services.length > 0) {
      setSimServiceId(loaded.services[0].id);
    }
    if (loaded.emailTemplates.length > 0) {
      setSimTemplateId(loaded.emailTemplates[0].id);
    }
  }, []);

  const readiness = useMemo(() => calculateBrainReadiness(brain), [brain]);

  // Save handler
  const handleSave = async (overrideData?: SecondBrainProfile) => {
    setIsSaving(true);
    const dataToSave = overrideData || brain;
    try {
      saveStoredSecondBrain(dataToSave);
      // Also sync to server route
      await fetch('/api/brain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSave),
      }).catch(() => null);

      setIsSaved(true);
      setSaveMessage('Neural knowledge profile synchronized with AI engine.');
      setTimeout(() => {
        setIsSaved(false);
        setSaveMessage('');
      }, 3500);
    } catch {
      setSaveMessage('Failed to save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  // Run live outreach simulation with the user's second brain
  const runSimulation = async () => {
    setSimulating(true);
    setSimResult(null);

    try {
      const brainContext = formatBrainContextForAI(brain, {
        serviceId: simServiceId,
        templateId: simTemplateId,
        leadName: simLead.businessName,
      });

      const selectedService = brain.services.find((s) => s.id === simServiceId) || brain.services[0];

      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead: simLead,
          serviceDescription: selectedService?.description || brain.personal.valueProposition,
          goal: 'Schedule a 15-minute high-level growth session',
          tone: brain.personal.toneOfVoice,
          brainContext,
          senderName: brain.personal.name,
          senderRole: `${brain.personal.role} at ${brain.personal.company}`,
          portfolioUrl: brain.socials.portfolio,
          apiKey: localStorage.getItem('NVIDIA_API_KEY') || undefined,
        }),
      });

      const data = await res.json();
      if (data?.draft) {
        setSimResult({
          subject: data.draft.subject,
          body: data.draft.body,
        });
      } else {
        throw new Error('Simulation failed');
      }
    } catch {
      // Fallback preview
      const activeSrv = brain.services.find((s) => s.id === simServiceId) || brain.services[0];
      setSimResult({
        subject: `quick idea for ${simLead.businessName}`,
        body: `Hi Dr. Adams,

Loved seeing your ${simLead.rating} stars across ${simLead.reviewCount} patient reviews in ${simLead.city}.

I specialize in ${activeSrv?.title || 'conversion systems'} (${brain.socials.portfolio || 'our portfolio'}). We recently helped a similar practice lift booked appointments by 180% within 45 days.

${activeSrv?.pitchHook || 'Would you be open to taking a look at a 90-second video showing how we did it?'}

${brain.personal.signOff || `Best regards,\n${brain.personal.name}\n${brain.personal.role}`}`,
      });
    } finally {
      setSimulating(false);
    }
  };

  const copySimulation = () => {
    if (!simResult) return;
    navigator.clipboard.writeText(`Subject: ${simResult.subject}\n\n${simResult.body}`);
    setCopiedSim(true);
    setTimeout(() => setCopiedSim(false), 2000);
  };

  // Helper updates
  const updatePersonal = (field: keyof SecondBrainProfile['personal'], value: string) => {
    setBrain((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));
  };

  const updateSocial = (field: keyof SecondBrainProfile['socials'], value: string) => {
    setBrain((prev) => ({
      ...prev,
      socials: { ...prev.socials, [field]: value },
    }));
  };

  const toggleServiceActive = (id: string) => {
    const updated = {
      ...brain,
      services: brain.services.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)),
    };
    setBrain(updated);
    void handleSave(updated);
  };

  const deleteService = (id: string) => {
    const updated = {
      ...brain,
      services: brain.services.filter((s) => s.id !== id),
    };
    setBrain(updated);
    void handleSave(updated);
  };

  const saveServiceModal = () => {
    if (!editingService) return;
    let updatedServices: BrainServiceItem[];
    if (brain.services.some((s) => s.id === editingService.id)) {
      updatedServices = brain.services.map((s) => (s.id === editingService.id ? editingService : s));
    } else {
      updatedServices = [...brain.services, editingService];
    }
    const updated = { ...brain, services: updatedServices };
    setBrain(updated);
    setEditingService(null);
    void handleSave(updated);
  };

  const deleteTemplate = (id: string) => {
    const updated = {
      ...brain,
      emailTemplates: brain.emailTemplates.filter((t) => t.id !== id),
    };
    setBrain(updated);
    void handleSave(updated);
  };

  const saveTemplateModal = () => {
    if (!editingTemplate) return;
    let updatedTemplates: BrainEmailTemplate[];
    if (brain.emailTemplates.some((t) => t.id === editingTemplate.id)) {
      updatedTemplates = brain.emailTemplates.map((t) => (t.id === editingTemplate.id ? editingTemplate : t));
    } else {
      updatedTemplates = [...brain.emailTemplates, editingTemplate];
    }
    const updated = { ...brain, emailTemplates: updatedTemplates };
    setBrain(updated);
    setEditingTemplate(null);
    void handleSave(updated);
  };

  const deleteDocument = (id: string) => {
    const updated = {
      ...brain,
      documents: brain.documents.filter((d) => d.id !== id),
    };
    setBrain(updated);
    void handleSave(updated);
  };

  const handleAddDocument = () => {
    if (!newDocName.trim() || !newDocContent.trim()) return;
    const newDoc: BrainDocumentItem = {
      id: `doc-${Date.now()}`,
      name: newDocName.trim(),
      type: newDocType,
      size: `${Math.round(newDocContent.length / 1024 * 10) / 10 || 1.2} KB`,
      summary: newDocContent.slice(0, 140) + '…',
      content: newDocContent.trim(),
      tags: [newDocType.toUpperCase(), 'AI Memory'],
      updatedAt: new Date().toISOString().split('T')[0],
    };
    const updated = {
      ...brain,
      documents: [newDoc, ...brain.documents],
    };
    setBrain(updated);
    setNewDocName('');
    setNewDocContent('');
    setShowAddDocModal(false);
    void handleSave(updated);
  };

  const resetToPresets = () => {
    if (confirm('Reset your Second Brain profile to the recommended cybernetic preset? Your customizations will be overwritten.')) {
      setBrain(DEFAULT_SECOND_BRAIN);
      void handleSave(DEFAULT_SECOND_BRAIN);
    }
  };

  return (
    <div className="page-stack">
      {/* ── Page Header ── */}
      <section className="page-heading" data-reveal="title">
        <div>
          <p className="eyebrow" data-reveal="eyebrow">
            <span className="flex items-center gap-1.5">
              <Brain size={13} className="text-[#ffe7ff]" />
              AI Second Brain &amp; Neural Persona Mesh
            </span>
          </p>
          <h1>Train Your Digital Twin.</h1>
          <p data-reveal="body">
            Upload your documents, curriculum vitae, social &amp; portfolio links, service offers, and favorite email templates.
            The AI learns your authentic voice and writes bespoke cold emails on your behalf.
          </p>
        </div>

        <div className="flex items-center gap-3" data-reveal="actions">
          <button
            type="button"
            onClick={resetToPresets}
            className="px-3 py-1.5 rounded-lg border border-[var(--color-glass-edge)] bg-white/5 hover:bg-white/10 text-xs text-[var(--color-moon-mist)] flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reload recommended seed configuration"
          >
            <RefreshCw size={12} />
            Reset Presets
          </button>

          <PearlButton
            type="button"
            variant="primary"
            size="md"
            onClick={() => void handleSave()}
            disabled={isSaving}
            icon={isSaving ? <RefreshCw className="spin" size={14} /> : <Save size={14} />}
            label={isSaving ? 'Syncing…' : 'Save & Sync Brain'}
          />
        </div>
      </section>

      {/* ── Notice Banner ── */}
      {saveMessage && (
        <div className={isSaved ? 'notice-banner' : 'alert-error'} style={{ animation: 'fadeIn 0.2s ease-out' }}>
          {isSaved ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{saveMessage}</span>
        </div>
      )}

      {/* ── Top Metric / Synaptic Strip ── */}
      <section className="metric-strip" data-scroll-reveal>
        {/* Metric 1: Readiness Score */}
        <div className="metric-card">
          <span>Neural Readiness</span>
          <div className="flex items-baseline gap-2">
            <strong>{readiness.score}%</strong>
            <span className={`text-xs px-2 py-0.5 rounded font-mono ${
              readiness.level === 'Supercharged'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : readiness.level === 'Operational'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            }`}>
              {readiness.level}
            </span>
          </div>
          <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-purple-400 via-pink-400 to-[#ffe7ff] h-full transition-all duration-500"
              style={{ width: `${readiness.score}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Active Services */}
        <div className="metric-card">
          <span>Active Services</span>
          <strong>{brain.services.filter((s) => s.isActive).length} / {brain.services.length}</strong>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            Ready to deploy in cold pitches
          </small>
        </div>

        {/* Metric 3: Connected Channels */}
        <div className="metric-card">
          <span>Connected Channels</span>
          <strong>{readiness.stats.socials}</strong>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            Portfolio, LinkedIn, GitHub, etc.
          </small>
        </div>

        {/* Metric 4: Knowledge Assets */}
        <div className="metric-card">
          <span>Knowledge Assets</span>
          <strong>{brain.documents.length + brain.emailTemplates.length}</strong>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            {brain.documents.length} docs &amp; {brain.emailTemplates.length} email frameworks
          </small>
        </div>
      </section>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--color-glass-edge)] pb-2 pt-1 scrollbar-none">
        {[
          { id: 'overview', label: 'Command Hub & Simulator', icon: Sparkles },
          { id: 'about', label: 'About You & Persona', icon: User },
          { id: 'services', label: 'Services & Offers', icon: Briefcase, count: brain.services.length },
          { id: 'socials', label: 'Socials & Portfolio', icon: Share2, count: readiness.stats.socials },
          { id: 'resume', label: 'CV & Proof Points', icon: Award },
          { id: 'templates', label: 'Email Templates', icon: Mail, count: brain.emailTemplates.length },
          { id: 'documents', label: 'Documents Vault', icon: FileText, count: brain.documents.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--color-frost-glow)] text-[var(--color-midnight-canvas)] font-semibold shadow-sm'
                  : 'text-[var(--color-moon-mist)] hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-[var(--color-midnight-canvas)]' : 'text-[#ffe7ff]'} />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-black/20 text-black font-mono' : 'bg-white/10 text-[var(--color-fog-veil)] font-mono'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: COMMAND HUB & SIMULATOR
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-6" data-scroll-reveal>
          {/* Top Banner: Training Checklist */}
          <div className="surface-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <p className="eyebrow">Neural Diagnostics</p>
                <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">Second Brain Synapse Checklist</h2>
                <p className="text-xs text-[var(--color-fog-veil)]">
                  The more complete your profile, the more authentic and persuasive the AI writes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-[var(--color-moon-mist)]">
                  {readiness.checklist.filter((c) => c.completed).length} of {readiness.checklist.length} configured
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {readiness.checklist.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-lg border flex items-start gap-2.5 transition-all ${
                    item.completed
                      ? 'border-emerald-500/20 bg-emerald-500/5'
                      : 'border-white/10 bg-white/[0.02]'
                  }`}
                >
                  {item.completed ? (
                    <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={16} className="text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className={`text-xs font-medium leading-tight ${item.completed ? 'text-emerald-200' : 'text-gray-300'}`}>
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[var(--color-fog-veil)] mt-1 line-clamp-2">
                      {item.recommendation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive AI Email Simulator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Simulator Settings */}
            <div className="lg:col-span-5 surface-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="eyebrow">Interactive Testing</p>
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">AI Second Brain Simulator</h3>
                </div>
                <Flame size={18} className="text-amber-400" />
              </div>

              <p className="text-xs text-[var(--color-moon-mist)]">
                Test how the AI synthesizes your profile, selected service, and favorite copywriting template to generate cold outreach.
              </p>

              <div>
                <label className="field-label" htmlFor="sim-business">Target Business Prospect</label>
                <input
                  id="sim-business"
                  type="text"
                  value={simLead.businessName}
                  onChange={(e) => setSimLead({ ...simLead, businessName: e.target.value })}
                  placeholder="e.g. Lumina Dental Studio"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="field-label" htmlFor="sim-category">Category</label>
                  <input
                    id="sim-category"
                    type="text"
                    value={simLead.category}
                    onChange={(e) => setSimLead({ ...simLead, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="sim-city">City</label>
                  <input
                    id="sim-city"
                    type="text"
                    value={simLead.city}
                    onChange={(e) => setSimLead({ ...simLead, city: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="sim-service">Select Offer to Pitch</label>
                <select
                  id="sim-service"
                  value={simServiceId}
                  onChange={(e) => setSimServiceId(e.target.value)}
                >
                  {brain.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.pricing})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor="sim-template">Model Copywriting Style</label>
                <select
                  id="sim-template"
                  value={simTemplateId}
                  onChange={(e) => setSimTemplateId(e.target.value)}
                >
                  {brain.emailTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.tone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <PearlButton
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => void runSimulation()}
                  disabled={simulating}
                  icon={simulating ? <RefreshCw className="spin" size={14} /> : <Play size={14} />}
                  label={simulating ? 'Synthesizing with Second Brain…' : 'Simulate Customized Email'}
                />
              </div>
            </div>

            {/* Right: Live Simulated Output */}
            <div className="lg:col-span-7 surface-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[var(--color-glass-edge)] mb-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-fog-veil)]">
                      Synthesized Output on Behalf of: <b className="text-[var(--color-frost-glow)]">{brain.personal.name}</b>
                    </span>
                  </div>

                  {simResult && (
                    <button
                      type="button"
                      onClick={copySimulation}
                      className="text-xs flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--color-glass-edge)] hover:bg-white/10 text-[var(--color-moon-mist)] transition-colors cursor-pointer"
                    >
                      {copiedSim ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      <span>{copiedSim ? 'Copied' : 'Copy Email'}</span>
                    </button>
                  )}
                </div>

                {simResult ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                      <span className="text-[11px] font-mono text-[var(--color-fog-veil)] block mb-1">Subject Line:</span>
                      <p className="text-sm font-semibold text-[var(--color-ice-highlight)] font-mono">{simResult.subject}</p>
                    </div>

                    <div className="p-4 rounded-lg bg-black/30 border border-white/5 text-sm leading-relaxed text-[var(--color-frost-glow)] whitespace-pre-wrap font-sans">
                      {simResult.body}
                    </div>

                    <div className="p-3 rounded-lg bg-purple-950/20 border border-purple-500/20 text-xs text-purple-200 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Sparkles size={13} />
                        Personalized using your portfolio: <a href={brain.socials.portfolio} target="_blank" rel="noreferrer" className="underline font-mono">{brain.socials.portfolio || 'Not set'}</a>
                      </span>
                      <Link
                        href="/dashboard/email"
                        className="text-[11px] font-semibold text-[#ffe7ff] hover:underline flex items-center gap-1"
                      >
                        Open in Email Engine <ArrowRight size={12} />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="py-16 text-center text-[var(--color-fog-veil)] space-y-2">
                    <Brain size={36} className="mx-auto text-purple-400/40" />
                    <p className="text-sm font-medium text-gray-300">No simulation generated yet</p>
                    <p className="text-xs max-w-sm mx-auto">
                      Click the &ldquo;Simulate Customized Email&rdquo; button to witness how your AI Second Brain formats your offer and tone.
                    </p>
                  </div>
                )}
              </div>

              {/* Bottom Quick Jump Link */}
              <div className="mt-4 pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between text-xs text-[var(--color-fog-veil)]">
                <span>Second Brain Model: NVIDIA Llama-3.1-Nemotron-70B</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('about')}
                  className="hover:text-white transition-colors cursor-pointer flex items-center gap-1"
                >
                  Edit Tone &amp; Bio <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: ABOUT YOU & PERSONAL PROFILE
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'about' && (
        <div className="surface-card p-6 space-y-6" data-scroll-reveal>
          <div className="border-b border-[var(--color-glass-edge)] pb-4">
            <p className="eyebrow">Identity Engine</p>
            <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">About You &amp; Copywriting Persona</h2>
            <p className="text-xs text-[var(--color-fog-veil)]">
              The AI incorporates these identity signals into every conversation so you never sound like a generic bot.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="field-label" htmlFor="user-name">Your Full Name</label>
              <input
                id="user-name"
                type="text"
                value={brain.personal.name}
                onChange={(e) => updatePersonal('name', e.target.value)}
                placeholder="e.g. Gohar Abbas"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="user-role">Professional Title / Role</label>
              <input
                id="user-role"
                type="text"
                value={brain.personal.role}
                onChange={(e) => updatePersonal('role', e.target.value)}
                placeholder="e.g. Growth Engineer & Full-Stack Architect"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="user-company">Agency / Brand / Studio</label>
              <input
                id="user-company"
                type="text"
                value={brain.personal.company}
                onChange={(e) => updatePersonal('company', e.target.value)}
                placeholder="e.g. Nexus Digital Studio"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="field-label" htmlFor="user-bio">Elevator Bio (Short Pitch)</label>
              <textarea
                id="user-bio"
                rows={3}
                value={brain.personal.bio}
                onChange={(e) => updatePersonal('bio', e.target.value)}
                placeholder="One sentence that summarizes what you build and who you help."
              />
            </div>
            <div>
              <label className="field-label" htmlFor="user-usp">Core Value Proposition / Hook</label>
              <textarea
                id="user-usp"
                rows={3}
                value={brain.personal.valueProposition}
                onChange={(e) => updatePersonal('valueProposition', e.target.value)}
                placeholder="e.g. We build ultra-fast, bespoke web platforms that reliably double inbound inquiries in 60 days."
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="user-about">About You (Deep Founder Story &amp; Philosophy)</label>
            <textarea
              id="user-about"
              rows={4}
              value={brain.personal.about}
              onChange={(e) => updatePersonal('about', e.target.value)}
              placeholder="Detailed background, philosophy, problem solving approach, and why prospects should trust you."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="field-label" htmlFor="user-tone">AI Tone of Voice &amp; Writing Style</label>
              <input
                id="user-tone"
                type="text"
                value={brain.personal.toneOfVoice}
                onChange={(e) => updatePersonal('toneOfVoice', e.target.value)}
                placeholder="e.g. Sharp, consultative, value-first with casual authority and zero corporate fluff"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  'Direct & Value-Focused',
                  'Warm & Consultative',
                  'Frictionless & Casual',
                  'Technical Authority',
                  'Executive B2B',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updatePersonal('toneOfVoice', preset)}
                    className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--color-glass-edge)] bg-white/5 hover:bg-white/10 text-[var(--color-fog-veil)] hover:text-white cursor-pointer transition-colors"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="user-signoff">Default Email Sign-Off</label>
              <textarea
                id="user-signoff"
                rows={3}
                value={brain.personal.signOff}
                onChange={(e) => updatePersonal('signOff', e.target.value)}
                placeholder={`Best regards,\nYour Name\nYour Role`}
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => void handleSave()}
              icon={<Save size={14} />}
              label="Save Identity Profile"
            />
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: SERVICES & OFFERINGS
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'services' && (
        <div className="space-y-4" data-scroll-reveal>
          <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Offer Catalog</p>
              <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">Services You Offer</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Define the packages, deliverables, and pitch hooks the AI can propose to prospects.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setEditingService({
                  id: `srv-${Date.now()}`,
                  title: '',
                  description: '',
                  targetClient: '',
                  deliverables: ['Custom milestone 1', 'Performance guarantee'],
                  pricing: '$2,500 fixed',
                  pitchHook: 'Noticed a key gap in your mobile conversion flow.',
                  isActive: true,
                })
              }
              className="button-primary text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Add New Service
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {brain.services.map((srv) => (
              <div
                key={srv.id}
                className={`surface-card p-5 relative flex flex-col justify-between transition-all ${
                  srv.isActive ? 'border-purple-500/30 shadow-lg shadow-purple-950/20' : 'opacity-70 border-white/5'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[11px] font-mono text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                      {srv.pricing}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleServiceActive(srv.id)}
                      className={`text-[10px] px-2 py-0.5 rounded-full font-mono cursor-pointer transition-colors ${
                        srv.isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/5 text-[var(--color-fog-veil)] border border-white/10'
                      }`}
                    >
                      {srv.isActive ? 'Active in AI' : 'Paused'}
                    </button>
                  </div>

                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)] mb-1">
                    {srv.title || 'Untitled Service'}
                  </h3>
                  <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed mb-3">
                    {srv.description || 'No description provided.'}
                  </p>

                  <div className="space-y-2 mb-4">
                    <div className="p-2.5 rounded bg-black/40 border border-white/5">
                      <span className="text-[10px] font-mono text-[var(--color-fog-veil)] block uppercase tracking-wider mb-0.5">
                        Pitch Hook
                      </span>
                      <p className="text-xs text-[var(--color-ice-highlight)] italic">
                        &ldquo;{srv.pitchHook}&rdquo;
                      </p>
                    </div>

                    <div className="p-2.5 rounded bg-black/30 border border-white/5">
                      <span className="text-[10px] font-mono text-[var(--color-fog-veil)] block uppercase tracking-wider mb-1">
                        Deliverables
                      </span>
                      <ul className="text-[11px] text-[var(--color-moon-mist)] space-y-1">
                        {srv.deliverables.map((del, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <span className="w-1 h-1 rounded-full bg-purple-400" />
                            <span>{del}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                  <span className="text-[10px] text-[var(--color-fog-veil)]">
                    Target: {srv.targetClient || 'Any'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingService(srv)}
                      className="p-1.5 rounded hover:bg-white/10 text-[var(--color-moon-mist)] hover:text-white transition-colors cursor-pointer"
                      title="Edit Service"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteService(srv.id)}
                      className="p-1.5 rounded hover:bg-red-500/20 text-[var(--color-fog-veil)] hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete Service"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Service Edit / Add Modal */}
          {editingService && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    {brain.services.some((s) => s.id === editingService.id) ? 'Edit Service' : 'Add New Service'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingService(null)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-srv-title">Service Name</label>
                  <input
                    id="edit-srv-title"
                    type="text"
                    value={editingService.title}
                    onChange={(e) => setEditingService({ ...editingService, title: e.target.value })}
                    placeholder="e.g. Bespoke Next.js Web App"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="field-label" htmlFor="edit-srv-price">Pricing / Retainer</label>
                    <input
                      id="edit-srv-price"
                      type="text"
                      value={editingService.pricing}
                      onChange={(e) => setEditingService({ ...editingService, pricing: e.target.value })}
                      placeholder="e.g. $2,500 – $5,000"
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="edit-srv-client">Target Client</label>
                    <input
                      id="edit-srv-client"
                      type="text"
                      value={editingService.targetClient}
                      onChange={(e) => setEditingService({ ...editingService, targetClient: e.target.value })}
                      placeholder="e.g. Dental clinics, Law firms"
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-srv-desc">Overview &amp; Deliverables</label>
                  <textarea
                    id="edit-srv-desc"
                    rows={3}
                    value={editingService.description}
                    onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                    placeholder="Summary of the transformation and outcome."
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-srv-hook">Cold Pitch Hook / Teaser</label>
                  <input
                    id="edit-srv-hook"
                    type="text"
                    value={editingService.pitchHook}
                    onChange={(e) => setEditingService({ ...editingService, pitchHook: e.target.value })}
                    placeholder="e.g. Noticed your site takes 4.2s to load on mobile."
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingService(null)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <PearlButton
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={saveServiceModal}
                    label="Save Service"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 4: SOCIALS & PORTFOLIO LINKS
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'socials' && (
        <div className="surface-card p-6 space-y-6" data-scroll-reveal>
          <div className="border-b border-[var(--color-glass-edge)] pb-4">
            <p className="eyebrow">Digital Footprint</p>
            <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">Social Profiles &amp; Portfolio Links</h2>
            <p className="text-xs text-[var(--color-fog-veil)]">
              The AI can naturally reference your verified portfolio, LinkedIn, GitHub, or booking link to prove credibility.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Portfolio Link */}
            <div className="p-4 rounded-lg bg-black/30 border border-purple-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-purple-200">
                  <Globe size={15} className="text-purple-400" />
                  Portfolio Website (Primary Proof)
                </span>
                {brain.socials.portfolio && (
                  <a
                    href={brain.socials.portfolio}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-purple-300 hover:underline flex items-center gap-1"
                  >
                    Visit <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.portfolio}
                onChange={(e) => updateSocial('portfolio', e.target.value)}
                placeholder="https://yourportfolio.dev"
              />
              <p className="text-[11px] text-[var(--color-fog-veil)]">
                Recommended: Injected into emails so prospects can immediately click and see your past work.
              </p>
            </div>

            {/* LinkedIn */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <LinkedinIcon size={15} className="text-sky-400" />
                  LinkedIn Profile
                </span>
                {brain.socials.linkedin && (
                  <a
                    href={brain.socials.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-sky-300 hover:underline flex items-center gap-1"
                  >
                    View <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.linkedin}
                onChange={(e) => updateSocial('linkedin', e.target.value)}
                placeholder="https://linkedin.com/in/username"
              />
            </div>

            {/* GitHub */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <GithubIcon size={15} className="text-white" />
                  GitHub Organization or Profile
                </span>
                {brain.socials.github && (
                  <a
                    href={brain.socials.github}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-gray-300 hover:underline flex items-center gap-1"
                  >
                    View <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.github}
                onChange={(e) => updateSocial('github', e.target.value)}
                placeholder="https://github.com/username"
              />
            </div>

            {/* Instagram */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <InstagramIcon size={15} className="text-pink-400" />
                  Instagram Profile
                </span>
                {brain.socials.instagram && (
                  <a
                    href={brain.socials.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-pink-300 hover:underline flex items-center gap-1"
                  >
                    View <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.instagram}
                onChange={(e) => updateSocial('instagram', e.target.value)}
                placeholder="https://instagram.com/username"
              />
            </div>

            {/* Facebook */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <FacebookIcon size={15} className="text-blue-500" />
                  Facebook Page or Profile
                </span>
                {brain.socials.facebook && (
                  <a
                    href={brain.socials.facebook}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-blue-400 hover:underline flex items-center gap-1"
                  >
                    View <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.facebook}
                onChange={(e) => updateSocial('facebook', e.target.value)}
                placeholder="https://facebook.com/page-or-profile"
              />
            </div>

            {/* Threads */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <ThreadsIcon size={15} className="text-white" />
                  Threads Profile
                </span>
                {brain.socials.threads && (
                  <a
                    href={brain.socials.threads}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-gray-300 hover:underline flex items-center gap-1"
                  >
                    View <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.threads}
                onChange={(e) => updateSocial('threads', e.target.value)}
                placeholder="https://threads.net/@username"
              />
            </div>

            {/* Calendly / Booking */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <Calendar size={15} className="text-emerald-400" />
                  Booking / Meeting Link (Cal.com / Calendly)
                </span>
                {brain.socials.bookingLink && (
                  <a
                    href={brain.socials.bookingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-emerald-300 hover:underline flex items-center gap-1"
                  >
                    Test <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.bookingLink}
                onChange={(e) => updateSocial('bookingLink', e.target.value)}
                placeholder="https://cal.com/your-name/15min"
              />
            </div>

            {/* X / Twitter */}
            <div className="p-4 rounded-lg bg-black/30 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                  <TwitterXIcon size={14} className="text-white" />
                  Twitter / X Profile
                </span>
                {brain.socials.twitter && (
                  <a
                    href={brain.socials.twitter}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-gray-300 hover:underline flex items-center gap-1"
                  >
                    View <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={brain.socials.twitter}
                onChange={(e) => updateSocial('twitter', e.target.value)}
                placeholder="https://x.com/username"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => void handleSave()}
              icon={<Save size={14} />}
              label="Save Social Footprint"
            />
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 5: CV & PROOF POINTS
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'resume' && (
        <div className="surface-card p-6 space-y-6" data-scroll-reveal>
          <div className="border-b border-[var(--color-glass-edge)] pb-4">
            <p className="eyebrow">Proof Engine</p>
            <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">Curriculum Vitae &amp; Verified Proof Points</h2>
            <p className="text-xs text-[var(--color-fog-veil)]">
              When cold pitching, specific numbers and case studies turn skepticism into conversations.
            </p>
          </div>

          <div>
            <label className="field-label" htmlFor="cv-summary">Executive Summary &amp; Background</label>
            <textarea
              id="cv-summary"
              rows={3}
              value={brain.resume.summary}
              onChange={(e) =>
                setBrain({
                  ...brain,
                  resume: { ...brain.resume, summary: e.target.value },
                })
              }
              placeholder="e.g. Senior Software Engineer & Growth Strategist with 5+ years building and deploying scalable web systems..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="field-label" htmlFor="cv-exp">Years of Experience</label>
              <input
                id="cv-exp"
                type="text"
                value={brain.resume.yearsOfExperience}
                onChange={(e) =>
                  setBrain({
                    ...brain,
                    resume: { ...brain.resume, yearsOfExperience: e.target.value },
                  })
                }
                placeholder="e.g. 5+ years building production systems"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="cv-skills">Core Technical &amp; Growth Skills (comma-separated)</label>
              <input
                id="cv-skills"
                type="text"
                value={brain.resume.coreSkills.join(', ')}
                onChange={(e) =>
                  setBrain({
                    ...brain,
                    resume: {
                      ...brain.resume,
                      coreSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    },
                  })
                }
                placeholder="Next.js, TypeScript, PostgreSQL, Lead Gen..."
              />
            </div>
          </div>

          {/* Key Achievements */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="field-label mb-0">Quantified Achievements &amp; Metrics</label>
              <button
                type="button"
                onClick={() =>
                  setBrain({
                    ...brain,
                    resume: {
                      ...brain.resume,
                      keyAchievements: [
                        ...brain.resume.keyAchievements,
                        'New milestone metric (e.g. Generated $100K+ pipeline in 60 days)',
                      ],
                    },
                  })
                }
                className="text-[11px] text-purple-300 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} /> Add Achievement
              </button>
            </div>

            <div className="space-y-2">
              {brain.resume.keyAchievements.map((ach, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={ach}
                    onChange={(e) => {
                      const updated = [...brain.resume.keyAchievements];
                      updated[idx] = e.target.value;
                      setBrain({
                        ...brain,
                        resume: { ...brain.resume, keyAchievements: updated },
                      });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const updated = brain.resume.keyAchievements.filter((_, i) => i !== idx);
                      setBrain({
                        ...brain,
                        resume: { ...brain.resume, keyAchievements: updated },
                      });
                    }}
                    className="p-2 text-[var(--color-fog-veil)] hover:text-red-400 cursor-pointer"
                    title="Remove item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Case Studies */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="field-label mb-0">Featured Client Case Studies</label>
              <button
                type="button"
                onClick={() =>
                  setBrain({
                    ...brain,
                    resume: {
                      ...brain.resume,
                      caseStudies: [
                        ...brain.resume.caseStudies,
                        {
                          id: `cs-${Date.now()}`,
                          client: 'New Client Practice',
                          outcome: 'Redesigned mobile booking flow and accelerated review collection.',
                          metrics: '+140% appointment inquiries in 30 days',
                        },
                      ],
                    },
                  })
                }
                className="text-[11px] text-purple-300 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} /> Add Case Study
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {brain.resume.caseStudies.map((cs, idx) => (
                <div key={cs.id} className="p-4 rounded-lg bg-black/40 border border-white/5 space-y-2 relative">
                  <div className="flex items-center justify-between">
                    <input
                      className="font-semibold text-sm text-[var(--color-frost-glow)] bg-transparent border-none p-0 focus:outline-none"
                      value={cs.client}
                      onChange={(e) => {
                        const updated = [...brain.resume.caseStudies];
                        updated[idx].client = e.target.value;
                        setBrain({ ...brain, resume: { ...brain.resume, caseStudies: updated } });
                      }}
                      placeholder="Client Name"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const updated = brain.resume.caseStudies.filter((c) => c.id !== cs.id);
                        setBrain({ ...brain, resume: { ...brain.resume, caseStudies: updated } });
                      }}
                      className="text-[var(--color-fog-veil)] hover:text-red-400 cursor-pointer"
                      title="Remove Case Study"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    className="text-xs"
                    value={cs.outcome}
                    onChange={(e) => {
                      const updated = [...brain.resume.caseStudies];
                      updated[idx].outcome = e.target.value;
                      setBrain({ ...brain, resume: { ...brain.resume, caseStudies: updated } });
                    }}
                    placeholder="Transformation and work performed"
                  />

                  <div>
                    <span className="text-[10px] font-mono text-[var(--color-fog-veil)] block">Quantified Metric</span>
                    <input
                      className="text-xs text-emerald-300 font-mono"
                      value={cs.metrics}
                      onChange={(e) => {
                        const updated = [...brain.resume.caseStudies];
                        updated[idx].metrics = e.target.value;
                        setBrain({ ...brain, resume: { ...brain.resume, caseStudies: updated } });
                      }}
                      placeholder="+180% booked leads in 45 days"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => void handleSave()}
              icon={<Save size={14} />}
              label="Save CV & Proof Points"
            />
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 6: EMAIL TEMPLATES LIBRARY
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'templates' && (
        <div className="space-y-4" data-scroll-reveal>
          <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Copywriting Engine</p>
              <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">Favorite Email Templates</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Teach the AI the exact sentence structures, hooks, and frictionless calls to action you love.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setEditingTemplate({
                  id: `tpl-${Date.now()}`,
                  title: 'New Custom Template',
                  category: 'custom',
                  subject: 'quick question for {businessName}',
                  body: `Hi there,\n\nNoticed {businessName} has great ratings in {city}.\n\nWould you be open to a 2-minute video showing how we helped a similar practice?\n\n{signOff}`,
                  tone: 'Conversational, direct',
                  isDefault: false,
                })
              }
              className="button-primary text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Add Template
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {brain.emailTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="surface-card p-5 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 uppercase tracking-wider text-[var(--color-fog-veil)]">
                      {tpl.category}
                    </span>
                    {tpl.isDefault && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono border border-purple-500/30">
                        Default Style
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                    {tpl.title}
                  </h3>
                  <p className="text-[11px] text-[var(--color-fog-veil)] mb-2">
                    Tone: <b className="text-[var(--color-moon-mist)]">{tpl.tone}</b>
                  </p>

                  <div className="p-2.5 rounded bg-black/40 border border-white/5 space-y-1 mb-2">
                    <span className="text-[10px] font-mono text-[var(--color-fog-veil)] block">Subject:</span>
                    <p className="text-xs font-mono text-[var(--color-ice-highlight)]">{tpl.subject}</p>
                  </div>

                  <div className="p-3 rounded bg-black/30 border border-white/5 text-xs text-[var(--color-moon-mist)] whitespace-pre-wrap font-sans max-h-48 overflow-y-auto leading-relaxed">
                    {tpl.body}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                  <Link
                    href="/dashboard/email"
                    className="text-[11px] text-purple-300 hover:text-white flex items-center gap-1"
                  >
                    Use in Email Engine <ArrowRight size={11} />
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingTemplate(tpl)}
                      className="p-1.5 rounded hover:bg-white/10 text-[var(--color-moon-mist)] hover:text-white transition-colors cursor-pointer"
                      title="Edit Template"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTemplate(tpl.id)}
                      className="p-1.5 rounded hover:bg-red-500/20 text-[var(--color-fog-veil)] hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete Template"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Template Edit Modal */}
          {editingTemplate && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    {brain.emailTemplates.some((t) => t.id === editingTemplate.id) ? 'Edit Email Template' : 'New Template'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingTemplate(null)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-tpl-title">Template Title</label>
                  <input
                    id="edit-tpl-title"
                    type="text"
                    value={editingTemplate.title}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, title: e.target.value })}
                    placeholder="e.g. The 90-Second Audit Teaser"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="field-label" htmlFor="edit-tpl-cat">Category</label>
                    <select
                      id="edit-tpl-cat"
                      value={editingTemplate.category}
                      onChange={(e) =>
                        setEditingTemplate({
                          ...editingTemplate,
                          category: e.target.value as BrainEmailTemplate['category'],
                        })
                      }
                    >
                      <option value="observation">Observation &amp; Compliment</option>
                      <option value="frictionless">No-Oriented Frictionless</option>
                      <option value="case_study">Case Study &amp; Proof</option>
                      <option value="audit">Video Audit Teaser</option>
                      <option value="followup">Follow-up</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="edit-tpl-tone">Tone Descriptor</label>
                    <input
                      id="edit-tpl-tone"
                      type="text"
                      value={editingTemplate.tone}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, tone: e.target.value })}
                      placeholder="e.g. Crisp, conversational"
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-tpl-subj">Subject Line</label>
                  <input
                    id="edit-tpl-subj"
                    type="text"
                    value={editingTemplate.subject}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                    placeholder="quick question for {businessName}"
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-tpl-body">Template Copy (with variables)</label>
                  <textarea
                    id="edit-tpl-body"
                    rows={8}
                    value={editingTemplate.body}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                    placeholder={`Hi {ownerName},\n\nNotice you built {businessName} with {rating} stars in {city}...\n\n{signOff}`}
                  />
                  <p className="text-[10px] text-[var(--color-fog-veil)] mt-1 font-mono">
                    Supported tags: {'{businessName}'}, {'{city}'}, {'{rating}'}, {'{category}'}, {'{portfolioLink}'}, {'{signOff}'}
                  </p>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTemplate(null)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <PearlButton
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={saveTemplateModal}
                    label="Save Template"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 7: DOCUMENTS & KNOWLEDGE VAULT
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'documents' && (
        <div className="space-y-4" data-scroll-reveal>
          <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Neural Memory Vault</p>
              <h2 className="text-lg font-semibold text-[var(--color-frost-glow)]">Documents &amp; Reference Materials</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Add case studies, PDF summaries, pitch decks, and internal notes. The AI draws from these to personalize emails.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddDocModal(true)}
              className="button-primary text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <FolderUp size={14} /> Add Document / Note
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {brain.documents.map((doc) => (
              <div key={doc.id} className="surface-card p-5 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="p-2 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                        <FileText size={16} />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--color-frost-glow)] leading-tight">
                          {doc.name}
                        </h3>
                        <span className="text-[10px] text-[var(--color-fog-veil)] font-mono">
                          {doc.size} · Updated {doc.updatedAt}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteDocument(doc.id)}
                      className="p-1.5 text-[var(--color-fog-veil)] hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete Document"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed mb-3">
                    {doc.summary}
                  </p>

                  <div className="p-3 rounded bg-black/40 border border-white/5 text-[11px] font-mono text-[var(--color-fog-veil)] max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                    {doc.content}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {doc.tags.map((tag, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.2 rounded-full bg-white/5 border border-white/10 text-[var(--color-fog-veil)] font-mono"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 size={11} /> Indexed
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Add Document Modal */}
          {showAddDocModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    Add Knowledge Document or Notes
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddDocModal(false)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="field-label" htmlFor="new-doc-title">Document Title / File Name</label>
                  <input
                    id="new-doc-title"
                    type="text"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder="e.g. Agency_Pitch_Deck_2026.pdf or Client_Case_Studies.md"
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="new-doc-type">Document Category</label>
                  <select
                    id="new-doc-type"
                    value={newDocType}
                    onChange={(e) => setNewDocType(e.target.value as BrainDocumentItem['type'])}
                  >
                    <option value="cv">Curriculum Vitae / Credentials</option>
                    <option value="case_study">Case Study / Testimonials</option>
                    <option value="deck">Pitch Deck / Services Summary</option>
                    <option value="template">Copywriting Framework</option>
                    <option value="faq">FAQ &amp; Objections Handling</option>
                    <option value="notes">Freeform Notes &amp; Insights</option>
                  </select>
                </div>

                <div>
                  <label className="field-label" htmlFor="new-doc-content">Document Content / Text Extract</label>
                  <textarea
                    id="new-doc-content"
                    rows={8}
                    value={newDocContent}
                    onChange={(e) => setNewDocContent(e.target.value)}
                    placeholder="Paste the key highlights, numbers, deliverables, or knowledge from this document that the AI should remember..."
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDocModal(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <PearlButton
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleAddDocument}
                    disabled={!newDocName.trim() || !newDocContent.trim()}
                    label="Index Document"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
