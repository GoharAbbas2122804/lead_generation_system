import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { isEmailSuppressedAsync } from '@/lib/email/suppression';
import { sendOutreachEmail } from '@/lib/email/resend-client';
import { sendGmailMessage } from '@/lib/email/gmail-client';
import { updateLeadStage, addActivity, getGmailConnection } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = user.sub;

    const body = await req.json();
    const { leadId, toEmail, subject, body: emailBody, fromEmail, apiKey, provider } = body;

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

    // 1. Check if user wants or has a connected Gmail account
    const gmailAccount = await getGmailConnection(userId);
    const useGmail = provider === 'gmail' || (gmailAccount && gmailAccount.status === 'connected' && provider !== 'resend');

    let result: { success: boolean; messageId?: string; error?: string; isSimulated?: boolean };

    if (useGmail && gmailAccount && gmailAccount.status === 'connected') {
      console.log(`[Email Dispatch] Sending via connected Gmail (${gmailAccount.email}) to ${toEmail}...`);
      result = await sendGmailMessage(
        {
          user: gmailAccount.email,
          pass: gmailAccount.appPassword,
        },
        {
          to: toEmail,
          subject,
          html: htmlContent,
          fromName: fromEmail || gmailAccount.email.split('@')[0],
        }
      );
    } else {
      console.log(`[Email Dispatch] Sending via Resend/Simulation to ${toEmail}...`);
      result = await sendOutreachEmail(
        {
          to: toEmail,
          from: fromEmail,
          subject,
          html: htmlContent,
          ...(leadId ? { tags: [{ name: 'leadId', value: String(leadId) }] } : {}),
        },
        apiKey
      );
    }

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Failed to dispatch email.' }, { status: 500 });
    }

    if (leadId) {
      await updateLeadStage(leadId, 'contacted');
      await addActivity({
        leadId,
        type: 'email_sent',
        description: `Sent email "${subject}" to ${toEmail} (${useGmail ? 'Gmail Live' : result.isSimulated ? 'Simulated' : 'Resend Live'}).`,
        metadata: {
          userId: user.sub,
          messageId: result.messageId,
          resendId: result.messageId,
          isSimulated: result.isSimulated,
          provider: useGmail ? 'gmail' : 'resend',
        },
      });
    }

    return NextResponse.json({
      success: true,
      provider: useGmail ? 'gmail' : 'resend',
      sender: useGmail && gmailAccount ? gmailAccount.email : fromEmail,
      recipient: toEmail,
      messageId: result.messageId,
      result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Email dispatch failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
