// app/api/sequences/[id]/route.ts — Authenticated Single Sequence CRUD API
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import {
  deleteSequence,
  getSequenceById,
  type SequenceRecord,
  upsertSequence,
} from '@/lib/store';
import {
  parseSequenceSteps,
  validateSequenceGraph,
} from '@/lib/email/sequence-types';

const VALID_STATUSES = new Set<SequenceRecord['status']>(['active', 'paused', 'archived', 'draft']);

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const sequence = await getSequenceById(id, user.sub);
    if (!sequence) {
      return NextResponse.json({ error: 'Sequence not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, sequence });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to retrieve sequence' },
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
    const existing = await getSequenceById(id, user.sub);
    if (!existing) {
      return NextResponse.json({ error: 'Sequence not found.' }, { status: 404 });
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const name =
      body.name !== undefined
        ? typeof body.name === 'string'
          ? body.name.trim()
          : ''
        : existing.name;

    if (!name) {
      return NextResponse.json({ error: 'Sequence name cannot be empty.' }, { status: 400 });
    }

    const steps =
      body.steps !== undefined
        ? parseSequenceSteps(body.steps as Parameters<typeof parseSequenceSteps>[0])
        : existing.steps;

    const validation = validateSequenceGraph({ id, name, steps });
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errors[0], errors: validation.errors },
        { status: 400 }
      );
    }

    let status = existing.status;
    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status as SequenceRecord['status'])) {
        return NextResponse.json({ error: 'Invalid sequence status.' }, { status: 400 });
      }
      status = body.status as SequenceRecord['status'];
    }

    const sequence = await upsertSequence({
      id,
      userId: user.sub,
      name,
      steps,
      status,
    });

    return NextResponse.json({
      success: true,
      sequence,
      message: 'Sequence updated.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update sequence' },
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
    const deleted = await deleteSequence(id, user.sub);
    if (!deleted) {
      return NextResponse.json({ error: 'Sequence not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Sequence deleted.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete sequence' },
      { status: 500 }
    );
  }
}
