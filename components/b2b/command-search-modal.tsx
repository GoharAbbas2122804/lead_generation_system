'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Check,
  Code2,
  Globe,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { B2BFacets } from '@/lib/b2b/types';

export interface CommandSearchActiveFilters {
  query: string;
  industry: string;
  country: string;
  techStack: string[];
  excludeTechStack: string[];
  verifiedOnly: boolean;
  minScore: number;
}

export type CommandFilterAction =
  | { type: 'set_query'; value: string }
  | { type: 'set_industry'; value: string }
  | { type: 'set_country'; value: string }
  | { type: 'toggle_tech'; value: string }
  | { type: 'toggle_exclude_tech'; value: string }
  | { type: 'toggle_verified_only' }
  | { type: 'set_min_score'; value: number }
  | { type: 'reset_all' };

export interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  facets: B2BFacets | null;
  activeFilters: CommandSearchActiveFilters;
  onApplyFilter: (action: CommandFilterAction) => void;
}

interface CommandItem {
  id: string;
  section: 'Search' | 'Missing Pixel Gaps' | 'Verification & Fit' | 'Industries' | 'Tech Stack' | 'Regions';
  label: string;
  description: string;
  countLabel?: string;
  active: boolean;
  keywords: string;
  kind: 'search' | 'gap' | 'verify' | 'industry' | 'tech' | 'region' | 'reset';
  action: CommandFilterAction;
}

const MISSING_GAP_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
}> = [
  {
    id: 'meta_pixel',
    label: 'Missing Meta Pixel',
    description: 'Prospects running no Meta retargeting pixel',
  },
  {
    id: 'ga4',
    label: 'Missing Google Analytics 4',
    description: 'Prospects without GA4 conversion telemetry',
  },
  {
    id: 'google_ads',
    label: 'Missing Google Ads',
    description: 'Prospects without Google Ads conversion tag',
  },
  {
    id: 'hubspot',
    label: 'Missing HubSpot CRM',
    description: 'Prospects not running HubSpot tracking',
  },
];

const TECH_LABELS: Record<string, string> = {
  meta_pixel: 'Meta Pixel',
  ga4: 'Google Analytics 4',
  google_ads: 'Google Ads',
  wordpress: 'WordPress',
  shopify: 'Shopify',
  nextjs: 'Next.js',
  webflow: 'Webflow',
  hubspot: 'HubSpot',
};

const COUNTRY_LABELS: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
};

function renderItemIcon(kind: CommandItem['kind']) {
  switch (kind) {
    case 'gap':
      return <AlertTriangle size={15} className="text-[var(--signal-amber)] shrink-0" />;
    case 'verify':
      return <ShieldCheck size={15} className="text-[var(--signal-emerald)] shrink-0" />;
    case 'industry':
      return <Building2 size={15} className="text-[var(--ink-secondary)] shrink-0" />;
    case 'tech':
      return <Code2 size={15} className="text-[var(--ink-secondary)] shrink-0" />;
    case 'region':
      return <Globe size={15} className="text-[var(--ink-secondary)] shrink-0" />;
    case 'reset':
      return <RotateCcw size={15} className="text-[var(--signal-crimson)] shrink-0" />;
    case 'search':
    default:
      return <Search size={15} className="text-[var(--signal-emerald)] shrink-0" />;
  }
}

export function CommandSearchModal({
  isOpen,
  onClose,
  facets,
  activeFilters,
  onApplyFilter,
}: CommandSearchModalProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {isOpen && (
        <CommandSearchDialog
          onClose={onClose}
          facets={facets}
          activeFilters={activeFilters}
          onApplyFilter={onApplyFilter}
          prefersReducedMotion={Boolean(prefersReducedMotion)}
        />
      )}
    </AnimatePresence>
  );
}

interface CommandSearchDialogProps {
  onClose: () => void;
  facets: B2BFacets | null;
  activeFilters: CommandSearchActiveFilters;
  onApplyFilter: (action: CommandFilterAction) => void;
  prefersReducedMotion: boolean;
}

