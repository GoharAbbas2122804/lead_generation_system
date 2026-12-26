// lib/security/usage-budget.ts — Per-tenant credit budget guardrail (in-memory cache + Prisma UsageLedger)
import { db, isDbConfigured } from '../db';

export type UsageKind = 'llm' | 'scrape' | 'email';

export interface BudgetCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  reason?: string;
}

export interface UsageSummary {
  used: number;
  limit: number;
  remaining: number;
  byKind: Record<string, number>;
}

interface TenantUsageState {
  used: number;
  byKind: Record<string, number>;
}

const DEFAULT_LIMIT = 10000;

const limitOverrides = new Map<string, number>();
const usageByTenant = new Map<string, TenantUsageState>();

function getDefaultLimit(): number {
  const raw = process.env.DEFAULT_TENANT_CREDIT_LIMIT;
  if (!raw) return DEFAULT_LIMIT;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_LIMIT;
}

function getLimit(tenantId: string): number {
  const override = limitOverrides.get(tenantId);
  return override !== undefined ? override : getDefaultLimit();
}

function getOrCreateState(tenantId: string): TenantUsageState {
  let state = usageByTenant.get(tenantId);
  if (!state) {
    state = { used: 0, byKind: {} };
    usageByTenant.set(tenantId, state);
  }
  return state;
}

function isValidTenantId(tenantId: string): boolean {
  return typeof tenantId === 'string' && tenantId.trim().length > 0;
}

function getStartOfMonth(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

async function loadTenantUsageFromDb(
  tenantId: string
): Promise<{ used: number; limit: number; byKind: Record<string, number> } | null> {
  if (!isDbConfigured || !isValidTenantId(tenantId)) return null;
  try {
    const [control, rows] = await Promise.all([
      db.tenantControl.findUnique({
        where: { userId: tenantId },
        select: { monthlyCreditLimit: true },
      }),
      db.usageLedger.groupBy({
        by: ['kind'],
        where: {
          userId: tenantId,
          createdAt: { gte: getStartOfMonth() },
        },
        _sum: { units: true },
      }),
    ]);

    const byKind: Record<string, number> = {};
    let used = 0;
    for (const row of rows) {
      const units = row._sum.units ?? 0;
      byKind[row.kind] = units;
      used += units;
    }

    const override = limitOverrides.get(tenantId);
    const limit =
      override !== undefined
        ? override
        : control?.monthlyCreditLimit ?? getDefaultLimit();

    usageByTenant.set(tenantId, { used, byKind: { ...byKind } });
    return { used, limit, byKind };
  } catch (err) {
    console.warn(
      '[usage-budget] DB read failed, falling back to in-memory cache:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

export function setTenantBudgetLimit(tenantId: string, limit: number): void {
  if (!Number.isFinite(limit) || limit < 0) {
    throw new Error('Budget limit must be a non-negative finite number.');
  }
  limitOverrides.set(tenantId, limit);
}

export async function checkTenantBudget(
  tenantId: string,
  estimatedUnits: number,
  kind?: UsageKind
): Promise<BudgetCheckResult> {
  const fromDb = await loadTenantUsageFromDb(tenantId);
  const limit = fromDb ? fromDb.limit : getLimit(tenantId);
  const used = fromDb ? fromDb.used : getOrCreateState(tenantId).used;
  const remaining = Math.max(0, limit - used);
  const requested = Math.max(0, estimatedUnits);

  if (requested > remaining) {
    return {
      allowed: false,
      remaining,
      limit,
      reason: `Tenant budget exceeded${kind ? ` for ${kind}` : ''}: requested ${requested}, remaining ${remaining} of ${limit}.`,
    };
  }

  return { allowed: true, remaining, limit };
}

export async function recordTenantUsage(
  tenantId: string,
  units: number,
  kind: UsageKind,
  meta?: Record<string, unknown>
): Promise<void> {
  const amount = Math.max(0, units);
  const state = getOrCreateState(tenantId);
  state.used += amount;
  state.byKind[kind] = (state.byKind[kind] ?? 0) + amount;

  if (isDbConfigured && isValidTenantId(tenantId)) {
    try {
      await db.usageLedger.create({
        data: {
          userId: tenantId,
          kind,
          units: Math.round(amount),
          metadata: meta ? JSON.stringify(meta) : null,
        },
      });
    } catch (err) {
      console.warn(
        '[usage-budget] DB write failed, retained in-memory usage only:',
        err instanceof Error ? err.message : err
      );
    }
  }
}

export async function getTenantUsageSummary(tenantId: string): Promise<UsageSummary> {
  const fromDb = await loadTenantUsageFromDb(tenantId);
  if (fromDb) {
    return {
      used: fromDb.used,
      limit: fromDb.limit,
      remaining: Math.max(0, fromDb.limit - fromDb.used),
      byKind: { ...fromDb.byKind },
    };
  }

  const limit = getLimit(tenantId);
  const state = getOrCreateState(tenantId);
  return {
    used: state.used,
    limit,
    remaining: Math.max(0, limit - state.used),
    byKind: { ...state.byKind },
  };
}

export function resetTenantUsageForTest(): void {
  limitOverrides.clear();
  usageByTenant.clear();
}
