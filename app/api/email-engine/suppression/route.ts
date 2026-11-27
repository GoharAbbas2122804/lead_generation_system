// app/api/email-engine/suppression/route.ts — Global Suppression Registry Read API
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { loadSuppressedEmails } from '@/lib/email/suppression';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const records = await loadSuppressedEmails();
    return NextResponse.json({
      success: true,
      emails: records.map((r) => r.email),
      records,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch suppression list' },
      { status: 500 }
    );
  }
}
