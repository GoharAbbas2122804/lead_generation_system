// app/api/email-engine/campaigns/route.ts — Email Automation Campaigns API
import { NextResponse } from 'next/server';
import { getCampaigns, createCampaign, getGmailConnection } from '@/lib/store';
import { getAuthUser } from '@/lib/auth/jwt';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    const campaigns = await getCampaigns(user?.sub);
    return NextResponse.json({ success: true, campaigns });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();

    const {
      name,
      listId,
      selectedLeadIds,
      subject,
      bodyTemplate,
      servicePitch,
      notes,
      provider = 'gmail',
      delaySeconds = 5,
    } = body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Campaign title is required.' }, { status: 400 });
    }

    const totalCount = Array.isArray(selectedLeadIds) && selectedLeadIds.length > 0
      ? selectedLeadIds.length
      : Number(body.totalLeads) || 0;

    if (totalCount <= 0) {
      return NextResponse.json(
        { error: 'Please select at least one lead from the list to launch this campaign.' },
        { status: 400 }
      );
    }

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return NextResponse.json({ error: 'Email subject template is required.' }, { status: 400 });
    }

    if (!bodyTemplate || typeof bodyTemplate !== 'string' || !bodyTemplate.trim()) {
      return NextResponse.json({ error: 'Email message body template is required.' }, { status: 400 });
    }

    let senderEmail: string | undefined;

    if (provider === 'gmail') {
      const gmailAccount = await getGmailConnection(user?.sub);
      if (!gmailAccount || gmailAccount.status !== 'connected') {
        return NextResponse.json(
          {
            error:
              'No Gmail account connected. Please connect your Gmail account in the Gmail Connection card before launching a Gmail campaign, or choose Resend/Simulation.',
          },
          { status: 400 }
        );
      }
      senderEmail = gmailAccount.email;
    }

    const campaign = await createCampaign({
      name: name.trim(),
      listId: listId || undefined,
      subject: subject.trim(),
      bodyTemplate: bodyTemplate.trim(),
      servicePitch: servicePitch?.trim(),
      notes: notes?.trim(),
      provider,
      senderEmail,
      totalLeads: totalCount,
      sentCount: 0,
      failedCount: 0,
      delaySeconds: Number(delaySeconds) || 5,
      status: 'running',
      startedAt: new Date().toISOString(),
      userId: user?.sub,
    });

    return NextResponse.json({
      success: true,
      campaign,
      message: `Campaign "${campaign.name}" initialized with ${totalCount} target leads. Ready for dispatch sequence.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create campaign' },
      { status: 500 }
    );
  }
}
