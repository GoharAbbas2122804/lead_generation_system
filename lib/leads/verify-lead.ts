// lib/leads/verify-lead.ts — Strip Dummy/Invalid Emails & Verify via Existing SMTP/MX Verifier
import { verifyEmailDeep, type EmailVerificationResult } from '@/lib/scraper/smtp-verifier';

const DUMMY_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'testing.com',
  'domain.com',
  'yourdomain.com',
  'company.com',
  'sample.com',
  'fake.com',
  'placeholder.com',
  'sentry.io',
  'wixpress.com',
  'schema.org',
  'format.com',
]);

const DUMMY_LOCAL_PREFIXES = new Set([
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'test',
  'fake',
  'dummy',
  'placeholder',
  'user',
  'name',
  'email',
  'yourname',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isDummyOrPlaceholderEmail(email: string): boolean {
  const norm = (email || '').trim().toLowerCase();
  if (!norm || !EMAIL_RE.test(norm)) return true;
  const [local, domain] = norm.split('@');
  if (!local || !domain) return true;
  if (DUMMY_DOMAINS.has(domain)) return true;
  if (domain.endsWith('.example') || domain.endsWith('.invalid') || domain.endsWith('.test')) return true;
  if (DUMMY_LOCAL_PREFIXES.has(local)) return true;
  return false;
}

export interface LeadEmailCleanResult {
  validEmails: string[];
  removedEmails: Array<{ email: string; reason: string }>;
  primaryEmail: string;
  isEmailVerified: boolean;
  details: EmailVerificationResult[];
}

export async function verifyAndCleanLeadEmails(
  rawEmails: Array<string | null | undefined>,
  options?: { skipSmtpSocket?: boolean; timeoutMs?: number }
): Promise<LeadEmailCleanResult> {
  const seen = new Set<string>();
  const uniqueEmails: string[] = [];
  for (const raw of rawEmails) {
    if (!raw || typeof raw !== 'string') continue;
    const norm = raw.trim().toLowerCase();
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    uniqueEmails.push(norm);
  }

  const validEmails: string[] = [];
  const removedEmails: Array<{ email: string; reason: string }> = [];
  const details: EmailVerificationResult[] = [];

  for (const email of uniqueEmails) {
    if (isDummyOrPlaceholderEmail(email)) {
      removedEmails.push({ email, reason: 'dummy_or_placeholder' });
      continue;
    }

    const res = await verifyEmailDeep(email, {
      skipSmtpSocket: options?.skipSmtpSocket ?? false,
      timeoutMs: options?.timeoutMs ?? 2500,
    });
    details.push(res);

    if (
      res.isValid &&
      res.status !== 'undeliverable' &&
      res.status !== 'disposable' &&
      res.status !== 'invalid_syntax'
    ) {
      validEmails.push(email);
    } else {
      removedEmails.push({ email, reason: res.status || res.reason });
    }
  }

  const primaryEmail = validEmails[0] ?? '';
  // Mark verified if at least one email passed verification cleanly
  const isEmailVerified = validEmails.length > 0;

  return {
    validEmails,
    removedEmails,
    primaryEmail,
    isEmailVerified,
    details,
  };
}
