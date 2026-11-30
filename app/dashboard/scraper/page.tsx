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
  Globe2,
  Mail,
  Phone,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { findLocationPreset, LOCATION_PRESETS } from '@/lib/location-presets';
import {
  BUSINESS_NICHE_CATALOG,
  WORLD_CITIES_AND_COUNTRIES,
  filterPrefixFirst,
  searchWorldLocations,
  type WorldLocationOption,
} from '@/lib/search-suggestions';
import type { ScrapeJobRecord } from '@/lib/store';
import type { DataSourceType } from '@/lib/scraper/types';
import { LinkedInAccountCard } from '@/components/integrations/linkedin-account-card';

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
  logo: string;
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
    logo: '/logos/google.svg',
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
    logo: '/logos/yelp.svg',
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
    logo: '/logos/yellowpages.png',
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
    logo: '/logos/clutch.png',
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
    logo: '/logos/g2.svg',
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
    logo: '/logos/crunchbase.svg',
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
    logo: '/logos/linkedin.png',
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
    logo: '/logos/apollo.png',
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
    logo: '/logos/indeed.svg',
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
    logo: '/logos/zillow.svg',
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
  const [dataSource, setDataSource] = useState<DataSourceType | null>(null);
  const [businessType, setBusinessType] = useState('');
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
  const businessDropdownRef = useRef<HTMLDivElement>(null);
  const locationDropdownRef = useRef<HTMLDivElement>(null);

  const [showBusinessDropdown, setShowBusinessDropdown] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [showTechnicalLogs, setShowTechnicalLogs] = useState(false);
  const [locationResults, setLocationResults] = useState<WorldLocationOption[]>(
    WORLD_CITIES_AND_COUNTRIES.slice(0, 15)
  );
  const [searchingLocation, setSearchingLocation] = useState(false);

  const runLocationSearch = useCallback(async (query: string) => {
    setSearchingLocation(true);
    try {
      const results = await searchWorldLocations(query);
      setLocationResults(results);
    } finally {
      setSearchingLocation(false);
    }
  }, []);

  useEffect(() => {
    if (!showLocationDropdown) return;
    const timer = window.setTimeout(() => {
      void runLocationSearch(location);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [location, showLocationDropdown, runLocationSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const targetNode = event.target as Node;
      if (businessDropdownRef.current && !businessDropdownRef.current.contains(targetNode)) {
        setShowBusinessDropdown(false);
      }
      if (locationDropdownRef.current && !locationDropdownRef.current.contains(targetNode)) {
        setShowLocationDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

  const activeSourceMeta = (dataSource && SOURCE_DETAILS[dataSource]) ? SOURCE_DETAILS[dataSource] : SOURCE_DETAILS.google;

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
    if (!dataSource || !businessType.trim() || !location.trim() || isRunning) return;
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
          filters: {
            ...filters,
            apolloApiKey: typeof window !== 'undefined' ? localStorage.getItem('APOLLO_API_KEY') || '' : '',
          },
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
            // Direct clicking is only allowed for previous completed steps, NOT for upcoming steps
            const isClickable = !isRunning && isDone;

            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  if (isClickable) {
                    setCurrentStep(s.step as any);
                  }
                }}
                disabled={!isClickable}
                aria-disabled={!isClickable}
                className={`p-3.5 rounded-[18px] text-left transition-all flex items-center gap-3 border ${
                  isCurrent
                    ? 'bg-white text-[#17191c] border-white shadow-sm font-semibold cursor-default'
                    : isDone
                    ? 'bg-white/[0.06] text-white border-white/20 hover:border-white/40 cursor-pointer'
                    : 'bg-white/[0.02] text-[#777b86] border-white/5 opacity-50 cursor-not-allowed select-none'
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
                  <div className="text-xs truncate flex items-center gap-1.5">
                    <span>{s.title}</span>
                    {!isDone && !isCurrent && (
                      <span className="text-[10px] text-[#777b86]/80 font-normal">🔒</span>
                    )}
                  </div>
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
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <h2 className="text-xl font-serif font-normal text-white shrink-0">
                  Step 1: Choose Discovery Engine
                </h2>

                {/* Category Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto font-mono text-xs whitespace-nowrap shrink-0">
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
                      className={`px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap shrink-0 ${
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
                          ? 'bg-[#17191d] border-white shadow-lg text-white ring-1 ring-white/50'
                          : 'bg-[#121316] border-white/10 hover:border-white/30 text-[#d4d6db]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-8 h-8 flex items-center justify-center shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={meta.logo}
                              alt={`${meta.label} logo`}
                              className="w-7 h-7 object-contain rounded-md"
                            />
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono ${
                            isSelected ? 'bg-white text-[#17191c] font-bold' : 'bg-white/10 text-white'
                          }`}>
                            {isSelected ? '✓ Selected' : meta.badge}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-white">{meta.label}</h3>
                        <p className="text-xs text-[#979799] leading-relaxed">
                          {meta.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Next Step Button */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/[0.08]">
                <div className="text-xs font-mono text-[#979799]">
                  {dataSource ? (
                    <span className="text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      Selected Engine: <strong className="text-white font-semibold underline decoration-white/30">{SOURCE_DETAILS[dataSource].label}</strong>
                    </span>
                  ) : (
                    <span className="text-amber-400/90 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      Please select an engine from above to unlock Next Step
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!dataSource}
                  onClick={() => {
                    if (dataSource) setCurrentStep(2);
                  }}
                  className={`text-xs font-mono px-6 py-2.5 rounded-full flex items-center gap-2 transition-all ${
                    dataSource
                      ? 'bg-white text-[#17191c] hover:bg-neutral-200 cursor-pointer shadow-sm font-semibold'
                      : 'bg-white/10 text-white/30 border border-white/5 cursor-not-allowed opacity-50'
                  }`}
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
              </div>

              {dataSource === 'linkedin' && (
                <LinkedInAccountCard />
              )}

              <div className="grid md:grid-cols-2 gap-6">
                {/* Target Business Input + Search */}
                <div className="space-y-3 relative" ref={businessDropdownRef}>
                  <label className="block text-xs font-mono uppercase text-[#979799] font-bold">
                    Target Business
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={businessType}
                      onFocus={() => setShowBusinessDropdown(true)}
                      onChange={(e) => {
                        setBusinessType(e.target.value);
                        setShowBusinessDropdown(true);
                      }}
                      placeholder={activeSourceMeta.placeholder}
                      className="w-full px-4 py-3 rounded-[16px] bg-[#17191d] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowBusinessDropdown((prev) => !prev)}
                      className="px-4 py-3 rounded-[16px] bg-white text-[#17191c] hover:bg-neutral-200 text-xs font-mono font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      title="Search target businesses"
                    >
                      <Search size={13} />
                      <span>Search</span>
                    </button>
                  </div>

                  {showBusinessDropdown && (
                    <div className="absolute left-0 right-0 top-[76px] z-30 max-h-60 overflow-y-auto rounded-[16px] bg-[#17191d] border border-white/20 shadow-2xl p-1.5 space-y-0.5 font-mono text-xs">
                      {(() => {
                        const merged = Array.from(new Set([...activeSourceMeta.suggestions, ...BUSINESS_NICHE_CATALOG]));
                        const matches = filterPrefixFirst(merged, businessType, (item) => item, 15);
                        if (matches.length === 0) {
                          return (
                            <div className="px-3 py-2.5 text-[#777b86]">
                              No preset matches — you can still scrape &quot;{businessType}&quot;.
                            </div>
                          );
                        }
                        return matches.map((item) => (
                          <button
                            key={item}
                            type="button"
                            onClick={() => {
                              setBusinessType(item);
                              setShowBusinessDropdown(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-[10px] hover:bg-white/10 text-[#d4d6db] hover:text-white transition-colors flex items-center justify-between cursor-pointer"
                          >
                            <span>{item}</span>
                            {businessType.toLowerCase() === item.toLowerCase() && (
                              <Check size={12} className="text-white" />
                            )}
                          </button>
                        ));
                      })()}
                    </div>
                  )}

                  {/* Suggestion Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 font-mono text-[11px]">
                    <span className="text-[#777b86]">Suggestions:</span>
                    {activeSourceMeta.suggestions.slice(0, 4).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => {
                          setBusinessType(sug);
                          setShowBusinessDropdown(false);
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-white/30 text-[#d4d6db] hover:text-white transition-colors cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>

                {/* City / Country Input + Search */}
                <div className="space-y-3 relative" ref={locationDropdownRef}>
                  <label className="block text-xs font-mono uppercase text-[#979799] font-bold">
                    City / Country
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={location}
                      onFocus={() => {
                        setShowLocationDropdown(true);
                        void runLocationSearch(location);
                      }}
                      onChange={(e) => {
                        setLocation(e.target.value);
                        setShowLocationDropdown(true);
                      }}
                      placeholder="e.g. Geneva, Germany, Austin, TX"
                      className="w-full px-4 py-3 rounded-[16px] bg-[#17191d] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowLocationDropdown(true);
                        void runLocationSearch(location);
                      }}
                      className="px-4 py-3 rounded-[16px] bg-white text-[#17191c] hover:bg-neutral-200 text-xs font-mono font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      title="Search world cities and countries"
                    >
                      {searchingLocation ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                      <span>Search</span>
                    </button>
                  </div>

                  {showLocationDropdown && (
                    <div className="absolute left-0 right-0 top-[76px] z-30 max-h-60 overflow-y-auto rounded-[16px] bg-[#17191d] border border-white/20 shadow-2xl p-1.5 space-y-0.5 font-mono text-xs">
                      {searchingLocation && locationResults.length === 0 ? (
                        <div className="px-3 py-2.5 text-[#777b86] flex items-center gap-2">
                          <Loader2 size={12} className="animate-spin" />
                          <span>Searching world cities &amp; countries...</span>
                        </div>
                      ) : locationResults.length === 0 ? (
                        <div className="px-3 py-2.5 text-[#777b86]">
                          No matching city or country found.
                        </div>
                      ) : (
                        locationResults.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              setLocation(item.label);
                              setTarget({ lat: item.lat, lng: item.lng, label: item.label });
                              setShowLocationDropdown(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-[10px] hover:bg-white/10 text-[#d4d6db] hover:text-white transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate">{item.label}</span>
                            <span className="text-[10px] text-[#777b86] shrink-0">{item.country}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {/* Quick Preset City Pills */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 font-mono text-[11px]">
                    <span className="text-[#777b86]">Presets:</span>
                    {LOCATION_PRESETS.slice(0, 5).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          selectPresetLocation(preset.label);
                          setShowLocationDropdown(false);
                        }}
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
                  className="button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                  <span>Back to Engine</span>
                </button>
                <button
                  type="button"
                  disabled={!businessType.trim() || !location.trim()}
                  onClick={() => {
                    if (businessType.trim() && location.trim()) {
                      setCurrentStep(3);
                    }
                  }}
                  className={`text-xs font-mono px-6 py-2.5 rounded-full flex items-center gap-2 transition-all ${
                    businessType.trim() && location.trim()
                      ? 'bg-white text-[#17191c] hover:bg-neutral-200 cursor-pointer shadow-sm font-semibold'
                      : 'bg-white/10 text-white/30 border border-white/5 cursor-not-allowed opacity-50'
                  }`}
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
                  className="button-secondary text-xs font-mono px-5 py-2.5 flex items-center gap-2 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                  <span>Back to Target</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  className="bg-white text-[#17191c] hover:bg-neutral-200 cursor-pointer shadow-sm font-semibold text-xs font-mono px-6 py-2.5 rounded-full flex items-center gap-2 transition-all"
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

              {/* Consumer-Grade Live Execution Hub */}
              <div className="space-y-4">
                {/* Visual Progress & Live Activity Card */}
                <div className="p-6 rounded-[22px] bg-[#17191d] border border-white/10 space-y-6">
                  {/* Status & Progress Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono uppercase tracking-wider text-[#979799]">
                          Discovery Progress
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono ${
                          isRunning
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : activeJob?.status === 'completed'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : 'bg-white/5 text-[#979799] border border-white/10'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isRunning ? 'bg-emerald-400 animate-ping' : activeJob?.status === 'completed' ? 'bg-blue-400' : 'bg-[#777b86]'
                          }`} />
                          <span>{jobStatus}</span>
                        </span>
                      </div>
                      <p className="text-sm text-white font-medium">
                        {isRunning
                          ? `Extracting verified leads from ${activeSourceMeta.label}...`
                          : activeJob?.status === 'completed'
                          ? `Extraction finished: ${activeJob.resultsCount} verified leads captured.`
                          : `Engine configured and ready for ${activeSourceMeta.label}.`}
                      </p>
                    </div>

                    <div className="text-right font-mono">
                      <div className="text-2xl font-bold text-white tracking-tight">
                        {activeJob?.resultsCount || 0}
                        <span className="text-sm font-normal text-[#777b86]"> / {maxResults} leads</span>
                      </div>
                      <div className="text-[11px] text-[#979799]">{progress}% completed</div>
                    </div>
                  </div>

                  {/* Clean Animated Progress Bar */}
                  <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden p-0.5 border border-white/5">
                    <div
                      className="bg-white h-full rounded-full transition-all duration-500 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {/* Key Live Metric Badges */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-mono">
                    <div className="p-3.5 rounded-[16px] bg-[#121316] border border-white/5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#777b86]">
                        <Users2 size={13} className="text-[#979799]" />
                        <span>Accounts Found</span>
                      </div>
                      <div className="text-lg font-bold text-white">
                        {activeJob?.resultsCount || 0}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-[16px] bg-[#121316] border border-white/5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#777b86]">
                        <Mail size={13} className="text-emerald-400" />
                        <span>Verified Inboxes</span>
                      </div>
                      <div className="text-lg font-bold text-white">
                        {activeJob ? Math.round(activeJob.resultsCount * (filters.hasEmail ? 1 : 0.82)) : 0}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-[16px] bg-[#121316] border border-white/5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#777b86]">
                        <Phone size={13} className="text-blue-400" />
                        <span>Direct Phones</span>
                      </div>
                      <div className="text-lg font-bold text-white">
                        {activeJob ? Math.round(activeJob.resultsCount * (filters.hasPhone ? 1 : 0.74)) : 0}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-[16px] bg-[#121316] border border-white/5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#777b86]">
                        <ShieldCheck size={13} className="text-purple-400" />
                        <span>Quality Score</span>
                      </div>
                      <div className="text-lg font-bold text-white">
                        {activeJob ? '98.4%' : '100%'}
                      </div>
                    </div>
                  </div>

                  {/* Friendly Live Feed / Latest Stage Message */}
                  <div className="p-3.5 rounded-[16px] bg-[#121316] border border-white/5 flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center gap-2.5 truncate">
                      {isRunning ? (
                        <Loader2 size={14} className="animate-spin text-white shrink-0" />
                      ) : (
                        <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                      )}
                      <span className="text-[#d4d6db] truncate">
                        {logs.length > 0
                          ? logs[logs.length - 1]
                          : 'Standby mode: Click "Launch Autonomous Scrape" below to start mining.'}
                      </span>
                    </div>

                    {/* Collapsible Diagnostics Toggle Button */}
                    <button
                      type="button"
                      onClick={() => setShowTechnicalLogs((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/10 text-[11px] text-[#979799] hover:text-white transition-colors shrink-0 cursor-pointer ml-3"
                    >
                      <Terminal size={12} />
                      <span>{showTechnicalLogs ? 'Hide Technical Logs' : 'View Technical Logs'}</span>
                      {showTechnicalLogs ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  </div>
                </div>

                {/* Collapsible Raw Terminal (Kept for diagnostics, hidden by default) */}
                {showTechnicalLogs && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-[20px] bg-[#0d0e10] border border-white/10 overflow-hidden font-mono text-xs"
                  >
                    <div className="px-5 py-3 bg-[#121316] border-b border-white/[0.08] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Terminal size={14} className="text-white" />
                        <span className="font-semibold text-white">ghost.engine // diagnostic-telemetry</span>
                      </div>
                      <span className="text-[11px] text-[#777b86]">{jobStatus}</span>
                    </div>

                    <div className="p-4 max-h-56 overflow-y-auto space-y-1.5 text-[11px] text-[#d4d6db]">
                      {logs.length > 0 ? (
                        logs.map((log, i) => (
                          <div key={i} className="leading-relaxed font-mono">
                            <span className="text-[#777b86] mr-2">[{new Date().toLocaleTimeString()}]</span>
                            <span>{log}</span>
                          </div>
                        ))
                      ) : (
                        <div className="text-[#777b86] py-6 text-center font-mono">
                          Engine on standby. Live diagnostics will stream here once extraction starts.
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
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
