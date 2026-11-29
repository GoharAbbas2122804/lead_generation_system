'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { RotateCcw, Search } from 'lucide-react';
import type { B2BFacetCount, B2BSearchResult, GlobalLeadRecord } from '@/lib/b2b/types';

export interface InteractiveWorkbenchProps {
  initialQuery?: string;
  searchNonce?: number;
  onQueryChange?: (q: string) => void;
}

interface FacetsApiResponse {
  success: boolean;
  facets?: {
    totalLeads: number;
    industries: B2BFacetCount[];
  };
}

interface PreviewSearchApiResponse extends Partial<B2BSearchResult> {
  success: boolean;
  error?: string;
  isPreview?: boolean;
}

const AUDIT_PIXELS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'meta_pixel', label: 'Meta Pixel' },
  { key: 'google_ads', label: 'Google Ads' },
  { key: 'ga4', label: 'GA4' },
  { key: 'tiktok_pixel', label: 'TikTok Pixel' },
];

function getMissingPixels(techStack: string[]): string[] {
  const normalized = new Set(techStack.map((item) => item.toLowerCase()));
  return AUDIT_PIXELS.filter((pixel) => !normalized.has(pixel.key)).map((pixel) => pixel.label);
}

export function InteractiveWorkbench({
  initialQuery = '',
  searchNonce = 0,
  onQueryChange,
}: InteractiveWorkbenchProps) {
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedIndustry, setSelectedIndustry] = useState('');
  const [industries, setIndustries] = useState<B2BFacetCount[]>([]);
  const [totalDirectoryLeads, setTotalDirectoryLeads] = useState<number | null>(null);
  const [leads, setLeads] = useState<GlobalLeadRecord[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const lastInitialQueryRef = useRef(initialQuery);
  const lastSearchNonceRef = useRef(searchNonce);

  useEffect(() => {
    if (
      initialQuery !== lastInitialQueryRef.current ||
      searchNonce !== lastSearchNonceRef.current
    ) {
      lastInitialQueryRef.current = initialQuery;
      lastSearchNonceRef.current = searchNonce;
      setQuery(initialQuery);
      setDebouncedQuery(initialQuery);
      setRetryTick((tick) => tick + 1);
    }
  }, [initialQuery, searchNonce]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadFacets() {
      try {
        const res = await fetch('/api/b2b-database/facets', {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as FacetsApiResponse;
        if (data.success && data.facets) {
          setIndustries(data.facets.industries.slice(0, 6));
          setTotalDirectoryLeads(data.facets.totalLeads);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    loadFacets();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPreviewLeads() {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          preview: 'true',
          limit: '5',
        });

        const trimmed = debouncedQuery.trim();
        if (trimmed) {
          params.set('q', trimmed);
        }
        if (selectedIndustry) {
          params.set('industry', selectedIndustry);
        }

        const res = await fetch(`/api/b2b-database/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as PreviewSearchApiResponse;

        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Unable to load directory preview');
        }

        setLeads(Array.isArray(data.leads) ? data.leads : []);
        setTotalMatches(typeof data.total === 'number' ? data.total : 0);
        setExecutionTimeMs(typeof data.executionTimeMs === 'number' ? data.executionTimeMs : null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to reach live directory');
        setLeads([]);
        setTotalMatches(0);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadPreviewLeads();
    return () => controller.abort();
  }, [debouncedQuery, selectedIndustry, retryTick]);

  const handleQueryInput = (nextValue: string) => {
    setQuery(nextValue);
    onQueryChange?.(nextValue);
  };

  const handleResetFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setSelectedIndustry('');
    onQueryChange?.('');
  };

  const claimQuery = query.trim();
  const claimHref = `/signup?claim=${encodeURIComponent(claimQuery)}`;

  const motionTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.22, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <section
      aria-label="Live B2B directory preview workbench"
      className="w-full rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 text-[var(--ink-primary)]"
    >
      {/* Search input + Primary Claim CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => handleQueryInput(event.target.value)}
            placeholder="Search company, niche, or city (e.g. Dentist, Austin, Real Estate)"
            aria-label="Search B2B directory by company, niche, or city"
            className="h-[44px] w-full rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] pl-11 pr-4 text-sm sm:text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
          />
        </div>

        <Link
          href={claimHref}
          className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--signal-emerald)] px-6 text-sm font-medium text-[var(--signal-emerald-ink)] transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
        >
          Unlock 50 free leads
        </Link>
      </div>

      {/* Industry quick-filter pills hydrated from /api/b2b-database/facets */}
      <div
        role="group"
        aria-label="Filter preview by industry"
        className="mt-4 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setSelectedIndustry('')}
          aria-pressed={selectedIndustry === ''}
          className={`inline-flex min-h-[36px] items-center rounded-full px-3.5 text-sm font-medium transition-[transform,opacity] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
            selectedIndustry === ''
              ? 'bg-[var(--ink-primary)] text-[var(--surface-void)]'
              : 'border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:opacity-90'
          }`}
        >
          All industries
        </button>

        {industries.map((industry) => {
          const isActive = selectedIndustry === industry.value;
          return (
            <button
              key={industry.value}
              type="button"
              onClick={() => setSelectedIndustry(isActive ? '' : industry.value)}
              aria-pressed={isActive}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-[transform,opacity] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                isActive
                  ? 'bg-[var(--ink-primary)] text-[var(--surface-void)]'
                  : 'border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] hover:opacity-90'
              }`}
            >
              <span>{industry.label}</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  isActive ? 'text-[var(--surface-void)] opacity-75' : 'text-[var(--ink-tertiary)]'
                }`}
              >
                {industry.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Directory status strip */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-hairline)] pt-4 text-sm text-[var(--ink-secondary)]">
        <span>
          {isLoading ? (
            'Querying live directory...'
          ) : (
            <>
              Showing <span className="font-mono tabular-nums text-[var(--ink-primary)]">{leads.length}</span> of{' '}
              <span className="font-mono tabular-nums text-[var(--ink-primary)]">{totalMatches}</span> matching records
              {totalDirectoryLeads !== null && !debouncedQuery.trim() && !selectedIndustry
                ? ` (${totalDirectoryLeads} indexed)`
                : ''}
            </>
          )}
        </span>

        {executionTimeMs !== null && !isLoading && !error && (
          <span className="font-mono text-xs tabular-nums text-[var(--ink-tertiary)]">
            {executionTimeMs} ms index query
          </span>
        )}
      </div>

      {/* Column header (desktop) */}
      <div className="mt-3 hidden grid-cols-[1.5fr_1fr_72px_1.2fr_1.3fr] gap-4 border-b border-[var(--surface-hairline)] pb-2.5 text-sm text-[var(--ink-tertiary)] md:grid">
        <span>Company</span>
        <span>Location</span>
        <span>Score</span>
        <span>Masked email</span>
        <span>Missing pixels</span>
      </div>

      {/* Results body */}
      <div className="min-h-[260px]">
        {isLoading ? (
          <ul aria-label="Loading preview records" className="divide-y divide-[var(--surface-hairline)]">
            {Array.from({ length: 5 }).map((_, index) => (
              <li
                key={index}
                className="grid grid-cols-1 gap-2 py-3.5 md:grid-cols-[1.5fr_1fr_72px_1.2fr_1.3fr] md:items-center md:gap-4"
              >
                <div className="space-y-1.5">
                  <div className="h-4 w-44 rounded bg-[var(--surface-obsidian)] opacity-80" />
                  <div className="h-3 w-28 rounded bg-[var(--surface-obsidian)] opacity-50" />
                </div>
                <div className="h-4 w-28 rounded bg-[var(--surface-obsidian)] opacity-60" />
                <div className="h-4 w-10 rounded bg-[var(--surface-obsidian)] opacity-70" />
                <div className="h-4 w-36 rounded bg-[var(--surface-obsidian)] opacity-60" />
                <div className="h-4 w-32 rounded bg-[var(--surface-obsidian)] opacity-60" />
              </li>
            ))}
          </ul>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-base font-medium text-[var(--signal-crimson)]">
              Could not load preview records
            </p>
            <p className="max-w-md text-sm text-[var(--ink-secondary)]">{error}</p>
            <button
              type="button"
              onClick={() => setRetryTick((tick) => tick + 1)}
              className="inline-flex h-[44px] items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              Retry search
            </button>
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-base font-medium text-[var(--ink-primary)]">
              No matching businesses found
            </p>
            <p className="max-w-md text-sm text-[var(--ink-secondary)]">
              No accounts matched your current search or industry filter. Reset filters to inspect the live index.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.ul
              key={`${debouncedQuery}-${selectedIndustry}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={motionTransition}
              className="divide-y divide-[var(--surface-hairline)]"
            >
              {leads.map((lead) => {
                const missingPixels = getMissingPixels(lead.techStack || []);
                const visibleMissing = missingPixels.slice(0, 2);
                const extraMissingCount = Math.max(0, missingPixels.length - visibleMissing.length);

                return (
                  <li
                    key={lead.id}
                    className="grid grid-cols-1 gap-2 py-3.5 md:grid-cols-[1.5fr_1fr_72px_1.2fr_1.3fr] md:items-center md:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm sm:text-base font-medium text-[var(--ink-primary)]">
                        {lead.businessName}
                      </p>
                      <p className="truncate text-xs text-[var(--ink-tertiary)]">
                        {lead.categoryDisplayName}
                      </p>
                    </div>

                    <div className="min-w-0 text-sm text-[var(--ink-secondary)] truncate">
                      {lead.city}, {lead.stateCode}
                    </div>

                    <div className="flex items-center gap-2 md:block">
                      <span className="text-xs text-[var(--ink-tertiary)] md:hidden">Score</span>
                      <span
                        className={`font-mono text-sm font-medium tabular-nums ${
                          lead.leadScore >= 85
                            ? 'text-[var(--signal-emerald)]'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {lead.leadScore}
                      </span>
                    </div>

                    <div className="min-w-0 font-mono text-xs sm:text-sm text-[var(--ink-secondary)] truncate">
                      {lead.email || 'No email indexed'}
                    </div>

                    <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                      {visibleMissing.length > 0 ? (
                        <>
                          {visibleMissing.map((pixel) => (
                            <span
                              key={pixel}
                              className="inline-flex items-center rounded-full bg-[var(--surface-obsidian)] px-2.5 py-0.5 text-xs text-[var(--signal-amber)]"
                            >
                              No {pixel}
                            </span>
                          ))}
                          {extraMissingCount > 0 && (
                            <span className="font-mono text-xs text-[var(--ink-tertiary)]">
                              +{extraMissingCount}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-[var(--ink-tertiary)]">
                          Full pixel stack
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </motion.ul>
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}
