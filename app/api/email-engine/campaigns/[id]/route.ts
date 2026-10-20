// app/api/email-engine/campaigns/[id]/route.ts — Single Campaign Details & Logs API
import { NextResponse } from 'next/server';
import { getCampaignById, getCampaignLogs, updateCampaign } from '@/lib/store';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const campaign = await getCampaignById(id);
    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found.' }, { status: 404 });
    }

    const logs = await getCampaignLogs(id);
    return NextResponse.json({ success: true, campaign, logs });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch campaign' },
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

    const existing = await getCampaignById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Campaign not found.' }, { status: 404 });
    }

    const updated = await updateCampaign(id, {
      status: body.status || existing.status,
      sentCount: body.sentCount !== undefined ? body.sentCount : existing.sentCount,
      failedCount: body.failedCount !== undefined ? body.failedCount : existing.failedCount,
      completedAt: body.status === 'completed' ? new Date().toISOString() : existing.completedAt,
      notes: body.notes !== undefined ? body.notes : existing.notes,
    });

    return NextResponse.json({
      success: true,
      campaign: updated,
      message: 'Campaign updated successfully.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update campaign' },
      { status: 500 }
    );
  }
}
