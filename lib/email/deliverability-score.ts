// lib/email/deliverability-score.ts — Client-safe Deliverability Types & Score Calculator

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

export interface DnsAuditReport {
  domain: string;
  checkedAt: string;
  dkimSelectorUsed?: string;
  scoreContribution: number;
  checks: DnsAuditChecks;
}

export function getDnsCheckPoints(status: DnsCheckStatus): number {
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
    getDnsCheckPoints(input.dnsChecks.mx.status) +
    getDnsCheckPoints(input.dnsChecks.spf.status) +
    getDnsCheckPoints(input.dnsChecks.dmarc.status) +
    getDnsCheckPoints(input.dnsChecks.dkim.status);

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
