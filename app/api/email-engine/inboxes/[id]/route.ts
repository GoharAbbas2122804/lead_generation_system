// app/api/email-engine/inboxes/[id]/route.ts — Inbox Pool Item Management
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { deleteInboxAccount, getInboxAccounts, updateInboxAccount } from '@/lib/store';
import { testInboxAccount } from '@/lib/email/gmail-client';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
    const userId = user?.sub || 'default_user';
    const { id } = await context.params;

    const inboxes = await getInboxAccounts(userId);
    const inbox = inboxes.find((item) => item.id === id);
    if (!inbox) {
      return NextResponse.json({ error: 'Inbox account not found.' }, { status: 404 });
    }

    const result = await testInboxAccount({
      email: inbox.email,
      appPassword: inbox.appPassword || '',
      provider: inbox.provider,
      smtpHost: inbox.smtpHost,
      smtpPort: inbox.smtpPort,
      smtpSecure: inbox.smtpSecure,
    });

    const updated = await updateInboxAccount(id, {
      status: result.success ? 'connected' : 'error',
      lastError: result.success ? null : result.error || 'SMTP verification failed',
    });

    return NextResponse.json({
      success: result.success,
      message: result.success
        ? 'SMTP handshake verified'
        : result.error || 'SMTP verification failed',
      inbox: updated ? { ...updated, appPassword: '••••••••••••••••' } : undefined,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to test inbox connection' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await getAuthUser(req);
    const { id } = await context.params;
    const body = await req.json();

    const updated = await updateInboxAccount(id, {
      displayName: body.displayName,
      dailyQuota: body.dailyQuota !== undefined ? Number(body.dailyQuota) : undefined,
      warmupEnabled: body.warmupEnabled !== undefined ? Boolean(body.warmupEnabled) : undefined,
      warmupStartQuota: body.warmupStartQuota !== undefined ? Number(body.warmupStartQuota) : undefined,
      warmupStepPerDay: body.warmupStepPerDay !== undefined ? Number(body.warmupStepPerDay) : undefined,
      warmupTargetQuota: body.warmupTargetQuota !== undefined ? Number(body.warmupTargetQuota) : undefined,
      status: body.status,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Inbox account not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      inbox: { ...updated, appPassword: '••••••••••••••••' },
      message: 'Inbox configuration updated.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update inbox' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await getAuthUser(req);
    const { id } = await context.params;

    const success = await deleteInboxAccount(id);

    return NextResponse.json({
      success,
      message: 'Inbox account removed from sending pool.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete inbox' },
      { status: 500 }
    );
  }
}
