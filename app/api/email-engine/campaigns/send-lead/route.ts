// app/api/email-engine/campaigns/send-lead/route.ts — Campaign Lead Dispatcher
import { NextResponse } from 'next/server';
import {
  getLeadById,
  updateLeadStage,
  addActivity,
  addCampaignLog,
  getCampaignById,
  updateCampaign,
  getGmailConnection,
  getInboxAccounts,
  updateInboxAccount,
  type LeadRecord,
} from '@/lib/store';
import { sendGmailMessage, sendEmailViaInbox } from '@/lib/email/gmail-client';
import { sendOutreachEmail } from '@/lib/email/resend-client';
import { getAuthUser } from '@/lib/auth/jwt';
import { generatePersonalizedColdEmail } from '@/lib/ai/cold-email-brain';
import { parseSpintax } from '@/lib/email/spintax';
import { isEmailSuppressedAsync } from '@/lib/email/suppression';
import { computeEffectiveDailyQuota } from '@/lib/email/deliverability-score';
import {
  buildEmailSafeAuditTableHtml,
  GHOST_AUDIT_CARD_TOKEN,
  interpolateEmailVariables,
} from '@/lib/email/audit-card';

function formatEmailBodyHtml(bodyText: string, lead: LeadRecord): string {
  const auditCardHtml = bodyText.includes(GHOST_AUDIT_CARD_TOKEN)
    ? buildEmailSafeAuditTableHtml(lead)
    : '';
  const segments = bodyText.split(GHOST_AUDIT_CARD_TOKEN);
  const blocks: string[] = [];

  segments.forEach((segment, idx) => {
    const paragraphs = segment
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const p of paragraphs) {
      blocks.push(`<p style="margin: 0 0 16px 0;">${p.replace(/\n/g, '<br/>')}</p>`);
    }
    if (idx < segments.length - 1 && auditCardHtml) {
      blocks.push(auditCardHtml);
    }
  });

  return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; color: #1f2937; line-height: 1.65; max-width: 600px;">
        ${blocks.join('')}
      </div>
    `;
}

import { injectTrackingIntoHtml } from '@/lib/email/tracking';
export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();

    const {
      campaignId,
      leadId,
      subjectTemplate,
      bodyTemplate,
      servicePitch = '',
      provider = 'gmail',
      senderName = 'Gohar Abbas',
      portfolioUrl = '',
      bookingUrl = '',
      useAutonomousBrain = false,
      personalizedSubject,
      personalizedBody,
      brainProfile,
      apiKey,
      goal,
      tone,
    } = body;

    if (!campaignId || !leadId) {
      return NextResponse.json({ error: 'campaignId and leadId are required.' }, { status: 400 });
    }

    const lead = await getLeadById(leadId);
    if (!lead) {
      return NextResponse.json({ error: 'Target lead not found.' }, { status: 404 });
    }

    const recipientEmail = lead.email || (lead.emails && lead.emails[0]);
    if (!recipientEmail) {
      await addCampaignLog({
        campaignId,
        leadId,
        recipient: 'No email found',
        subject: subjectTemplate || 'Outreach',
        status: 'failed',
        error: `Lead "${lead.businessName}" has no valid email address.`,
      });

      const campaign = await getCampaignById(campaignId);
      if (campaign) {
        const nextFailed = campaign.failedCount + 1;
        const isDone = campaign.sentCount + nextFailed >= campaign.totalLeads;
        await updateCampaign(campaignId, {
          failedCount: nextFailed,
          status: isDone ? 'completed' : 'running',
          completedAt: isDone ? new Date().toISOString() : undefined,
        });
      }

      return NextResponse.json(
        {
          success: false,
          error: `Lead "${lead.businessName}" has no valid email address.`,
          recipient: '',
          leadName: lead.businessName,
        },
        { status: 200 }
      );
    }

    const isTaggedSuppressed = Boolean(
      lead.tags?.some((t) => t === 'unsubscribed' || t === 'bounced' || t === 'suppressed')
    );
    if ((await isEmailSuppressedAsync(recipientEmail)) || isTaggedSuppressed) {
      return NextResponse.json(
        { error: `Lead "${lead.businessName}" (${recipientEmail}) is unsubscribed or suppressed from cold outreach.`, suppressed: true },
        { status: 400 }
      );
    }

    let finalSubject = '';
    let finalBodyText = '';

    // If pre-personalized subject & body are passed from review drawer
    if (personalizedSubject && personalizedBody) {
      finalSubject = personalizedSubject;
      finalBodyText = personalizedBody;
    } else if (useAutonomousBrain) {
      // Generate dynamically with Cold Email Brain for this specific lead
      const aiDraft = await generatePersonalizedColdEmail(
        {
          id: lead.id,
          businessName: lead.businessName,
          category: lead.category,
          city: lead.city,
          state: lead.state,
          country: lead.country,
          address: lead.address,
          website: lead.website,
          phone: lead.phone,
          email: recipientEmail,
          rating: lead.rating,
          reviewCount: lead.reviewCount,
          contactPerson: lead.contactPerson,
          notes: lead.notes,
          summary: lead.summary,
          source: lead.source,
        },
        {
          brainProfile,
          customServicePitch: servicePitch,
          goal: goal || 'Schedule a 15-minute high-value strategy breakdown',
          tone: tone || brainProfile?.personal.toneOfVoice || 'Sharp, consultative, value-first',
          apiKey,
        }
      );
      finalSubject = aiDraft.subject;
      finalBodyText = aiDraft.body;
    } else {
      // Standard template interpolation fallback
      const vars: Record<string, string> = {
        businessName: lead.businessName,
        company: lead.businessName,
        contactPerson: lead.contactPerson?.trim() || '',
        category: lead.category || 'business',
        city: lead.city?.trim() || '',
        state: lead.state || '',
        phone: lead.phone || '',
        website: lead.website || '',
        rating: lead.rating ? String(lead.rating) : '',
        reviewCount: lead.reviewCount ? String(lead.reviewCount) : '0',
        servicePitch: servicePitch.trim(),
        senderName: senderName.trim(),
        portfolio: portfolioUrl.trim(),
        bookingLink: bookingUrl.trim(),
      };
      const bareDefaults: Record<string, string> = {
        city: 'your area',
        contactPerson: lead.businessName,
      };

      finalSubject = interpolateEmailVariables(
        subjectTemplate || 'Connecting regarding {{businessName}}',
        vars,
        bareDefaults
      );
      finalBodyText = interpolateEmailVariables(
        bodyTemplate || 'Hi {{businessName}},\n\nReaching out regarding your digital presence.',
        vars,
        bareDefaults
      );
    }

    // Apply recursive nested Spintax parsing to generate unique copy per recipient
    finalSubject = parseSpintax(finalSubject);
    finalBodyText = parseSpintax(finalBodyText);

    const rawHtml = formatEmailBodyHtml(finalBodyText, lead);

    // Embed open tracking pixel and click tracking links
    const formattedHtml = injectTrackingIntoHtml(rawHtml, {
      leadId,
      campaignId,
      recipientEmail,
    });

    let dispatchSuccess = false;
    let messageId: string | undefined;
    let dispatchError: string | undefined;
    let isSimulated = false;
    let senderUsed = senderName;

    if (provider === 'gmail' || provider === 'inbox_pool') {
      // 1. Check Multi-Inbox Pool first for an active account under effective daily quota
      const userId = user?.sub || 'default_user';
      const pooledInboxes = await getInboxAccounts(userId);
      const eligibleInboxes = pooledInboxes.filter(
        (inbox) => inbox.status === 'connected' && inbox.sentToday < computeEffectiveDailyQuota(inbox)
      );

      // Sort by least recently sent to balance rotation
      eligibleInboxes.sort((a, b) => {
        const timeA = a.lastSentAt ? new Date(a.lastSentAt).getTime() : 0;
        const timeB = b.lastSentAt ? new Date(b.lastSentAt).getTime() : 0;
        return timeA - timeB;
      });

      const selectedInbox = eligibleInboxes[0];

      if (selectedInbox) {
        senderUsed = selectedInbox.displayName || selectedInbox.email;
        const result = await sendEmailViaInbox(
          {
            ...selectedInbox,
            appPassword: selectedInbox.appPassword || '',
          },
          {
            to: recipientEmail,
            subject: finalSubject,
            html: formattedHtml,
            fromName: senderUsed,
          }
        );

        dispatchSuccess = result.success;
        messageId = result.messageId;
        dispatchError = result.error;
        isSimulated = Boolean(result.isSimulated);

        if (dispatchSuccess) {
          // Increment quota and timestamp
          await updateInboxAccount(selectedInbox.id, selectedInbox.userId || userId, {
            sentToday: selectedInbox.sentToday + 1,
            lastSentAt: new Date().toISOString(),
          });
        }
      } else {
        // Fallback to legacy single Gmail account if pool is empty
        const gmailAccount = await getGmailConnection(user?.sub || userId);
        if (!gmailAccount || gmailAccount.status !== 'connected') {
          return NextResponse.json(
            { error: 'No active inboxes available in pool or connected. Please connect an inbox in settings.' },
            { status: 400 }
          );
        }

        const result = await sendGmailMessage(
          { user: gmailAccount.email, pass: gmailAccount.appPassword },
          {
            to: recipientEmail,
            subject: finalSubject,
            html: formattedHtml,
            fromName: senderName,
          }
        );

        dispatchSuccess = result.success;
        messageId = result.messageId;
        dispatchError = result.error;
        isSimulated = Boolean(result.isSimulated);
      }
    } else {
      // Resend or Simulation fallback
      const result = await sendOutreachEmail({
        to: recipientEmail,
        subject: finalSubject,
        html: formattedHtml,
        tags: [
          { name: 'leadId', value: lead.id },
          ...(campaignId ? [{ name: 'campaignId', value: String(campaignId) }] : []),
        ],
      });

      dispatchSuccess = result.success;
      messageId = result.messageId;
      dispatchError = result.error;
      isSimulated = Boolean(result.isSimulated);
    }

    // Record Campaign Log
    await addCampaignLog({
      campaignId,
      leadId,
      recipient: recipientEmail,
      subject: finalSubject,
      status: dispatchSuccess ? 'sent' : 'failed',
      error: dispatchError,
      messageId,
    });

    // Update Campaign Stats
    const campaign = await getCampaignById(campaignId);
    if (campaign) {
      const nextSent = dispatchSuccess ? campaign.sentCount + 1 : campaign.sentCount;
      const nextFailed = dispatchSuccess ? campaign.failedCount : campaign.failedCount + 1;
      const isDone = nextSent + nextFailed >= campaign.totalLeads;

      await updateCampaign(campaignId, {
        sentCount: nextSent,
        failedCount: nextFailed,
        status: isDone ? 'completed' : 'running',
        completedAt: isDone ? new Date().toISOString() : undefined,
      });
    }

    if (dispatchSuccess) {
      // Update Lead CRM Stage
      await updateLeadStage(leadId, 'contacted');

      // Add CRM Activity
      await addActivity({
        leadId,
        type: 'email_sent',
        description: `Campaign Outreach: "${finalSubject}" via ${provider === 'gmail' ? 'Connected Gmail' : 'Resend'}.`,
        metadata: {
          campaignId,
          messageId,
          isSimulated,
          provider,
        },
      });
    }

    if (!dispatchSuccess) {
      return NextResponse.json(
        {
          success: false,
          error: dispatchError || 'Failed to dispatch email to lead.',
          recipient: recipientEmail,
          leadName: lead.businessName,
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      success: true,
      messageId,
      isSimulated,
      recipient: recipientEmail,
      leadName: lead.businessName,
      subject: finalSubject,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Lead dispatch execution failed' },
      { status: 500 }
    );
  }
}
