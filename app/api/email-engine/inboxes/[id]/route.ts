// app/api/email-engine/inboxes/[id]/route.ts — Inbox Pool Item Management
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { deleteInboxAccount, updateInboxAccount } from '@/lib/store';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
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
    const user = await getAuthUser(req);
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
