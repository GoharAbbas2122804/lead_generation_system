import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { isEmailSuppressedAsync } from '@/lib/email/suppression';
import { sendOutreachEmail } from '@/lib/email/resend-client';
import { updateLeadStage, addActivity } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { leadId, toEmail, subject, body: emailBody, fromEmail, apiKey } = body;

    if (!toEmail || !subject || !emailBody) {
      return NextResponse.json({ error: 'Recipient email, subject, and body are required.' }, { status: 400 });
    }

    if (await isEmailSuppressedAsync(toEmail)) {
      return NextResponse.json(
        { error: 'Recipient email is suppressed or opted out.', suppressed: true },
        { status: 400 }
      );
    }

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; font-size: 15px; color: #111827; line-height: 1.6;">
        ${emailBody.replace(/\n/g, '<br/>')}
      </div>
    `;

    const result = await sendOutreachEmail(
      {
        to: toEmail,
        from: fromEmail,
        subject,
        html: htmlContent,
        ...(leadId ? { tags: [{ name: 'leadId', value: String(leadId) }] } : {}),
      },
      apiKey
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Failed to dispatch email.' }, { status: 500 });
    }

    if (leadId) {
      await updateLeadStage(leadId, 'contacted');
      await addActivity({
        leadId,
        type: 'email_sent',
        description: `Sent cold email "${subject}" (${result.isSimulated ? 'Simulated' : 'Resend Live'}).`,
        metadata: {
          userId: user.sub,
          resendId: result.messageId,
          isSimulated: result.isSimulated,
        },
      });
    }

    return NextResponse.json({ success: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Email dispatch failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
