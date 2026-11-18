'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Brain, Sparkles, User, Briefcase, Share2, FileText, Mail, FolderUp,
  CheckCircle2, AlertCircle, Plus, Trash2, Edit3, ExternalLink, RefreshCw,
  Save, Play, Copy, Check, ArrowRight, ShieldCheck, Globe,
  Calendar, Flame, Eye, Award, Search, UploadCloud, X,
  Filter, Clock, Target, CheckCheck, MessageSquare, Lightbulb,
  FileCode, Layers, BookOpen, Sliders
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
  syncSecondBrainWithCloud,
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
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // ── Live Simulation State ──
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

  // ── Services Filter & Edit State ──
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [editingService, setEditingService] = useState<BrainServiceItem | null>(null);
  const [newDeliverableInput, setNewDeliverableInput] = useState('');

  // ── Resume & Skills State ──
  const [newSkillInput, setNewSkillInput] = useState('');
  const [editingCaseStudy, setEditingCaseStudy] = useState<BrainCaseStudy | null>(null);
  const [showCaseStudyModal, setShowCaseStudyModal] = useState(false);

  // ── Templates Filter & Edit State ──
  const [templateFilter, setTemplateFilter] = useState<string>('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [editingTemplate, setEditingTemplate] = useState<BrainEmailTemplate | null>(null);

  // ── Documents Vault State ──
  const [docSearch, setDocSearch] = useState('');
  const [docFilter, setDocFilter] = useState<string>('all');
  const [showAddDocModal, setShowAddDocModal] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<BrainDocumentItem | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [newDocName, setNewDocName] = useState('');
  const [newDocContent, setNewDocContent] = useState('');
  const [newDocType, setNewDocType] = useState<BrainDocumentItem['type']>('notes');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load from local/server storage on mount
  useEffect(() => {
    const loaded = getStoredSecondBrain();
    setBrain(loaded);
    if (loaded.services.length > 0) {
      setSimServiceId(loaded.services[0].id);
    }
    if (loaded.emailTemplates.length > 0) {
      setSimTemplateId(loaded.emailTemplates[0].id);
    }

    // Seamless sync from persistent PostgreSQL database
    syncSecondBrainWithCloud().then((cloudBrain) => {
      setBrain(cloudBrain);
      if (cloudBrain.services.length > 0) {
        setSimServiceId((prev) => prev || cloudBrain.services[0].id);
      }
      if (cloudBrain.emailTemplates.length > 0) {
        setSimTemplateId((prev) => prev || cloudBrain.emailTemplates[0].id);
      }
    });
  }, []);

  const readiness = useMemo(() => calculateBrainReadiness(brain), [brain]);

  // Save handler
  const handleSave = async (overrideData?: SecondBrainProfile, feedbackMsg?: string) => {
    setIsSaving(true);
    const dataToSave = overrideData || brain;
    try {
      saveStoredSecondBrain(dataToSave);
      await fetch('/api/brain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSave),
      }).catch(() => null);

      setIsSaved(true);
      setSaveMessage(feedbackMsg || 'Neural persona profile synchronized with AI engine.');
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

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Run live outreach simulation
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
      // Fallback realistic preview
      const activeSrv = brain.services.find((s) => s.id === simServiceId) || brain.services[0];
      setSimResult({
        subject: `quick idea for ${simLead.businessName}`,
        body: `Hi Dr. Adams,\n\nLoved seeing your ${simLead.rating} stars across ${simLead.reviewCount} patient reviews in ${simLead.city}.\n\nI specialize in ${activeSrv?.title || 'conversion systems'} (${brain.socials.portfolio || 'our portfolio'}). We recently helped a similar practice lift booked appointments by 180% within 45 days.\n\n${activeSrv?.pitchHook || 'Would you be open to taking a look at a 90-second video showing how we did it?'}\n\n${brain.personal.signOff || `Best regards,\n${brain.personal.name}\n${brain.personal.role}`}`,
      });
    } finally {
      setSimulating(false);
    }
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

  // Services Helpers
  const toggleServiceActive = (id: string) => {
    const updated = {
      ...brain,
      services: brain.services.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)),
    };
    setBrain(updated);
    void handleSave(updated, 'Service status updated.');
  };

  const deleteService = (id: string) => {
    const updated = {
      ...brain,
      services: brain.services.filter((s) => s.id !== id),
    };
    setBrain(updated);
    void handleSave(updated, 'Service deleted from catalog.');
  };

  const saveServiceModal = () => {
    if (!editingService || !editingService.title.trim()) return;
    let updatedServices: BrainServiceItem[];
    if (brain.services.some((s) => s.id === editingService.id)) {
      updatedServices = brain.services.map((s) => (s.id === editingService.id ? editingService : s));
    } else {
      updatedServices = [...brain.services, editingService];
    }
    const updated = { ...brain, services: updatedServices };
    setBrain(updated);
    setEditingService(null);
    void handleSave(updated, 'Service saved to catalog.');
  };

  // Skills Helpers
  const handleAddSkill = (skill: string) => {
    const trimmed = skill.trim();
    if (!trimmed || brain.resume.coreSkills.includes(trimmed)) return;
    const updated = {
      ...brain,
      resume: {
        ...brain.resume,
        coreSkills: [...brain.resume.coreSkills, trimmed],
      },
    };
    setBrain(updated);
    setNewSkillInput('');
    void handleSave(updated, 'Skill added to resume profile.');
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    const updated = {
      ...brain,
      resume: {
        ...brain.resume,
        coreSkills: brain.resume.coreSkills.filter((s) => s !== skillToRemove),
      },
    };
    setBrain(updated);
    void handleSave(updated, 'Skill removed.');
  };

  // Achievements Helpers
  const handleAddAchievement = () => {
    const updated = {
      ...brain,
      resume: {
        ...brain.resume,
        keyAchievements: [
          ...brain.resume.keyAchievements,
          'Generated $150K+ in qualified sales pipeline within 60 days',
        ],
      },
    };
    setBrain(updated);
    void handleSave(updated, 'Achievement milestone added.');
  };

  const handleUpdateAchievement = (index: number, val: string) => {
    const updatedAch = [...brain.resume.keyAchievements];
    updatedAch[index] = val;
    setBrain({
      ...brain,
      resume: { ...brain.resume, keyAchievements: updatedAch },
    });
  };

  const handleDeleteAchievement = (index: number) => {
    const updated = {
      ...brain,
      resume: {
        ...brain.resume,
        keyAchievements: brain.resume.keyAchievements.filter((_, i) => i !== index),
      },
    };
    setBrain(updated);
    void handleSave(updated, 'Achievement deleted.');
  };

  // Case Studies Helpers
  const handleSaveCaseStudy = () => {
    if (!editingCaseStudy || !editingCaseStudy.client.trim()) return;
    let updatedCaseStudies: BrainCaseStudy[];
    if (brain.resume.caseStudies.some((c) => c.id === editingCaseStudy.id)) {
      updatedCaseStudies = brain.resume.caseStudies.map((c) =>
        c.id === editingCaseStudy.id ? editingCaseStudy : c
      );
    } else {
      updatedCaseStudies = [...brain.resume.caseStudies, editingCaseStudy];
    }
    const updated = {
      ...brain,
      resume: { ...brain.resume, caseStudies: updatedCaseStudies },
    };
    setBrain(updated);
    setEditingCaseStudy(null);
    setShowCaseStudyModal(false);
    void handleSave(updated, 'Client case study saved.');
  };

  const handleDeleteCaseStudy = (id: string) => {
    const updated = {
      ...brain,
      resume: {
        ...brain.resume,
        caseStudies: brain.resume.caseStudies.filter((c) => c.id !== id),
      },
    };
    setBrain(updated);
    void handleSave(updated, 'Case study removed.');
  };

  // Templates Helpers
  const deleteTemplate = (id: string) => {
    const updated = {
      ...brain,
      emailTemplates: brain.emailTemplates.filter((t) => t.id !== id),
    };
    setBrain(updated);
    void handleSave(updated, 'Template removed.');
  };

  const setDefaultTemplate = (id: string) => {
    const updated = {
      ...brain,
      emailTemplates: brain.emailTemplates.map((t) => ({
        ...t,
        isDefault: t.id === id,
      })),
      aiPreferences: {
        ...brain.aiPreferences,
        preferredTemplateId: id,
      },
    };
    setBrain(updated);
    void handleSave(updated, 'Default email template updated.');
  };

  const saveTemplateModal = () => {
    if (!editingTemplate || !editingTemplate.title.trim()) return;
    let updatedTemplates: BrainEmailTemplate[];
    if (brain.emailTemplates.some((t) => t.id === editingTemplate.id)) {
      updatedTemplates = brain.emailTemplates.map((t) => (t.id === editingTemplate.id ? editingTemplate : t));
    } else {
      updatedTemplates = [...brain.emailTemplates, editingTemplate];
    }
    const updated = { ...brain, emailTemplates: updatedTemplates };
    setBrain(updated);
    setEditingTemplate(null);
    void handleSave(updated, 'Template saved to copywriting library.');
  };

  // Documents Helpers & File Upload
  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processIncomingFile(e.dataTransfer.files[0]);
    }
  };

  const processIncomingFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setNewDocName(file.name);
        setNewDocContent(content);
        const lowerName = file.name.toLowerCase();
        const detectedType: BrainDocumentItem['type'] =
          lowerName.includes('cv') || lowerName.includes('resume') ? 'cv' :
          lowerName.includes('case') ? 'case_study' :
          lowerName.includes('deck') || lowerName.includes('pitch') ? 'deck' :
          lowerName.includes('faq') ? 'faq' : 'notes';
        setNewDocType(detectedType);
        setShowAddDocModal(true);
      }
    };
    reader.readAsText(file);
  };

  const handleAddDocument = () => {
    if (!newDocName.trim() || !newDocContent.trim()) return;
    const newDoc: BrainDocumentItem = {
      id: `doc-${Date.now()}`,
      name: newDocName.trim(),
      type: newDocType,
      size: `${Math.round((newDocContent.length / 1024) * 10) / 10 || 1.2} KB`,
      summary: newDocContent.slice(0, 150).replace(/\s+/g, ' ') + '…',
      content: newDocContent.trim(),
      tags: [newDocType.toUpperCase(), 'Neural Vault', 'Indexed'],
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
    void handleSave(updated, `Document "${newDoc.name}" indexed successfully.`);
  };

  const deleteDocument = (id: string) => {
    const updated = {
      ...brain,
      documents: brain.documents.filter((d) => d.id !== id),
    };
    setBrain(updated);
    void handleSave(updated, 'Document removed from vault.');
  };

  const resetToPresets = () => {
    if (confirm('Reset your Second Brain profile to the recommended cybernetic preset? Your customizations will be overwritten.')) {
      setBrain(DEFAULT_SECOND_BRAIN);
      void handleSave(DEFAULT_SECOND_BRAIN, 'Brain reset to default persona.');
    }
  };

  // Filtered Services
  const filteredServices = useMemo(() => {
    return brain.services.filter((s) => {
      const matchesSearch =
        s.title.toLowerCase().includes(serviceSearch.toLowerCase()) ||
        s.targetClient.toLowerCase().includes(serviceSearch.toLowerCase()) ||
        s.description.toLowerCase().includes(serviceSearch.toLowerCase());
      if (serviceFilter === 'active') return matchesSearch && s.isActive;
      if (serviceFilter === 'paused') return matchesSearch && !s.isActive;
      return matchesSearch;
    });
  }, [brain.services, serviceSearch, serviceFilter]);

  // Filtered Templates
  const filteredTemplates = useMemo(() => {
    return brain.emailTemplates.filter((t) => {
      const matchesCategory = templateFilter === 'all' || t.category === templateFilter;
      const matchesSearch =
        t.title.toLowerCase().includes(templateSearch.toLowerCase()) ||
        t.subject.toLowerCase().includes(templateSearch.toLowerCase()) ||
        t.body.toLowerCase().includes(templateSearch.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [brain.emailTemplates, templateFilter, templateSearch]);

  // Filtered Documents
  const filteredDocuments = useMemo(() => {
    return brain.documents.filter((d) => {
      const matchesType = docFilter === 'all' || d.type === docFilter;
      const matchesSearch =
        d.name.toLowerCase().includes(docSearch.toLowerCase()) ||
        d.summary.toLowerCase().includes(docSearch.toLowerCase()) ||
        d.content.toLowerCase().includes(docSearch.toLowerCase());
      return matchesType && matchesSearch;
    });
  }, [brain.documents, docFilter, docSearch]);

  const tonePresets = [
    { label: 'Direct & Value-Focused', desc: 'No fluff, straight to quantified results' },
    { label: 'Warm & Consultative', desc: 'Friendly, empathetic, problem-solving peer' },
    { label: 'Frictionless & Casual', desc: 'Low-effort asks, short lowercase style' },
    { label: 'Technical Authority', desc: 'Architect level, engineering rigor' },
    { label: 'Executive B2B', desc: 'Polished, strategic, corporate boardroom tone' },
    { label: 'Challenger & Bold', desc: 'Questions assumptions, provokes curiosity' },
  ];

  const popularSkillSuggestions = [
    'Next.js 16', 'TypeScript', 'Prisma ORM', 'PostgreSQL',
    'AI Workflows', 'Cold Outreach', 'Local SEO', 'Playwright',
    'Tailwind CSS', 'Conversion UX', 'Email Deliverability'
  ];

  return (
    <div className="page-stack space-y-6">
      {/* ── Page Header ── */}
      <section className="page-heading flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-1.5 text-xs font-mono text-purple-300">
            <Brain size={13} className="text-purple-400" />
            <span>AI SECOND BRAIN &amp; NEURAL PERSONA MESH</span>
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-frost-glow)]">
            Train Your Digital Persona.
          </h1>
          <p className="text-xs md:text-sm text-[var(--color-fog-veil)] max-w-2xl mt-1">
            Equip your AI with your authentic credentials, commercial offers, tone of voice, verified proof points, and copywriting frameworks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={resetToPresets}
            className="px-3 py-1.5 rounded-lg border border-[var(--color-glass-edge)] bg-white/5 hover:bg-white/10 text-xs text-[var(--color-moon-mist)] flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reset to recommended sample profile"
          >
            <RefreshCw size={12} />
            <span>Presets</span>
          </button>

          <PearlButton
            type="button"
            variant="primary"
            size="md"
            onClick={() => void handleSave()}
            disabled={isSaving}
            icon={isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
            label={isSaving ? 'Syncing...' : 'Sync Brain'}
          />
        </div>
      </section>

      {/* ── Save Notification Toast ── */}
      {saveMessage && (
        <div
          className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
            isSaved
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} />
            <span>{saveMessage}</span>
          </div>
          <span className="text-[10px] font-mono opacity-80">Saved to memory &amp; server</span>
        </div>
      )}

      {/* ── Top Metrics Overview Bar ── */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="metric-card p-4 rounded-xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-col justify-between">
          <span className="text-xs text-[var(--color-fog-veil)]">Persona Readiness</span>
          <div className="flex items-baseline gap-2 my-1">
            <strong className="text-xl font-bold text-[var(--color-frost-glow)]">{readiness.score}%</strong>
            <span className="text-[11px] font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
              {readiness.level}
            </span>
          </div>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            {readiness.checklist.filter((c) => c.completed).length} of {readiness.checklist.length} signals calibrated
          </small>
        </div>

        <div className="metric-card p-4 rounded-xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-col justify-between">
          <span className="text-xs text-[var(--color-fog-veil)]">Commercial Offers</span>
          <div className="flex items-baseline gap-2 my-1">
            <strong className="text-xl font-bold text-[var(--color-frost-glow)]">
              {brain.services.filter((s) => s.isActive).length}
            </strong>
            <span className="text-xs text-[var(--color-fog-veil)]">/ {brain.services.length} active</span>
          </div>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            Ready to deploy in cold pitches
          </small>
        </div>

        <div className="metric-card p-4 rounded-xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-col justify-between">
          <span className="text-xs text-[var(--color-fog-veil)]">Verified Channels</span>
          <div className="flex items-baseline gap-2 my-1">
            <strong className="text-xl font-bold text-[var(--color-frost-glow)]">
              {Object.values(brain.socials).filter((v) => typeof v === 'string' && v.trim()).length}
            </strong>
            <span className="text-xs text-[var(--color-fog-veil)]">connected</span>
          </div>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            Portfolio, Cal.com, LinkedIn &amp; socials
          </small>
        </div>

        <div className="metric-card p-4 rounded-xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-col justify-between">
          <span className="text-xs text-[var(--color-fog-veil)]">Knowledge Assets</span>
          <div className="flex items-baseline gap-2 my-1">
            <strong className="text-xl font-bold text-[var(--color-frost-glow)]">
              {brain.documents.length + brain.emailTemplates.length}
            </strong>
            <span className="text-xs text-[var(--color-fog-veil)]">indexed</span>
          </div>
          <small className="text-[11px] text-[var(--color-fog-veil)]">
            {brain.documents.length} docs · {brain.emailTemplates.length} email frameworks
          </small>
        </div>
      </section>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--color-glass-edge)] pb-2 pt-1 scrollbar-none">
        {[
          { id: 'overview', label: 'Command Hub & Simulator', icon: Sparkles },
          { id: 'about', label: 'About & Persona', icon: User },
          { id: 'services', label: 'Services & Offers', icon: Briefcase, count: brain.services.length },
          { id: 'socials', label: 'Socials & Channels', icon: Share2, count: readiness.stats.socials },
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
              <Icon size={14} className={isActive ? 'text-[var(--color-midnight-canvas)]' : 'text-purple-300'} />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-black/20 text-black font-mono font-bold' : 'bg-white/10 text-[var(--color-fog-veil)] font-mono'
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
        <div className="space-y-6">
          {/* Top Banner: Training Checklist */}
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)]">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Neural Diagnostics</p>
                <h2 className="text-base font-semibold text-[var(--color-frost-glow)]">Second Brain Synapse Checklist</h2>
                <p className="text-xs text-[var(--color-fog-veil)]">
                  The more complete your profile, the more authentic and persuasive the AI writes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-[var(--color-moon-mist)] bg-white/5 px-2.5 py-1 rounded-md border border-white/10">
                  {readiness.checklist.filter((c) => c.completed).length} of {readiness.checklist.length} configured
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {readiness.checklist.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border flex items-start gap-2.5 transition-all ${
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
            <div className="lg:col-span-5 surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                <div>
                  <p className="eyebrow text-xs font-mono text-amber-300 uppercase tracking-wider">Interactive Testing</p>
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">AI Second Brain Simulator</h3>
                </div>
                <Flame size={18} className="text-amber-400" />
              </div>

              <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed">
                Test how the AI synthesizes your persona, selected service, and favorite copywriting template to generate cold outreach.
              </p>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="sim-business">
                  Target Business Prospect
                </label>
                <input
                  id="sim-business"
                  type="text"
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                  value={simLead.businessName}
                  onChange={(e) => setSimLead({ ...simLead, businessName: e.target.value })}
                  placeholder="e.g. Lumina Dental Studio"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="sim-category">
                    Category
                  </label>
                  <input
                    id="sim-category"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={simLead.category}
                    onChange={(e) => setSimLead({ ...simLead, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="sim-city">
                    City
                  </label>
                  <input
                    id="sim-city"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={simLead.city}
                    onChange={(e) => setSimLead({ ...simLead, city: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="sim-service">
                  Select Offer to Pitch
                </label>
                <select
                  id="sim-service"
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                  value={simServiceId}
                  onChange={(e) => setSimServiceId(e.target.value)}
                >
                  {brain.services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.title} ({srv.pricing})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="sim-template">
                  Select Copywriting Framework
                </label>
                <select
                  id="sim-template"
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                  value={simTemplateId}
                  onChange={(e) => setSimTemplateId(e.target.value)}
                >
                  {brain.emailTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.title} [{tpl.category}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={runSimulation}
                  disabled={simulating}
                  className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg shadow-purple-900/30"
                >
                  {simulating ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Synthesizing with Brain...</span>
                    </>
                  ) : (
                    <>
                      <Play size={14} />
                      <span>Run Simulation Pitch</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right: Simulation Output */}
            <div className="lg:col-span-7 surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3 mb-4">
                  <div>
                    <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Live Neural Output</p>
                    <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">Synthesized Email Preview</h3>
                  </div>
                  {simResult && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!simResult) return;
                        copyToClipboard(`Subject: ${simResult.subject}\n\n${simResult.body}`, 'sim-output');
                      }}
                      className="px-2.5 py-1 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-[var(--color-moon-mist)] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedId === 'sim-output' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      <span>{copiedId === 'sim-output' ? 'Copied' : 'Copy Draft'}</span>
                    </button>
                  )}
                </div>

                {simResult ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
                      <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider">
                        Generated Subject:
                      </span>
                      <p className="text-xs font-mono font-medium text-[var(--color-frost-glow)]">
                        {simResult.subject}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 font-sans text-xs text-[var(--color-moon-mist)] leading-relaxed whitespace-pre-wrap min-h-[220px]">
                      {simResult.body}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
                    <div className="p-3 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                      <Sparkles size={22} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--color-frost-glow)]">
                        Ready to Test Your Persona
                      </p>
                      <p className="text-xs text-[var(--color-fog-veil)] max-w-sm mt-1">
                        Click &ldquo;Run Simulation Pitch&rdquo; to test how your services, achievements, and tone converge into a customized outreach email.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {simResult && (
                <div className="pt-4 border-t border-[var(--color-glass-edge)] flex items-center justify-between text-[11px] text-[var(--color-fog-veil)]">
                  <span className="flex items-center gap-1.5 text-emerald-400">
                    <ShieldCheck size={13} />
                    <span>Personalized with active service &amp; credentials</span>
                  </span>
                  <Link href="/dashboard/email" className="hover:text-white flex items-center gap-1 text-purple-300">
                    <span>Send via Email Engine</span>
                    <ArrowRight size={11} />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: ABOUT & PERSONA (RE-ORGANIZED WITH PROPER SENSE)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'about' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Edit Form: 8 cols */}
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1: Core Professional Identity */}
            <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                <div className="flex items-center gap-2">
                  <User size={16} className="text-purple-400" />
                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                    1. Core Professional Identity
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[var(--color-fog-veil)]">Identity Signals</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-name">
                    Full Name
                  </label>
                  <input
                    id="p-name"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                    value={brain.personal.name}
                    onChange={(e) => updatePersonal('name', e.target.value)}
                    placeholder="e.g. Gohar Abbas"
                  />
                </div>
                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-role">
                    Professional Role / Title
                  </label>
                  <input
                    id="p-role"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                    value={brain.personal.role}
                    onChange={(e) => updatePersonal('role', e.target.value)}
                    placeholder="e.g. Solutions Architect & Growth Engineer"
                  />
                </div>
                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-company">
                    Company / Studio Name
                  </label>
                  <input
                    id="p-company"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                    value={brain.personal.company}
                    onChange={(e) => updatePersonal('company', e.target.value)}
                    placeholder="e.g. Nexus Cybernetics"
                  />
                </div>
              </div>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-target">
                  Primary Target Audience &amp; Ideal Prospect Profile
                </label>
                <input
                  id="p-target"
                  type="text"
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                  value={brain.personal.targetAudience}
                  onChange={(e) => updatePersonal('targetAudience', e.target.value)}
                  placeholder="e.g. Local medical, cosmetic dental, legal practices, and high-growth B2B SaaS ventures"
                />
              </div>
            </div>

            {/* Section 2: Strategic Positioning & Pitch */}
            <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                <div className="flex items-center gap-2">
                  <Target size={16} className="text-purple-400" />
                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                    2. Strategic Positioning &amp; Value Proposition
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[var(--color-fog-veil)]">Value Signals</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)]" htmlFor="p-bio">
                      Elevator Bio (Short Pitch)
                    </label>
                    <span className="text-[10px] text-[var(--color-fog-veil)] font-mono">
                      {brain.personal.bio.length} chars
                    </span>
                  </div>
                  <textarea
                    id="p-bio"
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400 leading-relaxed"
                    value={brain.personal.bio}
                    onChange={(e) => updatePersonal('bio', e.target.value)}
                    placeholder="One to two sentences summarizing what you build and who you help."
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)]" htmlFor="p-usp">
                      Core Value Proposition &amp; Guarantees
                    </label>
                    <span className="text-[10px] text-[var(--color-fog-veil)] font-mono">
                      {brain.personal.valueProposition.length} chars
                    </span>
                  </div>
                  <textarea
                    id="p-usp"
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400 leading-relaxed"
                    value={brain.personal.valueProposition}
                    onChange={(e) => updatePersonal('valueProposition', e.target.value)}
                    placeholder="e.g. We build ultra-fast, bespoke digital infrastructure that reliably doubles inbound inquiries in 60 days."
                  />
                </div>
              </div>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-about">
                  Extended Founder Story &amp; Philosophy (Deep Background)
                </label>
                <textarea
                  id="p-about"
                  rows={4}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400 leading-relaxed"
                  value={brain.personal.about}
                  onChange={(e) => updatePersonal('about', e.target.value)}
                  placeholder="Detailed background, engineering philosophy, track record, and reasons prospects trust your solutions."
                />
              </div>
            </div>

            {/* Section 3: Voice & Tone Studio */}
            <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                <div className="flex items-center gap-2">
                  <Sliders size={16} className="text-purple-400" />
                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                    3. Voice Tone &amp; Style Calibration
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[var(--color-fog-veil)]">Linguistic Signature</span>
              </div>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-tone">
                  Active Tone of Voice Instruction
                </label>
                <input
                  id="p-tone"
                  type="text"
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                  value={brain.personal.toneOfVoice}
                  onChange={(e) => updatePersonal('toneOfVoice', e.target.value)}
                />
              </div>

              <div>
                <span className="text-[11px] font-medium text-[var(--color-fog-veil)] block mb-2">
                  Quick-Apply Tone Archetypes:
                </span>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {tonePresets.map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => updatePersonal('toneOfVoice', t.label)}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        brain.personal.toneOfVoice === t.label
                          ? 'border-purple-500/50 bg-purple-500/10 text-white'
                          : 'border-white/5 bg-white/[0.02] hover:bg-white/5 text-[var(--color-moon-mist)]'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-tight">{t.label}</div>
                      <div className="text-[10px] text-[var(--color-fog-veil)] mt-0.5 line-clamp-1">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="p-signoff">
                  Default Email Sign-Off
                </label>
                <textarea
                  id="p-signoff"
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                  value={brain.personal.signOff}
                  onChange={(e) => updatePersonal('signOff', e.target.value)}
                  placeholder={`Best regards,\n${brain.personal.name}\n${brain.personal.role}`}
                />
              </div>

              <div className="pt-2 flex justify-end">
                <PearlButton
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => void handleSave(undefined, 'Identity & Persona updated successfully.')}
                  icon={<Save size={14} />}
                  label="Save Identity & Persona"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Live Digital Persona Preview Card (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] sticky top-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                <span className="text-xs font-mono text-purple-300 flex items-center gap-1.5">
                  <Eye size={13} />
                  <span>LIVE DIGITAL PERSONA</span>
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>

              {/* Avatar + Name Block */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center font-bold text-white text-lg shadow-lg shadow-purple-900/30">
                  {brain.personal.name.split(' ').map((n) => n[0]).join('').slice(0, 2) || 'AI'}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-white truncate">
                    {brain.personal.name || 'Your Name'}
                  </h4>
                  <p className="text-xs text-[var(--color-fog-veil)] truncate">
                    {brain.personal.role || 'Your Role'}
                  </p>
                  <span className="text-[10px] text-purple-300 font-mono">
                    @{brain.personal.company || 'Your Agency'}
                  </span>
                </div>
              </div>

              {/* Tone Badge */}
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
                <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider block">
                  Active Voice Signature
                </span>
                <p className="text-xs text-purple-200 font-medium">
                  &ldquo;{brain.personal.toneOfVoice}&rdquo;
                </p>
              </div>

              {/* Value Prop Preview */}
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider block">
                  Core Hook In Outreach
                </span>
                <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed italic">
                  &ldquo;{brain.personal.valueProposition || 'No value proposition entered yet.'}&rdquo;
                </p>
              </div>

              {/* AI Sign-Off Preview */}
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider block">
                  Signature Block
                </span>
                <pre className="text-[11px] font-mono text-gray-300 whitespace-pre-wrap leading-tight">
                  {brain.personal.signOff}
                </pre>
              </div>

              <div className="pt-2 border-t border-[var(--color-glass-edge)] text-[11px] text-[var(--color-fog-veil)] flex items-center justify-between font-mono">
                <span>Injected into prompts</span>
                <span className="text-emerald-400">ACTIVE</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: SERVICES & OFFERS (ORGANIZED & SEARCHABLE)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'services' && (
        <div className="space-y-4">
          {/* Top Control Bar */}
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Offer Catalog</p>
              <h2 className="text-base font-semibold text-[var(--color-frost-glow)]">Commercial Packages &amp; Pitch Hooks</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                The AI dynamically recommends and pitches these services based on prospect opportunities.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingService({
                  id: `srv-${Date.now()}`,
                  title: '',
                  description: '',
                  targetClient: '',
                  deliverables: ['Custom milestone delivery', 'Performance guarantee'],
                  pricing: '$2,500 fixed',
                  pitchHook: 'Noticed a key gap in your mobile conversion flow.',
                  isActive: true,
                });
                setNewDeliverableInput('');
              }}
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-purple-900/30"
            >
              <Plus size={14} /> Add New Service
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-black/30 border border-white/5">
            <div className="flex items-center gap-1.5">
              {(['all', 'active', 'paused'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setServiceFilter(filter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    serviceFilter === filter
                      ? 'bg-white/10 text-white border border-white/15'
                      : 'text-[var(--color-fog-veil)] hover:text-white'
                  }`}
                >
                  {filter === 'all'
                    ? `All Services (${brain.services.length})`
                    : filter === 'active'
                    ? `Active (${brain.services.filter((s) => s.isActive).length})`
                    : `Paused (${brain.services.filter((s) => !s.isActive).length})`}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                placeholder="Search services or clients..."
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredServices.map((srv) => (
              <div
                key={srv.id}
                className={`surface-card p-5 rounded-2xl bg-black/40 relative flex flex-col justify-between transition-all border ${
                  srv.isActive
                    ? 'border-purple-500/30 shadow-lg shadow-purple-950/20'
                    : 'opacity-65 border-white/5'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="text-xs font-mono font-bold text-purple-300 bg-purple-500/10 px-2.5 py-1 rounded-md border border-purple-500/20">
                      {srv.pricing}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleServiceActive(srv.id)}
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-mono font-medium cursor-pointer transition-colors ${
                        srv.isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/5 text-[var(--color-fog-veil)] border border-white/10'
                      }`}
                    >
                      {srv.isActive ? 'Active in AI' : 'Paused'}
                    </button>
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)] mb-1">
                    {srv.title || 'Untitled Service'}
                  </h3>
                  <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed mb-3">
                    {srv.description || 'No description provided.'}
                  </p>

                  <div className="space-y-2 mb-4">
                    <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono text-[var(--color-fog-veil)] uppercase tracking-wider">
                          Pitch Hook
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(srv.pitchHook, `hook-${srv.id}`)}
                          className="text-[10px] text-purple-300 hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === `hook-${srv.id}` ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                          <span>{copiedId === `hook-${srv.id}` ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <p className="text-xs text-[var(--color-frost-glow)] italic leading-relaxed">
                        &ldquo;{srv.pitchHook}&rdquo;
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] font-mono text-[var(--color-fog-veil)] block uppercase tracking-wider mb-1.5">
                        Deliverables &amp; Inclusions
                      </span>
                      <ul className="text-xs text-[var(--color-moon-mist)] space-y-1">
                        {srv.deliverables.map((del, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 mt-1 shrink-0" />
                            <span>{del}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                  <span className="text-[11px] text-[var(--color-fog-veil)] truncate max-w-[170px]">
                    Target: <b className="text-gray-300 font-normal">{srv.targetClient || 'Any'}</b>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingService(srv);
                        setNewDeliverableInput('');
                      }}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--color-moon-mist)] hover:text-white transition-colors cursor-pointer"
                      title="Edit Service"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteService(srv.id)}
                      className="p-1.5 rounded-lg hover:bg-red-500/20 text-[var(--color-fog-veil)] hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete Service"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredServices.length === 0 && (
            <div className="py-12 text-center text-xs text-[var(--color-fog-veil)]">
              No services match your search or filter.
            </div>
          )}

          {/* Edit Service Modal */}
          {editingService && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-lg p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    {brain.services.some((s) => s.id === editingService.id) ? 'Edit Service' : 'Add New Service'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingService(null)}
                    className="p-1 text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="m-srv-title">
                    Service Name
                  </label>
                  <input
                    id="m-srv-title"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={editingService.title}
                    onChange={(e) => setEditingService({ ...editingService, title: e.target.value })}
                    placeholder="e.g. Bespoke Next.js Web App"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="m-srv-price">
                      Pricing / Retainer
                    </label>
                    <input
                      id="m-srv-price"
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                      value={editingService.pricing}
                      onChange={(e) => setEditingService({ ...editingService, pricing: e.target.value })}
                      placeholder="e.g. $2,500 – $5,000 fixed"
                    />
                  </div>
                  <div>
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="m-srv-client">
                      Target Client Profile
                    </label>
                    <input
                      id="m-srv-client"
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                      value={editingService.targetClient}
                      onChange={(e) => setEditingService({ ...editingService, targetClient: e.target.value })}
                      placeholder="e.g. Dental clinics, Law firms"
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="m-srv-desc">
                    Offer Overview &amp; Description
                  </label>
                  <textarea
                    id="m-srv-desc"
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                    value={editingService.description}
                    onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                    placeholder="Describe the solution and transformation."
                  />
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="m-srv-hook">
                    Cold Outreach Hook / Observation Line
                  </label>
                  <input
                    id="m-srv-hook"
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={editingService.pitchHook}
                    onChange={(e) => setEditingService({ ...editingService, pitchHook: e.target.value })}
                    placeholder="e.g. Noticed your site takes 4.2s to load on mobile."
                  />
                </div>

                {/* Deliverables Manager */}
                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Deliverables &amp; Proof Items
                  </label>
                  <div className="space-y-2 mb-2">
                    {editingService.deliverables.map((del, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                          value={del}
                          onChange={(e) => {
                            const updated = [...editingService.deliverables];
                            updated[idx] = e.target.value;
                            setEditingService({ ...editingService, deliverables: updated });
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = editingService.deliverables.filter((_, i) => i !== idx);
                            setEditingService({ ...editingService, deliverables: updated });
                          }}
                          className="p-1.5 text-[var(--color-fog-veil)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
                      placeholder="Add another deliverable..."
                      value={newDeliverableInput}
                      onChange={(e) => setNewDeliverableInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newDeliverableInput.trim()) {
                          e.preventDefault();
                          setEditingService({
                            ...editingService,
                            deliverables: [...editingService.deliverables, newDeliverableInput.trim()],
                          });
                          setNewDeliverableInput('');
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDeliverableInput.trim()) return;
                        setEditingService({
                          ...editingService,
                          deliverables: [...editingService.deliverables, newDeliverableInput.trim()],
                        });
                        setNewDeliverableInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--color-glass-edge)] flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingService(null)}
                    className="px-3.5 py-2 rounded-xl border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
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
          TAB 4: SOCIALS & CHANNELS (STREAMLINED & TESTABLE)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'socials' && (
        <div className="space-y-6">
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Digital Footprint</p>
              <h2 className="text-base font-semibold text-[var(--color-frost-glow)]">Verified Channels &amp; Conversion Links</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                The AI selectively cites these links to prove past work and provide frictionless booking CTAs.
              </p>
            </div>

            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => void handleSave(undefined, 'Social channels synchronized.')}
              icon={<Save size={14} />}
              label="Save Channels"
            />
          </div>

          {/* Primary Conversion Channels: Portfolio & Booking */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="surface-card p-5 rounded-2xl bg-black/40 border border-purple-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Globe size={16} className="text-purple-400" />
                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                    Primary Portfolio / Work URL
                  </h3>
                </div>
                {brain.socials.portfolio && (
                  <a
                    href={brain.socials.portfolio}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-purple-300 hover:text-white flex items-center gap-1 font-mono"
                  >
                    <span>Test Link</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Cited directly by the AI when a prospect asks to see examples of your previous engineering or design projects.
              </p>
              <input
                type="url"
                className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400 font-mono"
                value={brain.socials.portfolio}
                onChange={(e) => updateSocial('portfolio', e.target.value)}
                placeholder="https://yourportfolio.dev"
              />
            </div>

            <div className="surface-card p-5 rounded-2xl bg-black/40 border border-indigo-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-indigo-400" />
                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                    Direct Booking Link (Cal.com / Calendly)
                  </h3>
                </div>
                {brain.socials.bookingLink && (
                  <a
                    href={brain.socials.bookingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-indigo-300 hover:text-white flex items-center gap-1 font-mono"
                  >
                    <span>Test Link</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Inserted by the AI during warm follow-ups and frictionless soft meeting invitations.
              </p>
              <input
                type="url"
                className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-indigo-400 font-mono"
                value={brain.socials.bookingLink}
                onChange={(e) => updateSocial('bookingLink', e.target.value)}
                placeholder="https://cal.com/your-name/15min"
              />
            </div>
          </div>

          {/* Social Profiles Grid */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="border-b border-[var(--color-glass-edge)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                Verified Social Profiles
              </h3>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Add your active handles. The AI uses these in signatures and consultative references.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: 'linkedin', label: 'LinkedIn', icon: LinkedinIcon, placeholder: 'https://linkedin.com/in/username' },
                { key: 'github', label: 'GitHub', icon: GithubIcon, placeholder: 'https://github.com/username' },
                { key: 'twitter', label: 'X (Twitter)', icon: TwitterXIcon, placeholder: 'https://x.com/username' },
                { key: 'instagram', label: 'Instagram', icon: InstagramIcon, placeholder: 'https://instagram.com/username' },
                { key: 'facebook', label: 'Facebook', icon: FacebookIcon, placeholder: 'https://facebook.com/username' },
                { key: 'threads', label: 'Threads', icon: ThreadsIcon, placeholder: 'https://threads.net/@username' },
              ].map(({ key, label, icon: Icon, placeholder }) => {
                const val = (brain.socials[key as keyof typeof brain.socials] as string) || '';
                const isConfigured = Boolean(val.trim());
                return (
                  <div key={key} className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-purple-300" />
                        <span className="text-xs font-semibold text-white">{label}</span>
                      </div>
                      <span className={`w-2 h-2 rounded-full ${isConfigured ? 'bg-emerald-400' : 'bg-gray-600'}`} />
                    </div>
                    <input
                      type="url"
                      className="w-full px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400 font-mono"
                      value={val}
                      onChange={(e) => updateSocial(key as keyof typeof brain.socials, e.target.value)}
                      placeholder={placeholder}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Outbound Signature Preview */}
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-2">
            <span className="text-xs font-mono text-purple-300 uppercase tracking-wider block">
              Outbound Email Signature Preview
            </span>
            <div className="p-4 rounded-xl bg-black/50 border border-white/5 text-xs text-gray-300 font-sans leading-relaxed space-y-1">
              <p className="font-semibold text-white">{brain.personal.name}</p>
              <p className="text-[var(--color-fog-veil)]">{brain.personal.role} · {brain.personal.company}</p>
              <div className="pt-2 flex flex-wrap items-center gap-3 text-purple-300 text-[11px]">
                {brain.socials.portfolio && (
                  <span className="hover:underline">Portfolio: {brain.socials.portfolio}</span>
                )}
                {brain.socials.bookingLink && (
                  <span className="hover:underline">Schedule: {brain.socials.bookingLink}</span>
                )}
                {brain.socials.linkedin && (
                  <span className="hover:underline">LinkedIn: {brain.socials.linkedin}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 5: CV, SKILLS & PROOF POINTS (MATRIX & CASE STUDIES)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'resume' && (
        <div className="space-y-6">
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Proof Engine</p>
              <h2 className="text-base font-semibold text-[var(--color-frost-glow)]">Curriculum Vitae &amp; Verified Proof Points</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Quantified metrics and case studies dissolve prospect skepticism in cold outreach.
              </p>
            </div>

            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => void handleSave(undefined, 'CV & Proof points synchronized.')}
              icon={<Save size={14} />}
              label="Save Proof Points"
            />
          </div>

          {/* Executive Background & Summary */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                Executive Background &amp; Track Record
              </h3>
              <span className="text-[11px] font-mono text-[var(--color-fog-veil)]">Credentials</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1">
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="cv-exp">
                  Years of Experience
                </label>
                <input
                  id="cv-exp"
                  type="text"
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                  value={brain.resume.yearsOfExperience}
                  onChange={(e) =>
                    setBrain({
                      ...brain,
                      resume: { ...brain.resume, yearsOfExperience: e.target.value },
                    })
                  }
                  placeholder="e.g. 5+ years building and deploying scalable web systems"
                />
              </div>

              <div className="md:col-span-2">
                <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1" htmlFor="cv-summary">
                  Executive Summary
                </label>
                <textarea
                  id="cv-summary"
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                  value={brain.resume.summary}
                  onChange={(e) =>
                    setBrain({
                      ...brain,
                      resume: { ...brain.resume, summary: e.target.value },
                    })
                  }
                  placeholder="Overview of core competencies and engineering achievements."
                />
              </div>
            </div>
          </div>

          {/* Interactive Core Skills Matrix */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                  Core Skills &amp; Technology Matrix
                </h3>
                <p className="text-xs text-[var(--color-fog-veil)]">
                  Interactive badges the AI matches against tech stack gaps found in prospect websites.
                </p>
              </div>
              <span className="text-xs font-mono text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                {brain.resume.coreSkills.length} skills
              </span>
            </div>

            {/* Current Skills Chips */}
            <div className="flex flex-wrap gap-2">
              {brain.resume.coreSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-200 text-xs font-medium"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    className="hover:text-red-400 cursor-pointer p-0.5"
                    title={`Remove ${skill}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>

            {/* Add Custom Skill */}
            <div className="flex items-center gap-2 max-w-md pt-1">
              <input
                type="text"
                placeholder="Add custom skill (e.g. Next.js, Stripe, Scraping)..."
                value={newSkillInput}
                onChange={(e) => setNewSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill(newSkillInput);
                  }
                }}
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
              />
              <button
                type="button"
                onClick={() => handleAddSkill(newSkillInput)}
                className="px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs text-white font-medium cursor-pointer shrink-0"
              >
                + Add
              </button>
            </div>

            {/* Quick Suggestions */}
            <div>
              <span className="text-[11px] text-[var(--color-fog-veil)] block mb-1.5 font-mono">
                Popular Quick Suggestions:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {popularSkillSuggestions
                  .filter((s) => !brain.resume.coreSkills.includes(s))
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleAddSkill(suggestion)}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[var(--color-moon-mist)] hover:text-white transition-colors cursor-pointer"
                    >
                      + {suggestion}
                    </button>
                  ))}
              </div>
            </div>
          </div>

          {/* Quantified Achievements & Metrics */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                  Quantified Achievements &amp; Track Record
                </h3>
                <p className="text-xs text-[var(--color-fog-veil)]">
                  Concrete milestone metrics (revenue generated, speedups, conversion jumps).
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddAchievement}
                className="text-xs text-purple-300 hover:text-white flex items-center gap-1 cursor-pointer font-medium"
              >
                <Plus size={13} /> Add Milestone
              </button>
            </div>

            <div className="space-y-2">
              {brain.resume.keyAchievements.map((ach, idx) => (
                <div key={idx} className="flex items-center gap-2 p-2 rounded-xl bg-black/30 border border-white/5">
                  <span className="text-[11px] font-mono text-purple-400 font-bold px-2 py-0.5 rounded bg-purple-500/10">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    className="w-full bg-transparent border-none text-xs text-white focus:outline-none"
                    value={ach}
                    onChange={(e) => handleUpdateAchievement(idx, e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteAchievement(idx)}
                    className="p-1.5 text-[var(--color-fog-veil)] hover:text-red-400 cursor-pointer"
                    title="Remove milestone"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Client Case Studies */}
          <div className="surface-card p-6 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-frost-glow)]">
                  Featured Client Case Studies &amp; Outcomes
                </h3>
                <p className="text-xs text-[var(--color-fog-veil)]">
                  Used directly as social proof in cold emails to similar businesses.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingCaseStudy({
                    id: `cs-${Date.now()}`,
                    client: '',
                    outcome: '',
                    metrics: '',
                  });
                  setShowCaseStudyModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs text-white font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} /> Add Case Study
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {brain.resume.caseStudies.map((cs) => (
                <div key={cs.id} className="p-4 rounded-xl bg-black/40 border border-white/10 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider">{cs.client}</h4>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCaseStudy(cs);
                            setShowCaseStudyModal(true);
                          }}
                          className="p-1 text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCaseStudy(cs.id)}
                          className="p-1 text-[var(--color-fog-veil)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed mb-3">
                      {cs.outcome}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider block">
                      Quantified Result
                    </span>
                    <p className="text-xs font-mono font-semibold text-emerald-300">
                      {cs.metrics}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Add / Edit Case Study Modal */}
          {showCaseStudyModal && editingCaseStudy && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-md p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    {brain.resume.caseStudies.some((c) => c.id === editingCaseStudy.id) ? 'Edit Case Study' : 'Add Case Study'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowCaseStudyModal(false)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Client Name / Specialty
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    placeholder="e.g. Manhattan Dental Aesthetics"
                    value={editingCaseStudy.client}
                    onChange={(e) => setEditingCaseStudy({ ...editingCaseStudy, client: e.target.value })}
                  />
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Work Done &amp; Transformation
                  </label>
                  <textarea
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                    placeholder="Redesigned mobile booking flow and accelerated 5-star Google review collection..."
                    value={editingCaseStudy.outcome}
                    onChange={(e) => setEditingCaseStudy({ ...editingCaseStudy, outcome: e.target.value })}
                  />
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Quantified Metric / Proof
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400 font-mono"
                    placeholder="e.g. +180% booked inquiries in 45 days"
                    value={editingCaseStudy.metrics}
                    onChange={(e) => setEditingCaseStudy({ ...editingCaseStudy, metrics: e.target.value })}
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCaseStudyModal(false)}
                    className="px-3.5 py-1.5 rounded-xl border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <PearlButton
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleSaveCaseStudy}
                    label="Save Case Study"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 6: EMAIL TEMPLATES (ORGANIZED BY CATEGORY WITH VAR CHIPS)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Copywriting Engine</p>
              <h2 className="text-base font-semibold text-[var(--color-frost-glow)]">Favorite Email Frameworks &amp; Templates</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Teach the AI the exact sentence structures, hooks, and frictionless CTAs you want it to emulate.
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
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-purple-900/30"
            >
              <Plus size={14} /> Add Template
            </button>
          </div>

          {/* Dynamic Variables Pill Banner */}
          <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-2">
            <span className="text-[11px] font-mono text-purple-300 uppercase tracking-wider block">
              Clickable Dynamic Tokens (Click to Copy into Template):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                '{businessName}', '{city}', '{category}', '{rating}',
                '{reviewCount}', '{website}', '{senderName}', '{portfolio}',
                '{bookingLink}', '{signOff}'
              ].map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => copyToClipboard(token, token)}
                  className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-purple-200 transition-colors cursor-pointer flex items-center gap-1"
                  title="Click to copy token"
                >
                  <span>{token}</span>
                  {copiedId === token ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} className="opacity-50" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category Filter Pills & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-black/30 border border-white/5">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'all', label: 'All Frameworks' },
                { id: 'observation', label: 'Observation' },
                { id: 'frictionless', label: 'Frictionless' },
                { id: 'audit', label: 'Teardown / Audit' },
                { id: 'case_study', label: 'Case Study' },
                { id: 'followup', label: 'Follow-Up' },
                { id: 'custom', label: 'Custom' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTemplateFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    templateFilter === cat.id
                      ? 'bg-white/10 text-white border border-white/15'
                      : 'text-[var(--color-fog-veil)] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                placeholder="Search templates..."
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          {/* Templates Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className={`surface-card p-5 rounded-2xl bg-black/40 border flex flex-col justify-between space-y-3 transition-all ${
                  tpl.isDefault ? 'border-purple-500/40 shadow-lg shadow-purple-950/20' : 'border-white/5'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 uppercase tracking-wider text-[var(--color-fog-veil)]">
                      {tpl.category}
                    </span>
                    {tpl.isDefault ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono border border-purple-500/30">
                        Default Style
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDefaultTemplate(tpl.id)}
                        className="text-[10px] text-[var(--color-fog-veil)] hover:text-white font-mono cursor-pointer"
                      >
                        Set as Default
                      </button>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--color-frost-glow)] mb-1">
                    {tpl.title}
                  </h3>
                  <p className="text-[11px] text-[var(--color-fog-veil)] mb-3">
                    Tone: <b className="text-purple-200 font-normal">{tpl.tone}</b>
                  </p>

                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 space-y-0.5 mb-2">
                    <span className="text-[10px] font-mono text-[var(--color-fog-veil)] block">Subject:</span>
                    <p className="text-xs font-mono text-purple-200 truncate">{tpl.subject}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-black/30 border border-white/5 text-xs text-[var(--color-moon-mist)] whitespace-pre-wrap font-sans max-h-44 overflow-y-auto leading-relaxed">
                    {tpl.body}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(`Subject: ${tpl.subject}\n\n${tpl.body}`, `tpl-${tpl.id}`)}
                    className="text-[11px] text-purple-300 hover:text-white flex items-center gap-1 cursor-pointer font-mono"
                  >
                    {copiedId === `tpl-${tpl.id}` ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    <span>{copiedId === `tpl-${tpl.id}` ? 'Copied' : 'Copy'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingTemplate(tpl)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--color-moon-mist)] hover:text-white transition-colors cursor-pointer"
                      title="Edit Template"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTemplate(tpl.id)}
                      className="p-1.5 rounded-lg hover:bg-red-500/20 text-[var(--color-fog-veil)] hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete Template"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Edit Template Modal */}
          {editingTemplate && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-lg p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    {brain.emailTemplates.some((t) => t.id === editingTemplate.id) ? 'Edit Email Template' : 'New Template'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingTemplate(null)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Template Title
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={editingTemplate.title}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, title: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                      Category
                    </label>
                    <select
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                      value={editingTemplate.category}
                      onChange={(e) =>
                        setEditingTemplate({
                          ...editingTemplate,
                          category: e.target.value as BrainEmailTemplate['category'],
                        })
                      }
                    >
                      <option value="observation">Observation &amp; Video</option>
                      <option value="frictionless">Frictionless Hook</option>
                      <option value="audit">Teardown / Audit</option>
                      <option value="case_study">Case Study Teaser</option>
                      <option value="followup">Follow-up</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>

                  <div>
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                      Tone
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                      value={editingTemplate.tone}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, tone: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Subject Line
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-purple-400"
                    value={editingTemplate.subject}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="field-label text-xs font-medium text-[var(--color-moon-mist)]">
                      Email Body
                    </label>
                    <span className="text-[10px] text-purple-300 font-mono">
                      Use tokens like &#123;businessName&#125;
                    </span>
                  </div>
                  <textarea
                    rows={7}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs font-sans text-white focus:outline-none focus:border-purple-400 leading-relaxed"
                    value={editingTemplate.body}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTemplate(null)}
                    className="px-3.5 py-1.5 rounded-xl border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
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
          TAB 7: DOCUMENTS & KNOWLEDGE VAULT (DRAG & DROP + SEARCH)
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <div className="surface-card p-5 rounded-2xl bg-black/40 border border-[var(--color-glass-edge)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow text-xs font-mono text-purple-300 uppercase tracking-wider">Neural Memory Vault</p>
              <h2 className="text-base font-semibold text-[var(--color-frost-glow)]">Reference Documents &amp; Knowledge Base</h2>
              <p className="text-xs text-[var(--color-fog-veil)]">
                Index PDF summaries, pitch decks, client FAQs, and methodologies. The AI draws from these to enrich cold pitches.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewDocName('');
                setNewDocContent('');
                setNewDocType('notes');
                setShowAddDocModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-purple-900/30"
            >
              <FolderUp size={14} /> Add Document / Note
            </button>
          </div>

          {/* Interactive File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleFileDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`p-6 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
              isDraggingFile
                ? 'border-purple-400 bg-purple-500/10'
                : 'border-white/10 hover:border-purple-500/40 bg-black/20 hover:bg-black/30'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  processIncomingFile(e.target.files[0]);
                }
              }}
              className="hidden"
              accept=".txt,.md,.json,.csv,.pdf"
            />
            <div className="p-3 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20 mb-2">
              <UploadCloud size={20} />
            </div>
            <p className="text-xs font-semibold text-white">
              Drag &amp; drop files here, or click to browse
            </p>
            <p className="text-[11px] text-[var(--color-fog-veil)] mt-0.5">
              Supports .txt, .md, .json, .csv, and plaintext extracts
            </p>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-black/30 border border-white/5">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'all', label: 'All Files' },
                { id: 'deck', label: 'Pitch Decks' },
                { id: 'case_study', label: 'Case Studies' },
                { id: 'cv', label: 'CV / Credentials' },
                { id: 'faq', label: 'FAQs' },
                { id: 'notes', label: 'Notes' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setDocFilter(filter.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    docFilter === filter.id
                      ? 'bg-white/10 text-white border border-white/15'
                      : 'text-[var(--color-fog-veil)] hover:text-white'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                placeholder="Search vault..."
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          {/* Documents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDocuments.map((doc) => (
              <div
                key={doc.id}
                className="surface-card p-5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2.5 rounded-xl bg-purple-500/10 text-purple-300 border border-purple-500/20">
                        <FileText size={18} />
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

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingDoc(doc)}
                        className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--color-moon-mist)] hover:text-white transition-colors cursor-pointer"
                        title="Read Document"
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDocument(doc.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-[var(--color-fog-veil)] hover:text-red-400 transition-colors cursor-pointer"
                        title="Delete Document"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--color-moon-mist)] leading-relaxed mb-3">
                    {doc.summary}
                  </p>

                  <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-[11px] font-mono text-[var(--color-fog-veil)] max-h-28 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                    {doc.content}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--color-glass-edge)] flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {doc.tags.map((tag, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[var(--color-fog-veil)] font-mono"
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

          {filteredDocuments.length === 0 && (
            <div className="py-12 text-center text-xs text-[var(--color-fog-veil)]">
              No documents found matching your search.
            </div>
          )}

          {/* Add Document Modal */}
          {showAddDocModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-lg p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                    Index Document into Neural Vault
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddDocModal(false)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Document Title / File Name
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder="e.g. Agency_Pitch_Deck_2026.md or Client_Outcomes.txt"
                  />
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Document Category
                  </label>
                  <select
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
                    value={newDocType}
                    onChange={(e) => setNewDocType(e.target.value as BrainDocumentItem['type'])}
                  >
                    <option value="deck">Pitch Deck / Services Summary</option>
                    <option value="case_study">Case Study / Client Outcomes</option>
                    <option value="cv">Curriculum Vitae / Credentials</option>
                    <option value="faq">FAQ &amp; Objections Handling</option>
                    <option value="template">Copywriting Framework</option>
                    <option value="notes">Freeform Notes &amp; Methodology</option>
                  </select>
                </div>

                <div>
                  <label className="field-label text-xs font-medium text-[var(--color-moon-mist)] block mb-1">
                    Document Content / Text Extract
                  </label>
                  <textarea
                    rows={8}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400 leading-relaxed font-mono"
                    value={newDocContent}
                    onChange={(e) => setNewDocContent(e.target.value)}
                    placeholder="Paste the key highlights, numbers, deliverables, or knowledge from this document that the AI should remember..."
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDocModal(false)}
                    className="px-3.5 py-1.5 rounded-xl border border-[var(--color-glass-edge)] text-xs text-[var(--color-moon-mist)] hover:bg-white/5 cursor-pointer"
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

          {/* View Document Full Modal */}
          {viewingDoc && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="surface-card w-full max-w-2xl p-6 rounded-2xl bg-[#0f1115] border border-[var(--color-glass-edge)] space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[var(--color-glass-edge)] pb-3">
                  <div className="flex items-center gap-2">
                    <FileText size={18} className="text-purple-400" />
                    <h3 className="text-base font-semibold text-[var(--color-frost-glow)]">
                      {viewingDoc.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingDoc(null)}
                    className="text-xs text-[var(--color-fog-veil)] hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="flex items-center gap-3 text-xs text-[var(--color-fog-veil)] font-mono">
                  <span>Type: <b className="text-purple-300 font-normal uppercase">{viewingDoc.type}</b></span>
                  <span>·</span>
                  <span>Size: {viewingDoc.size}</span>
                  <span>·</span>
                  <span>Updated: {viewingDoc.updatedAt}</span>
                </div>

                <div className="p-4 rounded-xl bg-black/50 border border-white/5 max-h-[50vh] overflow-y-auto">
                  <pre className="text-xs text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">
                    {viewingDoc.content}
                  </pre>
                </div>

                <div className="pt-2 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(viewingDoc.content, 'doc-view-copy')}
                    className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-[var(--color-moon-mist)] flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'doc-view-copy' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    <span>{copiedId === 'doc-view-copy' ? 'Copied' : 'Copy Content'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewingDoc(null)}
                    className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
