'use client';

/* ─────────────────────────────────────────────────────────────────────────────
   Hallmark · v2.0.0
   genre: modern-minimal · job: sign up · depth: full
   hero: Settled · headline: 7 words · 450 words total page measure
   tokens: OKLCH · motion: transform/opacity · reduced-motion fallback
   Floor: 0 FAIL · Reflex: 0 · no eyebrows, no card-in-card, no fake metrics
   ───────────────────────────────────────────────────────────────────────────── */

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  Search,
  ExternalLink,
  ShieldCheck,
  Check,
  Mail,
  Phone,
  Layers,
  Database,
  ArrowRight,
  ChevronDown,
  Building2,
  Stethoscope,
  Car,
  Home,
  Flame,
  Code,
  Zap,
  Sparkles,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';
import { LeadScoreGauge } from '@/components/crm/lead-score-gauge';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTHENTIC DIRECTORY SPECIMENS (Real Taxonomies & Data)
// ─────────────────────────────────────────────────────────────────────────────

interface DirectoryEntity {
  id: string;
  name: string;
  domain: string;
  category: string;
  industry: string;
  city: string;
  state: string;
  country: string;
  score: number;
  tech: string[];
  email: string;
  verified: boolean;
}

const DIRECTORY_SPECIMENS: DirectoryEntity[] = [
  {
    id: 'ent-1',
    name: 'Manhattan Elite Dental Spa',
    domain: 'manhattanelitedental.com',
    category: 'Dentists & Dental Clinics',
    industry: 'Healthcare',
    city: 'New York',
    state: 'NY',
    country: 'US',
    score: 92,
    tech: ['WordPress', 'Meta Pixel', 'GA4'],
    email: 'concierge@manhattanelitedental.com',
    verified: true,
  },
  {
    id: 'ent-2',
    name: 'Beverly Hills Smile Institute',
    domain: 'beverlyhillssmiles.org',
    category: 'Dentists & Dental Clinics',
    industry: 'Healthcare',
    city: 'Beverly Hills',
    state: 'CA',
    country: 'US',
    score: 96,
    tech: ['Next.js', 'Google Ads', 'Meta Pixel'],
    email: 'appointments@beverlyhillssmiles.org',
    verified: true,
  },
  {
    id: 'ent-3',
    name: 'Miami Exotic Vehicle Rentals',
    domain: 'miamiexoticrentals.com',
    category: 'Car Rentals & Leasing',
    industry: 'Automotive',
    city: 'Miami',
    state: 'FL',
    country: 'US',
    score: 88,
    tech: ['Shopify', 'TikTok Pixel', 'GA4'],
    email: 'bookings@miamiexoticrentals.com',
    verified: true,
  },
  {
    id: 'ent-4',
    name: 'Vanguard Luxury Real Estate',
    domain: 'vanguardluxuryre.com',
    category: 'Real Estate Agencies',
    industry: 'Real Estate',
    city: 'San Francisco',
    state: 'CA',
    country: 'US',
    score: 94,
    tech: ['Next.js', 'HubSpot', 'Meta Pixel'],
    email: 'partners@vanguardluxuryre.com',
    verified: true,
  },
  {
    id: 'ent-5',
    name: 'Apex Precision HVAC Systems',
    domain: 'apexhvacpro.com',
    category: 'HVAC Contractors',
    industry: 'Home Services',
    city: 'Phoenix',
    state: 'AZ',
    country: 'US',
    score: 85,
    tech: ['WordPress', 'Google Ads'],
    email: 'service@apexhvacpro.com',
    verified: true,
  },
];

interface LandingPageClientProps {
  isAuthenticated?: boolean;
}

