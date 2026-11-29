// app/api/email-engine/inboxes/[id]/route.ts — Inbox Pool Item Management
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import {
  deleteInboxAccount,
  getInboxAccounts,
  type InboxAccountRecord,
  updateInboxAccount,
} from '@/lib/store';
import { testInboxAccount } from '@/lib/email/gmail-client';
import { parseBoundedQuotaInt } from '@/lib/email/deliverability-score';

const VALID_INBOX_STATUSES = new Set<InboxAccountRecord['status']>(['connected', 'error', 'paused']);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await context.params;

    const inboxes = await getInboxAccounts(user.sub);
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

    const updated = await updateInboxAccount(id, user.sub, {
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
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await context.params;
    const body = await req.json();

    const updates: Partial<InboxAccountRecord> = {};
    if (body.displayName !== undefined) {
      updates.displayName = typeof body.displayName === 'string' ? body.displayName : String(body.displayName);
    }
    if (body.warmupEnabled !== undefined) {
      updates.warmupEnabled = Boolean(body.warmupEnabled);
    }
    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_INBOX_STATUSES.has(body.status as InboxAccountRecord['status'])) {
        return NextResponse.json({ error: 'Invalid inbox status.' }, { status: 400 });
      }
      updates.status = body.status as InboxAccountRecord['status'];
    }

    const quotaFields = [
      'dailyQuota',
      'warmupStartQuota',
      'warmupStepPerDay',
      'warmupTargetQuota',
    ] as const;

    for (const field of quotaFields) {
      if (body[field] !== undefined) {
        const parsed = parseBoundedQuotaInt(body[field], field);
        if (!parsed.ok) {
          return NextResponse.json({ error: parsed.error }, { status: 400 });
        }
        updates[field] = parsed.value;
      }
    }

    const updated = await updateInboxAccount(id, user.sub, updates);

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
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await context.params;

    const success = await deleteInboxAccount(id, user.sub);
    if (!success) {
      return NextResponse.json({ error: 'Inbox account not found.' }, { status: 404 });
    }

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
