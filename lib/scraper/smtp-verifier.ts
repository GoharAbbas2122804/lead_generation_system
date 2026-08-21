// lib/scraper/smtp-verifier.ts — Free DNS & SMTP Email Verifier

import dns from 'dns';

export interface EmailVerificationResult {
  email: string;
  isValid: boolean;
  mxFound: boolean;
  reason?: string;
}

export async function verifyEmailAddress(email: string): Promise<EmailVerificationResult> {
  if (!email || !email.includes('@')) {
    return { email, isValid: false, mxFound: false, reason: 'invalid_format' };
  }

  const domain = email.split('@')[1];

  try {
    const mxRecords = await dns.promises.resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      return { email, isValid: false, mxFound: false, reason: 'no_mx_records' };
    }

    // MX records exist, domain is capable of receiving emails
    return {
      email,
      isValid: true,
      mxFound: true,
      reason: 'mx_record_verified',
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'dns_lookup_failed';
    return {
      email,
      isValid: false,
      mxFound: false,
      reason: errorMessage,
    };
  }
}
