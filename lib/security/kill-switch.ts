// lib/security/kill-switch.ts — Global & per-tenant outbound pause with bounce-rate circuit breaker
import { db, isDbConfigured } from '../db';

const BOUNCE_WINDOW_SIZE = 20;
const BOUNCE_MIN_SENDS = 10;
const BOUNCE_TRIP_RATE = 0.2;

let globalPaused = false;
let globalReason: string | undefined;

const pausedTenants = new Map<string, string | undefined>();
const bounceWindows = new Map<string, boolean[]>();

function persistTenantKillSwitch(tenantId: string, paused: boolean, reason?: string): void {
  if (!isDbConfigured || !tenantId) return;
  void (async () => {
    try {
      await db.tenantControl.upsert({
        where: { userId: tenantId },
        create: {
          userId: tenantId,
          outboundPaused: paused,
          pauseReason: paused ? reason ?? null : null,
        },
        update: {
          outboundPaused: paused,
          pauseReason: paused ? reason ?? null : null,
        },
      });
    } catch (err) {
      console.warn(
        '[kill-switch] Failed to persist tenant control state:',
        err instanceof Error ? err.message : err
      );
    }
  })();
}

export async function hydrateTenantKillSwitch(tenantId: string): Promise<void> {
  if (!isDbConfigured || !tenantId) return;
  try {
    const control = await db.tenantControl.findUnique({
      where: { userId: tenantId },
      select: { outboundPaused: true, pauseReason: true },
    });
    if (!control) return;
    if (control.outboundPaused) {
      pausedTenants.set(tenantId, control.pauseReason ?? undefined);
    } else {
      pausedTenants.delete(tenantId);
    }
  } catch (err) {
    console.warn(
      '[kill-switch] Failed to hydrate tenant control state:',
      err instanceof Error ? err.message : err
    );
  }
}

export function isOutboundPaused(tenantId?: string): {
  paused: boolean;
  scope?: 'global' | 'tenant';
  reason?: string;
} {
  if (globalPaused) {
    return { paused: true, scope: 'global', reason: globalReason };
  }
  if (tenantId && pausedTenants.has(tenantId)) {
    return { paused: true, scope: 'tenant', reason: pausedTenants.get(tenantId) };
  }
  return { paused: false };
}

export function setGlobalKillSwitch(paused: boolean, reason?: string): void {
  globalPaused = paused;
  globalReason = paused ? reason : undefined;
}

export function setTenantKillSwitch(tenantId: string, paused: boolean, reason?: string): void {
  if (paused) {
    pausedTenants.set(tenantId, reason);
  } else {
    pausedTenants.delete(tenantId);
  }
  persistTenantKillSwitch(tenantId, paused, reason);
}

export function recordBounceOutcome(
  tenantId: string,
  bounced: boolean
): { tripped: boolean; bounceRate: number } {
  let window = bounceWindows.get(tenantId);
  if (!window) {
    window = [];
    bounceWindows.set(tenantId, window);
  }

  window.push(Boolean(bounced));
  if (window.length > BOUNCE_WINDOW_SIZE) {
    window.shift();
  }

  const bounces = window.filter(Boolean).length;
  const bounceRate = window.length > 0 ? bounces / window.length : 0;

  if (window.length >= BOUNCE_MIN_SENDS && bounceRate >= BOUNCE_TRIP_RATE) {
    pausedTenants.set(
      tenantId,
      `Auto-paused: bounce rate ${(bounceRate * 100).toFixed(1)}% over last ${window.length} sends.`
    );
    return { tripped: true, bounceRate };
  }

  return { tripped: false, bounceRate };
}

export function getKillSwitchStatus(): {
  globalPaused: boolean;
  globalReason?: string;
  pausedTenants: Array<{ tenantId: string; reason?: string }>;
} {
  return {
    globalPaused,
    globalReason,
    pausedTenants: Array.from(pausedTenants.entries()).map(([tenantId, reason]) => ({
      tenantId,
      reason,
    })),
  };
}

export function resetKillSwitchForTest(): void {
  globalPaused = false;
  globalReason = undefined;
  pausedTenants.clear();
  bounceWindows.clear();
}
