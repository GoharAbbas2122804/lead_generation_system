// app/api/email-engine/gmail/sync/route.ts — Trigger Gmail Inbound Reply Sync
import { NextResponse } from 'next/server';
import { getGmailConnection } from '@/lib/store';
import { syncGmailInboundReplies } from '@/lib/email/gmail-inbox-sync';
import { getAuthUser } from '@/lib/auth/jwt';

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const userId = user?.sub || 'default_user';

    const account = await getGmailConnection(userId);
    if (!account || account.status !== 'connected') {
      return NextResponse.json(
        { error: 'No connected Gmail account found. Please connect your Gmail inbox in settings.' },
        { status: 400 }
      );
    }

    const report = await syncGmailInboundReplies({
      user: account.email,
      pass: account.appPassword,
    });

    return NextResponse.json({
      success: true,
      report,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to sync Gmail replies.' },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return POST(req);
}
