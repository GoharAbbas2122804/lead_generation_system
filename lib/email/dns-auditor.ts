// lib/email/dns-auditor.ts — Live DNS Auditor (MX/SPF/DMARC/DKIM) & Deliverability Scoring Engine
import { isIP } from 'node:net';
import { promises as dnsPromises } from 'node:dns';

export type DnsCheckStatus = 'pass' | 'warn' | 'fail';

export interface DnsCheckItem {
  status: DnsCheckStatus;
  summary: string;
  records: string[];
  remediation?: string;
}

export interface DnsAuditChecks {
  mx: DnsCheckItem;
  spf: DnsCheckItem;
  dmarc: DnsCheckItem;
  dkim: DnsCheckItem;
}

export interface DnsResolver {
  resolveMx: (hostname: string) => Promise<Array<{ exchange: string; priority: number }>>;
  resolveTxt: (hostname: string) => Promise<string[][]>;
}

export interface DnsAuditReport {
  domain: string;
  checkedAt: string;
  dkimSelectorUsed?: string;
  scoreContribution: number;
  checks: DnsAuditChecks;
}

const DNS_TIMEOUT_MS = 3000;

const BLOCKED_EXACT_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
]);

const BLOCKED_TLDS = new Set([
  'localhost',
  'local',
  'internal',
  'arpa',
  'lan',
  'home',
  'intranet',
  'corp',
]);

export const DEFAULT_DKIM_SELECTORS = [
  'google',
  'resend',
  'default',
  'selector1',
  'selector2',
  'k1',
  's1',
  'dkim',
] as const;

const LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const TLD_REGEX = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i;
const DKIM_SELECTOR_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9_-]{0,61}[a-z0-9])?$/i;

const defaultResolver: DnsResolver = {
  resolveMx: (hostname) => dnsPromises.resolveMx(hostname),
  resolveTxt: (hostname) => dnsPromises.resolveTxt(hostname),
};

/**
 * Validates that a candidate domain is a public, syntactically valid FQDN suitable for DNS auditing.
 * Rejects IP literals, localhost, private/internal TLDs, URLs, ports, auth info, and whitespace before any DNS lookup.
 */
