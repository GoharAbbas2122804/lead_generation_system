'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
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
  ExternalLink,
} from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
import { TargetingGlobe } from '@/components/targeting-globe';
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
  category: string;
  targetAudience: string;
  description: string;
  scrapedFields: string[];
  pitchAngle: string;
  badge: string;
}

const SOURCE_DETAILS: Record<DataSourceType, SourceMeta> = {
  google: {
    label: 'Google Maps (Obscura Stealth CDP)',
    placeholder: 'Dentists, law firms, boutique hotels, architects…',
    buttonLabel: 'Run Maps discovery (Obscura)',
    category: 'Local Search',
    targetAudience: 'Brick & mortar stores, clinics, contractors, hospitality',
    description: 'Scrapes Google Business profiles directly with real-time location coordinates and domain email extraction.',
    scrapedFields: ['Business Name', 'Direct Phone', 'Full Street Address', 'Website URL', 'Star Rating', 'Review Count', 'Hours', 'Domain Emails'],
    pitchAngle: 'Local SEO ranking boost, Google Review acceleration, modern website redesign',
    badge: 'Local Dominance',
  },
  yelp: {
    label: 'Yelp (Obscura Stealth CDP)',
    placeholder: 'Restaurants, contractors, repair shops, spas…',
    buttonLabel: 'Run Yelp discovery (Obscura)',
    category: 'Local Search',
    targetAudience: 'Local consumer services, dining, nightlife, home repairs',
    description: 'Scrapes Yelp directory listings, pricing tiers, customer reviews, and web domains.',
    scrapedFields: ['Business Title', 'Phone Number', 'Address & Neighborhood', 'Price Tier ($$)', 'Rating & Reviews', 'Website Link', 'Emails'],
    pitchAngle: 'Reputation management, Google-to-Yelp sync, landing page speed optimization',
    badge: 'Consumer Reviews',
  },
  yellowpages: {
    label: 'YellowPages (Obscura Stealth CDP)',
    placeholder: 'Plumbers, roofers, HVAC, electricians…',
    buttonLabel: 'Run YellowPages discovery',
    category: 'Local Search',
    targetAudience: 'Established trade contractors & commercial suppliers',
    description: 'Scrapes established contractors, years in business, and commercial directory profiles.',
    scrapedFields: ['Company Name', 'Trade Category', 'Direct Phone', 'Street Address', 'Years in Business', 'Website', 'Domain Emails'],
    pitchAngle: 'Legacy business modernization, replacing print-directory ad spend with automated funnels',
    badge: 'Contractor Trades',
  },
  clutch: {
    label: 'Clutch.co (B2B Agencies & IT Services)',
    placeholder: 'Marketing agency, software house, IT services, web design…',
    buttonLabel: 'Run Clutch B2B scrape',
    category: 'B2B & Tech',
    targetAudience: 'Software houses, digital marketing agencies, IT & cloud MSPs',
    description: 'Goldmine for B2B services. Scrapes verified client reviews, hourly billing rates, and project size minimums.',
    scrapedFields: ['Agency Name', 'Hourly Rate ($100-$199/hr)', 'Min Project Size ($10k-$50k)', 'Client Rating & Reviews', 'Headcount', 'Domain & Emails'],
    pitchAngle: 'White-label development, client overflow fulfillment, specialized software subcontracting',
    badge: 'B2B Goldmine',
  },
  g2: {
    label: 'G2.com (SaaS & Software Companies)',
    placeholder: 'CRM software, marketing automation, cybersecurity, dev tools…',
    buttonLabel: 'Run G2 software scrape',
    category: 'B2B & Tech',
    targetAudience: 'SaaS providers, software vendors, cloud product teams',
    description: 'Scrapes software vendor profiles, verified user satisfaction scores, and product categories.',
    scrapedFields: ['Software Product', 'Parent Company', 'G2 Star Rating', 'User Review Count', 'Software Category', 'Headquarters', 'Domain & Emails'],
    pitchAngle: 'Enterprise software integrations, competitor displacement campaigns, outbound demo generation',
    badge: 'SaaS Intelligence',
  },
  crunchbase: {
    label: 'AngelList / Crunchbase (Funded Startups)',
    placeholder: 'Fintech, generative AI, healthtech, robotics, clean energy…',
    buttonLabel: 'Run startup capital scrape',
    category: 'B2B & Tech',
    targetAudience: 'Venture-backed startups with fresh capital (Seed, Series A, Series B)',
    description: 'Scrapes high-growth startups that recently closed venture funding and have budget to deploy.',
    scrapedFields: ['Startup Name', 'Funding Round (Seed/Series A)', 'Capital Raised ($M)', 'Founders / Leadership', 'Tech Sector', 'Domain & Corporate Emails'],
    pitchAngle: 'Funded startups must grow rapidly: pitch fractional engineering, design sprints, or outbound growth engines',
    badge: 'Capital Influx',
  },
  linkedin: {
    label: 'LinkedIn (Decision Makers: CEOs, HR, VPs)',
    placeholder: 'CEO, Founder, VP of Sales, HR Director, CTO…',
    buttonLabel: 'Run LinkedIn executive scrape',
    category: 'Decision Makers',
    targetAudience: 'C-Suite leaders, Department Heads, and Founders',
    description: 'Extracts the exact executive holding budget authority, bypassing receptionists and gatekeepers.',
    scrapedFields: ['Executive Full Name', 'Exact Job Title', 'Company Name', 'Seniority Level', 'Headquarters City', 'LinkedIn Profile URL', 'Corporate Email'],
    pitchAngle: 'Direct executive cold outreach, high-ticket consulting, account-based marketing (ABM)',
    badge: 'Executive Authority',
  },
  apollo: {
    label: 'Apollo.io (Verified B2B Emails & Direct Phones)',
    placeholder: 'VP of Sales, Chief Marketing Officer, Head of Talent…',
    buttonLabel: 'Run Apollo verified scrape',
    category: 'Decision Makers',
    targetAudience: 'B2B Decision makers with deliverable direct contact info',
    description: 'Scrapes verified corporate email addresses and direct office/mobile phone dials.',
    scrapedFields: ['Contact Full Name', 'Verified Deliverable Email', 'Direct Mobile / Phone Dial', 'Job Title', 'Company Name', 'Company Size', 'Verified Domain'],
    pitchAngle: 'Instant cold calling and high-deliverability multi-touch email sequences',
    badge: 'Verified Direct Dials',
  },
  indeed: {
    label: 'Indeed / Glassdoor (High-Intent Hiring Signals)',
    placeholder: 'Web Developer, React Engineer, SEO Specialist, Sales Rep…',
    buttonLabel: 'Run hiring intent scrape',
    category: 'High-Intent Signals',
    targetAudience: 'Companies actively spending money to recruit specialized talent',
    description: 'If a company is hiring a Web Developer, they need a website right now. Scrapes open jobs as high-intent buying signals.',
    scrapedFields: ['Hiring Company Name', 'Open Job Role', 'Posting Date', 'Estimated Compensation / Budget', 'Job Location', 'Company Website', 'Recruiting Contacts'],
    pitchAngle: 'Pitch agency services as a faster, cheaper, turnkey alternative to hiring full-time staff',
    badge: 'Active Hiring Intent',
  },
  zillow: {
    label: 'Zillow / Realtor.com (Active Real Estate Agents)',
    placeholder: 'Luxury waterfront condos, residential estates, commercial…',
    buttonLabel: 'Run real estate agent scrape',
    category: 'High-Intent Signals',
    targetAudience: 'Top-producing real estate listing agents, brokers, and property teams',
    description: 'Scrapes active MLS property listings to capture listing agents with active inventory and commission.',
    scrapedFields: ['Listing Agent Name', 'Brokerage / Agency', 'Active Listing Address & Price', 'Agent Direct Cell Phone', 'Agent Email', 'Listing Volume', 'Property Specialty'],
    pitchAngle: 'Drone video tours, virtual staging, paid Meta listing ads, agent personal branding sites',
    badge: 'High Commission',
  },
};

