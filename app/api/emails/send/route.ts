import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { isEmailSuppressedAsync } from '@/lib/email/suppression';
import { sendOutreachEmail } from '@/lib/email/resend-client';
import { sendGmailMessage } from '@/lib/email/gmail-client';
import { isOutboundPaused } from '@/lib/security/kill-switch';
import { checkTenantBudget, recordTenantUsage } from '@/lib/security/usage-budget';
import {
  updateLeadStage,
  addActivity,
  getGmailConnection,
  getInboxAccounts,
  createCampaign,
  addCampaignLog,
} from '@/lib/store';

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

    const pauseState = isOutboundPaused(userId);
    if (pauseState.paused) {
      return NextResponse.json(
        {
          error: pauseState.reason || 'Outbound sending is currently paused.',
          paused: true,
          scope: pauseState.scope,
        },
        { status: 429 }
      );
    }

    const budget = await checkTenantBudget(userId, 1, 'email');
    if (!budget.allowed) {
      return NextResponse.json(
        {
          error: budget.reason || 'Tenant email budget exceeded.',
          remaining: budget.remaining,
          limit: budget.limit,
        },
        { status: 402 }
      );
    }

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; font-size: 15px; color: #111827; line-height: 1.6;">
        ${emailBody.replace(/\n/g, '<br/>')}
      </div>
    `;

    // 1. Check if user wants or has a connected Gmail or Inbox Account
    const gmailAccount = await getGmailConnection(userId);
    const inboxes = await getInboxAccounts(userId);
    const activeInbox = inboxes.find((i) => i.status === 'connected');

    const accountToUse =
      gmailAccount && gmailAccount.status === 'connected'
        ? { email: gmailAccount.email, pass: gmailAccount.appPassword, provider: 'gmail' }
        : activeInbox
        ? { email: activeInbox.email, pass: activeInbox.appPassword, provider: activeInbox.provider || 'gmail' }
        : null;

    const useDirectEmail = Boolean(accountToUse && provider !== 'resend');

    let result: { success: boolean; messageId?: string; error?: string; isSimulated?: boolean };

    if (useDirectEmail && accountToUse) {
      console.log(`[Email Dispatch] Sending via connected ${accountToUse.provider} (${accountToUse.email}) to ${toEmail}...`);
      result = await sendGmailMessage(
        {
          user: accountToUse.email,
          pass: accountToUse.pass || '',
        },
        {
          to: toEmail,
          subject,
          html: htmlContent,
          fromName: fromEmail && fromEmail !== 'outreach@ghostscraper.io' ? fromEmail : accountToUse.email.split('@')[0],
        }
      );
    } else if (provider === 'gmail' && !accountToUse) {
      return NextResponse.json(
        {
          error:
            'Gmail dispatch requested, but no active connected Gmail or Inbox account was found. Please connect your Gmail via App Password in Deliverability & Pools.',
        },
        { status: 400 }
      );
    } else {
      console.log(`[Email Dispatch] Sending via Resend/Simulation to ${toEmail}...`);
      result = await sendOutreachEmail(
        {
          to: toEmail,
          from: fromEmail,
          subject,
          html: htmlContent,
          tags: [
            { name: 'userId', value: String(userId) },
            ...(leadId ? [{ name: 'leadId', value: String(leadId) }] : []),
          ],
        },
        apiKey
      );
    }

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Failed to dispatch email.' }, { status: 500 });
    }

    await recordTenantUsage(userId, 1, 'email', {
      provider: useDirectEmail ? 'gmail' : 'resend',
      leadId: leadId ? String(leadId) : undefined,
    });

    // Log into Campaign History so it immediately shows in the "History" tab
    try {
      const now = new Date().toISOString();
      const campaign = await createCampaign({
        userId: user.sub,
        name: `1-on-1: ${toEmail}`,
        subject,
        bodyTemplate: emailBody,
        status: 'completed',
        provider: useDirectEmail ? 'gmail' : 'resend',
        senderEmail: accountToUse?.email || fromEmail,
        totalLeads: 1,
        sentCount: 1,
        failedCount: 0,
        delaySeconds: 0,
        notes: `Direct dispatch via ${useDirectEmail ? 'Gmail SMTP' : 'Resend'}`,
        startedAt: now,
        completedAt: now,
      });

      await addCampaignLog({
        campaignId: campaign.id,
        leadId: leadId ? String(leadId) : undefined,
        recipient: toEmail,
        subject,
        status: 'sent',
        messageId: result.messageId,
      });
    } catch {
      // Non-fatal
    }

    if (leadId) {
      await updateLeadStage(leadId, 'contacted');
      await addActivity({
        leadId,
        type: 'email_sent',
        description: `Sent email "${subject}" to ${toEmail} (${useDirectEmail ? 'Gmail Live' : result.isSimulated ? 'Simulated' : 'Resend Live'}).`,
        metadata: {
          userId: user.sub,
          messageId: result.messageId,
          resendId: result.messageId,
          isSimulated: result.isSimulated,
          provider: useDirectEmail ? 'gmail' : 'resend',
        },
      });
    }

    return NextResponse.json({
      success: true,
      provider: useDirectEmail ? 'gmail' : 'resend',
      sender: useDirectEmail && accountToUse ? accountToUse.email : fromEmail,
      recipient: toEmail,
      messageId: result.messageId,
      result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Email dispatch failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