export function isValidAuditDomain(domain: string): boolean {
  if (typeof domain !== 'string' || domain.length === 0 || domain.length > 253) {
    return false;
  }

  // Reject any whitespace, URL delimiters, ports, userinfo, or IPv6 brackets
  if (/[\s/:@[\]?#\\]/.test(domain)) {
    return false;
  }

  if (isIP(domain) !== 0) {
    return false;
  }

  const normalized = domain.toLowerCase();
  if (BLOCKED_EXACT_HOSTNAMES.has(normalized)) {
    return false;
  }

  const labels = normalized.split('.');
  if (labels.length < 2) {
    return false;
  }

  for (const label of labels) {
    if (!LABEL_REGEX.test(label)) {
      return false;
    }
  }

  const tld = labels[labels.length - 1];
  if (!TLD_REGEX.test(tld) || BLOCKED_TLDS.has(tld)) {
    return false;
  }

  return true;
}

/**
 * Validates an optional DKIM selector label (or dot-separated selector labels).
 */
export function isValidDkimSelector(selector: string): boolean {
  if (typeof selector !== 'string' || selector.length === 0 || selector.length > 128) {
    return false;
  }
  if (/[\s/:@[\]?#\\]/.test(selector)) {
    return false;
  }
  const labels = selector.split('.');
  return labels.every((label) => DKIM_SELECTOR_LABEL_REGEX.test(label));
}

function joinTxtRecords(txtRecords: string[][]): string[] {
  return txtRecords.map((chunks) => chunks.join('')).filter((entry) => entry.length > 0);
}

/**
 * Evaluates TXT records for RFC 7208 SPF policy compliance.
 */
export function evaluateSpfRecords(txtRecords: string[][]): DnsCheckItem {
  const joined = joinTxtRecords(txtRecords);
  const spfRecords = joined.filter((rec) => /^v=spf1(?:\s|$)/i.test(rec.trim()));

  if (spfRecords.length === 0) {
    return {
      status: 'fail',
      summary: 'No SPF (v=spf1) TXT record found.',
      records: [],
      remediation:
        'Publish a TXT record at the root domain such as "v=spf1 include:_spf.google.com ~all" authorizing your mail providers.',
    };
  }

  if (spfRecords.length > 1) {
    return {
      status: 'fail',
      summary: `Found ${spfRecords.length} SPF records; RFC 7208 allows at most one (PermError).`,
      records: spfRecords,
      remediation:
        'Merge all sending mechanisms into a single v=spf1 TXT record and remove duplicate SPF entries.',
    };
  }

  const record = spfRecords[0];

  if (/(?:^|\s)\+all(?:\s|$)/i.test(record)) {
    return {
      status: 'fail',
      summary: 'SPF record uses dangerous "+all" qualifier allowing any host to spoof your domain.',
      records: spfRecords,
      remediation: 'Replace "+all" with "~all" (softfail) or "-all" (hardfail).',
    };
  }

  if (/(?:^|\s)\?all(?:\s|$)/i.test(record)) {
    return {
      status: 'warn',
      summary: 'SPF record uses neutral "?all" qualifier with weak spoofing protection.',
      records: spfRecords,
      remediation: 'Tighten "?all" to "~all" (softfail) or "-all" (hardfail) for stronger inbox placement.',
    };
  }

  if (/(?:^|\s)[~-]all(?:\s|$)/i.test(record)) {
    return {
      status: 'pass',
      summary: 'Valid SPF policy configured.',
      records: spfRecords,
    };
  }

  if (/(?:^|\s)redirect=/i.test(record)) {
    return {
      status: 'pass',
      summary: 'SPF record delegates policy via redirect.',
      records: spfRecords,
    };
  }

  return {
    status: 'warn',
    summary: 'SPF record is missing an explicit "all" terminator.',
    records: spfRecords,
    remediation: 'Append "~all" or "-all" to the end of your v=spf1 record.',
  };
}

/**
 * Evaluates _dmarc.<domain> TXT records for RFC 7489 DMARC enforcement.
 */
export function evaluateDmarcRecords(txtRecords: string[][]): DnsCheckItem {
  const joined = joinTxtRecords(txtRecords);
  const dmarcRecords = joined.filter((rec) => /^v=DMARC1(?:\s*;|\s|$)/i.test(rec.trim()));

  if (dmarcRecords.length === 0) {
    return {
      status: 'fail',
      summary: 'No DMARC (v=DMARC1) record found at _dmarc.',
      records: [],
      remediation:
        'Add a TXT record at _dmarc with at least "v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com".',
    };
  }

  if (dmarcRecords.length > 1) {
    return {
      status: 'fail',
      summary: `Found ${dmarcRecords.length} DMARC records; multiple records invalidate evaluation.`,
      records: dmarcRecords,
      remediation: 'Consolidate into a single v=DMARC1 TXT record at _dmarc.',
    };
  }

  const record = dmarcRecords[0];
  const policyMatch = /\bp\s*=\s*(none|quarantine|reject)\b/i.exec(record);

  if (!policyMatch) {
    return {
      status: 'fail',
      summary: 'DMARC record is missing a valid policy tag (p=none|quarantine|reject).',
      records: dmarcRecords,
      remediation: 'Include "p=quarantine;" or "p=reject;" in your _dmarc TXT record.',
    };
  }

  const policy = policyMatch[1].toLowerCase();
  if (policy === 'none') {
    return {
      status: 'warn',
      summary: 'DMARC is in monitoring-only mode (p=none).',
      records: dmarcRecords,
      remediation:
        'After verifying SPF/DKIM alignment reports, upgrade DMARC policy from p=none to p=quarantine or p=reject.',
    };
  }

  return {
    status: 'pass',
    summary: `DMARC enforcement active (p=${policy}).`,
    records: dmarcRecords,
  };
}

function getCheckPoints(status: DnsCheckStatus): number {
  if (status === 'pass') return 10;
  if (status === 'warn') return 5;
  return 0;
}

/**
 * Calculates a 0-100 deliverability health score combining:
 * - DNS authentication & routing checks (40 pts max: MX 10, SPF 10, DMARC 10, DKIM 10)
 * - Active sending quota headroom (35 pts max, 0 when totalQuota <= 0)
 * - Bounce reputation (25 pts max, drops to 0 at >= 10% bounce rate)
 */
export function calculateDeliverabilityScore(input: {
  dnsChecks: DnsAuditChecks;
  totalQuota: number;
  sentToday: number;
  bounceRatePct: number;
}): number {
  const dnsScore =
    getCheckPoints(input.dnsChecks.mx.status) +
    getCheckPoints(input.dnsChecks.spf.status) +
    getCheckPoints(input.dnsChecks.dmarc.status) +
    getCheckPoints(input.dnsChecks.dkim.status);

  let quotaScore = 0;
  if (input.totalQuota > 0) {
    const safeSent = Math.max(0, input.sentToday);
    const headroomRatio = Math.max(0, (input.totalQuota - safeSent) / input.totalQuota);
    quotaScore = Math.round(15 + 20 * Math.min(1, headroomRatio / 0.2));
  }

  const safeBounce = Math.max(0, input.bounceRatePct);
  const bounceScore = Math.round(Math.max(0, 25 - safeBounce * 2.5));

  return Math.max(0, Math.min(100, dnsScore + quotaScore + bounceScore));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`DNS lookup timed out after ${timeoutMs}ms`) as NodeJS.ErrnoException;
          err.code = 'ETIMEOUT';
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function getDnsErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return 'UNKNOWN';
}

function isMissingRecordCode(code: string): boolean {
  return code === 'NXDOMAIN' || code === 'ENODATA' || code === 'ENOTFOUND';
}

async function auditMx(domain: string, resolver: DnsResolver): Promise<DnsCheckItem> {
  try {
    const mxRecords = await withTimeout(resolver.resolveMx(domain), DNS_TIMEOUT_MS);
    const validRecords = [...mxRecords]
      .filter((r) => r.exchange && r.exchange !== '.')
      .sort((a, b) => a.priority - b.priority)
      .map((r) => `${r.priority} ${r.exchange}`);

    if (validRecords.length === 0) {
      return {
        status: 'fail',
        summary: 'No active MX mail exchanger records found.',
        records: [],
        remediation: 'Configure MX records with your email provider so receiving servers can verify reply routing.',
      };
    }

    return {
      status: 'pass',
      summary: `Found ${validRecords.length} MX record(s).`,
      records: validRecords,
    };
  } catch (err) {
    const code = getDnsErrorCode(err);
    if (isMissingRecordCode(code)) {
      return {
        status: 'fail',
        summary: `MX lookup returned ${code}; domain cannot receive bounce/reply mail.`,
        records: [],
        remediation: 'Add valid MX records for this domain before launching outbound campaigns.',
      };
    }
    return {
      status: 'warn',
      summary: `MX lookup did not complete (${code}).`,
      records: [],
      remediation: 'Retry the DNS check or verify your authoritative nameservers are reachable.',
    };
  }
}

async function auditSpf(domain: string, resolver: DnsResolver): Promise<DnsCheckItem> {
  try {
    const txtRecords = await withTimeout(resolver.resolveTxt(domain), DNS_TIMEOUT_MS);
    return evaluateSpfRecords(txtRecords);
  } catch (err) {
    const code = getDnsErrorCode(err);
    if (isMissingRecordCode(code)) {
      return {
        status: 'fail',
        summary: `SPF lookup returned ${code}; no TXT records found on root domain.`,
        records: [],
        remediation:
          'Publish an SPF TXT record such as "v=spf1 include:_spf.google.com ~all" at your root domain.',
      };
    }
    return {
      status: 'warn',
      summary: `SPF lookup timed out or failed (${code}).`,
      records: [],
      remediation: 'Verify DNS TXT resolution for the root domain and retry.',
    };
  }
}

async function auditDmarc(domain: string, resolver: DnsResolver): Promise<DnsCheckItem> {
  try {
    const txtRecords = await withTimeout(resolver.resolveTxt(`_dmarc.${domain}`), DNS_TIMEOUT_MS);
    return evaluateDmarcRecords(txtRecords);
  } catch (err) {
    const code = getDnsErrorCode(err);
    if (isMissingRecordCode(code)) {
      return {
        status: 'fail',
        summary: `DMARC lookup at _dmarc.${domain} returned ${code}.`,
        records: [],
        remediation:
          'Create a TXT record at _dmarc with "v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com".',
      };
    }
    return {
      status: 'warn',
      summary: `DMARC lookup did not complete (${code}).`,
      records: [],
      remediation: 'Verify DNS availability for _dmarc subdomain and retry.',
    };
  }
}

function evaluateDkimTxt(txtRecords: string[][], selector: string): DnsCheckItem | null {
  const joined = joinTxtRecords(txtRecords);
  const dkimRecords = joined.filter((rec) => /\bp\s*=/i.test(rec) || /^v=DKIM1\b/i.test(rec.trim()));
  if (dkimRecords.length === 0) {
    return null;
  }

  const activeKey = dkimRecords.find((rec) => /\bp\s*=\s*[A-Za-z0-9+/=]{8,}/i.test(rec));
  if (activeKey) {
    return {
      status: 'pass',
      summary: `Valid DKIM public key found at selector "${selector}".`,
      records: [activeKey],
    };
  }

  return {
    status: 'fail',
    summary: `DKIM record at selector "${selector}" has an empty or revoked public key (p=).`,
    records: dkimRecords,
    remediation: `Regenerate and publish an active DKIM public key at ${selector}._domainkey.`,
  };
}

async function auditDkim(
  domain: string,
  dkimSelector: string | undefined,
  resolver: DnsResolver
): Promise<{ item: DnsCheckItem; selectorUsed?: string }> {
  const explicitSelector = dkimSelector?.trim() ? dkimSelector.trim() : undefined;
  const selectors = explicitSelector ? [explicitSelector] : [...DEFAULT_DKIM_SELECTORS];

  const probeResults = await Promise.all(
    selectors.map(async (selector) => {
      try {
        const txtRecords = await withTimeout(
          resolver.resolveTxt(`${selector}._domainkey.${domain}`),
          DNS_TIMEOUT_MS
        );
        const evaluated = evaluateDkimTxt(txtRecords, selector);
        return { selector, evaluated, errorCode: null as string | null };
      } catch (err) {
        return { selector, evaluated: null, errorCode: getDnsErrorCode(err) };
      }
    })
  );

  const passMatch = probeResults.find((res) => res.evaluated?.status === 'pass');
  if (passMatch?.evaluated) {
    return { item: passMatch.evaluated, selectorUsed: passMatch.selector };
  }

  const revokedMatch = probeResults.find((res) => res.evaluated?.status === 'fail');
  if (revokedMatch?.evaluated) {
    return { item: revokedMatch.evaluated, selectorUsed: revokedMatch.selector };
  }

  const hadTransientError = probeResults.some(
    (res) => res.errorCode !== null && !isMissingRecordCode(res.errorCode)
  );

  if (explicitSelector) {
    return {
      item: {
        status: hadTransientError ? 'warn' : 'fail',
        summary: hadTransientError
          ? `DKIM lookup for "${explicitSelector}._domainkey.${domain}" timed out or failed.`
          : `No DKIM key found at "${explicitSelector}._domainkey.${domain}".`,
        records: [],
        remediation: `Verify the DKIM TXT record exists at ${explicitSelector}._domainkey.${domain} or specify the correct selector.`,
      },
    };
  }

  return {
    item: {
      status: 'warn',
      summary: `No DKIM record matched common selectors (${DEFAULT_DKIM_SELECTORS.join(', ')}).`,
      records: [],
      remediation:
        'If your provider uses a custom DKIM selector, enter it above and re-run; otherwise enable DKIM signing in your mail provider.',
    },
  };
}

/**
 * Audits live MX, SPF, DMARC, and DKIM DNS records for a validated domain.
 * Throws immediately if the domain or optional DKIM selector fails validation.
 */
export async function auditDomainDns(
  domain: string,
  dkimSelector?: string,
  resolver: DnsResolver = defaultResolver
): Promise<DnsAuditReport> {
  if (!isValidAuditDomain(domain)) {
    throw new Error(`Invalid audit domain: "${domain}"`);
  }

  if (dkimSelector !== undefined && dkimSelector !== '' && !isValidDkimSelector(dkimSelector)) {
    throw new Error(`Invalid DKIM selector: "${dkimSelector}"`);
  }

  const normalizedDomain = domain.toLowerCase();

  const [mx, spf, dmarc, dkimResult] = await Promise.all([
    auditMx(normalizedDomain, resolver),
    auditSpf(normalizedDomain, resolver),
    auditDmarc(normalizedDomain, resolver),
    auditDkim(normalizedDomain, dkimSelector, resolver),
  ]);

  const checks: DnsAuditChecks = {
    mx,
    spf,
    dmarc,
    dkim: dkimResult.item,
  };

  const scoreContribution =
    getCheckPoints(checks.mx.status) +
    getCheckPoints(checks.spf.status) +
    getCheckPoints(checks.dmarc.status) +
    getCheckPoints(checks.dkim.status);

  return {
    domain: normalizedDomain,
    checkedAt: new Date().toISOString(),
    ...(dkimResult.selectorUsed ? { dkimSelectorUsed: dkimResult.selectorUsed } : {}),
    scoreContribution,
    checks,
  };
}