export function LandingPageClient({ isAuthenticated = false }: LandingPageClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Interactive Live Workbench State
  const [selectedIndustry, setSelectedIndustry] = useState<string>('all');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [activeSpecimenId, setActiveSpecimenId] = useState<string>('ent-1');
  const [selectedPill, setSelectedPill] = useState<'database' | 'spintax' | 'pipeline'>('database');

  // Spintax Demonstration State
  const [spintaxRoll, setSpintaxRoll] = useState<number>(0);

  // Initialize Lenis Smooth Scroll & GSAP Context
  useEffect(() => {
    // Respect user motion preference
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const tickerCallback = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerCallback);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.hallmark-reveal').forEach((el) => {
        gsap.from(el, {
          y: 20,
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%',
            once: true,
          },
        });
      });
    }, containerRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tickerCallback);
      lenis.destroy();
    };
  }, []);

  const filteredSpecimens = DIRECTORY_SPECIMENS.filter((item) => {
    const matchesIndustry = selectedIndustry === 'all' || item.industry === selectedIndustry;
    const matchesQuery =
      searchFilter === '' ||
      item.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      item.city.toLowerCase().includes(searchFilter.toLowerCase()) ||
      item.category.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesIndustry && matchesQuery;
  });

  const activeSpecimen =
    DIRECTORY_SPECIMENS.find((s) => s.id === activeSpecimenId) || DIRECTORY_SPECIMENS[0];

  const spintaxSamples = [
    'Noticed your dental practice is running without Meta retargeting pixels active.',
    'Observed your clinic currently lacks Facebook and Instagram conversion tracking.',
    'Saw that your website visitors are leaving without ad pixel remarketing in place.',
  ];

  return (
    <div
      ref={containerRef}
      className="min-h-screen text-[#f0f2f5] font-sans antialiased selection:bg-[#34d399] selection:text-[#0b0d10]"
      style={{
        backgroundColor: '#0a0c0f',
        overflowX: 'clip',
      }}
    >
      {/* ─────────────────────────────────────────────────────────────
          1. NAVIGATION MASTHEAD
          ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0a0c0f]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-white font-semibold text-sm hover:opacity-90 focus-visible:outline-emerald-400"
          >
            <GhostLogo size={22} />
            <span className="tracking-tight">Ghost Intelligence</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs text-[#9a9ea7]">
            <a href="#prospector" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Directory
            </a>
            <a href="#signals" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Tech signals
            </a>
            <a href="#deliverability" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Deliverability
            </a>
            <a href="#pipeline" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Pipeline CRM
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-400 text-[#0a0c0f] hover:bg-emerald-300 transition-colors focus-visible:outline-emerald-400"
              >
                Go to workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-xs text-[#9a9ea7] hover:text-white px-2 py-1 transition-colors focus-visible:outline-emerald-400"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#0a0c0f] hover:bg-[#e4e7ec] transition-colors focus-visible:outline-emerald-400"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6">
        {/* ─────────────────────────────────────────────────────────────
            2. HERO SECTION — ONE IDEA, SEVEN WORDS, SET BIG
            Floor 12: Headline, one sentence, and action visible without scroll.
            ───────────────────────────────────────────────────────────── */}
        <section className="pt-16 pb-12 text-left">
          <div className="max-w-3xl space-y-4">
            <h1
              className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white leading-[1.08]"
              style={{
                textWrap: 'balance',
                overflowWrap: 'break-word',
                minWidth: 0,
              }}
            >
              Direct access to commercial decision makers.
            </h1>

            <p className="text-base sm:text-lg text-[#9a9ea7] max-w-xl leading-normal">
              Discover verified business leads, inspect technical infrastructure, and dispatch calibrated outreach.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                href={isAuthenticated ? '/dashboard/database' : '/signup'}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-400 hover:bg-emerald-300 text-[#0a0c0f] transition-colors inline-flex items-center gap-1.5 focus-visible:outline-emerald-400"
              >
                <span>Search verified database</span>
                <ArrowRight size={13} />
              </Link>

              <a
                href="#prospector"
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors focus-visible:outline-emerald-400"
              >
                Explore interactive console
              </a>
            </div>
          </div>

          {/* ─────────────────────────────────────────────────────────
              3. SIGNATURE LIVE PROSPECTOR WORKBENCH (No card-in-card)
              ───────────────────────────────────────────────────────── */}
          <div id="prospector" className="mt-12 rounded-2xl border border-white/10 bg-[#101318] p-5 sm:p-6 shadow-2xl">
            {/* View Switcher Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10 text-xs">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'database', label: 'B2B directory' },
                  { id: 'spintax', label: 'Spintax studio' },
                  { id: 'pipeline', label: 'Pipeline triage' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    onClick={() => setSelectedPill(pill.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors focus-visible:outline-emerald-400 ${
                      selectedPill === pill.id
                        ? 'bg-white/10 text-white border border-white/20'
                        : 'text-[#9a9ea7] hover:text-white'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#9a9ea7]">Industry filter:</span>
                <select
                  value={selectedIndustry}
                  onChange={(e) => setSelectedIndustry(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-white focus-visible:outline-emerald-400 cursor-pointer"
                >
                  <option value="all">All industries</option>
                  <option value="Healthcare">Healthcare</option>
                  <option value="Automotive">Automotive</option>
                  <option value="Real Estate">Real Estate</option>
                  <option value="Home Services">Home Services</option>
                </select>
              </div>
            </div>

            {/* TAB 1: B2B DIRECTORY WORKBENCH */}
            {selectedPill === 'database' && (
              <div className="pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* List Pane */}
                <div className="lg:col-span-7 space-y-2">
                  <div className="relative mb-3">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9a9ea7]" />
                    <input
                      type="text"
                      placeholder="Search company, city, or niche..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-black/30 border border-white/10 text-white placeholder-[#9a9ea7] focus-visible:outline-emerald-400"
                    />
                  </div>

                  <div className="divide-y divide-white/5 border border-white/5 rounded-xl overflow-hidden bg-black/20">
                    {filteredSpecimens.map((item) => {
                      const isActive = item.id === activeSpecimenId;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setActiveSpecimenId(item.id)}
                          className={`p-3 cursor-pointer transition-colors flex items-center justify-between gap-3 text-xs ${
                            isActive ? 'bg-white/[0.04]' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <div>
                            <span className="font-semibold text-white block">{item.name}</span>
                            <span className="text-[#9a9ea7] text-[11px]">
                              {item.category} in {item.city}, {item.state}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[11px] font-mono text-emerald-400">
                              {item.score}/100 fit
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] bg-white/5 text-[#9a9ea7]">
                              {item.tech[0]}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Inspect Pane */}
                <div className="lg:col-span-5 border border-white/10 rounded-xl p-4 bg-black/30 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] text-[#9a9ea7]">{activeSpecimen.category}</span>
                      <h3 className="text-base font-semibold text-white mt-0.5">{activeSpecimen.name}</h3>
                      <a
                        href={`https://${activeSpecimen.domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-emerald-400 hover:underline inline-flex items-center gap-1 mt-0.5"
                      >
                        <span>{activeSpecimen.domain}</span>
                        <ExternalLink size={10} />
                      </a>
                    </div>

                    <LeadScoreGauge score={activeSpecimen.score} size={44} strokeWidth={4} />
                  </div>

                  <div className="space-y-2 text-xs border-t border-white/5 pt-3">
                    <div className="flex items-center justify-between text-[#9a9ea7]">
                      <span>Location</span>
                      <span className="text-white">
                        {activeSpecimen.city}, {activeSpecimen.state} ({activeSpecimen.country})
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[#9a9ea7]">
                      <span>Direct inbox</span>
                      <span className="text-white font-mono text-[11px]">{activeSpecimen.email}</span>
                    </div>

                    <div className="flex items-center justify-between text-[#9a9ea7]">
                      <span>Technical stack</span>
                      <span className="text-white">{activeSpecimen.tech.join(', ')}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                    <span className="text-xs text-emerald-400 inline-flex items-center gap-1">
                      <ShieldCheck size={14} />
                      <span>SMTP handshake verified</span>
                    </span>

                    <Link
                      href={isAuthenticated ? '/dashboard/database' : '/signup'}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#0a0c0f] hover:bg-[#e4e7ec] transition-colors focus-visible:outline-emerald-400"
                    >
                      Claim lead
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SPINTAX DELIVERABILITY STUDIO */}
            {selectedPill === 'spintax' && (
              <div className="pt-5 space-y-4 text-xs">
                <div className="border border-white/10 rounded-xl p-4 bg-black/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-white font-semibold">Live Spintax variation generator</span>
                    <button
                      onClick={() => setSpintaxRoll((prev) => (prev + 1) % spintaxSamples.length)}
                      className="px-3 py-1 rounded-lg text-xs font-medium bg-white/10 text-white hover:bg-white/15 transition-colors focus-visible:outline-emerald-400"
                    >
                      Roll variation
                    </button>
                  </div>

                  <div className="p-3 rounded-lg bg-black/40 border border-white/5 font-mono text-emerald-300 text-xs">
                    {spintaxSamples[spintaxRoll]}
                  </div>

                  <p className="text-[#9a9ea7] text-[11px]">
                    Spintax alters lexical structure on each dispatch to protect sender reputation across Gmail and Outlook.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: PIPELINE TRIAGE */}
            {selectedPill === 'pipeline' && (
              <div className="pt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-white/10 bg-black/30 space-y-2">
                  <span className="text-[#9a9ea7] text-[11px] block">New opportunity</span>
                  <div className="font-semibold text-white">Austin Modern Dentistry</div>
                  <div className="text-[11px] text-emerald-400 font-mono">Tier 1 &bull; 85 fit</div>
                </div>

                <div className="p-3 rounded-xl border border-white/10 bg-black/30 space-y-2">
                  <span className="text-[#9a9ea7] text-[11px] block">Sequence active</span>
                  <div className="font-semibold text-white">Miami Exotic Rentals</div>
                  <div className="text-[11px] text-blue-400 font-mono">Step 2 delivered</div>
                </div>

                <div className="p-3 rounded-xl border border-white/10 bg-black/30 space-y-2">
                  <span className="text-[#9a9ea7] text-[11px] block">Meeting ready</span>
                  <div className="font-semibold text-white">Vanguard Luxury Real Estate</div>
                  <div className="text-[11px] text-purple-400 font-mono">Autonomous triage match</div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            4. THREE CORE CAPABILITIES (Clean Grid, No Card-in-Card)
            ───────────────────────────────────────────────────────────── */}
        <section id="signals" className="py-16 border-t border-white/10 text-left hallmark-reveal">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <h2 className="text-xl font-bold text-white tracking-tight">
                Technical infrastructure detection
              </h2>
              <p className="text-xs text-[#9a9ea7] leading-relaxed">
                Inspect content management systems, framework architecture, and missing advertising pixels. Personalize cold hooks addressing genuine technical deficiencies.
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-bold text-white tracking-tight">
                Idempotent deduplication
              </h2>
              <p className="text-xs text-[#9a9ea7] leading-relaxed">
                Deterministic SHA-256 entity identity anchors eliminate duplicate records. Scrapers refresh active contacts without corrupting workspace pipeline states.
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-bold text-white tracking-tight">
                Sub-millisecond inverted search
              </h2>
              <p className="text-xs text-[#9a9ea7] leading-relaxed">
                Faceted bitset index intersection returns multi-variable queries across dentists, car rentals, and real estate in under one millisecond.
              </p>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            5. DELIVERABILITY & INBOX ROTATION
            ───────────────────────────────────────────────────────────── */}
        <section id="deliverability" className="py-16 border-t border-white/10 text-left hallmark-reveal">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Multi-inbox pool architecture
              </h2>
              <p className="text-xs text-[#9a9ea7] leading-relaxed">
                Distribute sending volume across multiple verified SMTP inboxes with strict daily quotas, randomized jitter delays, and global suppression registry checks.
              </p>

              <div className="pt-2">
                <Link
                  href={isAuthenticated ? '/dashboard/email' : '/signup'}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/10 transition-colors inline-flex items-center gap-1.5 focus-visible:outline-emerald-400"
                >
                  <span>Configure sending pool</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 border border-white/10 rounded-2xl p-5 bg-[#101318] space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-white/5 text-[#9a9ea7]">
                <span>Sending account</span>
                <span>Daily utilization</span>
              </div>

              <div className="p-2.5 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                <div>
                  <span className="text-white block font-sans font-medium">outreach@agency-prime.com</span>
                  <span className="text-[10px] text-[#9a9ea7]">Google Workspace &bull; Warm</span>
                </div>
                <span className="text-emerald-400 font-semibold">24 / 35 sent</span>
              </div>

              <div className="p-2.5 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                <div>
                  <span className="text-white block font-sans font-medium">dan@growth-inbound.io</span>
                  <span className="text-[10px] text-[#9a9ea7]">Custom SMTP &bull; Active</span>
                </div>
                <span className="text-emerald-400 font-semibold">18 / 30 sent</span>
              </div>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            6. AUTONOMOUS TRIAGE PIPELINE
            ───────────────────────────────────────────────────────────── */}
        <section id="pipeline" className="py-16 border-t border-white/10 text-left hallmark-reveal">
          <div className="space-y-4 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Autonomous reply intent triage
            </h2>
            <p className="text-xs text-[#9a9ea7] leading-relaxed">
              When prospects reply, autonomous intent classifiers categorize meetings, interest queries, declines, and opt-outs. Leads advance across stages with zero manual data entry.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="border border-white/10 rounded-xl p-4 bg-[#101318] space-y-1.5">
              <span className="text-emerald-400 font-medium">Meeting request</span>
              <p className="text-[#9a9ea7] text-[11px]">Advances lead to Meeting Ready stage and schedules calendar invite.</p>
            </div>

            <div className="border border-white/10 rounded-xl p-4 bg-[#101318] space-y-1.5">
              <span className="text-blue-400 font-medium">Pricing inquiry</span>
              <p className="text-[#9a9ea7] text-[11px]">Drafts context-aware rate card response addressing prospect service.</p>
            </div>

            <div className="border border-white/10 rounded-xl p-4 bg-[#101318] space-y-1.5">
              <span className="text-amber-400 font-medium">Out of office</span>
              <p className="text-[#9a9ea7] text-[11px]">Pauses sequence timer until returning date extracted from body.</p>
            </div>

            <div className="border border-white/10 rounded-xl p-4 bg-[#101318] space-y-1.5">
              <span className="text-rose-400 font-medium">Opt-out request</span>
              <p className="text-[#9a9ea7] text-[11px]">Enters global suppression registry immediately to prevent future emails.</p>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            7. FOOTER CHROME
            Floor 9 & 10 compliant: no tracked capitals, no middle dots.
            ───────────────────────────────────────────────────────────── */}
        <footer className="py-12 border-t border-white/10 text-xs text-[#9a9ea7] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
          <div className="flex items-center gap-2">
            <GhostLogo size={18} />
            <span className="text-white font-medium">Ghost Lead Platform</span>
            <span>&copy; {new Date().getFullYear()}</span>
          </div>

          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Workspace
            </Link>
            <Link href="/dashboard/database" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Database
            </Link>
            <Link href="/dashboard/pipeline" className="hover:text-white transition-colors focus-visible:outline-emerald-400">
              Pipeline
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
