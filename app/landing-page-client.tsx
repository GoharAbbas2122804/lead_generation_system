'use client';

import React, { useState, useEffect, useRef, useId } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  ArrowRight,
  ShieldCheck,
  Check,
  Terminal,
  Copy,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Search,
  Sliders,
  Mail,
  Phone,
  Layers,
  Database,
  Lock,
  Globe2,
  Bot,
  Zap,
  TrendingUp,
  BarChart3,
  CheckCircle2,
  Building2,
  MapPin,
  ExternalLink,
  Flame,
  Users,
  Cpu,
  Star,
  RefreshCw,
  Send,
  Calendar,
  DollarSign,
  Share2,
  FileText,
  AlertCircle
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// ─────────────────────────────────────────────────────────────────────────────
// DATA TYPES & MOCK SAMPLES FOR INTERACTIVE PILLARS
// ─────────────────────────────────────────────────────────────────────────────

interface ScraperTargetPreset {
  id: string;
  label: string;
  source: string;
  location: string;
  niche: string;
  proxy: string;
  foundCount: number;
  sample: {
    name: string;
    website: string;
    phone: string;
    email: string;
    rating: string;
    owner: string;
    verified: boolean;
  };
}

const SCRAPER_PRESETS: ScraperTargetPreset[] = [
  {
    id: 'maps-austin',
    label: 'Austin Commercial Contractors',
    source: 'Google Maps Pro Engine',
    location: 'Austin, TX (30km radius)',
    niche: 'Commercial Roofing & HVAC',
    proxy: 'res-us-tx-194.88.21.04',
    foundCount: 342,
    sample: {
      name: 'Lone Star Commercial Roofers LLC',
      website: 'lonestarcommercialtx.com',
      phone: '+1 (512) 883-9102',
      email: 'dan.miller@lonestarcommercialtx.com',
      rating: '4.9★ (64 reviews)',
      owner: 'Dan Miller (Owner & President)',
      verified: true,
    },
  },
  {
    id: 'linkedin-saas',
    label: 'B2B SaaS Founders (Series A)',
    source: 'LinkedIn Graph & Crunchbase',
    location: 'San Francisco, CA & Remote',
    niche: 'Enterprise AI & Workflow Automation',
    proxy: 'res-us-ca-45.138.89.12',
    foundCount: 189,
    sample: {
      name: 'OmniFlow AI Systems',
      website: 'omniflowhq.io',
      phone: '+1 (415) 792-4410',
      email: 'elena.rostova@omniflowhq.io',
      rating: 'Series A ($8.5M)',
      owner: 'Elena Rostova (Co-Founder & CEO)',
      verified: true,
    },
  },
  {
    id: 'clutch-agencies',
    label: 'Top 1% Digital Growth Agencies',
    source: 'Clutch.co Verified Directory',
    location: 'London & Manchester, UK',
    niche: 'Performance Marketing & SEO',
    proxy: 'res-gb-lon-185.220.101.5',
    foundCount: 215,
    sample: {
      name: 'Vanguard Growth Partners',
      website: 'vanguardgrowth.co.uk',
      phone: '+44 20 7946 0882',
      email: 'oliver.ward@vanguardgrowth.co.uk',
      rating: '5.0★ (42 verified reviews)',
      owner: 'Oliver Ward (Managing Director)',
      verified: true,
    },
  },
  {
    id: 'yelp-hospitality',
    label: 'High-Ticket Hospitality Groups',
    source: 'Yelp & TripAdvisor Enterprise',
    location: 'Miami, FL & South Beach',
    niche: 'Boutique Resorts & Fine Dining',
    proxy: 'res-us-fl-64.227.18.99',
    foundCount: 128,
    sample: {
      name: 'Oceana Luxury Resort Collection',
      website: 'oceanamiamiresorts.com',
      phone: '+1 (305) 555-0194',
      email: 'm.silva@oceanamiamiresorts.com',
      rating: '4.8★ (410 reviews)',
      owner: 'Mateo Silva (VP of Guest Experience)',
      verified: true,
    },
  },
];

interface DatabaseLead {
  id: string;
  company: string;
  domain: string;
  industry: string;
  revenue: string;
  employees: string;
  location: string;
  decisionMaker: string;
  title: string;
  email: string;
  smtpStatus: 'VERIFIED' | 'VALID' | 'SAFE';
  score: number;
}

const DATABASE_LEADS_SAMPLE: DatabaseLead[] = [
  {
    id: '1',
    company: 'Apex Cloud Architects',
    domain: 'apexcloud.io',
    industry: 'DevOps & Cloud Infra',
    revenue: '$12M - $25M',
    employees: '45-80',
    location: 'Austin, TX',
    decisionMaker: 'Marcus Vance',
    title: 'Co-Founder & CTO',
    email: 'm.vance@apexcloud.io',
    smtpStatus: 'VERIFIED',
    score: 98,
  },
  {
    id: '2',
    company: 'Solaria BioMed Systems',
    domain: 'solariabiomed.com',
    industry: 'HealthTech & Clinical Trials',
    revenue: '$20M - $50M',
    employees: '120-200',
    location: 'Boston, MA',
    decisionMaker: 'Dr. Kevin Zhao',
    title: 'VP of Engineering',
    email: 'dr.zhao@solariabiomed.com',
    smtpStatus: 'VERIFIED',
    score: 99,
  },
  {
    id: '3',
    company: 'Nexus Logistics Global',
    domain: 'nexuslogistics.eu',
    industry: 'Supply Chain Logistics',
    revenue: '$50M+',
    employees: '350-500',
    location: 'Rotterdam, NL',
    decisionMaker: 'Anke van Dijk',
    title: 'Chief Operating Officer',
    email: 'anke.vandijk@nexuslogistics.eu',
    smtpStatus: 'VERIFIED',
    score: 96,
  },
  {
    id: '4',
    company: 'Kinetix Cyber Defense',
    domain: 'kinetixsec.com',
    industry: 'Cybersecurity & SOC-2',
    revenue: '$8M - $15M',
    employees: '30-60',
    location: 'Denver, CO',
    decisionMaker: 'Brett Sterling',
    title: 'Head of Sales & SecOps',
    email: 'b.sterling@kinetixsec.com',
    smtpStatus: 'SAFE',
    score: 94,
  },
  {
    id: '5',
    company: 'AeroVolt Green Mobility',
    domain: 'aerovolt.de',
    industry: 'CleanTech & Fleet EV',
    revenue: '$15M - $30M',
    employees: '80-150',
    location: 'Munich, DE',
    decisionMaker: 'Sophie Lindner',
    title: 'VP of Commercial Strategy',
    email: 's.lindner@aerovolt.de',
    smtpStatus: 'VERIFIED',
    score: 97,
  },
];

interface CRMDeal {
  id: string;
  company: string;
  contact: string;
  value: string;
  score: number;
  stage: 'Discovery' | 'Enriched' | 'Sequence Active' | 'Meeting Booked';
  intentSignal: string;
}