export default function ScraperHubPage() {
  const [dataSource, setDataSource] = useState<DataSourceType>('google');
  const [businessType, setBusinessType] = useState('dentists');
  const [location, setLocation] = useState(DEFAULT_LOCATION.label);
  const [target, setTarget] = useState({ lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng, label: DEFAULT_LOCATION.label });
  const [locationMode, setLocationMode] = useState<'preset' | 'globe'>('preset');
  const [radiusKm, setRadiusKm] = useState(15);
  const [maxResults, setMaxResults] = useState(25);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(true);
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
  const [guideModalOpen, setGuideModalOpen] = useState(false);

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

  const handleSourceChange = (newSource: DataSourceType) => {
    setDataSource(newSource);
    // Update default query suggested for new source
    if (newSource === 'clutch') setBusinessType('Marketing Agency');
    else if (newSource === 'g2') setBusinessType('CRM Software');
    else if (newSource === 'crunchbase') setBusinessType('Fintech AI');
    else if (newSource === 'linkedin') setBusinessType('CEO');
    else if (newSource === 'apollo') setBusinessType('VP of Sales');
    else if (newSource === 'indeed') setBusinessType('Web Developer');
    else if (newSource === 'zillow') setBusinessType('Luxury Real Estate');
    else setBusinessType('dentists');
  };

  const fetchJob = useCallback(async () => {
    try {
      // 1. Check live backend terminal logs if available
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

      // 2. Fetch jobs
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
    const timer = window.setTimeout(() => {
      void fetchJob();
    }, 0);
    const interval = window.setInterval(
      () => {
        void fetchJob();
      },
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

  const selectLocation = (value: string) => {
    setLocation(value);
    const preset = findLocationPreset(value);
    if (preset) {
      setTarget({ lat: preset.lat, lng: preset.lng, label: preset.label });
      setLocationMode('preset');
    } else {
      setLocationMode('globe');
    }
  };

  const pickGlobe = (lat: number, lng: number) => {
    const label = `Custom pin ${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;
    setTarget({ lat, lng, label });
    setLocation(label);
    setLocationMode('globe');
  };

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const startScrape = async (event: FormEvent) => {
    event.preventDefault();
    if (!businessType.trim() || !location.trim() || isRunning) return;
    setLoading(true);
    setError('');
    setNotice('');
    setLogs([`Checking local database for existing leads matching filters…`]);
    const isCustomText = locationMode === 'globe' && location !== target.label;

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
          targetLat: isCustomText ? undefined : target.lat,
          targetLng: isCustomText ? undefined : target.lng,
          filters,
        }),
      });
      const data = (await response.json()) as {
        job?: Job;
        error?: string;
        fromDatabase?: boolean;
        count?: number;
        leads?: any[];
        message?: string;
        existingDbCount?: number;
        neededCount?: number;
      };

      if (!response.ok) throw new Error(data.error || 'Unable to process lead request.');

      // Check if satisfied directly from Database cache
      if (data.fromDatabase) {
        setNotice(`⚡ Instant Database Hit: Retrieved ${data.count} existing leads matching all filters directly from database cache!`);
        if (data.job) setActiveJob(data.job);
        setLogs([
          `[DATABASE-CACHE] Hit! Matched ${data.count} leads in database for "${businessType.trim()}" in "${location.trim()}".`,
          `[DATABASE-CACHE] Rating, review volume, and contact requirements 100% satisfied.`,
          `[WORKFLOW] Leads provided to user instantly. Backend Obscura scraper not required.`
        ]);
        return;
      }

      if (data.job) {
        setActiveJob(data.job);
        if (typeof data.existingDbCount === 'number' && data.existingDbCount > 0) {
          setNotice(`Found ${data.existingDbCount} leads in database. Dispatching Obscura scraper on backend for remaining ${data.neededCount} leads...`);
          setLogs([
            `[DATABASE] Found ${data.existingDbCount} matching leads in local database cache.`,
            `[BACKEND-DISPATCH] Dispatching dedicated Obscura scraper on Port 4000 for ${data.neededCount} additional leads...`,
          ]);
        } else {
          setNotice(`No matching leads in database. Running Obscura headless scraper on dedicated backend...`);
          setLogs([
            `[DATABASE] 0 matching leads in local database cache.`,
            `[BACKEND-DISPATCH] Dispatching Obscura headless browser on backend (Port 4000)...`,
          ]);
        }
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

  return (
    <div className="page-stack scraper-page">
      <section className="page-heading" data-reveal="title">
        <div>
          <p className="eyebrow" data-reveal="eyebrow">
            Multi-Source Engine / High-Intent Intelligence
          </p>
          <h1>Find the exact signal.</h1>
          <p data-reveal="body">
            Target local businesses, B2B agencies, software firms, funded startups, executives, hiring intent, or active real estate listings.
          </p>
        </div>
        <div data-reveal="actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setGuideModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 500,
              padding: '5px 12px',
              borderRadius: '999px',
              background: 'rgba(102, 58, 243, 0.14)',
              border: '1px solid rgba(186, 215, 247, 0.24)',
              color: '#d8ecf8',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Interactive breakdown of what each scraper extracts and targets"
          >
            <BookOpen size={13} style={{ color: '#a78bfa' }} />
            <span>Scraper Capabilities Directory</span>
          </button>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 500,
              padding: '4px 10px',
              borderRadius: '999px',
              background: backendStatus.online
                ? backendStatus.obscuraOnline
                  ? 'rgba(52, 211, 153, 0.12)'
                  : 'rgba(251, 191, 36, 0.12)'
                : 'rgba(239, 68, 68, 0.12)',
              border: `1px solid ${
                backendStatus.online
                  ? backendStatus.obscuraOnline
                    ? '#34d39944'
                    : '#fbbf2444'
                  : '#ef444444'
              }`,
              color: backendStatus.online
                ? backendStatus.obscuraOnline
                  ? '#34d399'
                  : '#fbbf24'
                : '#ef4444',
              transition: 'all 0.2s ease',
            }}
            title={
              backendStatus.online
                ? backendStatus.obscuraOnline
                  ? 'Connected to Obscura Headless Scraper Backend on Port 4000'
                  : 'Backend online, Obscura daemon waiting on port 9222'
                : 'Scraper Backend offline (Run: "bun run index.ts" in scraper_backend)'
            }
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: backendStatus.online
                  ? backendStatus.obscuraOnline
                    ? '#34d399'
                    : '#fbbf24'
                  : '#ef4444',
                boxShadow: backendStatus.online ? '0 0 8px currentColor' : 'none',
              }}
            />
            {backendStatus.online
              ? backendStatus.obscuraOnline
                ? 'Obscura Engine: Active (Port 4000)'
                : 'Backend Active (Obscura CDP)'
              : 'Backend: Offline (Port 4000)'}
          </div>
          <div className="live-badge">
            <span className="status-dot" />
            {jobStatus}
          </div>
        </div>
      </section>

      {(notice || error) && <div className={error ? 'alert-error' : 'notice-banner'}>{error || notice}</div>}

      <section className="targeting-shell" data-scroll-reveal>
        <div className="targeting-globe-panel surface-card">
          <div className="targeting-globe-head">
            <div>
              <p className="eyebrow">Targeting Canvas</p>
              <h2>Where should we look?</h2>
            </div>
            <span className="globe-live">
              <i />
              Interactive Radar
            </span>
          </div>
          <TargetingGlobe
            lat={target.lat}
            lng={target.lng}
            label={target.label}
            radiusKm={radiusKm}
            locationMode={locationMode}
            onPick={pickGlobe}
          />
          <div className="targeting-readout">
            <div>
              <span className="readout-icon">
                <MapPinned size={15} />
              </span>
              <span>
                <small>Selected Market</small>
                <strong>
                  {locationMode === 'preset' || location === target.label
                    ? target.label
                    : `${location} (Resolving coordinates on run)`}
                </strong>
              </span>
            </div>
            <div>
              <span>
                <small>Search Boundary</small>
                <strong>{radiusKm} km radius</strong>
              </span>
            </div>
            <div>
              <span>
                <small>Source & Profile</small>
                <strong>{activeSourceMeta.label.split('(')[0].trim()}</strong>
              </span>
            </div>
          </div>
        </div>

        <form className="surface-card targeting-controls" onSubmit={startScrape}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">Search Brief</p>
              <h2>Configure Discovery</h2>
            </div>
            <SlidersHorizontal size={17} className="text-[#d8ecf8]" />
          </div>

          {/* ── Data Source Selector ── */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
            <label className="field-label" htmlFor="dataSource" style={{ margin: 0 }}>
              Intelligence Data Source
            </label>
            <button
              type="button"
              onClick={() => setGuideModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11px',
                color: '#98c0ef',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '0 2px',
                textDecoration: 'underline',
              }}
            >
              <Info size={12} />
              <span>What does this scrape?</span>
            </button>
          </div>
          <select
            id="dataSource"
            value={dataSource}
            onChange={(event) => handleSourceChange(event.target.value as DataSourceType)}
            disabled={isRunning}
            className="w-full font-medium"
          >
            <optgroup label="📍 Local Businesses & Directory">
              <option value="google">Google Maps (Local Businesses & Stores)</option>
              <option value="yelp">Yelp (Restaurants, Nightlife & Services)</option>
              <option value="yellowpages">YellowPages (Local Directory & Trades)</option>
            </optgroup>

            <optgroup label="🏢 B2B Agencies & Tech Companies">
              <option value="clutch">Clutch.co (Marketing Agencies, Software Houses & IT)</option>
              <option value="g2">G2.com (SaaS & Software Companies)</option>
              <option value="crunchbase">AngelList / Crunchbase (Funded Startups with Capital)</option>
            </optgroup>

            <optgroup label="🎯 Specific Decision Makers">
              <option value="linkedin">LinkedIn (CEOs, VPs of Sales, HR Managers, Founders)</option>
              <option value="apollo">Apollo.io (Verified B2B Emails & Direct Phone Dials)</option>
            </optgroup>

            <optgroup label="🔥 High-Intent Signals (Companies Spending Money)">
              <option value="indeed">Indeed / Glassdoor (Active Job Postings: Web, SEO, Sales)</option>
              <option value="zillow">Zillow / Realtor.com (Active Real Estate Agents & MLS Listings)</option>
            </optgroup>
          </select>

          {/* ── Active Engine Extraction Scope & Pitch Scope ── */}
          <div
            style={{
              padding: '11px 13px',
              borderRadius: '8px',
              background: 'rgba(102, 58, 243, 0.08)',
              border: '1px solid rgba(186, 215, 247, 0.16)',
              marginTop: '5px',
              marginBottom: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#d8ecf8', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Target size={13} style={{ color: '#a78bfa' }} />
                Target: {activeSourceMeta.targetAudience}
              </span>
              <span
                style={{
                  fontSize: '9px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  padding: '2px 7px',
                  borderRadius: '999px',
                  background: 'rgba(102, 58, 243, 0.28)',
                  color: '#d8ecf8',
                  border: '1px solid rgba(186, 215, 247, 0.2)',
                }}
              >
                {activeSourceMeta.badge}
              </span>
            </div>

            <p style={{ margin: 0, fontSize: '11px', color: '#9593a6', lineHeight: 1.4 }}>
              {activeSourceMeta.description}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', marginTop: '2px' }}>
              <span style={{ fontSize: '9px', color: '#777f96', fontWeight: 600, textTransform: 'uppercase', fontFamily: 'monospace' }}>
                Data Extracted:
              </span>
              {activeSourceMeta.scrapedFields.map((field) => (
                <span
                  key={field}
                  style={{
                    fontSize: '10px',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#ffe7ff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                  }}
                >
                  <Check size={9} style={{ color: '#66e0b1' }} />
                  {field}
                </span>
              ))}
            </div>

            <div
              style={{
                fontSize: '11px',
                color: '#66e0b1',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                paddingTop: '5px',
                borderTop: '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <Sparkles size={11} style={{ flexShrink: 0 }} />
              <span><b>Pitch Angle:</b> {activeSourceMeta.pitchAngle}</span>
            </div>
          </div>

          {/* ── Search Target / Role ── */}
          <label className="field-label" htmlFor="businessType">
            {dataSource === 'linkedin' || dataSource === 'apollo'
              ? 'Target Decision Maker Title'
              : dataSource === 'indeed'
              ? 'Role Actively Being Hired'
              : dataSource === 'zillow'
              ? 'Property / Agent Specialty'
              : dataSource === 'clutch'
              ? 'Agency Service Specialty'
              : dataSource === 'g2'
              ? 'Software Category / Product'
              : dataSource === 'crunchbase'
              ? 'Startup Industry / Market'
              : 'Business Type'}
          </label>
          <div className="input-with-icon">
            <Search size={14} />
            <input
              id="businessType"
              value={businessType}
              onChange={(event) => setBusinessType(event.target.value)}
              disabled={isRunning}
              placeholder={activeSourceMeta.placeholder}
            />
          </div>

          {/* ── Location ── */}
          <label className="field-label" htmlFor="location">
            Market / Location Selection
          </label>
          <select
            id="location"
            value={findLocationPreset(location)?.id || ''}
            onChange={(event) => {
              const preset = LOCATION_PRESETS.find((item) => item.id === event.target.value);
              if (preset) selectLocation(preset.label);
            }}
            disabled={isRunning}
          >
            <option value="">Use the globe or choose a market preset</option>
            {LOCATION_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} · {preset.country}
              </option>
            ))}
          </select>

          <div className="location-manual">
            <input
              value={location}
              onChange={(event) => selectLocation(event.target.value)}
              disabled={isRunning}
              placeholder="Or type a city / state, then pin on globe"
            />
            <span className={locationMode === 'globe' ? 'pin-state active' : 'pin-state'}>
              {locationMode === 'globe' ? 'Pinned' : 'Preset'}
            </span>
          </div>

          {/* ── Search Radius & Results ── */}
          <div className="radius-control">
            <div className="range-head">
              <label className="field-label" htmlFor="radius">
                Search Radius
              </label>
              <strong>{radiusKm} km</strong>
            </div>
            <input
              id="radius"
              type="range"
              min="1"
              max="100"
              step="1"
              value={radiusKm}
              onChange={(event) => setRadiusKm(Number(event.target.value))}
              disabled={isRunning}
            />
            <div className="range-scale">
              <span>1 km</span>
              <span>City-wide</span>
              <span>100 km</span>
            </div>
          </div>

          <div className="result-row">
            <div>
              <label className="field-label" htmlFor="maxResults">
                Result Cap
              </label>
              <select
                id="maxResults"
                value={maxResults}
                onChange={(event) => setMaxResults(Number(event.target.value))}
                disabled={isRunning}
              >
                <option value={10}>10 records</option>
                <option value={25}>25 records</option>
                <option value={50}>50 records</option>
              </select>
            </div>
            <div className="target-coordinates">
              <span>Target Coordinates</span>
              <b>
                {locationMode === 'preset' || location === target.label
                  ? `${target.lat.toFixed(3)}°, ${target.lng.toFixed(3)}°`
                  : 'Pending resolution'}
              </b>
            </div>
          </div>

          {/* ── Filters Section ── */}
          <div className="filter-toggle-row">
            <div>
              <span className="filter-title">
                <Filter size={14} />
                Specialized Criteria & Filters
              </span>
              <small>{activeFilterCount ? `${activeFilterCount} active` : 'No constraints applied'}</small>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {activeFilterCount > 0 && (
                <button type="button" className="ghost-pill" onClick={() => setFilters(DEFAULT_FILTERS)}>
                  Reset
                </button>
              )}
              <button
                type="button"
                className="ghost-pill"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
              >
                {filtersOpen ? 'Collapse' : 'Expand'}
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div className="filter-grid">
              {/* Clutch-specific filters */}
              {dataSource === 'clutch' && (
                <>
                  <div className="filter-field">
                    <label className="field-label" htmlFor="hourlyRate">
                      Hourly Rate
                    </label>
                    <select
                      id="hourlyRate"
                      value={filters.hourlyRate}
                      onChange={(event) => updateFilter('hourlyRate', event.target.value)}
                    >
                      <option value="">Any rate</option>
                      <option value="$50 - $99 / hr">$50 - $99 / hr</option>
                      <option value="$100 - $149 / hr">$100 - $149 / hr</option>
                      <option value="$150 - $199 / hr">$150 - $199 / hr</option>
                      <option value="$200 - $300 / hr">$200+ / hr</option>
                    </select>
                  </div>
                  <div className="filter-field">
                    <label className="field-label" htmlFor="minProjectSize">
                      Min Project Size
                    </label>
                    <select
                      id="minProjectSize"
                      value={filters.minProjectSize}
                      onChange={(event) => updateFilter('minProjectSize', event.target.value)}
                    >
                      <option value="">Any project minimum</option>
                      <option value="$2,500+">$2,500+</option>
                      <option value="$5,000+">$5,000+</option>
                      <option value="$10,000+">$10,000+</option>
                      <option value="$25,000+">$25,000+</option>
                      <option value="$50,000+">$50,000+</option>
                    </select>
                  </div>
                </>
              )}

              {/* Crunchbase-specific filters */}
              {dataSource === 'crunchbase' && (
                <div className="filter-field full">
                  <label className="field-label" htmlFor="fundingStage">
                    Funding Round / Capital Stage
                  </label>
                  <select
                    id="fundingStage"
                    value={filters.fundingStage}
                    onChange={(event) => updateFilter('fundingStage', event.target.value)}
                  >
                    <option value="">Any stage (Seed, A, B, etc.)</option>
                    <option value="Seed">Pre-Seed / Seed ($1M - $5M)</option>
                    <option value="Series A">Series A ($5M - $20M)</option>
                    <option value="Series B">Series B ($20M - $50M)</option>
                    <option value="Series C+">Growth / Series C+ ($50M+)</option>
                  </select>
                </div>
              )}

              {/* LinkedIn & Apollo specific filters */}
              {(dataSource === 'linkedin' || dataSource === 'apollo') && (
                <div className="filter-field full">
                  <label className="field-label" htmlFor="jobTitle">
                    Specific Executive Title
                  </label>
                  <input
                    id="jobTitle"
                    value={filters.jobTitle}
                    onChange={(event) => updateFilter('jobTitle', event.target.value)}
                    placeholder="e.g. CEO, Founder, VP of Sales, HR Manager, CTO"
                  />
                </div>
              )}

              {/* Indeed-specific filters */}
              {dataSource === 'indeed' && (
                <div className="filter-field full">
                  <label className="field-label" htmlFor="hiringRole">
                    Target Job Role Being Hired
                  </label>
                  <input
                    id="hiringRole"
                    value={filters.hiringRole}
                    onChange={(event) => updateFilter('hiringRole', event.target.value)}
                    placeholder="e.g. Web Developer, React Engineer, SEO Specialist"
                  />
                </div>
              )}

              {/* Zillow-specific filters */}
              {dataSource === 'zillow' && (
                <div className="filter-field full">
                  <label className="field-label" htmlFor="propertyType">
                    Property Specialty
                  </label>
                  <select
                    id="propertyType"
                    value={filters.propertyType}
                    onChange={(event) => updateFilter('propertyType', event.target.value)}
                  >
                    <option value="">All residential & commercial</option>
                    <option value="Luxury Waterfront">Luxury Waterfront & Penthouses</option>
                    <option value="Single-Family Homes">Single-Family Estates</option>
                    <option value="Commercial Real Estate">Commercial Real Estate</option>
                  </select>
                </div>
              )}

              {/* General Filters */}
              <div className="filter-field full">
                <label className="field-label" htmlFor="nameQuery">
                  Name / Entity contains
                </label>
                <input
                  id="nameQuery"
                  value={filters.nameQuery}
                  onChange={(event) => updateFilter('nameQuery', event.target.value)}
                  placeholder="e.g. digital, studio, partners, group"
                />
              </div>

              <div className="filter-field">
                <label className="field-label" htmlFor="minRating">
                  Minimum Rating
                </label>
                <select
                  id="minRating"
                  value={filters.minRating}
                  onChange={(event) => updateFilter('minRating', Number(event.target.value))}
                >
                  <option value={0}>Any rating</option>
                  <option value={4}>4.0+</option>
                  <option value={4.5}>4.5+</option>
                  <option value={4.8}>4.8+</option>
                </select>
              </div>

              <div className="filter-field">
                <label className="field-label" htmlFor="minReviews">
                  Minimum Review Volume
                </label>
                <select
                  id="minReviews"
                  value={filters.minReviews}
                  onChange={(event) => updateFilter('minReviews', Number(event.target.value))}
                >
                  <option value={0}>Any volume</option>
                  <option value={10}>10+ reviews</option>
                  <option value={25}>25+ reviews</option>
                  <option value={50}>50+ reviews</option>
                </select>
              </div>

              <div className="filter-check-grid">
                <label>
                  <input
                    type="checkbox"
                    checked={filters.hasPhone}
                    onChange={(event) => updateFilter('hasPhone', event.target.checked)}
                  />
                  Has phone
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={filters.hasEmail}
                    onChange={(event) => updateFilter('hasEmail', event.target.checked)}
                  />
                  Has verified email
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={filters.hasWebsite}
                    onChange={(event) => updateFilter('hasWebsite', event.target.checked)}
                  />
                  Has website
                </label>
              </div>
            </div>
          )}

          {isRunning ? (
            <PearlButton
              type="button"
              variant="danger"
              size="md"
              onClick={() => void cancelScrape()}
              icon={<Square size={14} fill="currentColor" />}
              label="Stop active scrape"
            />
          ) : (
            <PearlButton
              type="submit"
              variant="primary"
              size="md"
              disabled={loading || !businessType.trim() || !location.trim()}
              icon={loading ? <Loader2 className="spin" size={15} /> : <Play size={15} fill="currentColor" />}
              label={loading ? 'Starting engine…' : activeSourceMeta.buttonLabel}
            />
          )}
        </form>
      </section>

      {/* ── Console / Terminal ── */}
      <section className="scraper-console" data-scroll-reveal>
        <div className="surface-card job-card">
          <div>
            <p className="eyebrow">Active Job</p>
            <h2>{activeJob ? activeJob.query : 'Ready to discover'}</h2>
            <span className="table-hint">
              {activeJob ? new Date(activeJob.createdAt).toLocaleString() : 'Configure target and launch search.'}
            </span>
          </div>
          <div className="job-stat">
            <span className={`stage-pill stage-${activeJob?.status || 'pending'}`}>{jobStatus}</span>
            <strong>{activeJob?.resultsCount || 0}</strong>
            <small>records captured</small>
          </div>
        </div>

        <div className="terminal-card">
          <div className="terminal-header">
            <span>
              <Terminal size={14} /> Discovery Stream ({activeSourceMeta.label.split('(')[0].trim()})
            </span>
            <span className="terminal-lights">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="terminal-log">
            {logs.length ? (
              logs.map((log, index) => (
                <div key={`${log}-${index}`} className="terminal-line">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  {log}
                </div>
              ))
            ) : (
              <div className="terminal-empty">
                <Activity size={18} />
                <span>Waiting for next discovery run.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Value Points ── */}
      <section className="scraper-points" data-stagger>
        <div>
          <Building2 size={16} />
          <b>B2B & Agencies</b>
          <span>Clutch & G2 data with hourly rates, minimums & ratings</span>
        </div>
        <div>
          <Users2 size={16} />
          <b>Direct Decision Makers</b>
          <span>CEOs, VPs & HR via LinkedIn stealth X-Ray & Apollo dials</span>
        </div>
        <div>
          <Briefcase size={16} />
          <b>High-Intent Hiring</b>
          <span>Indeed & Glassdoor postings with active budgets</span>
        </div>
        <div>
          <Home size={16} />
          <b>Real Estate MLS</b>
          <span>Zillow & Realtor agents with active listings & direct phones</span>
        </div>
      </section>

      {/* ── Scraper Intelligence Capabilities Directory Modal ── */}
      {guideModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setGuideModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(5, 6, 15, 0.85)',
            backdropFilter: 'blur(12px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            overflowY: 'auto',
          }}
        >
          <div
            className="surface-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '960px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '28px',
              borderRadius: '16px',
              background: '#0c0e17',
              border: '1px solid rgba(186, 215, 247, 0.22)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.7)',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '20px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span className="eyebrow" style={{ color: '#a78bfa' }}>Universal Scraper Architecture</span>
                  <span style={{ fontSize: '10px', background: 'rgba(102, 58, 243, 0.2)', color: '#d8ecf8', padding: '2px 8px', borderRadius: '999px', border: '1px solid rgba(102, 58, 243, 0.3)' }}>
                    10 Intelligence Engines
                  </span>
                </div>
                <h2 style={{ fontSize: '24px', fontWeight: 600, color: '#f3e8f4', margin: '4px 0' }}>
                  Which Engine Scrapes What?
                </h2>
                <p style={{ color: '#9593a6', fontSize: '13px', margin: 0 }}>
                  A complete operational matrix of every discovery engine, target entities, extracted data points, and sales pitch strategies.
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setGuideModalOpen(false)}
                aria-label="Close directory modal"
                style={{ padding: '8px', borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Matrix Cards Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(430px, 1fr))', gap: '16px' }}>
              {(Object.keys(SOURCE_DETAILS) as DataSourceType[]).map((key) => {
                const meta = SOURCE_DETAILS[key];
                const isSelected = dataSource === key;
                return (
                  <div
                    key={key}
                    style={{
                      padding: '16px',
                      borderRadius: '12px',
                      background: isSelected ? 'rgba(102, 58, 243, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                      border: isSelected ? '1px solid rgba(102, 58, 243, 0.4)' : '1px solid rgba(186, 215, 247, 0.1)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {/* Source Top */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div>
                        <span style={{ fontSize: '10px', color: '#777f96', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
                          {meta.category}
                        </span>
                        <h3 style={{ fontSize: '15px', fontWeight: 600, color: isSelected ? '#ffffff' : '#d8ecf8', margin: '2px 0 0' }}>
                          {meta.label}
                        </h3>
                      </div>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: isSelected ? '#663af3' : 'rgba(255, 255, 255, 0.06)',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                        }}
                      >
                        {meta.badge}
                      </span>
                    </div>

                    {/* Target */}
                    <div style={{ fontSize: '12px', color: '#c7d3ea', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                      <Target size={14} style={{ color: '#a78bfa', flexShrink: 0, marginTop: '2px' }} />
                      <span><b>Hunts:</b> {meta.targetAudience}</span>
                    </div>

                    {/* Description */}
                    <p style={{ fontSize: '11px', color: '#8c95a6', margin: 0, lineHeight: 1.45 }}>
                      {meta.description}
                    </p>

                    {/* Extracted Data Badges */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
                      <span style={{ fontSize: '9px', color: '#777f96', textTransform: 'uppercase', fontWeight: 600 }}>
                        Data:
                      </span>
                      {meta.scrapedFields.map((field) => (
                        <span
                          key={field}
                          style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid rgba(255, 255, 255, 0.07)',
                            color: '#ffe7ff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                          }}
                        >
                          <Check size={8} style={{ color: '#66e0b1' }} />
                          {field}
                        </span>
                      ))}
                    </div>

                    {/* Pitch Angle */}
                    <div
                      style={{
                        fontSize: '11px',
                        color: '#66e0b1',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '5px',
                        paddingTop: '6px',
                        borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                        marginTop: 'auto',
                      }}
                    >
                      <Sparkles size={12} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span><b>Pitch:</b> {meta.pitchAngle}</span>
                    </div>

                    {/* Select Engine Button */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          handleSourceChange(key);
                          setGuideModalOpen(false);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(102, 58, 243, 0.3)' : 'rgba(255, 255, 255, 0.06)',
                          border: isSelected ? '1px solid #663af3' : '1px solid rgba(255, 255, 255, 0.12)',
                          color: '#ffffff',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {isSelected ? 'Currently Selected' : 'Select This Engine'}
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '11px', color: '#777f96' }}>
                All engines integrate with MX-tested SMTP verification & Obscura stealth proxy rotation.
              </span>
              <PearlButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setGuideModalOpen(false)}
                label="Close Directory"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
