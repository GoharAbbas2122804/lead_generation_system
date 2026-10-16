'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  CircleAlert,
  Filter,
  Loader2,
  MapPinned,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  Terminal,
  Building2,
  Users2,
  Briefcase,
  Home,
  Database,
  BookOpen,
  Info,
  Sparkles,
  Target,
  X,
  Check,
  ArrowRight,
  ArrowLeft,
  Compass,
  Layers,
  ShieldAlert,
  Zap,
  Globe2,
} from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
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
  pitchAngle: string;
  badge: string;
  icon: string;
  suggestions: string[];
}

const SOURCE_DETAILS: Record<DataSourceType, SourceMeta> = {
  google: {
    label: 'Google Maps',
    placeholder: 'e.g. Dentists, boutique hotels, architects, law firms',
    buttonLabel: 'Run Google Maps Discovery',
    category: 'Local Search',
    targetAudience: 'Brick & mortar stores, medical clinics, contractors, hospitality',
    description: 'Scrapes Google Business profiles directly with verified coordinates, ratings, and domain email extraction.',
    scrapedFields: ['Business Name', 'Direct Phone', 'Full Street Address', 'Website URL', 'Star Rating', 'Review Count', 'Domain Emails'],
    pitchAngle: 'Local SEO ranking boost, Google Review acceleration, website redesign',
    badge: 'Local Dominance',
    icon: '📍',
    suggestions: ['Dentists', 'Cosmetic Surgeons', 'Boutique Hotels', 'HVAC Contractors', 'Roofing Specialists', 'Real Estate Lawyers'],
  },
  yelp: {
    label: 'Yelp Business Directory',
    placeholder: 'e.g. Italian restaurants, auto repair, spas, home cleaners',
    buttonLabel: 'Run Yelp Discovery',
    category: 'Local Search',
    targetAudience: 'Local consumer services, dining, nightlife, home repairs',
    description: 'Scrapes Yelp directory listings, pricing tiers, customer reviews, and web domains.',
    scrapedFields: ['Business Title', 'Phone Number', 'Address & Neighborhood', 'Price Tier ($$)', 'Rating & Reviews', 'Website', 'Emails'],
    pitchAngle: 'Reputation management, Google-to-Yelp sync, landing page speed optimization',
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
    pitchAngle: 'Replacing print-directory ad spend with automated modern funnels',
    badge: 'Contractor Trades',
    icon: '📒',
    suggestions: ['Commercial Electricians', 'Roofing Contractors', 'HVAC Repair', 'Waste Management', 'Industrial Cleaning'],
  },
  clutch: {
    label: 'Clutch.co Agencies & IT',
    placeholder: 'e.g. Web development agencies, digital marketing, IT MSPs',
    buttonLabel: 'Run Clutch B2B Scrape',
    category: 'B2B & Tech',
    targetAudience: 'Software houses, digital marketing agencies, IT & cloud MSPs',
    description: 'Goldmine for B2B services. Scrapes verified client reviews, hourly billing rates, and project size minimums.',
    scrapedFields: ['Agency Name', 'Hourly Rate ($100-$199/hr)', 'Min Project Size ($10k-$50k)', 'Rating & Reviews', 'Headcount', 'Domain & Emails'],
    pitchAngle: 'White-label development, client overflow fulfillment, specialized software subcontracting',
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
    pitchAngle: 'Enterprise software integrations, competitor displacement campaigns, outbound demo generation',
    badge: 'SaaS Intelligence',
    icon: '💻',
    suggestions: ['CRM Software', 'Marketing Automation', 'Fintech Platform', 'Project Management Tools', 'AI Customer Support'],
  },
  crunchbase: {
    label: 'AngelList & Crunchbase Startups',
    placeholder: 'e.g. Seed AI startups, fintech Series A, healthtech',
    buttonLabel: 'Run Crunchbase Capital Scrape',
    category: 'B2B & Tech',
    targetAudience: 'Venture-backed startups with fresh capital infusions looking to hire & spend',
    description: 'Scrapes recently funded startups, funding rounds, total capital raised, and founder bios.',
    scrapedFields: ['Startup Name', 'Total Capital Raised', 'Latest Funding Round', 'Investors', 'Founders', 'Headcount', 'Domain & Emails'],
    pitchAngle: 'Accelerating go-to-market speed with pre-vetted outbound infrastructure',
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
    pitchAngle: 'High-ticket executive consulting, fractional leadership, high-value B2B enterprise deals',
    badge: 'Decision Makers',
    icon: '👔',
    suggestions: ['CEO', 'Founder', 'VP of Sales', 'Chief Technology Officer', 'Head of Growth', 'HR Director'],
  },
  apollo: {
    label: 'Apollo Verified B2B Database',
    placeholder: 'e.g. VP of Sales, Chief Revenue Officer, Marketing Director',
    buttonLabel: 'Run Apollo Verified Scrape',
    category: 'Decision Makers',
    targetAudience: 'High-precision B2B outreach with verified MX records',
    description: 'Direct phone dials, verified corporate emails, and validated LinkedIn profiles from Apollo.',
    scrapedFields: ['Executive Name', 'Job Title', 'Company Domain', 'Verified Work Email', 'Direct Mobile Phone', 'Company Revenue'],
    pitchAngle: 'Direct multi-touch cold email and cold call sequences',
    badge: 'Verified Dials',
    icon: '🎯',
    suggestions: ['VP of Marketing', 'Chief Revenue Officer', 'Managing Partner', 'Director of Engineering', 'Operations Manager'],
  },
  indeed: {
    label: 'Indeed & Glassdoor Hiring Intent',
    placeholder: 'e.g. Web Developer, Sales Representative, SEO Specialist',
    buttonLabel: 'Run Indeed Hiring Scrape',
    category: 'High-Intent',
    targetAudience: 'Companies actively spending thousands on job ads to fill specific gaps',
    description: 'Identifies companies with open job postings for specific roles. Proves active budget allocation.',
    scrapedFields: ['Hiring Company', 'Open Job Role', 'Salary Range', 'Job Posting Date', 'Office Location', 'Company Domain & Emails'],
    pitchAngle: 'Done-for-you agency fulfillment to solve their exact job posting need without hiring headcount',
    badge: 'Active Budgets',
    icon: '💼',
    suggestions: ['Senior React Developer', 'Cold Email Specialist', 'Account Executive', 'Social Media Manager', 'Full Stack Engineer'],
  },
  zillow: {
    label: 'Zillow & Realtor Real Estate',
    placeholder: 'e.g. Luxury residential, commercial, luxury penthouses',
    buttonLabel: 'Run Real Estate Agent Scrape',
    category: 'High-Intent',
    targetAudience: 'Real estate brokers and agents with active multi-million dollar listings',
    description: 'Scrapes top-performing real estate agents, direct cell numbers, brokerage firms, and active listings.',
    scrapedFields: ['Listing Agent Name', 'Brokerage / Agency', 'Active Listing Price', 'Agent Direct Cell Phone', 'Agent Email', 'Listing Volume'],
    pitchAngle: 'Drone video tours, virtual staging, paid Meta listing ads, agent personal branding sites',
    badge: 'High Commission',
    icon: '🏡',
    suggestions: ['Luxury Waterfront', 'Commercial Broker', 'Penthouse Specialist', 'Single-Family Estates', 'New Construction Agent'],
  },
};

