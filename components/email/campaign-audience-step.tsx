'use client';

import { ArrowRight, Mail, Search, ShieldAlert, Users } from 'lucide-react';
import type { EmailListRecord, LeadRecord } from '@/lib/store';

export interface CampaignAudienceStepProps {
  lists: EmailListRecord[];
  allLeadsCount: number;
  selectedListId: string;
  onSelectListId: (id: string) => void;
  leadSearch: string;
  onLeadSearchChange: (value: string) => void;
  visibleLeads: LeadRecord[];
  selectedLeadIds: Set<string>;
  suppressedEmailSet: Set<string>;
  onToggleLead: (id: string) => void;
  onSelectAll: () => void;
  onSelectVerifiedOnly: () => void;
  onDeselectAll: () => void;
  onContinue: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

function isLeadSuppressed(lead: LeadRecord, suppressedEmailSet: Set<string>): boolean {
  if (lead.tags?.some((tag) => tag === 'unsubscribed' || tag === 'bounced' || tag === 'suppressed')) {
    return true;
  }
  const email = (lead.email || lead.emails?.[0] || '').trim().toLowerCase();
  return Boolean(email && suppressedEmailSet.has(email));
}

export function CampaignAudienceStep({
  lists,
  allLeadsCount,
  selectedListId,
  onSelectListId,
  leadSearch,
  onLeadSearchChange,
  visibleLeads,
  selectedLeadIds,
  suppressedEmailSet,
  onToggleLead,
  onSelectAll,
  onSelectVerifiedOnly,
  onDeselectAll,
  onContinue,
}: CampaignAudienceStepProps) {
  const leadsWithEmailCount = visibleLeads.filter(
    (lead) => Boolean(lead.email || lead.emails?.[0])
  ).length;

  return (
    <section
      aria-label="Step 1: Audience selection"
      className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-3 border-b border-[var(--surface-hairline)] pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-base font-medium text-[var(--ink-primary)] flex items-center gap-2">
            <Users size={17} className="text-[var(--signal-emerald)]" aria-hidden="true" />
            <span>Step 1: Select Target Audience</span>
          </h2>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
            Filter by saved segment or search scraped businesses. Suppressed contacts are excluded automatically before launch.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="audience-list-filter" className="sr-only">
            Filter by lead list
          </label>
          <select
            id="audience-list-filter"
            value={selectedListId}
            onChange={(e) => onSelectListId(e.target.value)}
            className={`rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
          >
            <option value="">All Discovered Leads ({allLeadsCount})</option>
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name} ({list.leadCount} leads)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Search & Bulk Selection Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search target leads"
            value={leadSearch}
            onChange={(e) => onLeadSearchChange(e.target.value)}
            placeholder="Search by business name, city, email, or category..."
            className={`w-full rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] py-2 pl-9 pr-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onSelectAll}
            className={`rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 py-1.5 text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            Select All ({visibleLeads.length})
          </button>
          <button
            type="button"
            onClick={onSelectVerifiedOnly}
            className={`rounded-full border border-[var(--signal-emerald)]/35 bg-[var(--signal-emerald)]/12 px-3 py-1.5 text-[var(--signal-emerald)] hover:bg-[var(--signal-emerald)]/20 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            With Email ({leadsWithEmailCount})
          </button>
          <button
            type="button"
            onClick={onDeselectAll}
            className={`rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Leads Table */}
      <div className="max-h-[420px] overflow-y-auto rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="sticky top-0 z-10 border-b border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-secondary)]">
              <th className="w-10 p-3 text-center">
                <input
                  type="checkbox"
                  aria-label="Select all visible leads"
                  checked={visibleLeads.length > 0 && visibleLeads.every((l) => selectedLeadIds.has(l.id))}
                  onChange={(e) => (e.target.checked ? onSelectAll() : onDeselectAll())}
                  className="rounded accent-[var(--signal-emerald)] cursor-pointer"
                />
              </th>
              <th className="p-3 font-medium">Business</th>
              <th className="p-3 font-medium">Email &amp; Status</th>
              <th className="p-3 font-medium">Location</th>
              <th className="p-3 font-medium">Category</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--surface-hairline)]">
            {visibleLeads.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-10 text-center text-xs text-[var(--ink-secondary)]">
                  No leads match the current search or list filter.
                </td>
              </tr>
            ) : (
              visibleLeads.map((lead) => {
                const isSelected = selectedLeadIds.has(lead.id);
                const leadEmail = lead.email || lead.emails?.[0] || '';
                const suppressed = isLeadSuppressed(lead, suppressedEmailSet);

                return (
                  <tr
                    key={lead.id}
                    onClick={() => onToggleLead(lead.id)}
                    className={`transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--signal-emerald)]/10'
                        : 'hover:bg-[var(--surface-obsidian)]/60'
                    }`}
                  >
                    <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${lead.businessName}`}
                        checked={isSelected}
                        onChange={() => onToggleLead(lead.id)}
                        className="rounded accent-[var(--signal-emerald)] cursor-pointer"
                      />
                    </td>
                    <td className="p-3">
                      <span className="block font-medium text-[var(--ink-primary)]">
                        {lead.businessName}
                      </span>
                      {lead.website && (
                        <span className="block max-w-xs truncate font-mono text-[11px] text-[var(--ink-tertiary)]">
                          {lead.website.replace(/^https?:\/\//i, '')}
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {leadEmail ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[var(--ink-primary)]">
                            <Mail size={12} className="text-[var(--signal-emerald)]" aria-hidden="true" />
                            <span>{leadEmail}</span>
                          </span>
                          {suppressed && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/12 px-2 py-0.5 text-[11px] font-mono text-[var(--signal-crimson)]">
                              <ShieldAlert size={10} aria-hidden="true" />
                              <span>Suppressed</span>
                            </span>
                          )}
                          {!suppressed && !lead.isEmailVerified && (
                            <span className="rounded-full border border-[var(--signal-amber)]/35 bg-[var(--signal-amber)]/12 px-2 py-0.5 text-[11px] font-mono text-[var(--signal-amber)]">
                              Unverified
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--signal-amber)]">No email recorded</span>
                      )}
                    </td>
                    <td className="p-3 text-[var(--ink-secondary)]">
                      <div>{lead.city || 'Local area'}</div>
                      {lead.rating > 0 && (
                        <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-tertiary)]">
                          {lead.rating} ({lead.reviewCount || 0} reviews)
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-[var(--ink-secondary)]">
                      {lead.category || 'Local Business'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--surface-hairline)] pt-3">
        <span className="text-xs text-[var(--ink-secondary)]">
          <strong className="font-mono text-[var(--ink-primary)]">{selectedLeadIds.size}</strong>{' '}
          {selectedLeadIds.size === 1 ? 'lead' : 'leads'} selected for sequence enrollment
        </span>

        <button
          type="button"
          onClick={onContinue}
          disabled={selectedLeadIds.size === 0}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-5 text-xs font-semibold text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 disabled:opacity-40 cursor-pointer ${FOCUS_RING_CLASS}`}
        >
          <span>Continue to Sequence &amp; Copy</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