function CommandSearchDialog({
  onClose,
  facets,
  activeFilters,
  onApplyFilter,
  prefersReducedMotion,
}: CommandSearchDialogProps) {
  const [commandInput, setCommandInput] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const hasActiveFilters = Boolean(
    activeFilters.query.trim() ||
      activeFilters.industry !== 'all' ||
      activeFilters.country !== 'all' ||
      activeFilters.techStack.length > 0 ||
      activeFilters.excludeTechStack.length > 0 ||
      activeFilters.verifiedOnly ||
      activeFilters.minScore > 0
  );

  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [];
    const trimmed = commandInput.trim();

    if (trimmed) {
      items.push({
        id: 'action-apply-query',
        section: 'Search',
        label: `Search directory for "${trimmed}"`,
        description: 'Apply text filter across company, domain, and city',
        active: activeFilters.query.trim() === trimmed,
        keywords: trimmed.toLowerCase(),
        kind: 'search',
        action: { type: 'set_query', value: trimmed },
      });
    }

    const techCountMap = new Map<string, number>();
    for (const item of facets?.techStack ?? []) {
      techCountMap.set(item.value.toLowerCase(), item.count);
    }

    for (const preset of MISSING_GAP_PRESETS) {
      const presentCount = techCountMap.get(preset.id) ?? 0;
      const missingCount = facets ? Math.max(0, facets.totalLeads - presentCount) : null;
      items.push({
        id: `gap-${preset.id}`,
        section: 'Missing Pixel Gaps',
        label: preset.label,
        description: preset.description,
        countLabel: missingCount !== null ? `${missingCount.toLocaleString()} gaps` : undefined,
        active: activeFilters.excludeTechStack.includes(preset.id),
        keywords: `missing gap exclude ${preset.id} ${preset.label.toLowerCase()}`,
        kind: 'gap',
        action: { type: 'toggle_exclude_tech', value: preset.id },
      });
    }

    items.push({
      id: 'verify-deliverable-only',
      section: 'Verification & Fit',
      label: 'Verified Deliverable Only',
      description: 'Restrict results to SMTP-verified email contacts',
      countLabel: facets ? `${facets.verifiedEmailsCount.toLocaleString()} verified` : undefined,
      active: activeFilters.verifiedOnly,
      keywords: 'verified deliverable email smtp valid',
      kind: 'verify',
      action: { type: 'toggle_verified_only' },
    });

    items.push({
      id: 'fit-tier-one',
      section: 'Verification & Fit',
      label: 'Tier 1 ICP Fit (80+)',
      description: 'Filter companies scoring 80 or higher on digital maturity',
      active: activeFilters.minScore >= 80,
      keywords: 'icp score 80 tier 1 high fit',
      kind: 'verify',
      action: {
        type: 'set_min_score',
        value: activeFilters.minScore >= 80 ? 0 : 80,
      },
    });

    if (hasActiveFilters) {
      items.push({
        id: 'reset-all-filters',
        section: 'Verification & Fit',
        label: 'Clear All Active Filters',
        description: 'Reset search query, industry, tech stack, and gap filters',
        active: false,
        keywords: 'clear reset remove all filters',
        kind: 'reset',
        action: { type: 'reset_all' },
      });
    }

    for (const ind of (facets?.industries ?? []).slice(0, 8)) {
      items.push({
        id: `industry-${ind.value}`,
        section: 'Industries',
        label: ind.label,
        description: 'Filter prospects by parent industry',
        countLabel: ind.count.toLocaleString(),
        active: activeFilters.industry === ind.value,
        keywords: `industry ${ind.value.toLowerCase()} ${ind.label.toLowerCase()}`,
        kind: 'industry',
        action: {
          type: 'set_industry',
          value: activeFilters.industry === ind.value ? 'all' : ind.value,
        },
      });
    }

    const techEntries =
      facets && facets.techStack.length > 0
        ? facets.techStack.slice(0, 8)
        : Object.keys(TECH_LABELS).map((id) => ({
            value: id,
            label: TECH_LABELS[id],
            count: 0,
          }));

    for (const tech of techEntries) {
      const normalizedId = tech.value.toLowerCase();
      const displayLabel = TECH_LABELS[normalizedId] || tech.label || tech.value;
      items.push({
        id: `tech-${normalizedId}`,
        section: 'Tech Stack',
        label: `Uses ${displayLabel}`,
        description: 'Require detected technology signal',
        countLabel: tech.count > 0 ? tech.count.toLocaleString() : undefined,
        active: activeFilters.techStack.includes(normalizedId),
        keywords: `tech stack uses include ${normalizedId} ${displayLabel.toLowerCase()}`,
        kind: 'tech',
        action: { type: 'toggle_tech', value: normalizedId },
      });
    }

    for (const country of (facets?.countries ?? []).slice(0, 4)) {
      const countryLabel = COUNTRY_LABELS[country.value] || country.label || country.value;
      items.push({
        id: `country-${country.value}`,
        section: 'Regions',
        label: countryLabel,
        description: `Filter directory to ${country.value}`,
        countLabel: country.count.toLocaleString(),
        active: activeFilters.country === country.value,
        keywords: `country region ${country.value.toLowerCase()} ${countryLabel.toLowerCase()}`,
        kind: 'region',
        action: {
          type: 'set_country',
          value: activeFilters.country === country.value ? 'all' : country.value,
        },
      });
    }

    return items;
  }, [activeFilters, commandInput, facets, hasActiveFilters]);

  const filteredItems = useMemo(() => {
    const tokens = commandInput
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return allItems;
    return allItems.filter((item) => {
      if (item.kind === 'search') return true;
      const haystack = `${item.label.toLowerCase()} ${item.description.toLowerCase()} ${item.section.toLowerCase()} ${item.keywords}`;
      return tokens.every((token) => haystack.includes(token));
    });
  }, [allItems, commandInput]);

  const safeActiveIndex =
    filteredItems.length === 0 ? 0 : Math.min(activeIndex, filteredItems.length - 1);

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) {
        previous.focus();
      }
    };
  }, []);

  useEffect(() => {
    const activeEl = optionRefs.current[safeActiveIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [safeActiveIndex, filteredItems]);

  const executeItem = (item: CommandItem) => {
    onApplyFilter(item.action);
    onClose();
  };

  const handleDialogKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }

    if (e.key === 'Tab' && dialogRef.current) {
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey && (!active || active === first || !dialogRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialogRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredItems.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      return;
    }

    if (e.key === 'Enter' && filteredItems.length > 0) {
      e.preventDefault();
      const target = filteredItems[safeActiveIndex] ?? filteredItems[0];
      if (target) {
        executeItem(target);
      }
    }
  };

  const groupedSections = useMemo(() => {
    const groups: Array<{
      section: CommandItem['section'];
      items: Array<{ item: CommandItem; flatIndex: number }>;
    }> = [];
    const indexBySection = new Map<CommandItem['section'], number>();

    filteredItems.forEach((item, flatIndex) => {
      const existingIdx = indexBySection.get(item.section);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push({ item, flatIndex });
      } else {
        indexBySection.set(item.section, groups.length);
        groups.push({ section: item.section, items: [{ item, flatIndex }] });
      }
    });

    return groups;
  }, [filteredItems]);

  const activeDescendantId = filteredItems[safeActiveIndex]
    ? `cmd-option-${filteredItems[safeActiveIndex].id}`
    : undefined;

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--surface-void)]/80 backdrop-blur-sm px-4 pt-16 sm:pt-24"
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command search and prospect filters"
        initial={
          prefersReducedMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : { opacity: 0, scale: 0.98, y: -8 }
        }
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={
          prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.98, y: -6 }
        }
        transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleDialogKeyDown}
        className="w-full max-w-2xl overflow-hidden rounded-[var(--radius-modals)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] shadow-[var(--shadow-subtle-3)] text-[var(--ink-primary)]"
      >
        {/* Search Command Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--surface-hairline)] bg-[var(--surface-carbon)]">
          <Search size={16} className="text-[var(--signal-emerald)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-search-listbox"
            aria-activedescendant={activeDescendantId}
            value={commandInput}
            onChange={(e) => {
              setCommandInput(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to industry, missing pixel gap, tech stack, or search query..."
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] rounded-md px-1 py-0.5"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] transition-colors duration-150 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
          >
            <span>Esc</span>
            <X size={12} />
          </button>
        </div>

        {/* Command Results */}
        <div
          id="command-search-listbox"
          role="listbox"
          aria-label="Available filter commands"
          className="max-h-[420px] overflow-y-auto p-2 space-y-3"
        >
          {groupedSections.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Sparkles size={20} className="mx-auto text-[var(--ink-tertiary)]" />
              <p className="text-sm text-[var(--ink-secondary)]">
                No matching filter presets found
              </p>
            </div>
          ) : (
            groupedSections.map((group) => (
              <div key={group.section} className="space-y-1">
                <div className="px-3 pt-1.5 pb-1 text-xs font-medium text-[var(--ink-tertiary)]">
                  {group.section}
                </div>
                {group.items.map(({ item, flatIndex }) => {
                  const isHighlighted = flatIndex === safeActiveIndex;
                  return (
                    <button
                      key={item.id}
                      id={`cmd-option-${item.id}`}
                      ref={(el) => {
                        optionRefs.current[flatIndex] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onFocus={() => setActiveIndex(flatIndex)}
                      onClick={() => executeItem(item)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] ${
                        isHighlighted
                          ? 'bg-[var(--surface-carbon)] border border-[var(--surface-hairline)]'
                          : 'border border-transparent hover:bg-[var(--surface-carbon)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {renderItemIcon(item.kind)}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--ink-primary)] truncate">
                            {item.label}
                          </div>
                          <div className="text-xs text-[var(--ink-secondary)] truncate">
                            {item.description}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.countLabel && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-mono text-[var(--ink-secondary)] bg-[var(--surface-void)] border border-[var(--surface-hairline)]">
                            {item.countLabel}
                          </span>
                        )}
                        {item.active && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--signal-emerald)]/15 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30">
                            <Check size={11} />
                            <span>Active</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Keyboard Hint Footer */}
        <div className="px-4 py-2.5 border-t border-[var(--surface-hairline)] bg-[var(--surface-carbon)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-tertiary)]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] font-mono text-[var(--ink-secondary)]">
                ↑↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] font-mono text-[var(--ink-secondary)]">
                Enter
              </kbd>
              <span>Apply filter</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] font-mono text-[var(--ink-secondary)]">
                Esc
              </kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="font-mono text-[var(--ink-secondary)]">
            {facets ? `${facets.totalLeads.toLocaleString()} indexed records` : 'Live B2B index'}
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
