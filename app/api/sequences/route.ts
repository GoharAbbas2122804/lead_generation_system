// app/api/sequences/route.ts — Authenticated Sequence Flowchart CRUD API
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import {
  getSequenceById,
  getSequences,
  type SequenceRecord,
  upsertSequence,
} from '@/lib/store';
import {
  parseSequenceSteps,
  validateSequenceGraph,
} from '@/lib/email/sequence-types';

const VALID_STATUSES = new Set<SequenceRecord['status']>(['active', 'paused', 'archived', 'draft']);

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sequences = await getSequences(user.sub);
    return NextResponse.json({ success: true, sequences });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch sequences' },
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

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return NextResponse.json({ error: 'Sequence name is required.' }, { status: 400 });
    }

    const steps = parseSequenceSteps(body.steps as Parameters<typeof parseSequenceSteps>[0]);
    const validation = validateSequenceGraph({
      id: typeof body.id === 'string' ? body.id : undefined,
      name,
      steps,
    });

    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errors[0], errors: validation.errors },
        { status: 400 }
      );
    }

    const requestedId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined;
    if (requestedId) {
      const existing = await getSequenceById(requestedId);
      if (existing && existing.userId && existing.userId !== user.sub) {
        return NextResponse.json({ error: 'Sequence not found.' }, { status: 404 });
      }
    }

    const rawStatus = typeof body.status === 'string' ? body.status : 'active';
    const status: SequenceRecord['status'] = VALID_STATUSES.has(rawStatus as SequenceRecord['status'])
      ? (rawStatus as SequenceRecord['status'])
      : 'active';

    const sequence = await upsertSequence({
      id: requestedId,
      userId: user.sub,
      name,
      steps,
      status,
    });

    return NextResponse.json(
      {
        success: true,
        sequence,
        message: `Sequence "${sequence.name}" saved.`,
      },
      { status: requestedId ? 200 : 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to save sequence' },
      { status: 500 }
    );
  }
}
