'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
  Lock
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';
import { PearlButton } from '@/components/ui/pearl-button';

gsap.registerPlugin(ScrollTrigger);

// ─── Minimal Interactive Waterfall Pipeline Demo Data ─────────────────────────
interface WaterfallLead {
  company: string;
  logo: string;
  niche: string;
  location: string;
  waterfall: {
    engine: string;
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
      { engine: 'Google Maps Pro', detail: 'HQ Verified • 4.9★ (38 reviews)' },
      { engine: 'LinkedIn Graph', detail: 'Founder & CTO Identified' },
      { engine: 'SMTP Handshake Ping', detail: 'm.vance@apexcloud.io (0% bounce)' },
      { engine: 'AI Web Deep-Read', detail: 'Targeting Senior Cloud Migration' }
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
      { engine: 'Google Maps Pro', detail: 'City of London registered' },
      { engine: 'Clutch.co Verified', detail: '$50k+ avg contract size' },
      { engine: 'SMTP Handshake Ping', detail: 'e.thorne@vanguardsec.co.uk (Valid)' },
      { engine: 'AI Web Deep-Read', detail: 'Recent publication: "Fintech Compliance 2026"' }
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
      { engine: 'Google Maps Pro', detail: 'Cambridge Innovation Hub' },
      { engine: 'Crunchbase Capital', detail: 'Series A ($6.2M raised)' },
      { engine: 'SMTP Handshake Ping', detail: 'dr.zhao@solariabiomed.com' },
      { engine: 'AI Web Deep-Read', detail: 'Deploying FDA-compliant AI agents' }
    ],
    contact: {
      name: 'Dr. Kevin Zhao',
      role: 'VP of Data Systems',
      email: 'dr.zhao@solariabiomed.com',
      phone: '+1 (617) 555-0184',
      score: 99
    },
    icebreaker: 'Congrats on the Series A funding Kevin. Given Solaria’s rapid expansion in clinical data compliance in Cambridge, wanted to share how we helped similar healthtech teams automate their enterprise outreach.'
  }
];

