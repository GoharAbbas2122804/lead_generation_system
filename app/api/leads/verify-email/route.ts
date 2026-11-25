// app/api/leads/verify-email/route.ts — Deep SMTP Handshake & Catch-All Verification API
import { NextRequest, NextResponse } from 'next/server';
import { verifyEmailDeep } from '@/lib/scraper/smtp-verifier';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const skipSmtpSocket = Boolean(body.skipSmtpSocket);

    if (typeof body.email === 'string') {
      const result = await verifyEmailDeep(body.email, { skipSmtpSocket, timeoutMs: 2200 });
      return NextResponse.json({ success: true, result });
    }

    if (Array.isArray(body.emails)) {
      const list = body.emails.slice(0, 25).filter((e: unknown): e is string => typeof e === 'string');
      const results = await Promise.all(
        list.map((em: string) => verifyEmailDeep(em, { skipSmtpSocket, timeoutMs: 2000 }))
      );
      return NextResponse.json({ success: true, count: results.length, results });
    }

    return NextResponse.json(
      { success: false, error: 'Provide either "email" (string) or "emails" (string[])' },
      { status: 400 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Verification failed' },
      { status: 500 }
    );
  }
}