const INITIAL_CRM_DEALS: CRMDeal[] = [
  {
    id: 'c1',
    company: 'Apex Cloud Architects',
    contact: 'Marcus Vance (CTO)',
    value: '$24,000 / yr',
    score: 98,
    stage: 'Meeting Booked',
    intentSignal: 'Hiring 4 senior AWS engineers + visited pricing',
  },
  {
    id: 'c2',
    company: 'Solaria BioMed',
    contact: 'Dr. Kevin Zhao (VP Eng)',
    value: '$48,000 / yr',
    score: 99,
    stage: 'Sequence Active',
    intentSignal: 'Replied to Step 2 AI Icebreaker asking for deck',
  },
  {
    id: 'c3',
    company: 'Vanguard Cyber Defense',
    contact: 'Eleanor Thorne (Founder)',
    value: '$18,500 / yr',
    score: 95,
    stage: 'Enriched',
    intentSignal: 'Clutch Top-Ranked 2026 • Verified CEO Inbox',
  },
  {
    id: 'c4',
    company: 'OmniFlow AI Systems',
    contact: 'Elena Rostova (CEO)',
    value: '$36,000 / yr',
    score: 96,
    stage: 'Discovery',
    intentSignal: 'Scraped from LinkedIn Sales Navigator • Fresh Seed',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: MAIN INTERACTIVE 4-PILLAR COCKPIT
// ─────────────────────────────────────────────────────────────────────────────
function InteractiveCockpit() {
  const [activeTab, setActiveTab] = useState<'scraper' | 'database' | 'crm' | 'email'>('scraper');
  const [selectedPreset, setSelectedPreset] = useState<number>(0);
  const [dbSearch, setDbSearch] = useState<string>('');
  const [dbFilter, setDbFilter] = useState<string>('All');
  const [crmDeals, setCrmDeals] = useState<CRMDeal[]>(INITIAL_CRM_DEALS);
  const [emailStep, setEmailStep] = useState<number>(1);
  const [copiedHook, setCopiedHook] = useState<boolean>(false);

  const preset = SCRAPER_PRESETS[selectedPreset];

  const filteredLeads = DATABASE_LEADS_SAMPLE.filter((lead) => {
    const matchesSearch =
      lead.company.toLowerCase().includes(dbSearch.toLowerCase()) ||
      lead.decisionMaker.toLowerCase().includes(dbSearch.toLowerCase()) ||
      lead.industry.toLowerCase().includes(dbSearch.toLowerCase());
    const matchesFilter = dbFilter === 'All' || lead.industry.includes(dbFilter);
    return matchesSearch && matchesFilter;
  });

  const moveDealStage = (id: string) => {
    const stages: CRMDeal['stage'][] = ['Discovery', 'Enriched', 'Sequence Active', 'Meeting Booked'];
    setCrmDeals((prev) =>
      prev.map((deal) => {
        if (deal.id !== id) return deal;
        const currentIdx = stages.indexOf(deal.stage);
        const nextStage = stages[(currentIdx + 1) % stages.length];
        return { ...deal, stage: nextStage };
      })
    );
  };

  const handleCopyHook = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHook(true);
    setTimeout(() => setCopiedHook(false), 2000);
  };

  return (
    <div className="relative rounded-[28px] border border-white/10 bg-[#0e1014] shadow-2xl overflow-hidden text-left">
      {/* Top Header Cockpit Bar */}
      <div className="px-6 py-4 bg-[#14161b] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <div className="pl-3 border-l border-white/10 flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-white flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-emerald-400" />
              ghost.engine // unified-cockpit
            </span>
            <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
              Live Simulation
            </span>
          </div>
        </div>

        {/* 4 Pillars Navigation Tabs */}
        <div className="flex items-center bg-[#090a0d] p-1 rounded-full border border-white/[0.08] overflow-x-auto max-w-full">
          {[
            { key: 'scraper', label: 'Lead Scraper', icon: Globe2 },
            { key: 'database', label: '1M+ Database', icon: Database },
            { key: 'crm', label: 'Autonomous CRM', icon: Layers },
            { key: 'email', label: 'Email Automation', icon: Mail },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key as any)}
                className={`px-3.5 py-1.5 text-xs font-mono rounded-full transition-all flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#0e1014] font-semibold shadow-md'
                    : 'text-[#8a8f98] hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#0e1014]' : 'text-[#8a8f98]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Content Panel by Selected Pillar */}
      <div className="p-6 md:p-8 min-h-[460px]">
        {/* ── TAB 1: LEAD GENERATION SCRAPER ── */}
        {activeTab === 'scraper' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Globe2 className="w-5 h-5 text-emerald-400" />
                  Multi-Source Autonomous Scraper
                </h3>
                <p className="text-xs text-[#8a8f98] mt-1">
                  Rotates 10M+ residential proxies across Google Maps, LinkedIn & Clutch with zero domain risk.
                </p>
              </div>

              {/* Target Preset Selector */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {SCRAPER_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPreset(idx)}
                    className={`px-3 py-1 text-[11px] font-mono rounded-lg border transition-all ${
                      selectedPreset === idx
                        ? 'bg-white/10 text-white border-white/30'
                        : 'bg-[#14161b] text-[#8a8f98] border-white/5 hover:text-white'
                    }`}
                  >
                    {p.label.split(' ')[0]} ({p.source.split(' ')[0]})
                  </button>
                ))}
              </div>
            </div>

            {/* Split Screen: Terminal Live Crawler + Extracted Lead Card */}
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Terminal Logs View */}
              <div className="lg:col-span-7 rounded-2xl bg-[#090a0d] border border-white/10 p-5 font-mono text-xs space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.08] text-[#8a8f98] text-[11px]">
                  <span className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                    <span>CRAWLER PIPELINE: RUNNING</span>
                  </span>
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Proxy: {preset.proxy}
                  </span>
                </div>

                <div className="space-y-2 text-[#a3a6af]">
                  <div className="text-white/60">
                    &gt; Target: <span className="text-white font-semibold">{preset.source}</span>
                  </div>
                  <div className="text-white/60">
                    &gt; Query: <span className="text-emerald-400">&quot;{preset.niche}&quot;</span> in {preset.location}
                  </div>
                  <div className="text-white/60">
                    &gt; Anti-Bot Protection: <span className="text-white">Cloudflare Turnstile Bypassed ✓</span>
                  </div>
                  <div className="text-white/60">
                    &gt; Residential Cluster: <span className="text-amber-400">Pinging 4,200 verified nodes...</span>
                  </div>
                  <div className="text-emerald-300 bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20 text-[11px]">
                    [SUCCESS] Discovered {preset.foundCount} high-intent targets. Enriched phone, decision maker & direct inbox.
                  </div>
                </div>

                {/* Scraper Stats Strip */}
                <div className="pt-3 border-t border-white/[0.08] grid grid-cols-3 gap-2 text-center text-[10px]">
                  <div className="p-2 rounded-lg bg-[#14161b]">
                    <div className="text-[#8a8f98]">CAPTCHA BYPASS</div>
                    <div className="text-white font-bold text-xs mt-0.5">100% Automated</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#14161b]">
                    <div className="text-[#8a8f98]">EXTRACTION SPEED</div>
                    <div className="text-emerald-400 font-bold text-xs mt-0.5">180 Leads/min</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#14161b]">
                    <div className="text-[#8a8f98]">PROXY HEALTH</div>
                    <div className="text-white font-bold text-xs mt-0.5">99.8% Latency &lt;40ms</div>
                  </div>
                </div>
              </div>

              {/* Extracted Record Card */}
              <div className="lg:col-span-5 rounded-2xl bg-[#14161b] border border-white/10 p-5 space-y-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                        Live Enriched Record
                      </span>
                      <h4 className="text-base font-bold text-white mt-2">{preset.sample.name}</h4>
                      <p className="text-xs text-[#8a8f98] font-mono mt-0.5">{preset.sample.website}</p>
                    </div>
                    <span className="text-xs font-mono px-2 py-1 rounded bg-white/10 text-white border border-white/15">
                      {preset.sample.rating}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5 text-xs font-mono">
                    <div className="p-2 rounded-xl bg-[#090a0d] border border-white/5 flex items-center justify-between">
                      <span className="text-[#8a8f98] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-white" /> Decision Maker:
                      </span>
                      <span className="text-white font-medium">{preset.sample.owner}</span>
                    </div>

                    <div className="p-2 rounded-xl bg-[#090a0d] border border-white/5 flex items-center justify-between">
                      <span className="text-[#8a8f98] flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-emerald-400" /> Direct Email:
                      </span>
                      <span className="text-white font-medium truncate max-w-[170px]">
                        {preset.sample.email}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-[#090a0d] border border-white/5 flex items-center justify-between">
                      <span className="text-[#8a8f98] flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-white" /> Direct Line:
                      </span>
                      <span className="text-white font-medium">{preset.sample.phone}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4" /> SMTP Handshake 100% Pass
                  </span>
                  <Link href="/signup" className="text-white hover:underline flex items-center gap-1">
                    Launch Scraper <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: 1,000,000+ LEADS DATABASE ── */}
        {activeTab === 'database' && (
          <div className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-cyan-400" />
                  1,000,000+ Verified B2B Leads Database
                </h3>
                <p className="text-xs text-[#8a8f98] mt-1">
                  Instant search across over 1 Million verified executive contacts with zero stale data and 99.4% deliverability.
                </p>
              </div>

              {/* Database Search & Category Filter */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8f98]" />
                  <input
                    type="text"
                    value={dbSearch}
                    onChange={(e) => setDbSearch(e.target.value)}
                    placeholder="Search company or title..."
                    className="pl-8 pr-3 py-1.5 text-xs font-mono rounded-lg bg-[#14161b] border border-white/10 text-white placeholder:text-[#8a8f98] focus:outline-none focus:border-cyan-400 w-44 sm:w-56"
                  />
                </div>
                <select
                  value={dbFilter}
                  onChange={(e) => setDbFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#14161b] border border-white/10 text-white focus:outline-none"
                >
                  <option value="All">All Sectors</option>
                  <option value="Cloud">Cloud & DevOps</option>
                  <option value="HealthTech">HealthTech</option>
                  <option value="Cybersecurity">Cybersecurity</option>
                  <option value="CleanTech">CleanTech</option>
                </select>
              </div>
            </div>

            {/* High-Density Lead Records Table */}
            <div className="rounded-2xl bg-[#090a0d] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#8a8f98] bg-[#14161b]/50">
                    <th className="py-3 px-4">COMPANY & DOMAIN</th>
                    <th className="py-3 px-4">INDUSTRY</th>
                    <th className="py-3 px-4">DECISION MAKER</th>
                    <th className="py-3 px-4">REVENUE / HEADCOUNT</th>
                    <th className="py-3 px-4">SMTP VALIDATION</th>
                    <th className="py-3 px-4 text-right">FIT SCORE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-sans">
                        <div className="font-semibold text-white">{lead.company}</div>
                        <div className="text-[11px] text-[#8a8f98] font-mono">{lead.domain} • {lead.location}</div>
                      </td>
                      <td className="py-3.5 px-4 text-[#a3a6af]">{lead.industry}</td>
                      <td className="py-3.5 px-4">
                        <div className="text-white font-medium">{lead.decisionMaker}</div>
                        <div className="text-[10px] text-[#8a8f98]">{lead.title}</div>
                      </td>
                      <td className="py-3.5 px-4 text-[#a3a6af]">
                        <div>{lead.revenue}</div>
                        <div className="text-[10px] text-[#8a8f98]">{lead.employees} emp</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[10px]">
                          <ShieldCheck className="w-3 h-3" /> {lead.smtpStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="px-2 py-0.5 rounded bg-white/10 text-white font-bold border border-white/20">
                          {lead.score}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Database Bottom Highlight */}
            <div className="p-4 rounded-xl bg-[#14161b] border border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-[#8a8f98]">
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span>Showing verified sample records from index of <strong className="text-white">1,248,910 accounts</strong></span>
              </div>
              <Link href="/signup">
                <button className="button-primary text-xs px-4 py-1.5 font-mono">
                  Query Full 1M+ Database Free
                </button>
              </Link>
            </div>
          </div>
        )}

        {/* ── TAB 3: AUTONOMOUS AI CRM ── */}
        {activeTab === 'crm' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-violet-400" />
                  Autonomous Pipeline CRM
                </h3>
                <p className="text-xs text-[#8a8f98] mt-1">
                  Click any card to advance deal stages. Real-time deal velocity, automated follow-ups & AI intent scoring.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono bg-[#14161b] px-4 py-2 rounded-xl border border-white/10">
                <span className="text-[#8a8f98]">Active Pipeline Value:</span>
                <span className="text-white font-bold text-sm">$126,500</span>
              </div>
            </div>

            {/* Kanban Columns */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(['Discovery', 'Enriched', 'Sequence Active', 'Meeting Booked'] as CRMDeal['stage'][]).map(
                (stageCol) => {
                  const stageDeals = crmDeals.filter((d) => d.stage === stageCol);
                  return (
                    <div
                      key={stageCol}
                      className="rounded-2xl bg-[#090a0d] border border-white/[0.08] p-4 flex flex-col justify-between space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-white/[0.06] text-xs font-mono">
                        <span className="text-white font-medium">{stageCol}</span>
                        <span className="w-5 h-5 rounded-full bg-white/10 text-white flex items-center justify-center text-[10px]">
                          {stageDeals.length}
                        </span>
                      </div>

                      <div className="space-y-3 min-h-[180px]">
                        {stageDeals.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-[11px] font-mono text-[#8a8f98] py-8">
                            No deals in this stage
                          </div>
                        ) : (
                          stageDeals.map((deal) => (
                            <div
                              key={deal.id}
                              onClick={() => moveDealStage(deal.id)}
                              className="p-3 rounded-xl bg-[#14161b] border border-white/10 hover:border-violet-400/50 cursor-pointer transition-all space-y-2 group"
                            >
                              <div className="flex items-start justify-between">
                                <h5 className="text-xs font-bold text-white group-hover:text-violet-300 transition-colors">
                                  {deal.company}
                                </h5>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                  Score {deal.score}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#8a8f98] font-mono">{deal.contact}</p>
                              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono">
                                <span className="text-emerald-400 font-semibold">{deal.value}</span>
                                <span className="text-[10px] text-white/50 group-hover:text-white flex items-center gap-1">
                                  Move <ChevronRight className="w-3 h-3" />
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="text-[10px] text-center font-mono text-[#8a8f98] pt-2 border-t border-white/[0.04]">
                        Click card to advance status
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* ── TAB 4: EMAIL AUTOMATION ENGINE ── */}
        {activeTab === 'email' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Mail className="w-5 h-5 text-amber-400" />
                  Intelligent Cold Email Automation
                </h3>
                <p className="text-xs text-[#8a8f98] mt-1">
                  1-to-1 dynamic contextual AI icebreakers with real-time SMTP inbox handshake & multi-step sequence triggers.
                </p>
              </div>

              {/* Step Selector */}
              <div className="flex items-center gap-2 bg-[#14161b] p-1 rounded-xl border border-white/10">
                {[1, 2, 3].map((stepNum) => (
                  <button
                    key={stepNum}
                    type="button"
                    onClick={() => setEmailStep(stepNum)}
                    className={`px-3 py-1 text-xs font-mono rounded-lg transition-all ${
                      emailStep === stepNum
                        ? 'bg-amber-400 text-black font-semibold'
                        : 'text-[#8a8f98] hover:text-white'
                    }`}
                  >
                    Step {stepNum}
                  </button>
                ))}
              </div>
            </div>

            {/* Sequence Flow Visualizer & Live AI Pitch Box */}
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Sequence Flow Timeline */}
              <div className="lg:col-span-5 rounded-2xl bg-[#090a0d] border border-white/10 p-5 space-y-4">
                <div className="text-xs font-mono uppercase text-[#8a8f98] tracking-wider">
                  Automated Sequence Logic
                </div>

                <div className="space-y-3 font-mono text-xs">
                  <div
                    onClick={() => setEmailStep(1)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      emailStep === 1
                        ? 'bg-amber-400/10 border-amber-400/50 text-white'
                        : 'bg-[#14161b] border-white/5 text-[#8a8f98]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Step 1: AI Hyper-Icebreaker
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10">Immediate</span>
                    </div>
                    <p className="text-[11px] text-[#a3a6af] mt-1">
                      Scans blog & LinkedIn hiring signals to generate 1-to-1 opening hook.
                    </p>
                  </div>

                  <div
                    onClick={() => setEmailStep(2)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      emailStep === 2
                        ? 'bg-amber-400/10 border-amber-400/50 text-white'
                        : 'bg-[#14161b] border-white/5 text-[#8a8f98]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-white" /> Step 2: Value Demonstration
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10">+3 Days</span>
                    </div>
                    <p className="text-[11px] text-[#a3a6af] mt-1">
                      Conditional: Only fires if no reply received. Sends relevant case study.
                    </p>
                  </div>

                  <div
                    onClick={() => setEmailStep(3)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      emailStep === 3
                        ? 'bg-amber-400/10 border-amber-400/50 text-white'
                        : 'bg-[#14161b] border-white/5 text-[#8a8f98]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-emerald-400" /> Step 3: Executive Break-up
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10">+5 Days</span>
                    </div>
                    <p className="text-[11px] text-[#a3a6af] mt-1">
                      Low-friction CTA asking if someone else manages cloud architecture.
                    </p>
                  </div>
                </div>
              </div>

              {/* Dynamic Live AI Email Preview */}
              <div className="lg:col-span-7 rounded-2xl bg-[#14161b] border border-white/10 p-5 space-y-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                    <div className="text-xs font-mono text-[#8a8f98]">
                      To: <span className="text-white font-medium">m.vance@apexcloud.io</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyHook(
                          'Noticed Apex Cloud just opened 3 AWS DevOps roles on LinkedIn while maintaining a 4.9★ rating on Google in Austin. Are you looking to scale outbound to land enterprise migration contracts?'
                        )
                      }
                      className="text-xs font-mono text-[#8a8f98] hover:text-white flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10"
                    >
                      {copiedHook ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedHook ? 'Copied' : 'Copy Pitch'}
                    </button>
                  </div>

                  <div className="mt-3 space-y-3 text-xs font-mono">
                    <div className="text-[#8a8f98]">
                      Subject:{' '}
                      <span className="text-white font-medium">
                        {emailStep === 1
                          ? 'Quick question regarding Apex Cloud DevOps roles'
                          : emailStep === 2
                          ? 'Re: Case study: 4.2x migration pipeline for Austin agencies'
                          : 'Permission to close file?'}
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#090a0d] border border-white/5 leading-relaxed text-[#e5e5e6] font-sans text-xs italic">
                      {emailStep === 1 && (
                        <>
                          &ldquo;Hi Marcus, noticed Apex Cloud recently posted 3 senior AWS DevOps roles on LinkedIn while maintaining a flawless 4.9★ rating on Google in Austin. Given your rapid cloud migration focus, wanted to share how we helped similar consultancy founders automate high-ticket outbound without domain risks.&rdquo;
                        </>
                      )}
                      {emailStep === 2 && (
                        <>
                          &ldquo;Marcus — sharing a quick 60-second teardown of how Vanguard Sec scaled enterprise migration revenue by $480k without sending generic spam templates. Thought this aligns directly with your Q3 Austin goals.&rdquo;
                        </>
                      )}
                      {emailStep === 3 && (
                        <>
                          &ldquo;Marcus, assume your calendar is packed closing current projects. Should I pause our outreach, or is there someone else on the engineering executive team leading pipeline expansion?&rdquo;
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs font-mono text-[#8a8f98]">
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> 0% Bounce Risk • Gmail OAuth & Custom SMTP Ready
                  </span>
                  <span className="text-white font-medium">4.2x Higher Reply Rate</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: PIPELINE ROI CALCULATOR
// ─────────────────────────────────────────────────────────────────────────────
function ROICalculator() {
  const [leadsCount, setLeadsCount] = useState<number>(3000);
  const [dealValue, setDealValue] = useState<number>(3500);

  // Conservative industry benchmarks
  const validRate = 0.98; // 98% deliverability
  const replyRate = 0.042; // 4.2% reply rate
  const bookRate = 0.25; // 25% of replies become booked discovery calls
  const closeRate = 0.20; // 20% close rate on discovery calls

  const validLeads = Math.round(leadsCount * validRate);
  const replies = Math.round(validLeads * replyRate);
  const bookedCalls = Math.round(replies * bookRate);
  const closedDeals = Math.max(1, Math.round(bookedCalls * closeRate));
  const estimatedRevenue = closedDeals * dealValue;

  return (
    <div className="rounded-[28px] border border-white/10 bg-[#121316] p-8 md:p-12 space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
          Interactive ROI Simulator
        </span>
        <h3 className="text-3xl font-serif font-normal text-white tracking-tight">
          Calculate your projected outbound revenue.
        </h3>
        <p className="text-xs text-[#8a8f98]">
          Adjust your target volume and contract value to model expected pipeline generation.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-center">
        {/* Sliders Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#8a8f98]">Monthly Leads Extracted / Queried:</span>
              <span className="text-white font-bold text-sm">{leadsCount.toLocaleString()} Leads</span>
            </div>
            <input
              type="range"
              min="500"
              max="15000"
              step="500"
              value={leadsCount}
              onChange={(e) => setLeadsCount(Number(e.target.value))}
              className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#8a8f98]">
              <span>500 (Solo)</span>
              <span>5,000 (Team)</span>
              <span>15,000+ (Scale)</span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#8a8f98]">Average Deal / Contract Size:</span>
              <span className="text-white font-bold text-sm">${dealValue.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min="500"
              max="25000"
              step="500"
              value={dealValue}
              onChange={(e) => setDealValue(Number(e.target.value))}
              className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#8a8f98]">
              <span>$500</span>
              <span>$10,000</span>
              <span>$25,000+</span>
            </div>
          </div>
        </div>

        {/* Calculated Results Card */}
        <div className="lg:col-span-6 rounded-2xl bg-[#090a0d] border border-white/10 p-6 space-y-6">
          <div className="grid grid-cols-3 gap-3 text-center font-mono">
            <div className="p-3 rounded-xl bg-[#14161b] border border-white/5">
              <span className="text-[10px] text-[#8a8f98] block">VALID INBOXES</span>
              <strong className="text-white text-base font-bold mt-1 block">
                {validLeads.toLocaleString()}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[#14161b] border border-white/5">
              <span className="text-[10px] text-[#8a8f98] block">QUALIFIED REPLIES</span>
              <strong className="text-cyan-400 text-base font-bold mt-1 block">
                ~{replies}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[#14161b] border border-white/5">
              <span className="text-[10px] text-[#8a8f98] block">BOOKED CALLS</span>
              <strong className="text-amber-400 text-base font-bold mt-1 block">
                ~{bookedCalls}
              </strong>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-semibold block">
              Estimated Monthly Pipeline Generated
            </span>
            <div className="text-3xl sm:text-4xl font-mono font-bold text-white tracking-tight">
              ${estimatedRevenue.toLocaleString()}
            </div>
            <p className="text-[11px] text-emerald-300 font-mono">
              Based on {closedDeals} closed deals at ${dealValue.toLocaleString()} contract value
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EDITORIAL LANDING PAGE COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export function LandingPageClient({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 1. Initialize Lenis buttery-smooth scrolling
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const tickerCb = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerCb);
    gsap.ticker.lagSmoothing(0);

    // 2. GSAP ScrollTrigger reveals
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.gsap-fade-up').forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, containerRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tickerCb);
      lenis.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen bg-[#08090b] text-[#f2f2f3] selection:bg-white selection:text-[#17191c] overflow-x-hidden font-sans"
    >
      {/* ── AMBIENT AURORA BACKGROUND ACCENTS ── */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full blur-[140px] opacity-25"
          style={{
            background: 'radial-gradient(circle, rgba(124, 58, 237, 0.45) 0%, rgba(6, 182, 212, 0.2) 50%, transparent 80%)',
          }}
        />
        <div
          className="absolute top-[40%] -right-40 w-[600px] h-[600px] rounded-full blur-[160px] opacity-15"
          style={{
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.3) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* ── TOPBAR NAVIGATION ── */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#08090b]/80 border-b border-white/[0.08] transition-all">
        <div className="max-w-[1240px] mx-auto px-6 h-16 flex items-center justify-between">
          {/* Logo Brand: Standalone mascot without any circular white background! */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative flex items-center justify-center transition-transform group-hover:scale-105">
              <GhostLogo size={28} />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-lg tracking-tight text-white">Ghost</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[#8a8f98] font-mono tracking-wider">
                B2B REVENUE OS
              </span>
            </div>
          </Link>

          {/* Center Pillar Links */}
          <nav className="hidden lg:flex items-center gap-8 text-xs font-mono uppercase tracking-wider text-[#8a8f98]">
            <a href="#scraper" className="hover:text-white transition-colors">Scraper Hub</a>
            <a href="#database" className="hover:text-white transition-colors">1M+ Database</a>
            <a href="#crm" className="hover:text-white transition-colors">AI CRM</a>
            <a href="#email" className="hover:text-white transition-colors">Email Engine</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </nav>

          {/* Right Action Button (Get Started replaces Launch Pipeline) */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link href="/dashboard">
                <button className="button-primary text-xs font-mono px-4 py-2">
                  Get Started <ArrowRight className="w-3.5 h-3.5 ml-1 inline" />
                </button>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-xs font-mono text-[#8a8f98] hover:text-white px-3 py-1.5 transition-colors hidden sm:inline-block"
                >
                  Sign In
                </Link>
                <Link href="/signup">
                  <button className="button-primary text-xs font-mono px-4 py-2">
                    Get Started <ArrowRight className="w-3.5 h-3.5 ml-1 inline" />
                  </button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO SECTION: BOLD, AUTHORITATIVE, CINEMATIC ── */}
      <section className="relative z-10 pt-16 pb-16 md:pt-24 md:pb-20 px-6 max-w-[1240px] mx-auto text-center">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Status Badge with Live Pulse */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs font-mono text-[#a3a6af] shadow-inner"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-white font-medium">GHOST V2.4</span>
            <span className="text-[#8a8f98]">•</span>
            <span>AUTONOMOUS LEAD SCRAPING & B2B OUTBOUND OS</span>
          </motion.div>

          {/* Main Heading */}
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.7 }}
            className="text-4xl sm:text-6xl md:text-7xl font-sans font-extrabold tracking-tight text-white leading-[1.1] max-w-4xl mx-auto"
          >
            The All-in-One Engine for <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-white via-[#e2e8f0] to-[#94a3b8] bg-clip-text text-transparent">
              Lead Scraping
            </span>
            , <span className="italic font-serif font-normal text-white">1M+ Database</span>,{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
              Email Automation
            </span>{' '}
            & AI CRM.
          </motion.h1>

          {/* Subtitle Explaining All 4 Pillars */}
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.7 }}
            className="text-base sm:text-lg text-[#979799] max-w-2xl mx-auto leading-relaxed"
          >
            Stop duct-taping five disconnected subscriptions. Scrape live targets from Google Maps & LinkedIn, query over <strong>1,000,000+ verified accounts</strong>, dispatch 1:1 AI email sequences, and close deals in an autonomous CRM.
          </motion.p>

          {/* Call-to-Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.7 }}
            className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link href={isAuthenticated ? '/dashboard' : '/signup'}>
              <button className="button-primary text-sm px-7 py-3.5 shadow-xl flex items-center gap-2">
                <span>{isAuthenticated ? 'Enter Dashboard' : 'Get Started Free'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
            <a
              href="#interactive-cockpit"
              className="button-secondary text-sm px-7 py-3.5 flex items-center gap-2"
            >
              <span>Explore Interactive Cockpit</span>
              <ChevronDown className="w-4 h-4" />
            </a>
          </motion.div>

          {/* Trust Guarantees */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.7 }}
            className="pt-2 flex flex-wrap items-center justify-center gap-6 text-xs text-[#777b86] font-mono"
          >
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400" /> 100 Free Verified Leads
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400" /> Real-Time SMTP Handshakes
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400" /> Zero Domain Ban Risk
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400" /> No Credit Card Required
            </span>
          </motion.div>
        </div>

        {/* ── UNIFIED 4-PILLAR INTERACTIVE COCKPIT ── */}
        <div id="interactive-cockpit" className="mt-16 gsap-fade-up">
          <InteractiveCockpit />
        </div>
      </section>

      {/* ── LIVE KPI STATS BAR ── */}
      <section className="relative z-10 py-12 px-6 max-w-[1240px] mx-auto border-y border-white/[0.08]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div className="space-y-1">
            <span className="text-3xl sm:text-4xl font-mono font-bold text-white tracking-tight">1,250,000+</span>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8a8f98]">Verified B2B Leads</p>
          </div>
          <div className="space-y-1">
            <span className="text-3xl sm:text-4xl font-mono font-bold text-emerald-400 tracking-tight">99.4%</span>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8a8f98]">SMTP Deliverability</p>
          </div>
          <div className="space-y-1">
            <span className="text-3xl sm:text-4xl font-mono font-bold text-cyan-400 tracking-tight">15+</span>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8a8f98]">Scraping Engines</p>
          </div>
          <div className="space-y-1">
            <span className="text-3xl sm:text-4xl font-mono font-bold text-amber-400 tracking-tight">4.2x</span>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8a8f98]">Average Reply Rate</p>
          </div>
        </div>
      </section>

      {/* ── MARQUEE OF INTEGRATIONS & DATA SOURCES ── */}
      <div className="relative z-10 py-8 bg-[#0b0c0f] overflow-hidden border-b border-white/[0.08]">
        <div className="flex gap-12 whitespace-nowrap animate-marquee font-mono text-xs uppercase tracking-widest text-[#8a8f98]">
          <span>• GOOGLE MAPS PRO</span>
          <span>• LINKEDIN SALES NAV</span>
          <span>• CLUTCH.CO DIRECTORY</span>
          <span>• YELP ENTERPRISE</span>
          <span>• GMAIL API OAUTH</span>
          <span>• TRIPADVISOR B2B</span>
          <span>• RESEND & SMTP HANDSHAKE</span>
          <span>• HUBSPOT & SALESFORCE SYNC</span>
          <span>• 1M+ GLOBAL ACCOUNTS</span>
          <span>• GOOGLE MAPS PRO</span>
          <span>• LINKEDIN SALES NAV</span>
          <span>• CLUTCH.CO DIRECTORY</span>
          <span>• YELP ENTERPRISE</span>
        </div>
      </div>

      {/* ── 4-PILLAR DEEP DIVES (THE ARCHITECTURAL CORE) ── */}

      {/* PILLAR 1: SCRAPER HUB */}
      <section id="scraper" className="relative z-10 py-20 px-6 max-w-[1240px] mx-auto">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-mono text-emerald-400">
              <Globe2 className="w-3.5 h-3.5" /> Pillar 01 // Multi-Source Crawler
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
              Scrape fresh intent data from Google Maps, LinkedIn & Clutch.
            </h2>
            <p className="text-sm text-[#979799] leading-relaxed">
              Never buy recycled lists again. Deploy automated crawlers with residential IP rotation that extract active businesses, verify physical presence, bypass anti-bot challenges, and discover hidden decision-maker emails.
            </p>
            <div className="space-y-3 font-mono text-xs text-[#a3a6af]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>10,000,000+ Clean Residential IPs (0% rate limits or IP blocks)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>1km to 100km Geo-Radius Precision on Google Maps</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Extracts phone numbers, validated domains, reviews, and CEO identities</span>
              </div>
            </div>
            <div className="pt-2">
              <Link href="/signup">
                <button className="button-secondary text-xs font-mono px-5 py-2.5">
                  Explore Scraper Hub <ChevronRight className="w-3.5 h-3.5 ml-1 inline" />
                </button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[24px] bg-[#121316] border border-white/10 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <span className="text-xs font-mono text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" /> residential-proxy-mesh.ts
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                100% HEALTHY
              </span>
            </div>
            <div className="space-y-2 font-mono text-xs text-[#8a8f98]">
              <div className="p-2.5 rounded-lg bg-[#090a0d] border border-white/5 flex items-center justify-between">
                <span>Google Maps Pro Engine</span>
                <span className="text-emerald-400 font-semibold">Active (45 concurrent jobs)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#090a0d] border border-white/5 flex items-center justify-between">
                <span>LinkedIn Graph Extractor</span>
                <span className="text-cyan-400 font-semibold">Active (32 concurrent jobs)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#090a0d] border border-white/5 flex items-center justify-between">
                <span>Clutch.co Verified Directory</span>
                <span className="text-white font-semibold">Active (18 concurrent jobs)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#090a0d] border border-white/5 flex items-center justify-between">
                <span>Yelp & TripAdvisor Harvester</span>
                <span className="text-amber-400 font-semibold">Active (12 concurrent jobs)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PILLAR 2: 1M+ LEADS DATABASE */}
      <section id="database" className="relative z-10 py-20 px-6 max-w-[1240px] mx-auto border-t border-white/[0.08]">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 lg:order-2 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-xs font-mono text-cyan-400">
              <Database className="w-3.5 h-3.5" /> Pillar 02 // 1,000,000+ Records
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
              Direct access to over 1M+ verified executive contacts.
            </h2>
            <p className="text-sm text-[#979799] leading-relaxed">
              Need immediate pipelines without waiting for web scraping? Query our pre-indexed, continually enriched B2B database. Filter by company headcount, revenue tier, verified tech stack, and location to build targeted lists in seconds.
            </p>
            <div className="space-y-3 font-mono text-xs text-[#a3a6af]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>1,250,000+ Pre-Enriched B2B Profiles ready for instant export</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Firmographics: Revenue, Tech Stack (AWS, Shopify, HubSpot), Headcount</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Zero Stale Contacts: Real-time SMTP Handshake before list download</span>
              </div>
            </div>
            <div className="pt-2">
              <Link href="/signup">
                <button className="button-secondary text-xs font-mono px-5 py-2.5">
                  Browse 1M+ Database <ChevronRight className="w-3.5 h-3.5 ml-1 inline" />
                </button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 lg:order-1 rounded-[24px] bg-[#121316] border border-white/10 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <span className="text-xs font-mono text-white flex items-center gap-2">
                <Search className="w-4 h-4 text-cyan-400" /> ghost.db.query // executive_filter
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                1M+ RECORDS
              </span>
            </div>
            <div className="space-y-3 font-mono text-xs">
              <div className="p-3 rounded-xl bg-[#090a0d] border border-white/5 space-y-1">
                <div className="flex justify-between text-white font-semibold">
                  <span>SaaS & Enterprise Software</span>
                  <span className="text-cyan-400">384,120 Leads</span>
                </div>
                <p className="text-[11px] text-[#8a8f98]">CEOs, CTOs, VP Sales with verified work emails</p>
              </div>

              <div className="p-3 rounded-xl bg-[#090a0d] border border-white/5 space-y-1">
                <div className="flex justify-between text-white font-semibold">
                  <span>Healthcare & Biotech</span>
                  <span className="text-cyan-400">241,890 Leads</span>
                </div>
                <p className="text-[11px] text-[#8a8f98]">Clinic owners, hospital directors, pharma executives</p>
              </div>

              <div className="p-3 rounded-xl bg-[#090a0d] border border-white/5 space-y-1">
                <div className="flex justify-between text-white font-semibold">
                  <span>Construction & Home Services</span>
                  <span className="text-cyan-400">412,500 Leads</span>
                </div>
                <p className="text-[11px] text-[#8a8f98]">Commercial contractors, roofers, HVAC owners with direct cell</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PILLAR 3: AUTONOMOUS CRM */}
      <section id="crm" className="relative z-10 py-20 px-6 max-w-[1240px] mx-auto border-t border-white/[0.08]">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs font-mono text-violet-400">
              <Layers className="w-3.5 h-3.5" /> Pillar 03 // Autonomous CRM
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
              An AI CRM built specifically for high-velocity outbound.
            </h2>
            <p className="text-sm text-[#979799] leading-relaxed">
              Standard CRMs like Salesforce and HubSpot are bloated and require endless manual data entry. Ghost’s CRM automatically updates stages when a prospect opens an email, clicks a case study, or sends a positive reply.
            </p>
            <div className="space-y-3 font-mono text-xs text-[#a3a6af]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" />
                <span>Visual Kanban Pipeline: Discovery → Enriched → Outreach → Closed</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" />
                <span>AI Lead Health & Intent Scoring (0 to 100 based on website activity)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" />
                <span>Total pipeline dollar tally, timeline history, and 1-click meeting logging</span>
              </div>
            </div>
            <div className="pt-2">
              <Link href="/signup">
                <button className="button-secondary text-xs font-mono px-5 py-2.5">
                  Tour the CRM <ChevronRight className="w-3.5 h-3.5 ml-1 inline" />
                </button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[24px] bg-[#121316] border border-white/10 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <span className="text-xs font-mono text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-violet-400" /> ghost.crm // deal_intelligence
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/10 text-violet-400 border border-violet-500/20">
                ACTIVE PIPELINE
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="p-4 rounded-xl bg-[#090a0d] border border-white/5 space-y-1">
                <span className="text-[10px] text-[#8a8f98]">DEALS IN FLIGHT</span>
                <strong className="text-white text-lg block">48 Accounts</strong>
                <span className="text-[10px] text-emerald-400">+12 added today</span>
              </div>
              <div className="p-4 rounded-xl bg-[#090a0d] border border-white/5 space-y-1">
                <span className="text-[10px] text-[#8a8f98]">AVERAGE VELOCITY</span>
                <strong className="text-white text-lg block">4.8 Days</strong>
                <span className="text-[10px] text-violet-400">Scrape to Meeting</span>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-violet-500/10 border border-violet-500/20 text-xs font-mono text-violet-200">
              ⚡ AI Trigger: Dr. Kevin Zhao replied &ldquo;Send over pricing deck&rdquo; → Deal automatically moved to &ldquo;Meeting Booked&rdquo; ($48,000)
            </div>
          </div>
        </div>
      </section>

      {/* PILLAR 4: EMAIL AUTOMATION ENGINE */}
      <section id="email" className="relative z-10 py-20 px-6 max-w-[1240px] mx-auto border-t border-white/[0.08]">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 lg:order-2 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-mono text-amber-400">
              <Mail className="w-3.5 h-3.5" /> Pillar 04 // Cold Email Engine
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
              1-to-1 dynamic personalization that bypasses spam filters.
            </h2>
            <p className="text-sm text-[#979799] leading-relaxed">
              Sending 1,000 generic spam emails will destroy your domain. Ghost reads the prospect&apos;s live blog, job openings, and tech stack to craft personalized first sentences that feel completely handcrafted by a human.
            </p>
            <div className="space-y-3 font-mono text-xs text-[#a3a6af]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Simulated real-time SMTP handshakes to verify inbox existence before sending</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Multi-step drip campaigns with smart business day delays & reply detection</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Native 1-Click Gmail OAuth integration + Custom SMTP / IMAP server support</span>
              </div>
            </div>
            <div className="pt-2">
              <Link href="/signup">
                <button className="button-secondary text-xs font-mono px-5 py-2.5">
                  Launch Outreach Engine <ChevronRight className="w-3.5 h-3.5 ml-1 inline" />
                </button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 lg:order-1 rounded-[24px] bg-[#121316] border border-white/10 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <span className="text-xs font-mono text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" /> ghost.ai.icebreaker // synthesis
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                0% BOUNCE
              </span>
            </div>
            <div className="space-y-3 font-mono text-xs">
              <div className="p-3.5 rounded-xl bg-[#090a0d] border border-white/5 space-y-1.5">
                <span className="text-[10px] text-red-400 uppercase tracking-wider font-semibold">
                  ❌ Generic Bad Outreach (98% Delete Rate)
                </span>
                <p className="text-[#8a8f98] font-sans text-xs italic">
                  &ldquo;Dear Sir/Madam, we provide high quality web development services at cheap rates. Let me know when you have 15 minutes.&rdquo;
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/30 space-y-1.5">
                <span className="text-[10px] text-amber-300 uppercase tracking-wider font-semibold">
                  ✓ Ghost Contextual AI Icebreaker (24.8% Reply Rate)
                </span>
                <p className="text-white font-sans text-xs italic">
                  &ldquo;Marcus, noticed Apex Cloud added 3 AWS DevOps roles on LinkedIn while maintaining a 4.9★ rating on Google in Austin. Are you looking to scale enterprise migration outreach next quarter?&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── INTERACTIVE ROI CALCULATOR SECTION ── */}
      <section className="relative z-10 py-16 px-6 max-w-[1240px] mx-auto">
        <ROICalculator />
      </section>

      {/* ── PRICING SECTION ── */}
      <section id="pricing" className="relative z-10 py-20 px-6 max-w-[1240px] mx-auto border-t border-white/[0.08]">
        <div className="text-center max-w-xl mx-auto mb-14 space-y-3">
          <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Simple & Transparent Pricing
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
            Predictable plans. Zero contract lock-in.
          </h2>
          <p className="text-sm text-[#8a8f98]">
            All plans include live web scraping, 1M+ database access, cold email automation, and the full AI CRM.
          </p>

          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex items-center gap-2 p-1 rounded-full bg-[#121316] border border-white/10 mt-4">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-mono transition-all ${
                billingCycle === 'monthly'
                  ? 'bg-white text-[#17191c] font-semibold shadow'
                  : 'text-[#8a8f98] hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-4 py-1.5 rounded-full text-xs font-mono transition-all flex items-center gap-1.5 ${
                billingCycle === 'yearly'
                  ? 'bg-white text-[#17191c] font-semibold shadow'
                  : 'text-[#8a8f98] hover:text-white'
              }`}
            >
              <span>Annual</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                20% OFF
              </span>
            </button>
          </div>
        </div>

        {/* 3 Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {/* Starter Plan */}
          <div className="p-8 rounded-[28px] bg-[#121316] border border-white/10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-[#8a8f98] tracking-wider block">Starter</span>
              <h3 className="text-xl font-bold text-white">Solo Hunter</h3>
              <p className="text-xs text-[#8a8f98]">Perfect for solo agency owners and freelance consultants.</p>
              <div className="pt-2">
                <span className="text-4xl font-mono font-bold text-white">
                  ${billingCycle === 'yearly' ? '39' : '49'}
                </span>
                <span className="text-xs text-[#8a8f98] font-mono"> / mo</span>
              </div>
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs font-mono text-[#a3a6af]">
                <div>• 2,000 Scraped Leads / mo</div>
                <div>• Access to 1M+ Leads Database</div>
                <div>• Google Maps & Yelp Scraping</div>
                <div>• SMTP Handshake Inbox Validation</div>
                <div>• Autonomous Pipeline CRM (1 Seat)</div>
                <div>• Unlimited CSV / CRM Exports</div>
              </div>
            </div>
            <div>
              <Link href="/signup" className="w-full block">
                <button className="button-secondary w-full text-xs font-mono py-3">
                  Start 14-Day Free Trial
                </button>
              </Link>
            </div>
          </div>

          {/* Professional Plan (Featured) */}
          <div className="relative p-8 rounded-[28px] bg-[#15171c] border-2 border-emerald-400/80 flex flex-col justify-between space-y-6 shadow-2xl">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-emerald-400 text-black text-[11px] font-mono font-bold uppercase tracking-wider shadow-lg">
              Most Popular • Best Value
            </div>
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-emerald-400 tracking-wider block">Growth</span>
              <h3 className="text-xl font-bold text-white">Professional</h3>
              <p className="text-xs text-[#8a8f98]">Built for scaling agencies and high-velocity B2B sales teams.</p>
              <div className="pt-2">
                <span className="text-4xl font-mono font-bold text-white">
                  ${billingCycle === 'yearly' ? '79' : '99'}
                </span>
                <span className="text-xs text-[#8a8f98] font-mono"> / mo</span>
              </div>
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs font-mono text-white">
                <div>• 8,500 Scraped Leads / mo</div>
                <div>• Full 1M+ Database Query Engine</div>
                <div>• Maps, LinkedIn & Clutch Crawlers</div>
                <div>• AI Contextual Icebreaker Generator</div>
                <div>• Automated Cold Email Sequencing</div>
                <div>• Native Gmail API & SMTP Connection</div>
                <div>• AI CRM with Lead Intent Scoring (3 Seats)</div>
              </div>
            </div>
            <div>
              <Link href="/signup" className="w-full block">
                <button className="button-primary w-full text-xs font-mono py-3 font-semibold shadow-lg">
                  Get Started Free
                </button>
              </Link>
            </div>
          </div>

          {/* Enterprise / Scale Plan */}
          <div className="p-8 rounded-[28px] bg-[#121316] border border-white/10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-[#8a8f98] tracking-wider block">High Volume</span>
              <h3 className="text-xl font-bold text-white">Scale & Enterprise</h3>
              <p className="text-xs text-[#8a8f98]">For lead generation agencies requiring unlimited throughput.</p>
              <div className="pt-2">
                <span className="text-4xl font-mono font-bold text-white">
                  ${billingCycle === 'yearly' ? '199' : '249'}
                </span>
                <span className="text-xs text-[#8a8f98] font-mono"> / mo</span>
              </div>
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs font-mono text-[#a3a6af]">
                <div>• 30,000 Scraped Leads / mo</div>
                <div>• Unlimited 1M+ Database Downloads</div>
                <div>• All 15 Scraping Engines Unlocked</div>
                <div>• Dedicated Residential IP Pool</div>
                <div>• Unlimited Email Sending Inboxes</div>
                <div>• Full AI CRM with Unlimited Team Seats</div>
                <div>• Priority 24/7 Slack & VIP Support</div>
              </div>
            </div>
            <div>
              <Link href="/signup" className="w-full block">
                <button className="button-secondary w-full text-xs font-mono py-3">
                  Get Started Free
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FREQUENTLY ASKED QUESTIONS (FAQ) ── */}
      <section id="faq" className="relative z-10 py-20 px-6 max-w-3xl mx-auto border-t border-white/[0.08]">
        <div className="text-center mb-12 space-y-2">
          <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Frequently Asked Questions
          </span>
          <h2 className="text-3xl font-serif font-normal text-white tracking-tight">
            Everything you need to know.
          </h2>
        </div>

        <div className="space-y-3">
          {[
            {
              q: 'What makes Ghost different from buying static lead lists?',
              a: 'Static lead lists are notoriously stale — with bounce rates upwards of 35% that ruin your domain reputation. Ghost extracts live records directly from Google Maps, LinkedIn, and Clutch in real time, plus provides access to our continuously verified 1M+ B2B database with simulated SMTP handshakes before you ever send a message.',
            },
            {
              q: 'Will my domain get banned or blacklisted from scraping or email sending?',
              a: 'Never. All web scraping operates through our private pool of 10M+ residential proxies with randomized browser fingerprints, keeping your corporate domains completely isolated. For email delivery, our pre-send SMTP handshake testing ensures bounce rates remain strictly under 2%, preserving your sender score.',
            },
            {
              q: 'What information is contained in the 1M+ leads database?',
              a: 'Our database contains over 1,000,000 verified executive contacts across 30+ sectors. Records include full name, executive title (Founders, CEOs, CTOs), verified work email, direct phone number, company website, headcount, revenue bracket, and verified technologies.',
            },
            {
              q: 'Can I connect my own Gmail or custom domain email accounts?',
              a: 'Yes. Ghost natively integrates with Google Workspace via 1-Click OAuth, as well as any custom SMTP/IMAP mail servers. You can run multi-step cold outreach campaigns directly from your existing warm inboxes.',
            },
            {
              q: 'How does the built-in CRM integrate with the scraping and email engines?',
              a: 'Ghost is completely unified. When leads are scraped or queried from the database, they immediately populate into the CRM. When your email automation receives a reply, Ghost automatically moves the prospect card to &ldquo;Meeting Booked&rdquo; and calculates total pipeline revenue.',
            },
            {
              q: 'What is the refund and cancellation policy?',
              a: 'We offer an unconditional 14-day money-back guarantee on all subscriptions. If Ghost does not discover qualified leads for your business, simply contact us for an instant full refund.',
            },
          ].map((faq, i) => (
            <div
              key={faq.q}
              className="rounded-2xl border border-white/10 bg-[#121316] overflow-hidden transition-colors"
            >
              <button
                type="button"
                onClick={() => setActiveFaq(activeFaq === i ? null : i)}
                className="w-full p-5 text-left flex items-center justify-between text-sm font-medium text-white hover:text-emerald-300 transition-colors"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#8a8f98] transition-transform duration-200 ${
                    activeFaq === i ? 'rotate-180 text-emerald-400' : ''
                  }`}
                />
              </button>
              <AnimatePresence>
                {activeFaq === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="px-5 pb-5 text-xs text-[#979799] leading-relaxed border-t border-white/[0.04] pt-3 font-mono">
                      {faq.a}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </section>

      {/* ── CLOSING CALL TO ACTION BANNER ── */}
      <section className="relative z-10 py-20 px-6 max-w-4xl mx-auto">
        <div className="rounded-[32px] p-8 sm:p-14 bg-gradient-to-b from-[#15171c] to-[#0c0d10] border border-white/15 text-center space-y-6 shadow-2xl relative overflow-hidden">
          {/* Subtle Glow Behind Mascot */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Pure Ghost Mascot (No circular white background!) */}
          <div className="relative flex items-center justify-center mx-auto">
            <GhostLogo size={48} />
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-normal text-white tracking-tight leading-tight">
            Stop buying recycled lists. <br />
            Build an autonomous pipeline today.
          </h2>

          <p className="text-sm text-[#8a8f98] max-w-md mx-auto leading-relaxed">
            Deploy residential scrapers, search over 1,000,000+ verified B2B leads, and automate 1:1 cold email outreach inside an AI CRM.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href={isAuthenticated ? '/dashboard' : '/signup'}>
              <button className="button-primary text-sm px-8 py-3.5 shadow-xl font-medium">
                {isAuthenticated ? 'Enter Dashboard' : 'Get Started Free'}
                <ArrowRight className="w-4 h-4 ml-1.5 inline" />
              </button>
            </Link>
          </div>

          <p className="text-xs font-mono text-[#777b86]">
            100 Free Verified Leads • No Credit Card Required • Instant Activation
          </p>
        </div>
      </section>

      {/* ── MODERN FOOTER ── */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#07080a] py-12 px-6">
        <div className="max-w-[1240px] mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Clean Mascot & Title without circular white bg */}
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center">
              <GhostLogo size={22} />
            </div>
            <span className="font-display font-medium text-sm text-white">Ghost Revenue Engine</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
              ● Systems Operational
            </span>
          </div>

          {/* Pillar Quicklinks */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-mono text-[#8a8f98]">
            <a href="#scraper" className="hover:text-white transition-colors">Scraper Hub</a>
            <a href="#database" className="hover:text-white transition-colors">1M+ Database</a>
            <a href="#crm" className="hover:text-white transition-colors">AI CRM</a>
            <a href="#email" className="hover:text-white transition-colors">Email Engine</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <Link href="/login" className="hover:text-white transition-colors">Sign In</Link>
            <Link href="/signup" className="hover:text-white transition-colors">Sign Up</Link>
          </div>

          <p className="text-xs text-[#777b86] font-mono">
            &copy; {new Date().getFullYear()} Ghost Inc. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
