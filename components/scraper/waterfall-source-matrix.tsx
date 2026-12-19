'use client';

import {
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  Compass,
  Globe2,
  Home,
  Laptop,
  MapPin,
  RefreshCw,
  Rocket,
  ServerCrash,
  ShieldCheck,
  Star,
  Target,
  UserSearch,
  Users2,
  type LucideIcon,
} from 'lucide-react';
import type { BackendHealthResponse, BackendSourceType } from '@/lib/backend-client';

export interface SourceMeta {
  label: string;
  placeholder: string;
  buttonLabel: string;
  category: 'Local Search' | 'B2B & Tech' | 'Decision Makers' | 'High-Intent';
  targetAudience: string;
  description: string;
  scrapedFields: string[];
  badge: string;
  suggestions: string[];
}

export type { BackendSourceType };

export const SOURCE_DETAILS: Record<BackendSourceType, SourceMeta> = {
  google: {
    label: 'Google Maps Pro',
    placeholder: 'e.g. Dentists, boutique hotels, architects, law firms',
    buttonLabel: 'Run Google Maps Discovery',
    category: 'Local Search',
    targetAudience: 'Brick & mortar, medical clinics, contractors, hospitality',
    description:
      'Scrapes Google Business profiles directly with verified coordinates, ratings, and domain email extraction.',
    scrapedFields: [
      'Business Name',
      'Direct Phone',
      'Street Address',
      'Website URL',
      'Star Rating',
      'Review Count',
      'Domain Emails',
    ],
    badge: 'Local Dominance',
    suggestions: [
      'Dentists',
      'Cosmetic Surgeons',
      'Boutique Hotels',
      'HVAC Contractors',
      'Roofing Specialists',
      'Real Estate Lawyers',
    ],
  },
  apollo: {
    label: 'Apollo Verified B2B',
    placeholder: 'e.g. VP of Sales, Chief Revenue Officer, Marketing Director',
    buttonLabel: 'Run Apollo Verified Scrape',
    category: 'Decision Makers',
    targetAudience: 'High-precision B2B outreach with verified MX records',
    description:
      'Direct phone dials, verified corporate emails, and validated LinkedIn profiles from Apollo.',
    scrapedFields: [
      'Executive Name',
      'Job Title',
      'Company Domain',
      'Verified Work Email',
      'Direct Mobile Phone',
      'Company Revenue',
    ],
    badge: 'Verified Dials',
    suggestions: [
      'VP of Marketing',
      'Chief Revenue Officer',
      'Managing Partner',
      'Director of Engineering',
      'Operations Manager',
    ],
  },
  linkedin: {
    label: 'LinkedIn Executive X-Ray',
    placeholder: 'e.g. CEO, Founder, VP of Marketing, CTO, Head of Sales',
    buttonLabel: 'Run LinkedIn Executive Scrape',
    category: 'Decision Makers',
    targetAudience: 'C-Suite leaders, VPs, Directors, and Procurement Officers',
    description:
      'Extracts senior decision-makers with corporate roles, company sizes, and verified business domains.',
    scrapedFields: [
      'Full Name',
      'Executive Role / Title',
      'Company Name',
      'Headcount',
      'LinkedIn Profile URL',
      'Domain & Emails',
    ],
    badge: 'Decision Makers',
    suggestions: [
      'CEO',
      'Founder',
      'VP of Sales',
      'Chief Technology Officer',
      'Head of Growth',
      'HR Director',
    ],
  },
  clutch: {
    label: 'Clutch.co Agencies',
    placeholder: 'e.g. Web development agencies, digital marketing, IT MSPs',
    buttonLabel: 'Run Clutch B2B Scrape',
    category: 'B2B & Tech',
    targetAudience: 'Software houses, digital marketing agencies, IT & cloud MSPs',
    description:
      'Goldmine for B2B services. Scrapes verified client reviews, hourly billing rates, and project minimums.',
    scrapedFields: [
      'Agency Name',
      'Hourly Rate ($100-$199/hr)',
      'Min Project Size ($10k-$50k)',
      'Rating & Reviews',
      'Headcount',
      'Domain & Emails',
    ],
    badge: 'B2B Goldmine',
    suggestions: [
      'Digital Marketing Agency',
      'Custom Software Development',
      'UI/UX Design Studio',
      'Cybersecurity MSP',
      'SEO Agencies',
    ],
  },
  crunchbase: {
    label: 'Crunchbase Capital',
    placeholder: 'e.g. Seed AI startups, fintech Series A, healthtech',
    buttonLabel: 'Run Crunchbase Capital Scrape',
    category: 'B2B & Tech',
    targetAudience: 'Venture-backed startups with fresh capital looking to hire & scale',
    description:
      'Scrapes recently funded startups, funding rounds, total capital raised, and founder bios.',
    scrapedFields: [
      'Startup Name',
      'Total Capital Raised',
      'Latest Funding Round',
      'Investors',
      'Founders',
      'Headcount',
      'Domain & Emails',
    ],
    badge: 'Funded Capital',
    suggestions: [
      'AI Agents',
      'Fintech Series A',
      'HealthTech Seed',
      'B2B SaaS Seed',
      'EdTech Series B',
    ],
  },
  g2: {
    label: 'G2 Software & SaaS',
    placeholder: 'e.g. CRM software, marketing automation, cybersecurity',
    buttonLabel: 'Run G2 Software Scrape',
    category: 'B2B & Tech',
    targetAudience: 'SaaS providers, software vendors, cloud product teams',
    description:
      'Scrapes software vendor profiles, verified user satisfaction scores, and product categories.',
    scrapedFields: [
      'Software Product',
      'Parent Company',
      'G2 Star Rating',
      'User Review Count',
      'Software Category',
      'Headquarters',
      'Domain & Emails',
    ],
    badge: 'SaaS Intelligence',
    suggestions: [
      'CRM Software',
      'Marketing Automation',
      'Fintech Platform',
      'Project Management Tools',
      'AI Customer Support',
    ],
  },
  indeed: {
    label: 'Indeed Hiring Signals',
    placeholder: 'e.g. Web Developer, Sales Representative, SEO Specialist',
    buttonLabel: 'Run Indeed Hiring Scrape',
    category: 'High-Intent',
    targetAudience: 'Companies actively spending on job ads to fill specific technical gaps',
    description:
      'Identifies companies with open job postings for specific roles. Proves active budget allocation.',
    scrapedFields: [
      'Hiring Company',
      'Open Job Role',
      'Salary Range',
      'Job Posting Date',
      'Office Location',
      'Company Domain & Emails',
    ],
    badge: 'Active Budgets',
    suggestions: [
      'Senior React Developer',
      'Cold Email Specialist',
      'Account Executive',
      'Social Media Manager',
      'Full Stack Engineer',
    ],
  },
  zillow: {
    label: 'Zillow Real Estate',
    placeholder: 'e.g. Luxury residential, commercial, luxury penthouses',
    buttonLabel: 'Run Real Estate Agent Scrape',
    category: 'High-Intent',
    targetAudience: 'Real estate brokers and agents with active high-value listings',
    description:
      'Scrapes top-performing real estate agents, direct cell numbers, brokerage firms, and active listings.',
    scrapedFields: [
      'Listing Agent Name',
      'Brokerage / Agency',
      'Active Listing Price',
      'Agent Direct Cell Phone',
      'Agent Email',
      'Listing Volume',
    ],
    badge: 'High Commission',
    suggestions: [
      'Luxury Waterfront',
      'Commercial Broker',
      'Penthouse Specialist',
      'Single-Family Estates',
      'New Construction Agent',
    ],
  },
  yelp: {
    label: 'Yelp Directory',
    placeholder: 'e.g. Italian restaurants, auto repair, spas, home cleaners',
    buttonLabel: 'Run Yelp Discovery',
    category: 'Local Search',
    targetAudience: 'Local consumer services, dining, nightlife, home repairs',
    description:
      'Scrapes Yelp directory listings, pricing tiers, customer reviews, and web domains.',
    scrapedFields: [
      'Business Title',
      'Phone Number',
      'Address & Neighborhood',
      'Price Tier ($$)',
      'Rating & Reviews',
      'Website',
      'Emails',
    ],
    badge: 'Consumer Reviews',
    suggestions: [
      'Italian Restaurants',
      'Auto Repair Shops',
      'Med Spas',
      'Plumbing Contractors',
      'Chiropractors',
    ],
  },
  yellowpages: {
    label: 'YellowPages Commercial',
    placeholder: 'e.g. Industrial electricians, roofers, commercial cleaners',
    buttonLabel: 'Run YellowPages Discovery',
    category: 'Local Search',
    targetAudience: 'Established trade contractors & commercial suppliers',
    description:
      'Scrapes established contractors, years in business, and commercial directory profiles.',
    scrapedFields: [
      'Company Name',
      'Trade Category',
      'Direct Phone',
      'Street Address',
      'Years in Business',
      'Website',
      'Domain Emails',
    ],
    badge: 'Contractor Trades',
    suggestions: [
      'Commercial Electricians',
      'Roofing Contractors',
      'HVAC Repair',
      'Waste Management',
      'Industrial Cleaning',
    ],
  },
  tripadvisor: {
    label: 'TripAdvisor Hospitality',
    placeholder: 'e.g. Boutique hotels, tour operators, resorts, fine dining',
    buttonLabel: 'Run TripAdvisor Discovery',
    category: 'Local Search',
    targetAudience: 'Hotels, resorts, restaurants, and local tour operators',
    description:
      'Scrapes hospitality listings, guest review velocity, ratings, and direct contact websites.',
    scrapedFields: [
      'Venue Name',
      'Guest Rating',
      'Review Count',
      'Category / Cuisine',
      'Address',
      'Website',
      'Direct Phone',
    ],
    badge: 'Hospitality',
    suggestions: [
      'Boutique Hotels',
      'Luxury Resorts',
      'Tour Operators',
      'Fine Dining Restaurants',
      'Wellness Retreats',
    ],
  },
  linkedin_jobs: {
    label: 'LinkedIn Jobs Signals',
    placeholder: 'e.g. Head of Marketing, SDR, React Engineer, RevOps',
    buttonLabel: 'Run LinkedIn Jobs Scrape',
    category: 'High-Intent',
    targetAudience: 'Growth-stage companies actively hiring for key roles',
    description:
      'Surfaces companies posting open roles on LinkedIn as a live buying-intent signal.',
    scrapedFields: [
      'Hiring Company',
      'Open Role Title',
      'Location',
      'Posted Date',
      'Job URL',
      'Company Domain',
    ],
    badge: 'Hiring Intent',
    suggestions: [
      'VP of Sales',
      'Growth Marketer',
      'Full Stack Engineer',
      'Account Executive',
      'RevOps Manager',
    ],
  },
};

