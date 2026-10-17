'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Filter,
  Loader2,
  MapPinned,
  Play,
  RotateCcw,
  Search,
  Terminal,
  Building2,
  Users2,
  Briefcase,
  Database,
  Sparkles,
  Target,
  X,
  Check,
  ArrowRight,
  ArrowLeft,
  Sliders,
  ShieldCheck,
  Zap,
  Globe2
} from 'lucide-react';
import { findLocationPreset, LOCATION_PRESETS } from '@/lib/location-presets';
import type { ScrapeJobRecord } from '@/lib/store';
import type { DataSourceType } from '@/lib/scraper/types';

type Job = ScrapeJobRecord;

type FilterState = {
  nameQuery: string;
  locationQuery: string;
  summaryQuery: string;
  minRating: number;
  minReviews: number;
  hasPhone: boolean;
  hasEmail: boolean;
  hasWebsite: boolean;
  hourlyRate: string;
  minProjectSize: string;
  jobTitle: string;
  fundingStage: string;
  hiringRole: string;
  propertyType: string;
};

const DEFAULT_LOCATION = LOCATION_PRESETS[0];
const DEFAULT_FILTERS: FilterState = {
  nameQuery: '',
  locationQuery: '',
  summaryQuery: '',
  minRating: 0,
  minReviews: 0,
  hasPhone: false,
  hasEmail: false,
  hasWebsite: false,
  hourlyRate: '',
  minProjectSize: '',
  jobTitle: '',
  fundingStage: '',
  hiringRole: '',
  propertyType: '',
};

