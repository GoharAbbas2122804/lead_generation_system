// app/api/email-engine/lists/route.ts — Email Automation Lists API
import { NextResponse } from 'next/server';
import { getEmailLists, createEmailList } from '@/lib/store';
import { getAuthUser } from '@/lib/auth/jwt';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    const lists = await getEmailLists(user?.sub);
    return NextResponse.json({ success: true, lists });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch email lists' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();

    if (!body || !body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return NextResponse.json({ error: 'A valid list name is required.' }, { status: 400 });
    }

    const list = await createEmailList({
      name: body.name.trim(),
      description: body.description?.trim(),
      notes: body.notes?.trim(),
      leadIds: Array.isArray(body.leadIds) ? body.leadIds : [],
      userId: user?.sub,
    });

    return NextResponse.json({
      success: true,
      list,
      message: `List "${list.name}" created with ${list.leadCount} leads.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create email list' },
      { status: 500 }
    );
  }
}
