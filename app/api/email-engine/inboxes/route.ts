// app/api/email-engine/inboxes/route.ts — Multi-Inbox Account Pooling Management API
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { getInboxAccounts, createInboxAccount } from '@/lib/store';
import { testInboxAccount } from '@/lib/email/gmail-client';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    const userId = user?.sub || 'default_user';

    const inboxes = await getInboxAccounts(userId);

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
    const userId = user?.sub || 'default_user';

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

    // 1. Verify credentials with live SMTP test
    const verification = await testInboxAccount({
      email,
      appPassword,
      provider,
      smtpHost,
      smtpPort: smtpPort ? Number(smtpPort) : undefined,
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
      userId,
      email,
      provider,
      smtpHost,
      smtpPort: smtpPort ? Number(smtpPort) : undefined,
      smtpSecure,
      appPassword,
      displayName: displayName || email.split('@')[0],
      dailyQuota: Number(dailyQuota) || 30,
      warmupEnabled: Boolean(warmupEnabled),
      warmupStartQuota: Number(warmupStartQuota) || 5,
      warmupStepPerDay: Number(warmupStepPerDay) || 3,
      warmupTargetQuota: Number(warmupTargetQuota) || 40,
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
