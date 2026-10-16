'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Sparkles,
  Zap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  MapPin,
  Bot,
  Mail,
  Users,
  Search,
  Filter,
  Flame,
  Globe2,
  Cpu,
  ChevronDown,
  Layers,
  BarChart3,
  Check,
  Star,
  Clock,
  Play,
  Lock,
  Compass,
  DollarSign,
  Briefcase,
  Target,
  Terminal,
  ExternalLink,
  Code2,
  Sliders,
  Send,
  Database,
  RefreshCw,
  Copy,
  ChevronRight,
  Building,
  Phone,
  CheckSquare
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';
import { PearlButton } from '@/components/ui/pearl-button';

gsap.registerPlugin(ScrollTrigger);

// ─── Interactive Waterfall Pipeline Demo Data (Clay/Linear Style) ────────────
interface WaterfallLead {
  company: string;
  logo: string;
  niche: string;
  location: string;
  waterfall: {
    engine: string;
    status: 'success' | 'filtered' | 'pending';
    detail: string;
  }[];
  contact: {
    name: string;
    role: string;
    email: string;
    phone: string;
    score: number;
  };
  icebreaker: string;
}

const WATERFALL_LEADS: WaterfallLead[] = [
  {
    company: 'Apex Cloud Architects',
    logo: '☁️',
    niche: 'AWS Cloud & DevOps Consultancy',
    location: 'Austin, TX • 18-50 emp',
    waterfall: [
      { engine: 'Google Maps Pro', status: 'success', detail: 'HQ Verified • 4.9★ (38 reviews)' },
      { engine: 'LinkedIn Graph', status: 'success', detail: 'Founder & CTO Identified' },
      { engine: 'Real-time SMTP Handshake', status: 'success', detail: 'm.vance@apexcloud.io (0% bounce)' },
      { engine: 'AI Web Deep-Read', status: 'success', detail: 'Seeking Kubernetes Senior Engineers' }
    ],
    contact: {
      name: 'Marcus Vance',
      role: 'Co-Founder & CTO',
      email: 'm.vance@apexcloud.io',
      phone: '+1 (512) 883-4921',
      score: 98
    },
    icebreaker: 'Noticed Apex just added 3 AWS DevOps roles on LinkedIn while maintaining a flawless 4.9★ rating on Google in Austin. Are you looking to scale outbound to land enterprise migration contracts?'
  },
  {
    company: 'Vanguard Cyber Defense',
    logo: '🛡️',
    niche: 'SOC-2 Compliance & PenTesting',
    location: 'London, UK • 10-30 emp',
    waterfall: [
      { engine: 'Google Maps Pro', status: 'success', detail: 'City of London registered' },
      { engine: 'Clutch.co Verified', status: 'success', detail: '$50k+ avg contract size' },
      { engine: 'Real-time SMTP Handshake', status: 'success', detail: 'e.thorne@vanguardsec.co.uk (Valid)' },
      { engine: 'AI Web Deep-Read', status: 'success', detail: 'Recent blog: "Fintech Compliance 2026"' }
    ],
    contact: {
      name: 'Eleanor Thorne',
      role: 'Managing Director & Founder',
      email: 'e.thorne@vanguardsec.co.uk',
      phone: '+44 20 7946 0192',
      score: 95
    },
    icebreaker: 'Loved your breakdown on ISO-27001 fintech audits Eleanor. Seeing how Clutch lists your team as top-tier in London, curious if you have capacity for 4 new SaaS audit clients next quarter?'
  },
  {
    company: 'Solaria BioMed Labs',
    logo: '🧬',
    niche: 'Clinical Trial Data Automation',
    location: 'Boston, MA • 50-100 emp',
    waterfall: [
      { engine: 'Google Maps Pro', status: 'success', detail: 'Cambridge Innovation Hub' },
      { engine: 'Crunchbase Capital', status: 'success', detail: 'Series A ($6.2M raised)' },
      { engine: 'Real-time SMTP Handshake', status: 'success', detail: 'dr.zhao@solariabiomed.com' },
      { engine: 'AI Web Deep-Read', status: 'success', detail: 'Deploying FDA-compliant AI agents' }
    ],
    contact: {
      name: 'Dr. Kevin Zhao',
      role: 'VP of Data Systems',
      email: 'dr.zhao@solariabiomed.com',
      phone: '+1 (617) 555-0184',
      score: 99
    },
    icebreaker: 'Congrats on the Series A funding Kevin! Given Solaria’s rapid expansion in clinical data compliance in Cambridge, wanted to share how we helped similar healthtech teams automate their enterprise outreach.'
  }
];