// ─── Steep-Style Interactive Product Artifact ──────────────────────────────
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
    <div className="relative rounded-[24px] border border-white/10 bg-[#121316] shadow-2xl overflow-hidden text-left">
      {/* Top Bar Header */}
      <div className="px-6 py-4 bg-[#17191d] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
          </div>
          <span className="font-mono text-xs text-[#979799] pl-3 border-l border-white/10 flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-white" />
            <span>ghost.engine // live-waterfall-discovery</span>
          </span>
        </div>

        {/* Lead Switcher Tabs */}
        <div className="flex items-center bg-[#0d0e10] p-1 rounded-full border border-white/[0.08]">
          {WATERFALL_LEADS.map((lead, idx) => (
            <button
              key={lead.company}
              type="button"
              onClick={() => setActiveTab(idx)}
              className={`px-3.5 py-1 text-xs font-mono rounded-full transition-all flex items-center gap-2 ${
                activeTab === idx
                  ? 'bg-white text-[#17191c] font-medium shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
            >
              <span>{lead.logo}</span>
              <span className="hidden sm:inline">{lead.company.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-6 md:p-8 grid lg:grid-cols-12 gap-8">
        {/* Left Column: Waterfall Stages */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="text-3xl p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                {currentLead.logo}
              </span>
              <div>
                <h4 className="text-lg font-bold text-white flex items-center gap-2.5">
                  {currentLead.company}
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/20 font-mono">
                    Score {currentLead.contact.score}
                  </span>
                </h4>
                <p className="text-xs text-[#777b86] font-mono mt-0.5">
                  {currentLead.niche} • {currentLead.location}
                </p>
              </div>
            </div>
          </div>

          {/* Cascading Steps */}
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#777b86]">
              Autonomous Enrichment Cascade
            </p>
            {currentLead.waterfall.map((step, idx) => (
              <motion.div
                key={step.engine}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="flex items-center justify-between p-3 rounded-xl bg-[#17191d] border border-white/[0.06] hover:border-white/20 transition-all text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white font-mono text-[10px]">
                    ✓
                  </div>
                  <span className="font-medium text-white">{step.engine}</span>
                </div>
                <span className="font-mono text-[#979799] text-[11px]">{step.detail}</span>
              </motion.div>
            ))}
          </div>

          {/* Extracted Contact Badge */}
          <div className="p-4 rounded-2xl bg-[#17191d] border border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold text-xs">
                {currentLead.contact.name.split(' ').map(n => n[0]).join('')}
              </div>
              <div>
                <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                  {currentLead.contact.name}
                  <span className="text-xs text-[#777b86] font-normal">({currentLead.contact.role})</span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono text-[#d4d6db] mt-0.5">
                  <span className="flex items-center gap-1"><Mail className="w-3 h-3 text-[#777b86]" /> {currentLead.contact.email}</span>
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3 text-[#777b86]" /> {currentLead.contact.phone}</span>
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs font-mono flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-white" /> 99.4% Verified
            </span>
          </div>
        </div>

        {/* Right Column: AI Deep-Read Generated Pitch */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#0d0e10] border border-white/10 p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-[#979799] uppercase tracking-wider">
                Autonomous Contextual Hook
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-xs font-mono text-[#979799] hover:text-white flex items-center gap-1.5 transition-colors px-3 py-1 rounded-full bg-white/[0.06] border border-white/10"
              >
                {copied ? <Check className="w-3 h-3 text-white" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-[#e5e5e6] leading-relaxed font-sans bg-[#17191d] p-4 rounded-xl border border-white/[0.06] italic">
              &ldquo;{currentLead.icebreaker}&rdquo;
            </p>
          </div>

          <div className="pt-3 border-t border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#777b86]">
              <span>Outbound Readiness</span>
              <span className="text-white font-medium">100% Calibrated</span>
            </div>
            <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden">
              <div className="bg-white h-full w-[96%]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Clean Editorial Landing Page ──────────────────────────────────────
export function LandingPageClient({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.editorial-fade-up').forEach((el) => {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        });
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen bg-[#0c0d10] text-[#f2f2f3] selection:bg-white selection:text-[#17191c] overflow-x-hidden font-sans"
    >
      {/* ── Precision Editorial Header (Transparent Top Bar) ── */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#0c0d10]/85 border-b border-white/[0.08] transition-all">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-white text-[#17191c] flex items-center justify-center p-0.5">
              <GhostLogo size={20} />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-medium text-lg tracking-tight text-white">Ghost</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[#979799] font-mono">
                CRM v2
              </span>
            </div>
          </Link>

          {/* Center Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-mono uppercase tracking-wider text-[#979799]">
            <a href="#pipeline" className="hover:text-white transition-colors">Pipeline</a>
            <a href="#capabilities" className="hover:text-white transition-colors">Capabilities</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </nav>

          {/* Right CTAs (Ghost Pill + Filled Pill) */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link href="/dashboard/pipeline">
                <button className="button-primary text-xs font-mono">
                  Launch Pipeline <ArrowRight className="w-3.5 h-3.5 ml-1 inline" />
                </button>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="button-secondary text-xs font-mono"
                >
                  Sign In
                </Link>
                <Link href="/signup">
                  <button className="button-primary text-xs font-mono">
                    Start Free
                  </button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO SECTION: Calm, Typographic, Editorial ── */}
      <section className="relative z-10 pt-20 pb-16 md:pt-28 md:pb-24 px-6 max-w-[1200px] mx-auto text-center">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Subtle Tag */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-xs font-mono text-[#979799]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span>Autonomous Outbound CRM & Discovery</span>
          </motion.div>

          {/* Large Serif Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-6xl md:text-7xl font-serif font-normal tracking-tight text-white leading-[1.15]"
          >
            Turn live web signals into <span className="italic font-normal">high-converting</span> pipeline.
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-base sm:text-lg text-[#979799] max-w-xl mx-auto font-normal leading-relaxed"
          >
            Ghost deploys autonomous crawlers across Google Maps, LinkedIn, and Clutch to enrich high-intent accounts with verified emails and 1-to-1 icebreakers.
          </motion.p>

          {/* Matched Pill Pair (Filled + Ghost) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5"
          >
            <Link href={isAuthenticated ? "/dashboard/pipeline" : "/signup"}>
              <button className="button-primary text-sm px-6 py-3">
                {isAuthenticated ? "Open Pipeline" : "Deploy Autonomous Hunter"}
                <ArrowRight className="w-4 h-4 ml-1.5 inline" />
              </button>
            </Link>
            <a
              href="#pipeline"
              className="button-secondary text-sm px-6 py-3"
            >
              Explore Live Demo
            </a>
          </motion.div>

          {/* Minimal Trust Indicator */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-[#777b86] font-mono"
          >
            <span>✓ No credit card required</span>
            <span>✓ 100 free verified leads</span>
            <span>✓ Real-time SMTP validation</span>
          </motion.div>
        </div>

        {/* ── Product Artifact (Floating Live Workspace) ── */}
        <div id="pipeline" className="mt-16 editorial-fade-up">
          <InteractivePlayground />
        </div>
      </section>

      {/* ── CAPABILITIES (3 Calm Neutral Cards, 24px Radius) ── */}
      <section id="capabilities" className="relative z-10 py-20 px-6 max-w-[1200px] mx-auto border-t border-white/[0.08]">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-mono uppercase tracking-wider text-[#777b86]">
            Architectural Precision
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
            Engineered for high reply rates.
          </h2>
          <p className="text-sm text-[#979799]">
            Every capability eliminates bounce rates and replaces manual prospect research.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="p-8 rounded-[24px] bg-[#121316] border border-white/10 space-y-4 editorial-fade-up">
            <span className="text-xs font-mono uppercase text-[#777b86] tracking-wider block">01 // Scraping</span>
            <h3 className="text-lg font-semibold text-white">Live Multi-Source Crawling</h3>
            <p className="text-xs text-[#979799] leading-relaxed">
              Scrapes fresh business data directly from Google Maps, LinkedIn, and Clutch with residential proxy rotation to avoid rate limits and stale batch lists.
            </p>
            <div className="pt-2 text-xs font-mono text-[#777b86] space-y-1.5">
              <div>• 4,000+ Residential IP Pool</div>
              <div>• 1–100km Geo-Radius Precision</div>
              <div>• Zero Domain Risk</div>
            </div>
          </div>

          {/* Card 2 */}
          <div className="p-8 rounded-[24px] bg-[#121316] border border-white/10 space-y-4 editorial-fade-up">
            <span className="text-xs font-mono uppercase text-[#777b86] tracking-wider block">02 // Intelligence</span>
            <h3 className="text-lg font-semibold text-white">Autonomous AI Icebreakers</h3>
            <p className="text-xs text-[#979799] leading-relaxed">
              Reads the company&apos;s active site, blog posts, and hiring roles to formulate authentic introductory sentences tailored to each individual decision maker.
            </p>
            <div className="pt-2 text-xs font-mono text-[#777b86] space-y-1.5">
              <div>• Analyzes Company Blog & FAQs</div>
              <div>• Identifies Tech Stack Gaps</div>
              <div>• Zero Generic Spam Templates</div>
            </div>
          </div>

          {/* Card 3 */}
          <div className="p-8 rounded-[24px] bg-[#121316] border border-white/10 space-y-4 editorial-fade-up">
            <span className="text-xs font-mono uppercase text-[#777b86] tracking-wider block">03 // Verification</span>
            <h3 className="text-lg font-semibold text-white">SMTP Handshake Verification</h3>
            <p className="text-xs text-[#979799] leading-relaxed">
              Simulates real-time SMTP handshakes to test inbox existence and MX records without dispatching test emails, protecting your sender reputation.
            </p>
            <div className="pt-2 text-xs font-mono text-[#777b86] space-y-1.5">
              <div>• &lt; 2.1% Historical Bounce Rate</div>
              <div>• Catch-All Domain Detection</div>
              <div>• 1-Click CRM Sync</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── PRICING (Achromatic, Calm, 24px Radius) ── */}
      <section id="pricing" className="relative z-10 py-20 px-6 max-w-[1200px] mx-auto border-t border-white/[0.08]">
        <div className="text-center max-w-xl mx-auto mb-12 space-y-3">
          <span className="text-xs font-mono uppercase tracking-wider text-[#777b86]">
            Transparent Investment
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
            Simple, predictable pricing.
          </h2>
          <p className="text-sm text-[#979799]">
            No annual contracts or surprise overages. Upgrade or cancel anytime.
          </p>

          {/* Monthly / Yearly Switcher */}
          <div className="inline-flex items-center gap-2 p-1 rounded-full bg-[#121316] border border-white/10 mt-4">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-mono transition-colors ${
                billingCycle === 'monthly' ? 'bg-white text-[#17191c] font-semibold' : 'text-[#979799] hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-4 py-1.5 rounded-full text-xs font-mono transition-colors ${
                billingCycle === 'yearly' ? 'bg-white text-[#17191c] font-semibold' : 'text-[#979799] hover:text-white'
              }`}
            >
              Annual (20% Off)
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {/* Starter Plan */}
          <div className="p-8 rounded-[24px] bg-[#121316] border border-white/10 flex flex-col justify-between editorial-fade-up">
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-[#777b86] tracking-wider block">Starter</span>
              <h3 className="text-xl font-semibold text-white">Solo Hunter</h3>
              <div className="pt-2">
                <span className="text-4xl font-mono font-bold text-white">
                  ${billingCycle === 'yearly' ? '39' : '49'}
                </span>
                <span className="text-xs text-[#777b86] font-mono"> / mo</span>
              </div>
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs font-mono text-[#979799]">
                <div>• 1,500 Scraped Leads / mo</div>
                <div>• Google Maps & Yelp Scraping</div>
                <div>• SMTP Handshake Validation</div>
                <div>• CSV & CRM Exports</div>
              </div>
            </div>
            <div className="pt-8">
              <Link href="/signup" className="w-full block">
                <button className="button-secondary w-full text-xs font-mono">
                  Start 14-Day Free Trial
                </button>
              </Link>
            </div>
          </div>

          {/* Pro Plan (Featured) */}
          <div className="relative p-8 rounded-[24px] bg-[#17191d] border-2 border-white flex flex-col justify-between shadow-2xl editorial-fade-up">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-white text-[#17191c] text-[10px] font-mono font-bold uppercase tracking-wider">
              Most Popular
            </div>
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-white tracking-wider block">Growth</span>
              <h3 className="text-xl font-semibold text-white">Professional</h3>
              <div className="pt-2">
                <span className="text-4xl font-mono font-bold text-white">
                  ${billingCycle === 'yearly' ? '79' : '99'}
                </span>
                <span className="text-xs text-[#777b86] font-mono"> / mo</span>
              </div>
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs font-mono text-white">
                <div>• 6,000 Scraped Leads / mo</div>
                <div>• Google Maps, LinkedIn & Clutch</div>
                <div>• Full Decision Maker Enrichment</div>
                <div>• AI Contextual Icebreakers</div>
                <div>• Priority Queue Processing</div>
              </div>
            </div>
            <div className="pt-8">
              <Link href="/signup" className="w-full block">
                <button className="button-primary w-full text-xs font-mono">
                  Start 14-Day Free Trial
                </button>
              </Link>
            </div>
          </div>

          {/* Enterprise Plan */}
          <div className="p-8 rounded-[24px] bg-[#121316] border border-white/10 flex flex-col justify-between editorial-fade-up">
            <div className="space-y-4">
              <span className="text-xs font-mono uppercase text-[#777b86] tracking-wider block">High Volume</span>
              <h3 className="text-xl font-semibold text-white">Scale</h3>
              <div className="pt-2">
                <span className="text-4xl font-mono font-bold text-white">
                  ${billingCycle === 'yearly' ? '199' : '249'}
                </span>
                <span className="text-xs text-[#777b86] font-mono"> / mo</span>
              </div>
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs font-mono text-[#979799]">
                <div>• 25,000 Scraped Leads / mo</div>
                <div>• All Scraping Engines Unlocked</div>
                <div>• Unlimited AI Personalization</div>
                <div>• Dedicated Proxy IP Pool</div>
              </div>
            </div>
            <div className="pt-8">
              <Link href="/signup" className="w-full block">
                <button className="button-secondary w-full text-xs font-mono">
                  Contact Sales
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ (Minimalist Accordion) ── */}
      <section id="faq" className="relative z-10 py-20 px-6 max-w-3xl mx-auto border-t border-white/[0.08]">
        <div className="text-center mb-12 space-y-2">
          <span className="text-xs font-mono uppercase tracking-wider text-[#777b86]">
            Clarity
          </span>
          <h2 className="text-3xl font-serif font-normal text-white tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {[
            {
              q: 'Will my account or domain get banned from scraping?',
              a: 'Never. Ghost operates through a globally distributed cluster of residential proxy nodes with automated browser fingerprint randomization. Requests originate from clean IPs, keeping your company domain completely isolated.',
            },
            {
              q: 'How does the email verification engine work?',
              a: 'We perform a real-time SMTP handshake simulation with the destination mail server to check mailbox existence without ever sending a test message. This filters out catch-alls and spam traps to protect your sender reputation.',
            },
            {
              q: 'Can I export enriched leads into my CRM or outreach platform?',
              a: 'Yes. You can export complete lead records with one click to CSV, or sync directly into the built-in Ghost Pipeline and webhook destinations like Instantly or Smartlead.',
            },
            {
              q: 'What is the refund policy?',
              a: 'We offer an unconditional 14-day money-back guarantee. If Ghost doesn’t source qualified accounts for your team during your first two weeks, simply contact us for a full refund.',
            },
          ].map((faq, i) => (
            <div
              key={faq.q}
              className="rounded-2xl border border-white/10 bg-[#121316] overflow-hidden transition-colors"
            >
              <button
                type="button"
                onClick={() => setActiveFaq(activeFaq === i ? null : i)}
                className="w-full p-5 text-left flex items-center justify-between text-sm font-medium text-white hover:text-[#d4d6db] transition-colors"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#777b86] transition-transform duration-200 ${
                    activeFaq === i ? 'rotate-180 text-white' : ''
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

      {/* ── CLOSING CALL TO ACTION (Minimalist Editorial Banner) ── */}
      <section className="relative z-10 py-20 px-6 max-w-4xl mx-auto">
        <div className="rounded-[24px] p-8 sm:p-14 bg-[#121316] border border-white/10 text-center space-y-6">
          <div className="w-12 h-12 rounded-full bg-white text-[#17191c] flex items-center justify-center mx-auto p-1">
            <GhostLogo size={32} />
          </div>

          <h2 className="text-3xl sm:text-4xl font-serif font-normal text-white tracking-tight">
            Start hunting verified leads today.
          </h2>

          <p className="text-sm text-[#979799] max-w-md mx-auto leading-relaxed">
            Stop buying recycled databases that bounce. Deploy autonomous web crawlers that discover fresh accounts every day.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href={isAuthenticated ? "/dashboard/pipeline" : "/signup"}>
              <button className="button-primary text-sm px-6 py-3">
                {isAuthenticated ? "Open Pipeline" : "Start Hunting Leads Free"}
                <ArrowRight className="w-4 h-4 ml-1.5 inline" />
              </button>
            </Link>
          </div>

          <p className="text-xs font-mono text-[#777b86]">
            100 Free Leads • Zero Credit Card Required • Instant Activation
          </p>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#0c0d10] py-10 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-white text-[#17191c] flex items-center justify-center p-0.5">
              <GhostLogo size={16} />
            </div>
            <span className="font-display font-medium text-sm text-white">Ghost Lead Generation System</span>
          </div>

          <div className="flex items-center gap-6 text-xs font-mono text-[#777b86]">
            <a href="#pipeline" className="hover:text-white transition-colors">Pipeline</a>
            <a href="#capabilities" className="hover:text-white transition-colors">Capabilities</a>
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