export const SOURCE_ICONS: Record<BackendSourceType, LucideIcon> = {
  google: MapPin,
  apollo: Target,
  linkedin: Users2,
  clutch: Building2,
  crunchbase: Rocket,
  g2: Laptop,
  indeed: Briefcase,
  zillow: Home,
  yelp: Star,
  yellowpages: Globe2,
  tripadvisor: Compass,
  linkedin_jobs: UserSearch,
};

const CATEGORY_FILTERS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'all', label: 'All Engines' },
  { id: 'Local Search', label: 'Local Search' },
  { id: 'B2B & Tech', label: 'B2B & Agencies' },
  { id: 'Decision Makers', label: 'Decision Makers' },
  { id: 'High-Intent', label: 'Hiring & Budgets' },
];

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export interface WaterfallSourceMatrixProps {
  selectedSource: BackendSourceType;
  onSelectSource: (source: BackendSourceType) => void;
  sourceCategory: string;
  onSelectCategory: (category: string) => void;
  backendHealth: BackendHealthResponse | null;
  healthLoading?: boolean;
  onRetryHealth?: () => void;
  onContinue?: () => void;
  title?: string;
  subtitle?: string;
}

export function WaterfallSourceMatrix({
  selectedSource,
  onSelectSource,
  sourceCategory,
  onSelectCategory,
  backendHealth,
  healthLoading = false,
  onRetryHealth,
  onContinue,
  title = 'Discovery Source Matrix',
  subtitle = 'Compare all 12 supported crawlers and pick the ecosystem to mine.',
}: WaterfallSourceMatrixProps) {
  const filteredSources = (Object.keys(SOURCE_DETAILS) as BackendSourceType[]).filter((key) => {
    if (sourceCategory === 'all') return true;
    return SOURCE_DETAILS[key].category === sourceCategory;
  });

  const isOnline = Boolean(backendHealth?.online);
  const obscuraOnline = Boolean(backendHealth?.obscura?.online);
  const totalProxies = backendHealth?.proxyPool?.totalProxies ?? 0;
  const healthyProxies = backendHealth?.proxyPool?.healthyCount ?? 0;
  const activeSessions =
    backendHealth?.proxyPool?.activeSessions ?? backendHealth?.activeSessions ?? 0;
  const supportedSources = backendHealth?.supportedSources;

  return (
    <div className="space-y-6">
      {/* Header + Category Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-serif font-normal text-[var(--ink-primary)]">
            {title}
          </h2>
          <p className="text-xs text-[var(--ink-secondary)] font-mono mt-0.5">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap font-mono text-xs" role="group" aria-label="Filter scraper engines by category">
          {CATEGORY_FILTERS.map((cat) => {
            const active = sourceCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${FOCUS_RING} ${
                  active
                    ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-semibold'
                    : 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Backend Health, Proxy Pool & Obscura Engine Matrix Banner */}
      {isOnline ? (
        <div className="p-4 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex flex-col md:flex-row md:items-center justify-between gap-4 font-mono text-xs">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-[var(--signal-emerald)] shrink-0" />
            <div>
              <div className="text-[var(--ink-primary)] font-semibold flex items-center gap-2">
                <span>{backendHealth?.engine || 'Obscura Headless Browser'}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] border ${
                    obscuraOnline
                      ? 'bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/35'
                      : 'bg-[var(--signal-amber)]/15 text-[var(--signal-amber)] border-[var(--signal-amber)]/35'
                  }`}
                >
                  {obscuraOnline ? 'Obscura Online' : 'Obscura Standby'}
                </span>
              </div>
              <p className="text-[var(--ink-secondary)] text-[11px] mt-0.5">
                Port 4000 cluster connected for live headless discovery and domain waterfall enrichment.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <div className="px-3 py-1.5 rounded-[12px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center gap-2">
              <ShieldCheck size={13} className="text-[var(--signal-emerald)]" />
              <span className="text-[var(--ink-secondary)]">Proxy Pool:</span>
              <span className="text-[var(--ink-primary)] font-semibold">
                {healthyProxies} / {totalProxies} healthy
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-[12px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] flex items-center gap-2">
              <span className="text-[var(--ink-secondary)]">Active Sessions:</span>
              <span className="text-[var(--ink-primary)] font-semibold">{activeSessions}</span>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="status"
          className="p-4 rounded-[18px] bg-[var(--surface-obsidian)] border border-[var(--signal-amber)]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-mono text-xs"
        >
          <div className="flex items-start gap-3">
            <ServerCrash size={16} className="text-[var(--signal-amber)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-[var(--ink-primary)] font-semibold">
                {healthLoading && !backendHealth
                  ? 'Checking scraper_backend (port 4000)...'
                  : 'Scraper backend offline (port 4000)'}
              </div>
              <p className="text-[var(--ink-secondary)] text-[11px] leading-relaxed">
                Start the Obscura service by running{' '}
                <code className="px-1.5 py-0.5 rounded bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--signal-emerald)]">
                  bun run index.ts
                </code>{' '}
                in{' '}
                <code className="px-1.5 py-0.5 rounded bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[var(--ink-primary)]">
                  scraper_backend
                </code>
                . Cached database matches remain queryable while live crawlers are offline.
              </p>
            </div>
          </div>

          {onRetryHealth && (
            <button
              type="button"
              onClick={onRetryHealth}
              disabled={healthLoading}
              className={`button-secondary text-xs font-mono px-3.5 py-1.5 shrink-0 ${FOCUS_RING}`}
            >
              <RefreshCw size={12} className={healthLoading ? 'animate-spin motion-reduce:animate-none' : ''} />
              <span>{healthLoading ? 'Checking' : 'Retry Health'}</span>
            </button>
          )}
        </div>
      )}

      {/* Engine Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSources.map((key) => {
          const meta = SOURCE_DETAILS[key];
          const Icon = SOURCE_ICONS[key];
          const isSelected = selectedSource === key;
          const isSupportedByBackend =
            isOnline && (!supportedSources || supportedSources.length === 0 || supportedSources.includes(key));

          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectSource(key)}
              className={`p-5 rounded-[22px] border text-left transition-[border-color,background-color,color] cursor-pointer flex flex-col justify-between space-y-4 ${FOCUS_RING} ${
                isSelected
                  ? 'bg-[var(--surface-obsidian)] border-[var(--ink-primary)] text-[var(--ink-primary)]'
                  : 'bg-[var(--surface-carbon)] border-[var(--surface-hairline)] hover:border-[var(--ink-secondary)]/50 text-[var(--ink-secondary)]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-[12px] flex items-center justify-center border ${
                      isSelected
                        ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] border-[var(--ink-primary)]'
                        : 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border-[var(--surface-hairline)]'
                    }`}
                  >
                    <Icon size={17} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] flex items-center justify-center">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono ${
                        isSelected
                          ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-semibold'
                          : 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)] border border-[var(--surface-hairline)]'
                      }`}
                    >
                      {meta.badge}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[var(--ink-primary)]">{meta.label}</h3>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed line-clamp-2 mt-1">
                    {meta.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--surface-hairline)] w-full space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {meta.scrapedFields.slice(0, 3).map((field) => (
                    <span
                      key={field}
                      className="px-2 py-0.5 rounded-[8px] bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--ink-secondary)]"
                    >
                      {field}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono pt-0.5">
                  <span className="text-[var(--ink-tertiary)]">{meta.category}</span>
                  {isOnline ? (
                    <span
                      className={
                        isSupportedByBackend
                          ? 'text-[var(--signal-emerald)]'
                          : 'text-[var(--signal-amber)]'
                      }
                    >
                      {isSupportedByBackend ? `Ready (${healthyProxies}/${totalProxies} proxies)` : 'Standby'}
                    </span>
                  ) : (
                    <span className="text-[var(--ink-tertiary)]">Backend offline</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {onContinue && (
        <div className="flex justify-end pt-4 border-t border-[var(--surface-hairline)]">
          <button
            type="button"
            onClick={onContinue}
            className={`button-primary text-xs font-mono px-6 py-2.5 flex items-center gap-2 ${FOCUS_RING}`}
          >
            <span>Continue to Target Market</span>
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
