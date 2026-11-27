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

export interface WarmupQuotaInput {
  dailyQuota: number;
  warmupEnabled?: boolean;
  warmupStartQuota?: number;
  warmupStepPerDay?: number;
  warmupTargetQuota?: number;
  connectedAt?: string | Date;
}

/**
 * Computes the effective daily sending cap for an inbox, enforcing progressive
 * warmup ramps when `warmupEnabled` is true.
 */
export function computeEffectiveDailyQuota(
  inbox: WarmupQuotaInput,
  now: Date = new Date()
): number {
  const dailyQuota = Number.isFinite(inbox.dailyQuota) ? Math.floor(inbox.dailyQuota) : 0;
  if (dailyQuota <= 0) return 0;
  if (!inbox.warmupEnabled) return dailyQuota;

  const startQuota =
    typeof inbox.warmupStartQuota === 'number' &&
    Number.isFinite(inbox.warmupStartQuota) &&
    inbox.warmupStartQuota > 0
      ? Math.floor(inbox.warmupStartQuota)
      : 5;
  const stepPerDay =
    typeof inbox.warmupStepPerDay === 'number' &&
    Number.isFinite(inbox.warmupStepPerDay) &&
    inbox.warmupStepPerDay >= 0
      ? Math.floor(inbox.warmupStepPerDay)
      : 3;
  const targetQuota =
    typeof inbox.warmupTargetQuota === 'number' &&
    Number.isFinite(inbox.warmupTargetQuota) &&
    inbox.warmupTargetQuota > 0
      ? Math.floor(inbox.warmupTargetQuota)
      : dailyQuota;

  const connectedMs = inbox.connectedAt ? new Date(inbox.connectedAt).getTime() : now.getTime();
  const elapsedDays = Number.isFinite(connectedMs)
    ? Math.max(0, Math.floor((now.getTime() - connectedMs) / (24 * 60 * 60 * 1000)))
    : 0;

  const rampedQuota = startQuota + elapsedDays * stepPerDay;
  return Math.max(1, Math.min(dailyQuota, targetQuota, rampedQuota));
}

/**
 * Validates quota configuration fields as finite integers within [min, max].
 */
export function parseBoundedQuotaInt(
  value: unknown,
  fieldName: string,
  min = 1,
  max = 1000
): { ok: true; value: number } | { ok: false; error: string } {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;

  if (!Number.isFinite(num) || !Number.isInteger(num) || num < min || num > max) {
    return {
      ok: false,
      error: `${fieldName} must be a whole integer between ${min} and ${max}.`,
    };
  }

  return { ok: true, value: num };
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
