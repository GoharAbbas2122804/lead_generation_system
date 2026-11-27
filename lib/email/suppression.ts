// lib/email/suppression.ts — Global Email Suppression & Opt-Out Registry (Prisma + Memory Cache)
import { db, isDbConfigured } from '@/lib/db';
import { getLeads, updateLead } from '@/lib/store';

export type SuppressionReason = 'unsubscribe' | 'bounce' | 'complaint' | 'manual';

export interface SuppressionRecord {
  email: string;
  reason: SuppressionReason;
  timestamp: string;
  leadId?: string;
}

// Fast synchronous in-memory cache of suppressed normalized email addresses (lowercase)
const suppressedEmails = new Set<string>();
const suppressionList: SuppressionRecord[] = [];

async function withDbTimeout<T>(promise: Promise<T>, ms = 2500): Promise<T> {
  if (!isDbConfigured) {
    promise.catch(() => {});
    throw new Error('Database not configured');
  }
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => reject(new Error('DB Timeout')), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer!));
}

function recordInMemorySuppression(record: SuppressionRecord): void {
  if (!record.email) return;
  suppressedEmails.add(record.email);
  const existingIdx = suppressionList.findIndex((r) => r.email === record.email);
  if (existingIdx >= 0) {
    suppressionList.splice(existingIdx, 1);
  }
  suppressionList.unshift(record);
}

/**
 * Normalizes an email address for consistent comparison.
 */
export function normalizeEmail(email: string): string {
  if (!email) return '';
  const match = email.match(/<([^>]+)>/);
  const raw = match ? match[1] : email;
  return raw.trim().toLowerCase();
}

/**
 * Checks whether an email is currently suppressed from cold outreach (synchronous memory cache).
 */
export function isEmailSuppressed(email: string): boolean {
  const norm = normalizeEmail(email);
  if (!norm) return false;
  return suppressedEmails.has(norm);
}

/**
 * Checks whether an email is suppressed in either the memory cache or Prisma SuppressedEmail table.
 */
export async function isEmailSuppressedAsync(email: string): Promise<boolean> {
  const norm = normalizeEmail(email);
  if (!norm) return false;
  if (suppressedEmails.has(norm)) return true;

  if (isDbConfigured) {
    try {
      const existing = await withDbTimeout(
        db.suppressedEmail.findUnique({ where: { email: norm } }),
        2500
      );
      if (existing) {
        recordInMemorySuppression({
          email: existing.email,
          reason: (existing.reason as SuppressionReason) || 'unsubscribe',
          timestamp: existing.createdAt.toISOString(),
          leadId: existing.leadId || undefined,
        });
        return true;
      }
    } catch {
      // Offline / unreachable DB: fall back cleanly to memory cache
    }
  }

  return false;
}

/**
 * Hydrates the in-memory suppression cache from Prisma SuppressedEmail when available.
 */
export async function loadSuppressedEmails(): Promise<SuppressionRecord[]> {
  if (isDbConfigured) {
    try {
      const rows = await withDbTimeout(
        db.suppressedEmail.findMany({ orderBy: { createdAt: 'desc' } }),
        3000
      );
      for (const row of rows) {
        const norm = normalizeEmail(row.email);
        if (!norm) continue;
        suppressedEmails.add(norm);
        if (!suppressionList.some((r) => r.email === norm)) {
          suppressionList.push({
            email: norm,
            reason: (row.reason as SuppressionReason) || 'unsubscribe',
            timestamp: row.createdAt.toISOString(),
            leadId: row.leadId || undefined,
          });
        }
      }
    } catch {
      // Offline / unreachable DB: return in-memory cache cleanly
    }
  }

  return getSuppressedEmails();
}

/**
 * Adds an email to the global suppression list (memory + Prisma SuppressedEmail)
 * and updates any matching lead (including setting isEmailVerified: false on bounce/complaint).
 */
export async function suppressEmail(
  email: string,
  reason: SuppressionReason = 'unsubscribe',
  leadId?: string
): Promise<SuppressionRecord> {
  const norm = normalizeEmail(email);
  if (!norm && !leadId) {
    return {
      email: '',
      reason,
      timestamp: new Date().toISOString(),
    };
  }

  const record: SuppressionRecord = {
    email: norm,
    reason,
    timestamp: new Date().toISOString(),
    leadId,
  };

  recordInMemorySuppression(record);

  if (norm && isDbConfigured) {
    try {
      await withDbTimeout(
        db.suppressedEmail.upsert({
          where: { email: norm },
          update: {
            reason,
            ...(leadId ? { leadId } : {}),
          },
          create: {
            email: norm,
            reason,
            leadId: leadId || null,
          },
        }),
        2500
      );
    } catch {
      // Non-blocking: offline/test DB failures never break suppression
    }
  }

  const isDeliverabilityFailure = reason === 'bounce' || reason === 'complaint';
  const tagToAdd = reason === 'bounce' ? 'bounced' : 'unsubscribed';
  const noteSuffix =
    reason === 'bounce'
      ? `[${new Date().toISOString()}] Hard bounce detected — suppressed and marked email unverified.`
      : reason === 'complaint'
        ? `[${new Date().toISOString()}] Spam complaint received — suppressed and marked email unverified.`
        : `[${new Date().toISOString()}] Unsubscribed from cold outreach via inbound reply.`;

  // Update matching lead tags, stage, and verification status
  try {
    const leads = await getLeads();
    const targetLead = leadId
      ? leads.find((l) => l.id === leadId)
      : norm
        ? leads.find(
            (l) =>
              normalizeEmail(l.email) === norm ||
              (l.emails && l.emails.some((e) => normalizeEmail(e) === norm))
          )
        : undefined;

    if (targetLead) {
      const existingTags = targetLead.tags || [];
      const updatedTags = existingTags.includes(tagToAdd)
        ? existingTags
        : [...existingTags, tagToAdd];

      await updateLead(targetLead.id, {
        stage: 'lost',
        tags: updatedTags,
        ...(isDeliverabilityFailure ? { isEmailVerified: false } : {}),
        notes: (targetLead.notes ? targetLead.notes + '\n' : '') + noteSuffix,
      });
    } else if (leadId && isDeliverabilityFailure) {
      await updateLead(leadId, {
        isEmailVerified: false,
      });
    }
  } catch {
    // Non-blocking update
  }

  return record;
}

/**
 * Returns all currently suppressed records.
 */
export function getSuppressedEmails(): SuppressionRecord[] {
  return [...suppressionList];
}