// ─── Interactive Live Command Demo (Raycast / Linear Style) ─────────────────
function InteractivePlayground() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const currentLead = WATERFALL_LEADS[activeTab];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentLead.icebreaker);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative rounded-2xl border border-white/[0.08] bg-[#0c0d12]/90 backdrop-blur-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden">
      {/* Top Chrome Header */}
      <div className="px-5 py-3.5 bg-[#12131a] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#ff5f56]/80" />
            <span className="w-3 h-3 rounded-full bg-[#ffbd2e]/80" />
            <span className="w-3 h-3 rounded-full bg-[#27c93f]/80" />
          </div>
          <span className="font-mono text-xs text-zinc-400 pl-2 border-l border-white/10 flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-purple-400" />
            <span>ghost.engine // waterfall-orchestrator-v2</span>
          </span>
        </div>

        {/* Lead Switcher Tabs */}
        <div className="flex items-center bg-[#090a0f] p-1 rounded-lg border border-white/[0.06]">
          {WATERFALL_LEADS.map((lead, idx) => (
            <button
              key={lead.company}
              type="button"
              onClick={() => setActiveTab(idx)}
              className={`px-3 py-1 text-xs font-mono rounded-md transition-all flex items-center gap-1.5 ${
                activeTab === idx
                  ? 'bg-purple-500/20 text-[#ffe7ff] border border-purple-500/30 font-medium'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>{lead.logo}</span>
              <span className="hidden sm:inline">{lead.company.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Interactive Workspace (Clay-Inspired Data Matrix) */}
      <div className="p-6 md:p-8 grid lg:grid-cols-12 gap-6">
        {/* Left Column: Waterfall Enrichment Cascades */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="text-3xl p-2 rounded-xl bg-white/[0.03] border border-white/10">
                {currentLead.logo}
              </span>
              <div>
                <h4 className="text-xl font-bold text-white flex items-center gap-2">
                  {currentLead.company}
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                    Score: {currentLead.contact.score}/100
                  </span>
                </h4>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">{currentLead.niche} • {currentLead.location}</p>
              </div>
            </div>
          </div>

          {/* Cascading Steps */}
          <div className="space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-wider text-zinc-500">
              Autonomous Waterfall Pipeline
            </p>
            {currentLead.waterfall.map((step, idx) => (
              <motion.div
                key={step.engine}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.08 }}
                className="flex items-center justify-between p-3 rounded-xl bg-[#12131c] border border-white/[0.05] hover:border-purple-500/30 transition-all text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-mono text-[10px]">
                    ✓
                  </div>
                  <span className="font-semibold text-zinc-200">{step.engine}</span>
                </div>
                <span className="font-mono text-zinc-400 text-[11px]">{step.detail}</span>
              </motion.div>
            ))}
          </div>

          {/* Extracted Contact Badge */}
          <div className="p-4 rounded-xl bg-[#161724] border border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center font-bold text-white text-sm">
                {currentLead.contact.name.split(' ').map(n => n[0]).join('')}
              </div>
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  {currentLead.contact.name}
                  <span className="text-[11px] text-zinc-400 font-normal">({currentLead.contact.role})</span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono text-emerald-400 mt-0.5">
                  <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {currentLead.contact.email}</span>
                  <span className="flex items-center gap-1 text-zinc-300"><Phone className="w-3 h-3 text-zinc-400" /> {currentLead.contact.phone}</span>
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> 99.4% Deliverable
            </span>
          </div>
        </div>

        {/* Right Column: AI Deep-Read Generated Pitch */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-[#090a0f] border border-white/[0.08] p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-mono text-purple-300 uppercase tracking-wider">
                <Bot className="w-3.5 h-3.5" /> AI Personalized Hook
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-xs font-mono text-zinc-400 hover:text-white flex items-center gap-1 transition-colors px-2 py-1 rounded bg-white/[0.04]"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed font-sans bg-[#13141f] p-4 rounded-lg border border-white/[0.05] italic">
              &ldquo;{currentLead.icebreaker}&rdquo;
            </p>
          </div>

          <div className="pt-4 border-t border-white/[0.06] mt-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>Dynamic Personalization</span>
              <span className="text-emerald-400 font-semibold">Ready for Outbound</span>
            </div>
            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
              <div className="bg-gradient-to-r from-purple-500 to-emerald-400 h-full w-[94%]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Interactive ROI & Sourcing Calculator ──────────────────────────────────
function ModernRoiCalculator() {
  const [dealSize, setDealSize] = useState<number>(4500);
  const [targetLeads, setTargetLeads] = useState<number>(300);

  // Conversion math: 4.1% meeting booked rate, 22% close rate
  const meetings = Math.max(1, Math.round(targetLeads * 0.041));
  const deals = Math.max(1, Math.round(meetings * 0.22));
  const monthlyPipeline = deals * dealSize;
  const hoursSaved = Math.round(targetLeads * 0.45); // 27 mins per lead manual research

  return (
    <div className="relative rounded-2xl border border-white/[0.08] bg-[#0c0d12]/90 backdrop-blur-2xl p-6 md:p-10 shadow-2xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium text-[#ffe7ff] bg-purple-500/10 border border-purple-500/20">
            <DollarSign className="w-3.5 h-3.5" />
            Quantifiable ROI Engine
          </span>
          <h3 className="text-2xl font-bold font-display text-white mt-2">
            Calculate your pipeline yield
          </h3>
          <p className="text-sm text-zinc-400">
            Compare Ghost’s autonomous scraper vs. manual SDR hours or $15k/yr database contracts.
          </p>
        </div>
        <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono flex items-center gap-1.5 self-start md:self-auto">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Average Client Multiplier: 9.8x Net ROI</span>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8 my-8">
        <div className="space-y-6">
          <div>
            <div className="flex justify-between text-sm font-medium mb-2">
              <span className="text-zinc-300">Verified Leads Needed / Mo</span>
              <span className="font-mono text-[#ffe7ff] font-bold">{targetLeads.toLocaleString()} Leads</span>
            </div>
            <input
              type="range"
              min={100}
              max={1500}
              step={50}
              value={targetLeads}
              onChange={(e) => setTargetLeads(Number(e.target.value))}
              className="w-full accent-purple-400 h-2 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-zinc-500 mt-1.5 font-mono">
              <span>100</span>
              <span>750</span>
              <span>1,500</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm font-medium mb-2">
              <span className="text-zinc-300">Your Average Customer LTV / Deal Size</span>
              <span className="font-mono text-emerald-400 font-bold">${dealSize.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min={1000}
              max={25000}
              step={500}
              value={dealSize}
              onChange={(e) => setDealSize(Number(e.target.value))}
              className="w-full accent-emerald-400 h-2 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-zinc-500 mt-1.5 font-mono">
              <span>$1,000</span>
              <span>$12,000</span>
              <span>$25,000+</span>
            </div>
          </div>
        </div>

        {/* Output Cards */}
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#12131c] border border-white/[0.05] flex flex-col justify-center">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-mono">Projected Pipeline</span>
            <span className="text-2xl md:text-3xl font-extrabold text-white mt-1 font-display">
              ${monthlyPipeline.toLocaleString()}
            </span>
            <span className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 font-mono">
              <Check className="w-3 h-3" /> ~{deals} closed deals / mo
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#12131c] border border-white/[0.05] flex flex-col justify-center">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-mono">Meetings Booked</span>
            <span className="text-2xl md:text-3xl font-extrabold text-purple-300 mt-1 font-display">
              {meetings} Calls
            </span>
            <span className="text-[11px] text-zinc-400 mt-1 font-mono">
              At ~4.1% cold reply rate
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#12131c] border border-white/[0.05] flex flex-col justify-center">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-mono">Manual Time Saved</span>
            <span className="text-2xl md:text-3xl font-extrabold text-amber-300 mt-1 font-display">
              {hoursSaved} hrs
            </span>
            <span className="text-[11px] text-zinc-400 mt-1 font-mono">
              Replaces $4,500/mo SDR
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#12131c] border border-white/[0.05] flex flex-col justify-center">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-mono">Ghost Pro Cost</span>
            <span className="text-2xl md:text-3xl font-extrabold text-cyan-400 mt-1 font-display">
              $99<span className="text-xs font-normal text-zinc-400">/mo</span>
            </span>
            <span className="text-[11px] text-emerald-400 mt-1 font-mono">
              {(monthlyPipeline / 99).toFixed(0)}x Return Multiple
            </span>
          </div>
        </div>
      </div>

      <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-zinc-400 text-center sm:text-left">
          Ready to deploy this exact pipeline with 100 free leads today?
        </p>
        <Link href="/signup">
          <PearlButton size="md" label="Start Free 14-Day Trial" icon={<ArrowRight className="w-4 h-4" />} />
        </Link>
      </div>
    </div>
  );
}

// ─── Main Landing Page Component ────────────────────────────────────────────
export function LandingPageClient({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Linear-style staggered fade in for sections
      gsap.utils.toArray<HTMLElement>('.taste-fade-up').forEach((el) => {
        gsap.from(el, {
          y: 35,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="relative min-h-screen bg-[#07080b] text-[#f4f4f7] overflow-x-hidden selection:bg-[#ffe7ff] selection:text-[#060608]">
      
      {/* ── Background Atmosphere (Vercel & Linear Grid with Ambient Glow) ── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div
          className="absolute inset-0 opacity-[0.09]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
          }}
        />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[450px] bg-gradient-to-b from-purple-600/15 via-indigo-600/10 to-transparent blur-[140px] rounded-full pointer-events-none" />
        <div className="absolute top-[35%] right-[-5%] w-[500px] h-[500px] bg-gradient-to-br from-emerald-600/10 to-transparent blur-[140px] rounded-full pointer-events-none" />
      </div>

      {/* ── Precision Navbar (Linear / Raycast Style) ── */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#07080b]/80 border-b border-white/[0.08] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#ffe7ff] to-[#a892b3] p-1 shadow-[0_0_15px_rgba(255,231,255,0.25)] group-hover:scale-105 transition-transform">
              <GhostLogo size={24} />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-lg tracking-tight text-white">Ghost</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-zinc-300 font-mono">
                Engine v2.4
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-mono uppercase tracking-wider text-zinc-400">
            <a href="#playground" className="hover:text-white transition-colors">Interactive Demo</a>
            <a href="#features" className="hover:text-white transition-colors">Capabilities</a>
            <a href="#roi" className="hover:text-white transition-colors">ROI Engine</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </nav>

          {/* Auth Action */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link href="/dashboard">
                <PearlButton size="sm" label="Launch Dashboard" icon={<ArrowRight className="w-3.5 h-3.5" />} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-xs font-mono uppercase tracking-wider text-zinc-400 hover:text-white transition-colors px-3 py-1.5"
                >
                  Sign In
                </Link>
                <Link href="/signup">
                  <PearlButton size="sm" label="Start Free" icon={<Sparkles className="w-3.5 h-3.5" />} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO SECTION: Outcome-First Minimalism ── */}
      <section className="relative z-10 pt-16 pb-20 md:pt-24 md:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          
          {/* Subtle Live Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-300"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Autonomous Multi-Source Waterfall Scraping</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
          </motion.div>

          {/* Razor-Sharp Linear/Clay Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white font-display text-balance"
          >
            Turn Live Web Signals into{' '}
            <span className="bg-gradient-to-r from-[#ffe7ff] via-purple-300 to-indigo-300 bg-clip-text text-transparent">
              High-Converting Pipeline.
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto font-normal leading-relaxed text-balance"
          >
            Stop buying recycled databases that bounce. Ghost deploys headless stealth agents across Google Maps, LinkedIn, Yelp, and Clutch to enrich high-intent accounts with 99.2% verified emails and tailored icebreakers.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link href={isAuthenticated ? "/dashboard/scraper" : "/signup"}>
              <PearlButton
                size="xl"
                label={isAuthenticated ? "Open Discovery Hub" : "Deploy Your First Hunter Free"}
                icon={<Zap className="w-4 h-4 text-amber-300" />}
              />
            </Link>
            <a
              href="#playground"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs font-mono uppercase tracking-wider text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-purple-300" />
              Explore Interactive Demo
            </a>
          </motion.div>

          {/* Trust Metrics */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-zinc-500 font-mono"
          >
            <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Zero Credit Card Upfront</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> 100 Free Leads Upon Signup</span>
            <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-purple-400" /> Real-Time Live Ingestion</span>
          </motion.div>
        </div>

        {/* ── INTERACTIVE WORKSPACE DEMO SECTION (Clay/Linear Paradigm) ── */}
        <div id="playground" className="mt-14 max-w-5xl mx-auto taste-fade-up">
          <InteractivePlayground />
        </div>

        {/* ── Data Engine Sources Strip ── */}
        <div className="mt-16 border-y border-white/[0.06] py-6">
          <p className="text-center text-[11px] font-mono uppercase tracking-widest text-zinc-500 mb-4">
            Direct Autonomous Discovery Across Premier Data Sources
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-14 text-xs font-mono text-zinc-400">
            <span className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-red-400" /> Google Maps Pro</span>
            <span className="flex items-center gap-2"><Users className="w-3.5 h-3.5 text-blue-400" /> LinkedIn Sales</span>
            <span className="flex items-center gap-2"><Star className="w-3.5 h-3.5 text-amber-400" /> Yelp Verified</span>
            <span className="flex items-center gap-2"><Briefcase className="w-3.5 h-3.5 text-cyan-400" /> Clutch.co Agencies</span>
            <span className="flex items-center gap-2"><Globe2 className="w-3.5 h-3.5 text-purple-400" /> Crunchbase Capital</span>
            <span className="flex items-center gap-2"><Flame className="w-3.5 h-3.5 text-emerald-400" /> Indeed Hiring Signals</span>
          </div>
        </div>
      </section>

      {/* ── CORE CAPABILITIES (BENTO GRID STYLE) ── */}
      <section id="features" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-medium text-purple-300 bg-purple-500/10 border border-purple-500/20">
            Engine Capabilities
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-white tracking-tight">
            Engineered for Outbound Precision
          </h2>
          <p className="text-sm text-zinc-400">
            Every feature is architected to eliminate bounce rates, remove manual SDR busywork, and maximize reply percentages.
          </p>
        </div>

        {/* Bento Grid */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="p-7 rounded-2xl bg-[#0c0d12] border border-white/[0.08] hover:border-purple-500/30 transition-all group taste-fade-up">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-300 mb-5 group-hover:scale-105 transition-transform">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Multi-Channel Headless Crawling</h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-4">
              Scrapes fresh listings directly from live DOM elements with residential proxy rotation to bypass captchas, rate limits, and Cloudflare challenges.
            </p>
            <ul className="text-xs font-mono text-zinc-400 space-y-2">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 4,000+ IP Residential Pool</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 0% Account Ban Risk</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 1–100km Geo-Radius Precision</li>
            </ul>
          </div>

          {/* Card 2 */}
          <div className="p-7 rounded-2xl bg-[#0c0d12] border border-white/[0.08] hover:border-purple-500/30 transition-all group taste-fade-up">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-300 mb-5 group-hover:scale-105 transition-transform">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">AI Neural Icebreaker Engine</h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-4">
              Analyzes the prospect’s current website, recent customer reviews, and open job roles to compose 1-to-1 customized introductory angles that sound human.
            </p>
            <ul className="text-xs font-mono text-zinc-400 space-y-2">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-purple-400" /> Reads Real-time Company Blog & FAQs</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-purple-400" /> Pinpoints Hiring & Tech Gaps</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-purple-400" /> Built-in Multi-Step Sequences</li>
            </ul>
          </div>

          {/* Card 3 */}
          <div className="p-7 rounded-2xl bg-[#0c0d12] border border-white/[0.08] hover:border-purple-500/30 transition-all group taste-fade-up">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-5 group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Real-Time SMTP Handshake Ping</h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-4">
              Verifies the physical inbox without sending a message. Tests MX records, checks catch-all domains, and wipes spam-traps so your sender reputation remains intact.
            </p>
            <ul className="text-xs font-mono text-zinc-400 space-y-2">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> &lt;2.1% Historical Bounce Rate</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Disposable Mailbox Filtering</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 1-Click CSV & CRM Sync</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ── QUANTIFIABLE ROI CALCULATOR ── */}
      <section id="roi" className="relative z-10 py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <ModernRoiCalculator />
      </section>

      {/* ── COMPARISON MATRIX (LINEAR / CLAY STYLE) ── */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.08]">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-medium text-amber-300 bg-amber-500/10 border border-amber-500/20">
            Unfair Edge
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-white tracking-tight">
            Why Ghost Beats Legacy Vendors
          </h2>
          <p className="text-sm text-zinc-400">
            Static lead aggregators resell contact lists that have been cold-called hundreds of times. Ghost discovers fresh, untouched opportunities.
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d12]/90 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead className="bg-[#12131a] border-b border-white/[0.08] text-xs font-mono uppercase text-zinc-400">
                <tr>
                  <th className="py-4 px-6">Capability</th>
                  <th className="py-4 px-6 text-white font-bold bg-[#171822]">Ghost Lead Hunter</th>
                  <th className="py-4 px-6">Apollo / ZoomInfo</th>
                  <th className="py-4 px-6">Manual SDR Research</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                <tr>
                  <td className="py-4 px-6 font-medium text-white">Data Freshness</td>
                  <td className="py-4 px-6 font-semibold text-emerald-400 bg-[#171822]/60">Live On-Demand Scrapes (&lt;2 min)</td>
                  <td className="py-4 px-6 text-zinc-400">Stale Quarterly Batch Exports</td>
                  <td className="py-4 px-6 text-zinc-400">Fresh but extremely slow</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-white">Monthly Cost per 1,000 Verified Leads</td>
                  <td className="py-4 px-6 font-semibold text-emerald-400 bg-[#171822]/60">~$49 flat</td>
                  <td className="py-4 px-6 text-zinc-400">$800 – $1,500/mo lock-in contracts</td>
                  <td className="py-4 px-6 text-zinc-400">$3,500+ SDR salary / mo</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-white">Local Maps & Service Businesses</td>
                  <td className="py-4 px-6 font-semibold text-emerald-400 bg-[#171822]/60">Complete Geo-Radius Coverage</td>
                  <td className="py-4 px-6 text-zinc-400">80% missing local service companies</td>
                  <td className="py-4 px-6 text-zinc-400">High effort</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-white">AI Personalization</td>
                  <td className="py-4 px-6 font-semibold text-emerald-400 bg-[#171822]/60">Autonomous Web Deep-Read Included</td>
                  <td className="py-4 px-6 text-zinc-400">Requires separate $150/mo add-on</td>
                  <td className="py-4 px-6 text-zinc-400">Manual copy-paste</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-white">Email Bounce Guarantee</td>
                  <td className="py-4 px-6 font-semibold text-emerald-400 bg-[#171822]/60">&lt;2.1% (Live SMTP Handshakes)</td>
                  <td className="py-4 px-6 text-zinc-400">12% – 25% bounce rates</td>
                  <td className="py-4 px-6 text-zinc-400">Varies widely</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── PRICING SECTION ── */}
      <section id="pricing" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.08]">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-medium text-purple-300 bg-purple-500/10 border border-purple-500/20">
            Transparent Investment
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold font-display text-white tracking-tight">
            Fair Pricing for Predictable Growth
          </h2>
          <p className="text-sm text-zinc-400">
            No annual contracts or surprise overage fees. Upgrade, downgrade, or cancel anytime.
          </p>

          {/* Billing Switcher */}
          <div className="inline-flex items-center gap-2 p-1 rounded-full bg-[#12131a] border border-white/[0.08] mt-4">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-mono transition-colors ${
                billingCycle === 'monthly' ? 'bg-[#ffe7ff] text-[#060608] font-bold' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-4 py-1.5 rounded-full text-xs font-mono transition-colors flex items-center gap-1.5 ${
                billingCycle === 'yearly' ? 'bg-[#ffe7ff] text-[#060608] font-bold' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Annual Billing <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded-full">Save 25%</span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* Starter Plan */}
          <div className="p-8 rounded-2xl bg-[#0c0d12] border border-white/[0.08] flex flex-col justify-between hover:border-white/20 transition-all taste-fade-up">
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider">Solo Hunter</span>
              <h3 className="text-2xl font-bold text-white">Starter</h3>
              <p className="text-xs text-zinc-400">For freelancers, solo agencies, and early-stage founders.</p>
              
              <div className="pt-2">
                <span className="text-4xl font-extrabold text-white font-display">
                  ${billingCycle === 'yearly' ? '39' : '49'}
                </span>
                <span className="text-xs text-zinc-400 font-mono"> / month</span>
              </div>

              <div className="pt-4 border-t border-white/[0.08] space-y-3 text-xs font-mono text-zinc-300">
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 1,500 Scraped Leads / mo</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Google Maps & Yelp Scraping</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Real-time Email Verification</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> CSV & Excel Exports</div>
              </div>
            </div>

            <div className="pt-8">
              <Link href="/signup" className="w-full block">
                <button className="w-full py-3 rounded-xl border border-white/10 hover:border-white/30 text-white font-medium text-xs font-mono transition-colors">
                  Start 14-Day Free Trial
                </button>
              </Link>
            </div>
          </div>

          {/* Pro Plan (Highlighted) */}
          <div className="relative p-8 rounded-2xl bg-[#11121c] border-2 border-[#ffe7ff] flex flex-col justify-between shadow-[0_0_40px_rgba(255,231,255,0.1)] taste-fade-up">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#ffe7ff] text-[#060608] text-[10px] font-mono font-bold uppercase tracking-wider">
              Most Popular
            </div>

            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-purple-300 tracking-wider">Growth Engine</span>
              <h3 className="text-2xl font-bold text-white">Professional</h3>
              <p className="text-xs text-zinc-400">For scaling agencies and outbound teams booking calls weekly.</p>
              
              <div className="pt-2">
                <span className="text-4xl font-extrabold text-[#ffe7ff] font-display">
                  ${billingCycle === 'yearly' ? '79' : '99'}
                </span>
                <span className="text-xs text-zinc-400 font-mono"> / month</span>
              </div>

              <div className="pt-4 border-t border-white/[0.08] space-y-3 text-xs font-mono text-zinc-300">
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> <strong>6,000 Scraped Leads / mo</strong></div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Google Maps, LinkedIn & Clutch</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Full Decision Maker Matching</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> AI Icebreaker Engine (1,500/mo)</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Built-in Sequence Dispatcher</div>
              </div>
            </div>

            <div className="pt-8">
              <Link href="/signup" className="w-full block">
                <PearlButton size="lg" label="Start 14-Day Free Trial" icon={<Sparkles className="w-4 h-4" />} />
              </Link>
            </div>
          </div>

          {/* Scale Plan */}
          <div className="p-8 rounded-2xl bg-[#0c0d12] border border-white/[0.08] flex flex-col justify-between hover:border-white/20 transition-all taste-fade-up">
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider">High Volume</span>
              <h3 className="text-2xl font-bold text-white">Scale & Agency</h3>
              <p className="text-xs text-zinc-400">For mature sales organizations running multi-channel outbound.</p>
              
              <div className="pt-2">
                <span className="text-4xl font-extrabold text-white font-display">
                  ${billingCycle === 'yearly' ? '199' : '249'}
                </span>
                <span className="text-xs text-zinc-400 font-mono"> / month</span>
              </div>

              <div className="pt-4 border-t border-white/[0.08] space-y-3 text-xs font-mono text-zinc-300">
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 25,000 Scraped Leads / mo</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> All 10 Data Engines Unlocked</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Unlimited AI Personalization</div>
                <div className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Dedicated IP & Residential Pool</div>
              </div>
            </div>

            <div className="pt-8">
              <Link href="/signup" className="w-full block">
                <button className="w-full py-3 rounded-xl border border-white/10 hover:border-white/30 text-white font-medium text-xs font-mono transition-colors">
                  Contact Enterprise Sales
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ACCORDION ── */}
      <section id="faq" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-t border-white/[0.08]">
        <div className="text-center mb-12 space-y-3">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-medium text-purple-300 bg-purple-500/10 border border-purple-500/20">
            Answers & Clarity
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold font-display text-white tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {[
            {
              q: 'Will my personal account or corporate IP get banned from scraping?',
              a: 'Never. Ghost operates through a globally distributed cluster of residential proxy nodes with automated browser fingerprint randomization. Requests originate from clean IPs, keeping your personal accounts and company domain completely isolated.',
            },
            {
              q: 'How does the email verification engine work?',
              a: 'We perform a real-time SMTP handshake simulation with the destination mail server to check mailbox existence and verify MX/DNS records without ever sending a test message. This filters out catch-alls and spam traps to protect your sender reputation.',
            },
            {
              q: 'Can I export enriched leads into my CRM or outreach platform?',
              a: 'Yes. You can export complete lead records with one click to CSV/Excel, or trigger automated sequences directly inside Ghost. Seamless webhooks are also provided for HubSpot, Salesforce, Instantly, and Smartlead.',
            },
            {
              q: 'What is the refund policy or guarantee?',
              a: 'We offer an unconditional 14-day money-back guarantee. If Ghost doesn’t source qualified accounts for your team during your first two weeks, simply drop us a note for an immediate full refund.',
            },
          ].map((faq, i) => (
            <div
              key={faq.q}
              className="rounded-xl border border-white/[0.08] bg-[#0c0d12]/80 overflow-hidden transition-colors"
            >
              <button
                type="button"
                onClick={() => setActiveFaq(activeFaq === i ? null : i)}
                className="w-full p-5 text-left flex items-center justify-between text-sm sm:text-base font-semibold text-white hover:text-purple-300 transition-colors"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-zinc-400 transition-transform duration-300 ${
                    activeFaq === i ? 'rotate-180 text-purple-300' : ''
                  }`}
                />
              </button>
              <AnimatePresence>
                {activeFaq === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="px-5 pb-5 text-xs font-mono text-zinc-400 leading-relaxed border-t border-white/[0.04] pt-3">
                      {faq.a}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </section>

      {/* ── CLOSING CALL TO ACTION (RAYCAST / LINEAR PARADIGM) ── */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="relative rounded-3xl p-8 sm:p-14 bg-gradient-to-b from-[#13141f] to-[#0a0a0e] border border-purple-500/20 text-center space-y-6 shadow-[0_0_60px_rgba(255,231,255,0.06)]">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#ffe7ff] to-[#a892b3] p-1.5 mx-auto shadow-xl">
            <GhostLogo size={42} />
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-white tracking-tight text-balance">
            Deploy Your First Autonomous Lead Hunter in 90 Seconds.
          </h2>

          <p className="text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed">
            Stop letting prospects slip through the cracks. Join high-performing agencies turning live web discovery into predictable outbound revenue.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href={isAuthenticated ? "/dashboard/scraper" : "/signup"}>
              <PearlButton
                size="xl"
                label={isAuthenticated ? "Open Discovery Hub" : "Start Hunting Leads Free"}
                icon={<ArrowRight className="w-4 h-4" />}
              />
            </Link>
          </div>

          <p className="text-xs font-mono text-zinc-500">
            🔒 100 Free Leads • Zero Credit Card Required • Instant Activation
          </p>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#07080b] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#ffe7ff] to-[#a892b3] p-1">
              <GhostLogo size={20} />
            </div>
            <div>
              <span className="font-display font-bold text-sm text-white">Ghost</span>
              <span className="text-[10px] text-zinc-500 block font-mono">Autonomous B2B Lead Acceleration</span>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs font-mono text-zinc-400">
            <a href="#playground" className="hover:text-white transition-colors">Demo</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <Link href="/login" className="hover:text-white transition-colors">Sign In</Link>
            <Link href="/signup" className="hover:text-white transition-colors">Sign Up</Link>
          </div>

          <p className="text-xs text-zinc-600 font-mono">
            &copy; {new Date().getFullYear()} Ghost Technologies Inc.
          </p>
        </div>
      </footer>
    </div>
  );
}
