import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import {
  getKillSwitchStatus,
  setGlobalKillSwitch,
  setTenantKillSwitch,
} from '@/lib/security/kill-switch';

export async function GET(req: Request) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Elevated administrator role required.' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      ...getKillSwitchStatus(),
    });
  } catch (error: unknown) {
    console.error('[API Admin Kill-Switch GET Error]:', error);
    const message = error instanceof Error ? error.message : 'Failed to read kill-switch status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Elevated administrator role required.' },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Request body must be a JSON object.' }, { status: 400 });
    }

    const { scope, tenantId, paused, reason } = body as {
      scope?: unknown;
      tenantId?: unknown;
      paused?: unknown;
      reason?: unknown;
    };

    if (scope !== 'global' && scope !== 'tenant') {
      return NextResponse.json(
        { error: "Invalid scope: must be 'global' or 'tenant'." },
        { status: 400 }
      );
    }

    if (typeof paused !== 'boolean') {
      return NextResponse.json(
        { error: 'Invalid paused flag: must be a boolean.' },
        { status: 400 }
      );
    }

    if (reason !== undefined && typeof reason !== 'string') {
      return NextResponse.json(
        { error: 'Invalid reason: must be a string if provided.' },
        { status: 400 }
      );
    }

    if (scope === 'tenant') {
      if (typeof tenantId !== 'string' || !tenantId.trim()) {
        return NextResponse.json(
          { error: "tenantId is required when scope is 'tenant'." },
          { status: 400 }
        );
      }
      setTenantKillSwitch(tenantId.trim(), paused, reason);
    } else {
      setGlobalKillSwitch(paused, reason);
    }

    return NextResponse.json({
      success: true,
      ...getKillSwitchStatus(),
    });
  } catch (error: unknown) {
    console.error('[API Admin Kill-Switch POST Error]:', error);
    const message = error instanceof Error ? error.message : 'Failed to update kill-switch status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
