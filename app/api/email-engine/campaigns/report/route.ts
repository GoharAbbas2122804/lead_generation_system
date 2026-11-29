// app/api/email-engine/campaigns/report/route.ts — Campaign Executive Summary Email Dispatcher
import { NextResponse } from 'next/server';
import { getCampaignById, getCampaignLogs, updateCampaign, getGmailConnection } from '@/lib/store';
import { sendGmailMessage } from '@/lib/email/gmail-client';
import { sendOutreachEmail } from '@/lib/email/resend-client';
import { getAuthUser } from '@/lib/auth/jwt';

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();

    const {
      campaignId,
      reason = 'completed', // 'completed' | 'stopped_by_user'
      targetEmail,
      sentCount: reqSent,
      failedCount: reqFailed,
      totalLeads: reqTotal,
    } = body;

    if (!campaignId) {
      return NextResponse.json({ error: 'campaignId is required.' }, { status: 400 });
    }

    const campaign = await getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json({ error: 'Campaign record not found.' }, { status: 404 });
    }

    // Determine recipient email for the report
    const gmailAccount = await getGmailConnection(user?.sub);
    const recipient = targetEmail || campaign.senderEmail || gmailAccount?.email || user?.email || 'admin@ghostscraper.io';

    const sent = reqSent !== undefined ? reqSent : campaign.sentCount;
    const failed = reqFailed !== undefined ? reqFailed : campaign.failedCount;
    const total = reqTotal !== undefined ? reqTotal : campaign.totalLeads;
    const remaining = Math.max(0, total - (sent + failed));

    // Update campaign status if stopped by user
    if (reason === 'stopped_by_user' && campaign.status === 'running') {
      await updateCampaign(campaignId, {
        status: 'paused',
        sentCount: sent,
        failedCount: failed,
        completedAt: new Date().toISOString(),
      });
    }

    // Fetch live campaign logs
    const dbLogs = await getCampaignLogs(campaignId);
    const recentLogs = dbLogs.slice(0, 30);

    const isStopped = reason === 'stopped_by_user';
    const reportSubject = isStopped
      ? `[Campaign Stopped] "${campaign.name}" — ${sent}/${total} Dispatched`
      : `[Campaign Completed] "${campaign.name}" — All ${total} Target Leads Processed`;

    const statusBadgeColor = isStopped ? '#f59e0b' : '#10b981';
    const statusBadgeText = isStopped ? 'STOPPED BY USER' : 'COMPLETED SUCCESSFULLY';

    const reportHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 24px; color: #111827; }
          .container { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e5e7eb; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
          .header { background: #0f1115; color: #ffffff; padding: 28px 32px; border-bottom: 3px solid ${statusBadgeColor}; }
          .title { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
          .subtitle { margin: 6px 0 0 0; color: #9ca3af; font-size: 13px; }
          .content { padding: 32px; }
          .badge { display: inline-block; padding: 4px 10px; font-size: 11px; font-weight: 700; border-radius: 9999px; background: ${statusBadgeColor}20; color: ${statusBadgeColor}; border: 1px solid ${statusBadgeColor}50; margin-bottom: 20px; }
          .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
          .stat-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 14px; text-align: center; }
          .stat-val { font-size: 22px; font-weight: 800; color: #111827; margin: 0; }
          .stat-lbl { font-size: 11px; color: #6b7280; text-transform: uppercase; margin-top: 4px; font-weight: 600; letter-spacing: 0.05em; }
          .table-title { font-size: 14px; font-weight: 700; color: #1f2937; margin: 24px 0 10px 0; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { text-align: left; padding: 8px 10px; background: #f9fafb; color: #4b5563; font-weight: 600; border-bottom: 1px solid #e5e7eb; }
          td { padding: 8px 10px; border-bottom: 1px solid #f3f4f6; color: #374151; }
          .status-sent { color: #059669; font-weight: 600; }
          .status-failed { color: #dc2626; font-weight: 600; }
          .footer { background: #f9fafb; padding: 16px 32px; font-size: 11px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 class="title">Ghost Lead Hunter — Campaign Report</h1>
            <p class="subtitle">${campaign.name} &bull; Provider: ${(campaign.provider || 'Gmail').toUpperCase()}</p>
          </div>
          <div class="content">
            <span class="badge">${statusBadgeText}</span>
            <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5; color: #374151;">
              ${isStopped
                ? `The campaign execution was stopped upon user request. Below is the executive dispatch summary for all processed targets:`
                : `The campaign outreach sequence has completed processing all target leads. Summary of execution:`}
            </p>

            <table style="width: 100%; margin: 16px 0; border: 1px solid #e5e7eb; border-radius: 10px;">
              <tr>
                <td style="padding: 12px; text-align: center; border-right: 1px solid #e5e7eb;">
                  <div style="font-size: 22px; font-weight: 800; color: #111827;">${total}</div>
                  <div style="font-size: 11px; color: #6b7280; font-weight: 600;">TOTAL TARGETS</div>
                </td>
                <td style="padding: 12px; text-align: center; border-right: 1px solid #e5e7eb;">
                  <div style="font-size: 22px; font-weight: 800; color: #059669;">${sent}</div>
                  <div style="font-size: 11px; color: #6b7280; font-weight: 600;">DELIVERED</div>
                </td>
                <td style="padding: 12px; text-align: center; border-right: 1px solid #e5e7eb;">
                  <div style="font-size: 22px; font-weight: 800; color: ${failed > 0 ? '#dc2626' : '#6b7280'};">${failed}</div>
                  <div style="font-size: 11px; color: #6b7280; font-weight: 600;">FAILED / BOUNCE</div>
                </td>
                <td style="padding: 12px; text-align: center;">
                  <div style="font-size: 22px; font-weight: 800; color: #6366f1;">${remaining}</div>
                  <div style="font-size: 11px; color: #6b7280; font-weight: 600;">REMAINING</div>
                </td>
              </tr>
            </table>

            <h3 class="table-title">Recent Contact Dispatch Records</h3>
            <table>
              <thead>
                <tr>
                  <th>Recipient / Lead</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                ${recentLogs.length > 0 ? recentLogs.map((log) => `
                  <tr>
                    <td><strong>${log.recipient}</strong></td>
                    <td class="${log.status === 'sent' ? 'status-sent' : 'status-failed'}">${log.status.toUpperCase()}</td>
                    <td>${log.error || log.messageId || 'Success'}</td>
                  </tr>
                `).join('') : `
                  <tr>
                    <td colspan="3" style="text-align:center; color:#9ca3af; padding: 16px;">No logs recorded.</td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
          <div class="footer">
            Dispatched automatically by Ghost Lead Generation System &bull; ${new Date().toLocaleString()}
          </div>
        </div>
      </body>
      </html>
    `;

    let reportSent = false;
    let reportError: string | undefined;

    // Send the report email using connected Gmail if available, else Resend/Simulation
    if (gmailAccount && gmailAccount.status === 'connected') {
      const gResult = await sendGmailMessage(
        { user: gmailAccount.email, pass: gmailAccount.appPassword },
        {
          to: recipient,
          subject: reportSubject,
          html: reportHtml,
          fromName: 'Ghost Lead Hunter Engine',
        }
      );
      reportSent = gResult.success;
      reportError = gResult.error;
    } else {
      const rResult = await sendOutreachEmail({
        to: recipient,
        subject: reportSubject,
        html: reportHtml,
      });
      reportSent = rResult.success;
      reportError = rResult.error;
    }

    return NextResponse.json({
      success: true,
      reportSent,
      reportError,
      recipient,
      subject: reportSubject,
      reason,
      stats: { total, sent, failed, remaining },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to send campaign report.' },
      { status: 500 }
    );
  }
}