const statusCopy: Record<Job['status'], string> = {
  pending: 'Queued',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export interface SourceMeta {
  label: string;
  placeholder: string;
  buttonLabel: string;
  category: 'Local Search' | 'B2B & Tech' | 'Decision Makers' | 'High-Intent';
  targetAudience: string;
  description: string;
  scrapedFields: string[];
  badge: string;
  icon: string;
  suggestions: string[];
}

const SOURCE_DETAILS: Record<DataSourceType, SourceMeta> = {
  google: {
    label: 'Google Maps Pro',
    placeholder: 'e.g. Dentists, boutique hotels, architects, law firms',
    buttonLabel: 'Run Google Maps Discovery',
    category: 'Local Search',
    targetAudience: 'Brick & mortar, medical clinics, contractors, hospitality',
    description: 'Scrapes Google Business profiles directly with verified coordinates, ratings, and domain email extraction.',
    scrapedFields: ['Business Name', 'Direct Phone', 'Street Address', 'Website URL', 'Star Rating', 'Review Count', 'Domain Emails'],
    badge: 'Local Dominance',
    icon: '📍',
    suggestions: ['Dentists', 'Cosmetic Surgeons', 'Boutique Hotels', 'HVAC Contractors', 'Roofing Specialists', 'Real Estate Lawyers'],
  },
  yelp: {
    label: 'Yelp Directory',
    placeholder: 'e.g. Italian restaurants, auto repair, spas, home cleaners',
    buttonLabel: 'Run Yelp Discovery',
    category: 'Local Search',
    targetAudience: 'Local consumer services, dining, nightlife, home repairs',
    description: 'Scrapes Yelp directory listings, pricing tiers, customer reviews, and web domains.',
    scrapedFields: ['Business Title', 'Phone Number', 'Address & Neighborhood', 'Price Tier ($$)', 'Rating & Reviews', 'Website', 'Emails'],
    badge: 'Consumer Reviews',
    icon: '⭐',
    suggestions: ['Italian Restaurants', 'Auto Repair Shops', 'Med Spas', 'Plumbing Contractors', 'Chiropractors'],
  },
  yellowpages: {
    label: 'YellowPages Commercial',
    placeholder: 'e.g. Industrial electricians, roofers, commercial cleaners',
    buttonLabel: 'Run YellowPages Discovery',
    category: 'Local Search',
    targetAudience: 'Established trade contractors & commercial suppliers',
    description: 'Scrapes established contractors, years in business, and commercial directory profiles.',
    scrapedFields: ['Company Name', 'Trade Category', 'Direct Phone', 'Street Address', 'Years in Business', 'Website', 'Domain Emails'],
    badge: 'Contractor Trades',
    icon: '📒',
    suggestions: ['Commercial Electricians', 'Roofing Contractors', 'HVAC Repair', 'Waste Management', 'Industrial Cleaning'],
  },
  clutch: {
    label: 'Clutch.co Agencies',
    placeholder: 'e.g. Web development agencies, digital marketing, IT MSPs',
    buttonLabel: 'Run Clutch B2B Scrape',
    category: 'B2B & Tech',
    targetAudience: 'Software houses, digital marketing agencies, IT & cloud MSPs',
    description: 'Goldmine for B2B services. Scrapes verified client reviews, hourly billing rates, and project minimums.',
    scrapedFields: ['Agency Name', 'Hourly Rate ($100-$199/hr)', 'Min Project Size ($10k-$50k)', 'Rating & Reviews', 'Headcount', 'Domain & Emails'],
    badge: 'B2B Goldmine',
    icon: '🏢',
    suggestions: ['Digital Marketing Agency', 'Custom Software Development', 'UI/UX Design Studio', 'Cybersecurity MSP', 'SEO Agencies'],
  },
  g2: {
    label: 'G2 Software & SaaS',
    placeholder: 'e.g. CRM software, marketing automation, cybersecurity',
    buttonLabel: 'Run G2 Software Scrape',
    category: 'B2B & Tech',
    targetAudience: 'SaaS providers, software vendors, cloud product teams',
    description: 'Scrapes software vendor profiles, verified user satisfaction scores, and product categories.',
    scrapedFields: ['Software Product', 'Parent Company', 'G2 Star Rating', 'User Review Count', 'Software Category', 'Headquarters', 'Domain & Emails'],
    badge: 'SaaS Intelligence',
    icon: '💻',
    suggestions: ['CRM Software', 'Marketing Automation', 'Fintech Platform', 'Project Management Tools', 'AI Customer Support'],
  },
  crunchbase: {
    label: 'Crunchbase Capital',
    placeholder: 'e.g. Seed AI startups, fintech Series A, healthtech',
    buttonLabel: 'Run Crunchbase Capital Scrape',
    category: 'B2B & Tech',
    targetAudience: 'Venture-backed startups with fresh capital looking to hire & scale',
    description: 'Scrapes recently funded startups, funding rounds, total capital raised, and founder bios.',
    scrapedFields: ['Startup Name', 'Total Capital Raised', 'Latest Funding Round', 'Investors', 'Founders', 'Headcount', 'Domain & Emails'],
    badge: 'Funded Capital',
    icon: '🚀',
    suggestions: ['AI Agents', 'Fintech Series A', 'HealthTech Seed', 'B2B SaaS Seed', 'EdTech Series B'],
  },
  linkedin: {
    label: 'LinkedIn Executive X-Ray',
    placeholder: 'e.g. CEO, Founder, VP of Marketing, CTO, Head of Sales',
    buttonLabel: 'Run LinkedIn Executive Scrape',
    category: 'Decision Makers',
    targetAudience: 'C-Suite leaders, VPs, Directors, and Procurement Officers',
    description: 'Extracts senior decision-makers with corporate roles, company sizes, and verified business domains.',
    scrapedFields: ['Full Name', 'Executive Role / Title', 'Company Name', 'Headcount', 'LinkedIn Profile URL', 'Domain & Emails'],
    badge: 'Decision Makers',
    icon: '👔',
    suggestions: ['CEO', 'Founder', 'VP of Sales', 'Chief Technology Officer', 'Head of Growth', 'HR Director'],
  },
  apollo: {
    label: 'Apollo Verified B2B',
    placeholder: 'e.g. VP of Sales, Chief Revenue Officer, Marketing Director',
    buttonLabel: 'Run Apollo Verified Scrape',
    category: 'Decision Makers',
    targetAudience: 'High-precision B2B outreach with verified MX records',
    description: 'Direct phone dials, verified corporate emails, and validated LinkedIn profiles from Apollo.',
    scrapedFields: ['Executive Name', 'Job Title', 'Company Domain', 'Verified Work Email', 'Direct Mobile Phone', 'Company Revenue'],
    badge: 'Verified Dials',
    icon: '🎯',
    suggestions: ['VP of Marketing', 'Chief Revenue Officer', 'Managing Partner', 'Director of Engineering', 'Operations Manager'],
  },
  indeed: {
    label: 'Indeed Hiring Signals',
    placeholder: 'e.g. Web Developer, Sales Representative, SEO Specialist',
    buttonLabel: 'Run Indeed Hiring Scrape',
    category: 'High-Intent',
    targetAudience: 'Companies actively spending on job ads to fill specific technical gaps',
    description: 'Identifies companies with open job postings for specific roles. Proves active budget allocation.',
    scrapedFields: ['Hiring Company', 'Open Job Role', 'Salary Range', 'Job Posting Date', 'Office Location', 'Company Domain & Emails'],
    badge: 'Active Budgets',
    icon: '💼',
    suggestions: ['Senior React Developer', 'Cold Email Specialist', 'Account Executive', 'Social Media Manager', 'Full Stack Engineer'],
  },
  zillow: {
    label: 'Zillow Real Estate',
    placeholder: 'e.g. Luxury residential, commercial, luxury penthouses',
    buttonLabel: 'Run Real Estate Agent Scrape',
    category: 'High-Intent',
    targetAudience: 'Real estate brokers and agents with active high-value listings',
    description: 'Scrapes top-performing real estate agents, direct cell numbers, brokerage firms, and active listings.',
    scrapedFields: ['Listing Agent Name', 'Brokerage / Agency', 'Active Listing Price', 'Agent Direct Cell Phone', 'Agent Email', 'Listing Volume'],
    badge: 'High Commission',
    icon: '🏡',
    suggestions: ['Luxury Waterfront', 'Commercial Broker', 'Penthouse Specialist', 'Single-Family Estates', 'New Construction Agent'],
  },
};

const STEP_TITLES = [
  { step: 1, title: 'Engine', desc: 'Select platform source' },
  { step: 2, title: 'Target', desc: 'Define niche and market' },
  { step: 3, title: 'Filters', desc: 'Set quality constraints' },
  { step: 4, title: 'Execute', desc: 'Launch autonomous discovery' },
];

export default function ScraperHubPage() {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [sourceCategory, setSourceCategory] = useState<string>('all');
  const [dataSource, setDataSource] = useState<DataSourceType>('google');
  const [businessType, setBusinessType] = useState('Dentists');
  const [location, setLocation] = useState(DEFAULT_LOCATION.label);
  const [target, setTarget] = useState({ lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng, label: DEFAULT_LOCATION.label });
  const [radiusKm, setRadiusKm] = useState(15);
  const [maxResults, setMaxResults] = useState(25);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [backendStatus, setBackendStatus] = useState<{
    online: boolean;
    mode: string;
    proxiesCount?: number;
  }>({ online: false, mode: 'checking' });

  const containerRef = useRef<HTMLDivElement>(null);

  // GSAP entrance on mount
  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.scrape-stagger', {
        y: 16,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power2.out',
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/backend-health', { cache: 'no-store' });
      const data = (await res.json()) as any;
      setBackendStatus({
        online: Boolean(data.online),
        mode: data.mode || 'standalone_backend',
        proxiesCount: data.proxyPool?.totalProxies || 0,
      });
    } catch {
      setBackendStatus({ online: false, mode: 'standalone_backend' });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    const interval = window.setInterval(() => void checkHealth(), 10000);
    return () => window.clearInterval(interval);
  }, [checkHealth]);

  const activeSourceMeta = SOURCE_DETAILS[dataSource] || SOURCE_DETAILS.google;

  const handleSourceSelect = (newSource: DataSourceType) => {
    setDataSource(newSource);
    const meta = SOURCE_DETAILS[newSource];
    if (meta && meta.suggestions && meta.suggestions.length > 0) {
      setBusinessType(meta.suggestions[0]);
    }
  };

  const fetchJob = useCallback(async () => {
    try {
      try {
        const bLogRes = await fetch('/api/backend-logs', { cache: 'no-store' });
        if (bLogRes.ok) {
          const bData = (await bLogRes.json()) as { logs?: string[] };
          if (bData.logs && bData.logs.length > 0) {
            setLogs(bData.logs);
          }
        }
      } catch {
        // ignore log error
      }

      const response = await fetch('/api/scraper/jobs', { cache: 'no-store' });
      const data = (await response.json()) as { jobs?: Job[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to read scrape jobs.');
      const job = data.jobs?.[0] || null;
      if (job) {
        setActiveJob(job);
        const logResponse = await fetch(`/api/scraper/jobs?jobId=${encodeURIComponent(job.id)}`, { cache: 'no-store' });
        const logData = (await logResponse.json()) as { logs?: string[] };
        if (logData.logs && logData.logs.length > 0) {
          setLogs((current) => (current.length > logData.logs!.length ? current : logData.logs!));
        }
      }
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to read scrape jobs.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchJob(), 0);
    const interval = window.setInterval(
      () => void fetchJob(),
      activeJob?.status === 'running' ? 2000 : 10000
    );
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [activeJob?.status, fetchJob]);

  const isRunning = activeJob?.status === 'running';
  const progress = activeJob
    ? activeJob.status === 'completed'
      ? 100
      : Math.min(98, Math.round((activeJob.resultsCount / Math.max(maxResults, 1)) * 100))
    : 0;

  const jobStatus = useMemo(() => (activeJob ? statusCopy[activeJob.status] : 'Standby'), [activeJob]);

  const selectPresetLocation = (label: string) => {
    setLocation(label);
    const preset = findLocationPreset(label);
    if (preset) {
      setTarget({ lat: preset.lat, lng: preset.lng, label: preset.label });
    }
  };

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const startScrape = async (event: FormEvent) => {
    event.preventDefault();
    if (!businessType.trim() || !location.trim() || isRunning) return;
    setLoading(true);
    setError('');
    setNotice('');
    setLogs([`Connecting to discovery engine for ${activeSourceMeta.label}...`]);

    try {
      const response = await fetch('/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataSource,
          businessType: businessType.trim(),
          location: location.trim(),
          radius: radiusKm,
          maxResults,
          targetLat: target.lat,
          targetLng: target.lng,
          filters,
        }),
      });
      const data = (await response.json()) as {
        job?: Job;
        error?: string;
        fromDatabase?: boolean;
        count?: number;
      };

      if (!response.ok) throw new Error(data.error || 'Unable to process lead request.');

      if (data.fromDatabase) {
        setNotice(`Retrieved ${data.count} existing leads matching all filters directly from verified database cache.`);
        if (data.job) setActiveJob(data.job);
        setLogs([
          `[DATABASE-CACHE] Matched ${data.count} leads for "${businessType.trim()}" in "${location.trim()}".`,
          `[VERIFIED] Quality and contact requirements 100% satisfied.`,
          `[COMPLETE] Leads available immediately in Leads and Pipeline portals.`
        ]);
        return;
      }

      if (data.job) {
        setActiveJob(data.job);
        setNotice(`Hunter dispatched: Scraping live listings from ${activeSourceMeta.label}...`);
      }
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Unable to start discovery session.');
    } finally {
      setLoading(false);
    }
  };

  const cancelScrape = async () => {
    if (!activeJob) return;
    try {
      const response = await fetch('/api/scraper/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: activeJob.id }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to cancel scrape.');
      setNotice('Cancellation requested.');
      void fetchJob();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Unable to cancel scrape.');
    }
  };

  const filteredSources = (Object.keys(SOURCE_DETAILS) as DataSourceType[]).filter((key) => {
    if (sourceCategory === 'all') return true;
    return SOURCE_DETAILS[key].category === sourceCategory;
  });

  return (
    <div ref={containerRef} className="space-y-8 pb-24 font-sans text-white max-w-[1200px] mx-auto">
      {/* ── Page Header (Steep Minimalist Editorial) ── */}
      <section className="scrape-stagger flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-white/[0.08]">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-xs font-mono text-[#979799]">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span>Autonomous Multi-Source Discovery</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-normal tracking-tight text-white leading-tight">
            Scraper Studio.
          </h1>
          <p className="text-xs sm:text-sm text-[#979799] max-w-xl font-normal leading-relaxed">
            Extract high-intent accounts, decision makers, and verified emails across 10 live web sources.
          </p>
        </div>

        {/* Engine Status Indicators (Monochrome Pills) */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-xs font-mono text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span>{backendStatus.online ? 'Cluster Active' : 'Standalone Engine'}</span>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-xs font-mono text-[#d4d6db]">
            <span className="text-[#777b86]">Status:</span>
            <span className="font-semibold text-white">{jobStatus}</span>
          </div>
        </div>
      </section>

      {/* Notifications / Alerts */}
      {(notice || error) && (
        <div className="scrape-stagger p-4 rounded-[18px] bg-[#121316] border border-white/20 text-xs font-mono text-white flex items-center justify-between gap-4">
          <span>{error || notice}</span>
          <button
            type="button"
            onClick={() => {
              setError('');
              setNotice('');
            }}
            className="p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── 4-STEP GUIDED WIZARD CONTAINER (24px Radius Card) ── */}
      <div className="scrape-stagger p-6 sm:p-8 rounded-[24px] bg-[#121316] border border-white/10 shadow-sm space-y-8">
        {/* Step Navigation Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-white/[0.08] pb-6">
          {STEP_TITLES.map((s) => {
            const isCurrent = currentStep === s.step;
            const isDone = currentStep > s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => !isRunning && setCurrentStep(s.step as any)}
                disabled={isRunning}
                className={`p-3.5 rounded-[18px] text-left transition-all flex items-center gap-3 border cursor-pointer disabled:cursor-not-allowed ${
                  isCurrent
                    ? 'bg-white text-[#17191c] border-white shadow-sm font-semibold'
                    : isDone
                    ? 'bg-white/[0.06] text-white border-white/20'
                    : 'bg-white/[0.02] text-[#777b86] border-white/10 hover:border-white/20'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                    isCurrent
                      ? 'bg-[#17191c] text-white'
                      : isDone
                      ? 'bg-white text-[#17191c]'
                      : 'bg-white/10 text-[#777b86]'
                  }`}
                >
                  {isDone ? <Check size={12} strokeWidth={3} /> : s.step}
                </div>
                <div className="truncate font-mono">
                  <div className="text-xs truncate">{s.title}</div>
                  <div className={`text-[10px] truncate ${isCurrent ? 'text-[#17191c]/70' : 'text-[#777b86]'}`}>
                    {s.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ── STEP 1: SELECT SOURCE PLATFORM ── */}
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-serif font-normal text-white">
                    Step 1: Choose Discovery Engine
                  </h2>
                  <p className="text-xs text-[#979799] font-mono mt-0.5">
                    Select the data ecosystem you want to mine. Each crawler is tailored to a specific market entity.
                  </p>
                </div>

                {/* Category Filter Pills */}
                <div className="flex items-center gap-1.5 flex-wrap font-mono text-xs">
                  {[
                    { id: 'all', label: 'All Engines' },
                    { id: 'Local Search', label: 'Local Search' },
                    { id: 'B2B & Tech', label: 'B2B & Agencies' },
                    { id: 'Decision Makers', label: 'Decision Makers' },
                    { id: 'High-Intent', label: 'Hiring & Budgets' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSourceCategory(cat.id)}
                      className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                        sourceCategory === cat.id
                          ? 'bg-white text-[#17191c] font-semibold'
                          : 'bg-white/[0.04] text-[#979799] border border-white/10 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Engine Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSources.map((key) => {
                  const meta = SOURCE_DETAILS[key];
                  const isSelected = dataSource === key;
                  return (
                    <div
                      key={key}
                      onClick={() => handleSourceSelect(key)}
                      className={`p-5 rounded-[22px] border transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                        isSelected
                          ? 'bg-[#17191d] border-white shadow-lg text-white'
                          : 'bg-[#121316] border-white/10 hover:border-white/30 text-[#d4d6db]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{meta.icon}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                            isSelected ? 'bg-white text-[#17191c] font-bold' : 'bg-white/10 text-white'
                          }`}>
                            {meta.badge}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-white">{meta.label}</h3>
                        <p className="text-xs text-[#979799] leading-relaxed line-clamp-2">
                          {meta.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-white/[0.06] text-[11px] font-mono text-[#777b86]">
                        {meta.scrapedFields.slice(0, 3).join(' • ')}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Next Step Button */}
              <div className="flex justify-end pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="button-primary text-xs font-mono px-6 py-2.5 flex items-center gap-2"
                >
                  <span>Continue to Target Market</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── STEP 2: DEFINE NICHE & LOCATION ── */}
          {currentStep === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-xl font-serif font-normal text-white">
                  Step 2: Define Target Niche & Geography
                </h2>
                <p className="text-xs text-[#979799] font-mono mt-0.5">
                  Specify the search queries and geographic radius for {activeSourceMeta.label}.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {/* Niche Input */}
                <div className="space-y-3">
                  <label className="block text-xs font-mono uppercase text-[#979799] font-bold">
                    Target Query / Business Niche
                  </label>
                  <input
                    type="text"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    placeholder={activeSourceMeta.placeholder}
                    className="w-full px-4 py-3 rounded-[16px] bg-[#17191d] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-white"
                  />

                  {/* Suggestion Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 font-mono text-[11px]">
                    <span className="text-[#777b86]">Suggestions:</span>
                    {activeSourceMeta.suggestions.slice(0, 4).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setBusinessType(sug)}
                        className="px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-white/30 text-[#d4d6db] hover:text-white transition-colors cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Location Input */}
                <div className="space-y-3">
                  <label className="block text-xs font-mono uppercase text-[#979799] font-bold">
                    Target City / Region
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Austin, TX or London, UK"
                    className="w-full px-4 py-3 rounded-[16px] bg-[#17191d] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-white"
                  />

                  {/* Quick Preset City Pills */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 font-mono text-[11px]">
                    <span className="text-[#777b86]">Presets:</span>
                    {LOCATION_PRESETS.slice(0, 5).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => selectPresetLocation(preset.label)}
                        className="px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-white/30 text-[#d4d6db] hover:text-white transition-colors cursor-pointer"
                      >
                        {preset.label.split(',')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sliders (Radius and Max Leads) */}
              <div className="grid md:grid-cols-2 gap-6 p-5 rounded-[20px] bg-[#17191d] border border-white/10 font-mono text-xs">
                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-[#979799]">Geographic Search Radius</span>
                    <span className="text-white font-bold">{radiusKm} km</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={5}
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    className="w-full accent-white cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#777b86] mt-1">
                    <span>5 km (Local Core)</span>
                    <span>50 km</span>
                    <span>100 km (Metro)</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-[#979799]">Accounts to Extract</span>
                    <span className="text-white font-bold">{maxResults} leads</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={maxResults}
                    onChange={(e) => setMaxResults(Number(e.target.value))}
                    className="w-full accent-white cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#777b86] mt-1">
                    <span>10</span>
                    <span>50</span>
                    <span>100 leads</span>
                  </div>
                </div>
              </div>

              {/* Stepper Buttons */}
              <div className="flex justify-between pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2"
                >
                  <ChevronLeft size={14} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="button-primary text-xs font-mono px-6 py-2.5 flex items-center gap-2"
                >
                  <span>Continue to Quality Filters</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── STEP 3: QUALITY FILTERS ── */}
          {currentStep === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-xl font-serif font-normal text-white">
                  Step 3: Quality Constraints & Contact Requirements
                </h2>
                <p className="text-xs text-[#979799] font-mono mt-0.5">
                  Eliminate dead-ends before scraping. Filter for verified emails, direct dials, and reputation thresholds.
                </p>
              </div>

              {/* Filter Toggles Grid */}
              <div className="grid md:grid-cols-3 gap-4 font-mono text-xs">
                <div
                  onClick={() => updateFilter('hasEmail', !filters.hasEmail)}
                  className={`p-4 rounded-[18px] border transition-all cursor-pointer flex items-center justify-between ${
                    filters.hasEmail
                      ? 'bg-[#17191d] border-white text-white'
                      : 'bg-[#121316] border-white/10 text-[#979799] hover:border-white/30'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-white">Must Have Email</div>
                    <div className="text-[10px] text-[#777b86]">Require valid inbox</div>
                  </div>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    filters.hasEmail ? 'bg-white text-[#17191c] border-white' : 'border-white/20'
                  }`}>
                    {filters.hasEmail && <Check size={12} strokeWidth={3} />}
                  </div>
                </div>

                <div
                  onClick={() => updateFilter('hasPhone', !filters.hasPhone)}
                  className={`p-4 rounded-[18px] border transition-all cursor-pointer flex items-center justify-between ${
                    filters.hasPhone
                      ? 'bg-[#17191d] border-white text-white'
                      : 'bg-[#121316] border-white/10 text-[#979799] hover:border-white/30'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-white">Must Have Phone</div>
                    <div className="text-[10px] text-[#777b86]">Direct telephone dial</div>
                  </div>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    filters.hasPhone ? 'bg-white text-[#17191c] border-white' : 'border-white/20'
                  }`}>
                    {filters.hasPhone && <Check size={12} strokeWidth={3} />}
                  </div>
                </div>

                <div
                  onClick={() => updateFilter('hasWebsite', !filters.hasWebsite)}
                  className={`p-4 rounded-[18px] border transition-all cursor-pointer flex items-center justify-between ${
                    filters.hasWebsite
                      ? 'bg-[#17191d] border-white text-white'
                      : 'bg-[#121316] border-white/10 text-[#979799] hover:border-white/30'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-white">Must Have Website</div>
                    <div className="text-[10px] text-[#777b86]">Require active domain</div>
                  </div>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    filters.hasWebsite ? 'bg-white text-[#17191c] border-white' : 'border-white/20'
                  }`}>
                    {filters.hasWebsite && <Check size={12} strokeWidth={3} />}
                  </div>
                </div>
              </div>

              {/* Rating & Review Thresholds */}
              <div className="p-5 rounded-[20px] bg-[#17191d] border border-white/10 grid md:grid-cols-2 gap-6 font-mono text-xs">
                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-[#979799]">Minimum Star Rating</span>
                    <span className="text-white font-bold">{filters.minRating > 0 ? `${filters.minRating}★` : 'Any'}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={0.5}
                    value={filters.minRating}
                    onChange={(e) => updateFilter('minRating', Number(e.target.value))}
                    className="w-full accent-white cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#777b86] mt-1">
                    <span>Any Rating</span>
                    <span>3.0★</span>
                    <span>4.5★+</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-[#979799]">Minimum Reviews Count</span>
                    <span className="text-white font-bold">{filters.minReviews > 0 ? `${filters.minReviews}+` : 'Any'}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={10}
                    value={filters.minReviews}
                    onChange={(e) => updateFilter('minReviews', Number(e.target.value))}
                    className="w-full accent-white cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#777b86] mt-1">
                    <span>0</span>
                    <span>50</span>
                    <span>100+ Reviews</span>
                  </div>
                </div>
              </div>

              {/* Stepper Buttons */}
              <div className="flex justify-between pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2"
                >
                  <ChevronLeft size={14} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  className="button-primary text-xs font-mono px-6 py-2.5 flex items-center gap-2"
                >
                  <span>Review & Run Scraper</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── STEP 4: REVIEW & LAUNCH HUNTER ── */}
          {currentStep === 4 && (
            <motion.div
              key="step-4"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-xl font-serif font-normal text-white">
                  Step 4: Launch Discovery Session
                </h2>
                <p className="text-xs text-[#979799] font-mono mt-0.5">
                  Confirm target configuration and stream live engine logs.
                </p>
              </div>

              {/* Summary Card */}
              <div className="p-5 rounded-[20px] bg-[#17191d] border border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
                <div>
                  <span className="text-[10px] text-[#777b86] uppercase block">Platform Engine</span>
                  <span className="text-white font-semibold text-sm">{activeSourceMeta.label}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#777b86] uppercase block">Query</span>
                  <span className="text-white font-semibold text-sm">{businessType}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#777b86] uppercase block">Market Location</span>
                  <span className="text-white font-semibold text-sm">{location}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#777b86] uppercase block">Batch Quota</span>
                  <span className="text-white font-semibold text-sm">{maxResults} leads</span>
                </div>
              </div>

              {/* Live Terminal & Progress Section */}
              <div className="rounded-[20px] bg-[#0d0e10] border border-white/10 overflow-hidden font-mono text-xs">
                <div className="px-5 py-3 bg-[#121316] border-b border-white/[0.08] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Terminal size={14} className="text-white" />
                    <span className="font-semibold text-white">ghost.engine // live-telemetry</span>
                  </div>
                  <span className="text-[11px] text-[#777b86]">{jobStatus}</span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-white/10 h-1">
                  <div className="bg-white h-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>

                {/* Console Stream */}
                <div className="p-4 max-h-56 overflow-y-auto space-y-1.5 text-[11px] text-[#d4d6db]">
                  {logs.length > 0 ? (
                    logs.map((log, i) => (
                      <div key={i} className="leading-relaxed">
                        <span className="text-[#777b86] mr-2">[{new Date().toLocaleTimeString()}]</span>
                        <span>{log}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-[#777b86] py-6 text-center">
                      Engine on standby. Click &quot;Launch Scrape&quot; to begin extraction.
                    </div>
                  )}
                  {isRunning && (
                    <div className="flex items-center gap-2 text-white pt-2">
                      <Loader2 size={13} className="animate-spin" />
                      <span>Headless crawler querying {activeSourceMeta.label}...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Launch & Action Controls */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={isRunning}
                  className="button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                  <span>Back to Filters</span>
                </button>

                <div className="flex items-center gap-3">
                  {isRunning ? (
                    <button
                      type="button"
                      onClick={() => void cancelScrape()}
                      className="button-danger text-xs font-mono px-5 py-2.5"
                    >
                      Cancel Scrape
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => void startScrape(e)}
                      disabled={loading}
                      className="button-primary text-xs font-mono px-7 py-3 flex items-center gap-2"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Dispatching Hunter…</span>
                        </>
                      ) : (
                        <>
                          <Play size={13} className="fill-current" />
                          <span>Launch Autonomous Scrape</span>
                        </>
                      )}
                    </button>
                  )}

                  {activeJob?.status === 'completed' && (
                    <Link href="/dashboard/leads">
                      <button className="button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-1.5">
                        <span>View Verified Leads</span>
                        <ArrowRight size={13} />
                      </button>
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