const STEP_TITLES = [
  { step: 1, title: 'Choose Source', desc: 'Select platform engine' },
  { step: 2, title: 'Target & Location', desc: 'Define niche and market' },
  { step: 3, title: 'Quality Filters', desc: 'Apply data constraints' },
  { step: 4, title: 'Review & Launch', desc: 'Execute autonomous hunter' },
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
    obscuraOnline?: boolean;
    proxiesCount?: number;
  }>({ online: false, mode: 'checking' });

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/backend-health', { cache: 'no-store' });
      const data = (await res.json()) as any;
      setBackendStatus({
        online: Boolean(data.online),
        mode: data.mode || 'standalone_backend',
        obscuraOnline: Boolean(data.obscura?.online),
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
        // Ignore backend log poll error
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

  const activeFilterCount = [
    filters.nameQuery,
    filters.locationQuery,
    filters.summaryQuery,
    filters.minRating > 0,
    filters.minReviews > 0,
    filters.hasPhone,
    filters.hasEmail,
    filters.hasWebsite,
    filters.hourlyRate,
    filters.minProjectSize,
    filters.jobTitle,
    filters.fundingStage,
    filters.hiringRole,
    filters.propertyType,
  ].filter(Boolean).length;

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
        setNotice(`⚡ Instant Database Hit: Retrieved ${data.count} existing leads matching all filters directly from cache!`);
        if (data.job) setActiveJob(data.job);
        setLogs([
          `[DATABASE-CACHE] Matched ${data.count} leads in database for "${businessType.trim()}" in "${location.trim()}".`,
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

  // Filter sources by category
  const filteredSources = (Object.keys(SOURCE_DETAILS) as DataSourceType[]).filter((key) => {
    if (sourceCategory === 'all') return true;
    return SOURCE_DETAILS[key].category === sourceCategory;
  });

  return (
    <div className="page-stack scraper-page" style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '60px' }}>
      
      {/* ── Top Header & Backend Status ── */}
      <section className="page-heading">
        <div>
          <p className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap size={13} className="text-[#a78bfa]" />
            Multi-Source Lead Hunter & Stealth Scraper
          </p>
          <h1 style={{ fontSize: '28px', fontWeight: 600, color: '#f3e8f4', margin: '4px 0 6px' }}>
            Lead Discovery Studio
          </h1>
          <p style={{ color: '#9593a6', fontSize: '13px', margin: 0 }}>
            Extract high-intent leads, direct executive dials, verified emails, and commercial targets in a guided 4-step workflow.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 500,
              padding: '5px 12px',
              borderRadius: '999px',
              background: backendStatus.online ? 'rgba(52, 211, 153, 0.12)' : 'rgba(239, 68, 68, 0.12)',
              border: `1px solid ${backendStatus.online ? 'rgba(52, 211, 153, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
              color: backendStatus.online ? '#34d399' : '#ef4444',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: 'currentColor',
                boxShadow: '0 0 6px currentColor',
              }}
            />
            {backendStatus.online ? 'Stealth Engine: Active (Port 4000)' : 'Backend: Standalone Engine'}
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              padding: '5px 12px',
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#d8ecf8',
            }}
          >
            <span className="status-dot" style={{ background: isRunning ? '#a78bfa' : '#66e0b1' }} />
            {jobStatus}
          </div>
        </div>
      </section>

      {/* ── Status & Notification Banners ── */}
      {(notice || error) && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            fontSize: '13px',
            background: error ? 'rgba(239, 68, 68, 0.12)' : 'rgba(102, 58, 243, 0.14)',
            border: `1px solid ${error ? 'rgba(239, 68, 68, 0.3)' : 'rgba(102, 58, 243, 0.35)'}`,
            color: error ? '#fca5a5' : '#d8ecf8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span>{error || notice}</span>
          <button
            type="button"
            onClick={() => { setError(''); setNotice(''); }}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          STEP-BY-STEP WORKFLOW WIZARD
          ───────────────────────────────────────────────────────────── */}
      <div className="surface-card" style={{ padding: '24px', borderRadius: '16px', background: '#0c0d14', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
        
        {/* Step Progress Indicator Bar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '28px', paddingBottom: '20px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
          {STEP_TITLES.map((s) => {
            const isCurrent = currentStep === s.step;
            const isDone = currentStep > s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => !isRunning && setCurrentStep(s.step as any)}
                disabled={isRunning}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: isCurrent ? 'rgba(102, 58, 243, 0.18)' : isDone ? 'rgba(52, 211, 153, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                  border: isCurrent ? '1px solid rgba(167, 139, 250, 0.5)' : isDone ? '1px solid rgba(52, 211, 153, 0.3)' : '1px solid rgba(255, 255, 255, 0.06)',
                  textAlign: 'left',
                  cursor: isRunning ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 700,
                    flexShrink: 0,
                    background: isCurrent ? '#663af3' : isDone ? '#10b981' : 'rgba(255, 255, 255, 0.08)',
                    color: '#ffffff',
                  }}
                >
                  {isDone ? <Check size={14} strokeWidth={2.5} /> : s.step}
                </div>
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: isCurrent ? '#f3e8f4' : isDone ? '#34d399' : '#9593a6', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {s.title}
                  </div>
                  <div style={{ fontSize: '10px', color: '#777f96', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {s.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ── STEP 1: CHOOSE INTELLIGENCE SOURCE ── */}
        {currentStep === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#f3e8f4', margin: '0 0 4px' }}>
                  Step 1: Select Intelligence Data Source
                </h2>
                <p style={{ fontSize: '12px', color: '#9593a6', margin: 0 }}>
                  Select the platform engine you want to scrape. Each engine specializes in a distinct market entity.
                </p>
              </div>

              {/* Category Pills */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All Engines' },
                  { id: 'Local Search', label: '📍 Local Dominance' },
                  { id: 'B2B & Tech', label: '🏢 B2B & Agencies' },
                  { id: 'Decision Makers', label: '🎯 Decision Makers' },
                  { id: 'High-Intent', label: '🔥 High-Intent Signals' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSourceCategory(cat.id)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: 500,
                      cursor: 'pointer',
                      background: sourceCategory === cat.id ? 'rgba(102, 58, 243, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                      border: sourceCategory === cat.id ? '1px solid rgba(167, 139, 250, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
                      color: sourceCategory === cat.id ? '#ffffff' : '#9593a6',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* High-Contrast Dark Source Cards Grid (Fixes white background illegibility) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
              {filteredSources.map((key) => {
                const meta = SOURCE_DETAILS[key];
                const isSelected = dataSource === key;
                return (
                  <div
                    key={key}
                    onClick={() => handleSourceSelect(key)}
                    style={{
                      padding: '16px',
                      borderRadius: '12px',
                      background: isSelected ? 'rgba(102, 58, 243, 0.16)' : '#10121c',
                      border: isSelected ? '1.5px solid #a78bfa' : '1px solid rgba(255, 255, 255, 0.08)',
                      boxShadow: isSelected ? '0 0 16px rgba(102, 58, 243, 0.25)' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '18px' }}>{meta.icon}</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: isSelected ? '#ffffff' : '#e6eaf2' }}>
                          {meta.label}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: isSelected ? '#663af3' : 'rgba(255, 255, 255, 0.06)',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {meta.badge}
                      </span>
                    </div>

                    <p style={{ fontSize: '11px', color: '#9593a6', margin: 0, lineHeight: 1.45 }}>
                      {meta.description}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {meta.scrapedFields.slice(0, 4).map((f) => (
                        <span
                          key={f}
                          style={{
                            fontSize: '9px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid rgba(255, 255, 255, 0.06)',
                            color: '#c7d3ea',
                          }}
                        >
                          {f}
                        </span>
                      ))}
                    </div>

                    <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '10px', color: '#66e0b1', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Check size={11} /> Ready
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: isSelected ? '#a78bfa' : '#777f96' }}>
                        {isSelected ? 'Selected' : 'Click to Select'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Step 1 Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <PearlButton
                type="button"
                variant="primary"
                size="md"
                onClick={() => setCurrentStep(2)}
                icon={<ArrowRight size={14} />}
                label="Continue to Target & Location"
              />
            </div>
          </div>
        )}

        {/* ── STEP 2: TARGET & GEOGRAPHIC MARKET ── */}
        {currentStep === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#f3e8f4', margin: '0 0 4px' }}>
                Step 2: Define Search Target & Market
              </h2>
              <p style={{ fontSize: '12px', color: '#9593a6', margin: 0 }}>
                Specifying clear entity keywords and precise city coordinates ensures higher discovery accuracy.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
              
              {/* Left Column: Target Query & Quick Suggestions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="field-label" htmlFor="searchQueryInput">
                    Target Niche / Entity / Role
                  </label>
                  <div className="input-with-icon">
                    <Search size={14} />
                    <input
                      id="searchQueryInput"
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      placeholder={activeSourceMeta.placeholder}
                      style={{ height: '42px', fontSize: '13px' }}
                    />
                  </div>
                </div>

                {/* Query Quick Suggestions tailored to the selected engine */}
                <div>
                  <span style={{ fontSize: '11px', color: '#9593a6', marginBottom: '6px', display: 'block' }}>
                    Popular Suggestions for {activeSourceMeta.label}:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {activeSourceMeta.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setBusinessType(sug)}
                        style={{
                          padding: '4px 9px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          cursor: 'pointer',
                          background: businessType.toLowerCase() === sug.toLowerCase() ? 'rgba(102, 58, 243, 0.3)' : 'rgba(255, 255, 255, 0.04)',
                          border: businessType.toLowerCase() === sug.toLowerCase() ? '1px solid #a78bfa' : '1px solid rgba(255, 255, 255, 0.08)',
                          color: businessType.toLowerCase() === sug.toLowerCase() ? '#ffffff' : '#c7d3ea',
                          transition: 'all 0.12s ease',
                        }}
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Result Volume Cap */}
                <div style={{ paddingTop: '8px' }}>
                  <label className="field-label" htmlFor="maxResultsSelect">
                    Extraction Cap (Records to Capture)
                  </label>
                  <select
                    id="maxResultsSelect"
                    value={maxResults}
                    onChange={(e) => setMaxResults(Number(e.target.value))}
                    style={{ height: '42px', fontSize: '13px', background: '#10121c', border: '1px solid rgba(255,255,255,0.1)' }}
                  >
                    <option value={10}>10 Records (Fastest Preview · ~15s)</option>
                    <option value={25}>25 Records (Standard Campaign · ~30s)</option>
                    <option value={50}>50 Records (Deep Regional Sweep · ~60s)</option>
                  </select>
                </div>
              </div>

              {/* Right Column: Lightweight Tactical Market Radar & Location Presets */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="field-label" htmlFor="marketInput">
                    Target City / Metropolitan Market
                  </label>
                  <div className="input-with-icon">
                    <MapPinned size={14} />
                    <input
                      id="marketInput"
                      value={location}
                      onChange={(e) => selectPresetLocation(e.target.value)}
                      placeholder="e.g. New York, NY or London, UK"
                      style={{ height: '42px', fontSize: '13px' }}
                    />
                  </div>
                </div>

                {/* Popular City Preset Chips */}
                <div>
                  <span style={{ fontSize: '11px', color: '#9593a6', marginBottom: '6px', display: 'block' }}>
                    Quick Market Presets:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {LOCATION_PRESETS.slice(0, 8).map((preset) => {
                      const cityName = preset.label.split(',')[0];
                      const isSelected = location.toLowerCase().includes(cityName.toLowerCase());
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => selectPresetLocation(preset.label)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            cursor: 'pointer',
                            background: isSelected ? 'rgba(52, 211, 153, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                            border: isSelected ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)',
                            color: isSelected ? '#ffffff' : '#c7d3ea',
                            transition: 'all 0.12s ease',
                          }}
                        >
                          {cityName} ({preset.country})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Search Radius Slider */}
                <div style={{ marginTop: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <label className="field-label" htmlFor="radiusRange" style={{ margin: 0 }}>
                      Search Radius Boundary
                    </label>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#a78bfa', fontFamily: 'monospace' }}>
                      {radiusKm} km radius
                    </span>
                  </div>
                  <input
                    id="radiusRange"
                    type="range"
                    min="1"
                    max="100"
                    step="1"
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#663af3' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#777f96', marginTop: '2px' }}>
                    <span>1 km (Hyperlocal)</span>
                    <span>25 km (Metro area)</span>
                    <span>100 km (Regional)</span>
                  </div>
                </div>

                {/* Lightweight Tactical Radar HUD (Replaces heavy 15MB 3D globe) */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '8px',
                    background: 'rgba(5, 7, 15, 0.65)',
                    border: '1px solid rgba(186, 215, 247, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Compass size={16} style={{ color: '#66e0b1' }} />
                    <div>
                      <span style={{ fontSize: '11px', color: '#d8ecf8', fontWeight: 600, display: 'block' }}>
                        {location}
                      </span>
                      <span style={{ fontSize: '10px', color: '#777f96', fontFamily: 'monospace' }}>
                        Lat: {target.lat.toFixed(3)}° · Lng: {target.lng.toFixed(3)}°
                      </span>
                    </div>
                  </div>
                  <span style={{ fontSize: '10px', color: '#66e0b1', background: 'rgba(52, 211, 153, 0.15)', padding: '2px 8px', borderRadius: '999px', border: '1px solid rgba(52, 211, 153, 0.25)' }}>
                    Radar Lock
                  </span>
                </div>
              </div>
            </div>

            {/* Step 2 Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <PearlButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setCurrentStep(1)}
                icon={<ArrowLeft size={14} />}
                label="Back to Source"
              />
              <PearlButton
                type="button"
                variant="primary"
                size="md"
                disabled={!businessType.trim() || !location.trim()}
                onClick={() => setCurrentStep(3)}
                icon={<ArrowRight size={14} />}
                label="Continue to Quality Filters"
              />
            </div>
          </div>
        )}

        {/* ── STEP 3: QUALITY & QUALIFICATION FILTERS ── */}
        {currentStep === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#f3e8f4', margin: '0 0 4px' }}>
                Step 3: Quality Constraints & Field Verification
              </h2>
              <p style={{ fontSize: '12px', color: '#9593a6', margin: 0 }}>
                Filter out unqualified leads before scraping so only actionable prospects enter your CRM.
              </p>
            </div>

            {/* Engine Specific Constraints */}
            <div style={{ padding: '16px', borderRadius: '12px', background: '#10121c', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#d8ecf8', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Target size={14} className="text-[#a78bfa]" />
                {activeSourceMeta.label} Specialized Filters
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                {dataSource === 'clutch' && (
                  <>
                    <div>
                      <label className="field-label" htmlFor="hourlyRateF">Hourly Rate Minimum</label>
                      <select
                        id="hourlyRateF"
                        value={filters.hourlyRate}
                        onChange={(e) => updateFilter('hourlyRate', e.target.value)}
                        style={{ height: '38px', fontSize: '12px', background: '#0a0c14' }}
                      >
                        <option value="">Any hourly rate</option>
                        <option value="$50 - $99 / hr">$50 - $99 / hr</option>
                        <option value="$100 - $149 / hr">$100 - $149 / hr</option>
                        <option value="$150 - $199 / hr">$150 - $199 / hr</option>
                        <option value="$200 - $300 / hr">$200+ / hr</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="minProjSize">Minimum Project Size</label>
                      <select
                        id="minProjSize"
                        value={filters.minProjectSize}
                        onChange={(e) => updateFilter('minProjectSize', e.target.value)}
                        style={{ height: '38px', fontSize: '12px', background: '#0a0c14' }}
                      >
                        <option value="">Any project size</option>
                        <option value="$5,000+">$5,000+</option>
                        <option value="$10,000+">$10,000+</option>
                        <option value="$25,000+">$25,000+</option>
                      </select>
                    </div>
                  </>
                )}

                {dataSource === 'crunchbase' && (
                  <div>
                    <label className="field-label" htmlFor="fundingStg">Funding Round / Stage</label>
                    <select
                      id="fundingStg"
                      value={filters.fundingStage}
                      onChange={(e) => updateFilter('fundingStage', e.target.value)}
                      style={{ height: '38px', fontSize: '12px', background: '#0a0c14' }}
                    >
                      <option value="">Any funding stage</option>
                      <option value="Seed">Pre-Seed / Seed ($1M - $5M)</option>
                      <option value="Series A">Series A ($5M - $20M)</option>
                      <option value="Series B">Series B ($20M - $50M)</option>
                    </select>
                  </div>
                )}

                {(dataSource === 'linkedin' || dataSource === 'apollo') && (
                  <div>
                    <label className="field-label" htmlFor="execTitle">Exact Decision Maker Title</label>
                    <input
                      id="execTitle"
                      value={filters.jobTitle}
                      onChange={(e) => updateFilter('jobTitle', e.target.value)}
                      placeholder="e.g. CEO, Founder, VP Sales"
                      style={{ height: '38px', fontSize: '12px' }}
                    />
                  </div>
                )}

                {dataSource === 'indeed' && (
                  <div>
                    <label className="field-label" htmlFor="hireRoleF">Role Being Hired For</label>
                    <input
                      id="hireRoleF"
                      value={filters.hiringRole}
                      onChange={(e) => updateFilter('hiringRole', e.target.value)}
                      placeholder="e.g. Web Developer, Sales Exec"
                      style={{ height: '38px', fontSize: '12px' }}
                    />
                  </div>
                )}

                {dataSource === 'zillow' && (
                  <div>
                    <label className="field-label" htmlFor="propType">Property Category</label>
                    <select
                      id="propType"
                      value={filters.propertyType}
                      onChange={(e) => updateFilter('propertyType', e.target.value)}
                      style={{ height: '38px', fontSize: '12px', background: '#0a0c14' }}
                    >
                      <option value="">All residential & commercial</option>
                      <option value="Luxury Waterfront">Luxury Waterfront & Penthouses</option>
                      <option value="Single-Family Homes">Single-Family Estates</option>
                    </select>
                  </div>
                )}

                {/* Minimum Star Rating */}
                <div>
                  <label className="field-label" htmlFor="minRatingSelect">Minimum Customer Rating</label>
                  <select
                    id="minRatingSelect"
                    value={filters.minRating}
                    onChange={(e) => updateFilter('minRating', Number(e.target.value))}
                    style={{ height: '38px', fontSize: '12px', background: '#0a0c14' }}
                  >
                    <option value={0}>Any rating threshold</option>
                    <option value={4}>4.0+ Stars</option>
                    <option value={4.5}>4.5+ Stars (High Quality)</option>
                    <option value={4.8}>4.8+ Stars (Elite)</option>
                  </select>
                </div>

                {/* Minimum Review Count */}
                <div>
                  <label className="field-label" htmlFor="minReviewsSelect">Minimum Review Count</label>
                  <select
                    id="minReviewsSelect"
                    value={filters.minReviews}
                    onChange={(e) => updateFilter('minReviews', Number(e.target.value))}
                    style={{ height: '38px', fontSize: '12px', background: '#0a0c14' }}
                  >
                    <option value={0}>Any review count</option>
                    <option value={10}>At least 10 reviews</option>
                    <option value={25}>At least 25 reviews</option>
                    <option value={50}>At least 50 reviews</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Mandatory Contact Channels Checkboxes */}
            <div style={{ padding: '16px', borderRadius: '12px', background: '#10121c', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#d8ecf8', marginBottom: '10px' }}>
                Required Contact Channels
              </h3>
              <p style={{ fontSize: '11px', color: '#9593a6', margin: '0 0 12px' }}>
                Only leads possessing these active contact channels will be recorded.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderRadius: '8px', background: filters.hasEmail ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255, 255, 255, 0.03)', border: filters.hasEmail ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)', cursor: 'pointer', color: '#f3e8f4', fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={filters.hasEmail}
                    onChange={(e) => updateFilter('hasEmail', e.target.checked)}
                    style={{ accentColor: '#10b981' }}
                  />
                  <span>Verified Domain Email</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderRadius: '8px', background: filters.hasPhone ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255, 255, 255, 0.03)', border: filters.hasPhone ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)', cursor: 'pointer', color: '#f3e8f4', fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={filters.hasPhone}
                    onChange={(e) => updateFilter('hasPhone', e.target.checked)}
                    style={{ accentColor: '#10b981' }}
                  />
                  <span>Direct Phone Dial</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderRadius: '8px', background: filters.hasWebsite ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255, 255, 255, 0.03)', border: filters.hasWebsite ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)', cursor: 'pointer', color: '#f3e8f4', fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={filters.hasWebsite}
                    onChange={(e) => updateFilter('hasWebsite', e.target.checked)}
                    style={{ accentColor: '#10b981' }}
                  />
                  <span>Active Website URL</span>
                </label>
              </div>
            </div>

            {/* Step 3 Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <PearlButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setCurrentStep(2)}
                icon={<ArrowLeft size={14} />}
                label="Back to Location"
              />
              <PearlButton
                type="button"
                variant="primary"
                size="md"
                onClick={() => setCurrentStep(4)}
                icon={<ArrowRight size={14} />}
                label="Review & Launch Discovery"
              />
            </div>
          </div>
        )}

        {/* ── STEP 4: REVIEW BRIEF & LAUNCH ── */}
        {currentStep === 4 && (
          <form onSubmit={startScrape} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#f3e8f4', margin: '0 0 4px' }}>
                Step 4: Review Brief & Launch Hunter
              </h2>
              <p style={{ fontSize: '12px', color: '#9593a6', margin: 0 }}>
                Confirm your search brief. The stealth browser engine will execute across live endpoints.
              </p>
            </div>

            {/* Discovery Brief Summary Receipt */}
            <div
              style={{
                padding: '20px',
                borderRadius: '12px',
                background: 'linear-gradient(145deg, rgba(102, 58, 243, 0.08), rgba(5, 7, 18, 0.8))',
                border: '1px solid rgba(167, 139, 250, 0.3)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '16px',
              }}
            >
              <div>
                <span style={{ fontSize: '10px', color: '#9593a6', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: '4px' }}>
                  Target Engine
                </span>
                <span style={{ fontSize: '14px', fontWeight: 600, color: '#f3e8f4', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>{activeSourceMeta.icon}</span>
                  {activeSourceMeta.label}
                </span>
              </div>

              <div>
                <span style={{ fontSize: '10px', color: '#9593a6', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: '4px' }}>
                  Search Niche / Keyword
                </span>
                <span style={{ fontSize: '14px', fontWeight: 600, color: '#a78bfa' }}>
                  "{businessType}"
                </span>
              </div>

              <div>
                <span style={{ fontSize: '10px', color: '#9593a6', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: '4px' }}>
                  Market Location
                </span>
                <span style={{ fontSize: '14px', fontWeight: 600, color: '#f3e8f4' }}>
                  {location} ({radiusKm} km radius)
                </span>
              </div>

              <div>
                <span style={{ fontSize: '10px', color: '#9593a6', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: '4px' }}>
                  Volume Cap & Active Filters
                </span>
                <span style={{ fontSize: '14px', fontWeight: 600, color: '#66e0b1' }}>
                  {maxResults} records · {activeFilterCount} constraints
                </span>
              </div>
            </div>

            {/* Pitch Strategy Advice Box */}
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'rgba(52, 211, 153, 0.08)',
                border: '1px solid rgba(52, 211, 153, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '12px',
                color: '#d8ecf8',
              }}
            >
              <Sparkles size={16} className="text-[#34d399]" style={{ flexShrink: 0 }} />
              <span>
                <b>Recommended Pitch Angle for {activeSourceMeta.label}:</b> {activeSourceMeta.pitchAngle}
              </span>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <PearlButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setCurrentStep(3)}
                icon={<ArrowLeft size={14} />}
                label="Back to Filters"
              />

              {isRunning ? (
                <PearlButton
                  type="button"
                  variant="danger"
                  size="md"
                  onClick={() => void cancelScrape()}
                  icon={<Square size={14} fill="currentColor" />}
                  label="Stop Active Scrape"
                />
              ) : (
                <PearlButton
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={loading || !businessType.trim() || !location.trim()}
                  icon={loading ? <Loader2 className="spin" size={15} /> : <Play size={15} fill="currentColor" />}
                  label={loading ? 'Initializing Stealth Scraper…' : '🚀 Launch Autonomous Lead Hunter'}
                />
              )}
            </div>
          </form>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          ACTIVE JOB TELEMETRY & LIVE TERMINAL STREAM
          ───────────────────────────────────────────────────────────── */}
      <section className="scraper-console" style={{ marginTop: '24px' }}>
        <div className="surface-card job-card" style={{ padding: '20px', borderRadius: '14px', background: '#0c0d14', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 2px' }}>Execution Engine Status</p>
              <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#f3e8f4', margin: 0 }}>
                {activeJob ? activeJob.query : 'Ready for Next Hunt'}
              </h2>
              <span style={{ fontSize: '11px', color: '#9593a6', marginTop: '4px', display: 'block' }}>
                {activeJob ? `Targeted ${activeJob.location} · ${new Date(activeJob.createdAt).toLocaleTimeString()}` : 'Select a source and launch above.'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '24px', fontWeight: 700, color: '#f3e8f4', fontFamily: 'monospace', display: 'block', lineHeight: 1 }}>
                  {activeJob?.resultsCount || 0}
                </span>
                <small style={{ fontSize: '10px', color: '#9593a6', textTransform: 'uppercase' }}>
                  Leads Captured
                </small>
              </div>

              {activeJob && activeJob.resultsCount > 0 && (
                <Link
                  href="/dashboard/leads"
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: 'rgba(102, 58, 243, 0.25)',
                    border: '1px solid #a78bfa',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 500,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>View in Leads</span>
                  <ArrowRight size={13} />
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Live Terminal Window */}
        <div className="terminal-card" style={{ marginTop: '14px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.08)', background: '#08090f' }}>
          <div className="terminal-header" style={{ padding: '10px 16px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: '#c7d3ea', display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'monospace' }}>
              <Terminal size={14} className="text-[#a78bfa]" />
              Stealth Discovery Stream — {activeSourceMeta.label}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: isRunning ? '#a78bfa' : '#34d399' }} />
              <span style={{ fontSize: '11px', color: '#9593a6' }}>{isRunning ? 'Scraping Live' : 'Idle'}</span>
            </div>
          </div>

          <div className="progress-track" style={{ height: '3px', background: 'rgba(255, 255, 255, 0.05)' }}>
            <span style={{ width: `${progress}%`, height: '100%', background: '#663af3', display: 'block', transition: 'width 0.4s ease' }} />
          </div>

          <div className="terminal-log" style={{ maxHeight: '220px', overflowY: 'auto', padding: '14px', fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.6 }}>
            {logs.length ? (
              logs.map((log, index) => (
                <div key={`${log}-${index}`} style={{ display: 'flex', gap: '10px', color: '#c7d3ea' }}>
                  <span style={{ color: '#663af3', userSelect: 'none' }}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{log}</span>
                </div>
              ))
            ) : (
              <div style={{ color: '#777f96', display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 0' }}>
                <Activity size={16} />
                <span>Engine standby. Select options above and launch discovery to view live CDP logs.</span>
              </div>
            )}
          </div>
        </div>
      </section>

    </div>
  );
}
