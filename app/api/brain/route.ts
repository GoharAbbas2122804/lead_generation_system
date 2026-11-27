// app/api/brain/route.ts — Persistent AI Second Brain API Handler (PostgreSQL + Supabase Prisma)
import { NextResponse } from 'next/server';
import { DEFAULT_SECOND_BRAIN } from '@/lib/brain-store';
import { getAuthUser } from '@/lib/auth/jwt';
import { getSecondBrainDb, saveSecondBrainDb } from '@/lib/store';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    const userId = user?.sub || 'default_user';

    const dbBrain = await getSecondBrainDb(userId);

    const profile = dbBrain || {
      ...DEFAULT_SECOND_BRAIN,
      personal: {
        ...DEFAULT_SECOND_BRAIN.personal,
        name: user?.name || DEFAULT_SECOND_BRAIN.personal.name,
        company: user?.company || DEFAULT_SECOND_BRAIN.personal.company,
      },
    };

    return NextResponse.json({ success: true, brain: profile });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch Second Brain profile' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const userId = user?.sub || 'default_user';
    const body = await req.json();

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid Second Brain payload' }, { status: 400 });
    }

    const current = (await getSecondBrainDb(userId)) || DEFAULT_SECOND_BRAIN;
    const merged = {
      ...current,
      ...body,
      personal: { ...current.personal, ...(body.personal || {}) },
      socials: { ...current.socials, ...(body.socials || {}) },
      services: body.services || current.services,
      resume: { ...current.resume, ...(body.resume || {}) },
      customKnowledge:
        body.customKnowledge !== undefined
          ? body.customKnowledge
          : 'customKnowledge' in current
            ? current.customKnowledge
            : undefined,
    };

    const saved = await saveSecondBrainDb(userId, merged);

    return NextResponse.json({
      success: true,
      brain: saved,
      message: 'AI Second Brain neural profile saved and synchronized with database.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update Second Brain profile' },
      { status: 500 }
    );
  }
}
