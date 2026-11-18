// lib/email/suppression.ts — Global Email Suppression & Opt-Out Registry
import { getLeads, updateLead } from '@/lib/store';

// Set of suppressed normalized email addresses (lowercase)
const suppressedEmails = new Set<string>();

export interface SuppressionRecord {
  email: string;
  reason: 'unsubscribe' | 'bounce' | 'complaint' | 'manual';
  timestamp: string;
  leadId?: string;
}

const suppressionList: SuppressionRecord[] = [];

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
 * Checks whether an email is currently suppressed from cold outreach.
 */
export function isEmailSuppressed(email: string): boolean {
  const norm = normalizeEmail(email);
  return suppressedEmails.has(norm);
}

/**
 * Adds an email to the global suppression list and tags any matching lead.
 */
export async function suppressEmail(
  email: string,
  reason: 'unsubscribe' | 'bounce' | 'complaint' | 'manual' = 'unsubscribe',
  leadId?: string
): Promise<SuppressionRecord> {
  const norm = normalizeEmail(email);
  suppressedEmails.add(norm);

  const record: SuppressionRecord = {
    email: norm,
    reason,
    timestamp: new Date().toISOString(),
    leadId,
  };

  suppressionList.unshift(record);

  // If a leadId is provided or found, tag the lead with 'unsubscribed' and move to 'lost'
  try {
    const leads = await getLeads();
    const targetLead = leadId 
      ? leads.find((l) => l.id === leadId)
      : leads.find((l) => normalizeEmail(l.email) === norm || (l.emails && l.emails.some((e) => normalizeEmail(e) === norm)));

    if (targetLead) {
      const existingTags = targetLead.tags || [];
      const updatedTags = existingTags.includes('unsubscribed')
        ? existingTags
        : [...existingTags, 'unsubscribed'];

      await updateLead(targetLead.id, {
        stage: 'lost',
        tags: updatedTags,
        notes: (targetLead.notes ? targetLead.notes + '\n' : '') + `[${new Date().toISOString()}] Unsubscribed from cold outreach via inbound reply.`,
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
