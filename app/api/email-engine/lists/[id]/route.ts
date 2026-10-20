// app/api/email-engine/lists/[id]/route.ts — Single Email List API
import { NextResponse } from 'next/server';
import {
  getEmailListById,
  getLeadsForEmailList,
  updateEmailList,
  deleteEmailList,
  addLeadsToEmailList,
  removeLeadsFromEmailList,
} from '@/lib/store';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const list = await getEmailListById(id);
    if (!list) {
      return NextResponse.json({ error: 'Email list not found.' }, { status: 404 });
    }

    const leads = await getLeadsForEmailList(id);
    return NextResponse.json({ success: true, list, leads });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch email list' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await getEmailListById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Email list not found.' }, { status: 404 });
    }

    if (body.action === 'addLeads' && Array.isArray(body.leadIds)) {
      await addLeadsToEmailList(id, body.leadIds);
    } else if (body.action === 'removeLeads' && Array.isArray(body.leadIds)) {
      await removeLeadsFromEmailList(id, body.leadIds);
    }

    const updated = await updateEmailList(id, {
      name: body.name !== undefined ? body.name.trim() : existing.name,
      description: body.description !== undefined ? body.description.trim() : existing.description,
      notes: body.notes !== undefined ? body.notes : existing.notes,
      leadIds: Array.isArray(body.leadIds) && body.action === 'setLeads' ? body.leadIds : undefined,
    });

    const leads = await getLeadsForEmailList(id);

    return NextResponse.json({
      success: true,
      list: updated,
      leads,
      message: 'Email list updated successfully.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update email list' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const success = await deleteEmailList(id);
    if (!success) {
      return NextResponse.json({ error: 'Failed to delete email list.' }, { status: 400 });
    }
    return NextResponse.json({ success: true, message: 'Email list deleted successfully.' });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete email list' },
      { status: 500 }
    );
  }
}
