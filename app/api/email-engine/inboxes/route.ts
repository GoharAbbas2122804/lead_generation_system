// app/api/email-engine/inboxes/route.ts — Multi-Inbox Account Pooling Management API
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { getInboxAccounts, createInboxAccount } from '@/lib/store';
import { testInboxAccount } from '@/lib/email/gmail-client';
import { parseBoundedQuotaInt } from '@/lib/email/deliverability-score';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const inboxes = await getInboxAccounts(user.sub);

    // Hide real app passwords in client payload
    const sanitized = inboxes.map((inbox) => ({
      ...inbox,
      appPassword: '••••••••••••••••',
    }));

    return NextResponse.json({ success: true, inboxes: sanitized });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to retrieve inbox accounts' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      email,
      appPassword,
      provider = 'gmail',
      smtpHost,
      smtpPort,
      smtpSecure = true,
      displayName,
      dailyQuota = 30,
      warmupEnabled = false,
      warmupStartQuota = 5,
      warmupStepPerDay = 3,
      warmupTargetQuota = 40,
    } = body;

    if (!email || !appPassword) {
      return NextResponse.json(
        { error: 'Email and App Password / SMTP password are required.' },
        { status: 400 }
      );
    }

    const parsedDailyQuota = parseBoundedQuotaInt(dailyQuota, 'dailyQuota');
    if (!parsedDailyQuota.ok) {
      return NextResponse.json({ error: parsedDailyQuota.error }, { status: 400 });
    }
    const parsedWarmupStart = parseBoundedQuotaInt(warmupStartQuota, 'warmupStartQuota');
    if (!parsedWarmupStart.ok) {
      return NextResponse.json({ error: parsedWarmupStart.error }, { status: 400 });
    }
    const parsedWarmupStep = parseBoundedQuotaInt(warmupStepPerDay, 'warmupStepPerDay');
    if (!parsedWarmupStep.ok) {
      return NextResponse.json({ error: parsedWarmupStep.error }, { status: 400 });
    }
    const parsedWarmupTarget = parseBoundedQuotaInt(warmupTargetQuota, 'warmupTargetQuota');
    if (!parsedWarmupTarget.ok) {
      return NextResponse.json({ error: parsedWarmupTarget.error }, { status: 400 });
    }

    let parsedPort: number | undefined;
    if (smtpPort !== undefined && smtpPort !== null && smtpPort !== '') {
      const portCheck = parseBoundedQuotaInt(smtpPort, 'smtpPort', 1, 65535);
      if (!portCheck.ok) {
        return NextResponse.json({ error: portCheck.error }, { status: 400 });
      }
      parsedPort = portCheck.value;
    }

    // 1. Verify credentials with live SMTP test
    const verification = await testInboxAccount({
      email,
      appPassword,
      provider,
      smtpHost,
      smtpPort: parsedPort,
      smtpSecure,
    });

    if (!verification.success) {
      return NextResponse.json(
        { error: verification.error || 'SMTP Authentication failed. Verify credentials.' },
        { status: 400 }
      );
    }

    // 2. Persist to Inbox Pool
    const inbox = await createInboxAccount({
      userId: user.sub,
      email,
      provider,
      smtpHost,
      smtpPort: parsedPort,
      smtpSecure,
      appPassword,
      displayName: displayName || email.split('@')[0],
      dailyQuota: parsedDailyQuota.value,
      warmupEnabled: Boolean(warmupEnabled),
      warmupStartQuota: parsedWarmupStart.value,
      warmupStepPerDay: parsedWarmupStep.value,
      warmupTargetQuota: parsedWarmupTarget.value,
    });

    return NextResponse.json({
      success: true,
      inbox: {
        ...inbox,
        appPassword: '••••••••••••••••',
      },
      message: `Inbox "${email}" verified and connected to active sending pool.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to register inbox account' },
      { status: 500 }
    );
  }
}
