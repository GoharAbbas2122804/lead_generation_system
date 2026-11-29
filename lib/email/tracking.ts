// lib/email/tracking.ts — Email Open & Click Tracking Engine
import { addActivity, getLeadById, updateLead } from '@/lib/store';

export interface TrackingMetadata {
  leadId?: string;
  campaignId?: string;
  recipientEmail?: string;
}

/**
 * Creates an obfuscated tracking ID encoding lead and campaign identifiers.
 */
export function generateTrackingId(data: TrackingMetadata): string {
  const payload = JSON.stringify({
    l: data.leadId || '',
    c: data.campaignId || '',
    e: data.recipientEmail || '',
    t: Date.now(),
  });
  return Buffer.from(payload).toString('base64url');
}

/**
 * Decodes the tracking ID back into identifiers.
 */
export function decodeTrackingId(trackingId: string): TrackingMetadata {
  try {
    const raw = Buffer.from(trackingId, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    return {
      leadId: parsed.l || undefined,
      campaignId: parsed.c || undefined,
      recipientEmail: parsed.e || undefined,
    };
  } catch {
    // If tracking ID was passed directly as raw leadId
    return { leadId: trackingId };
  }
}

/**
 * Injects a 1x1 transparent open-tracking GIF and wraps links for click tracking.
 */
export function injectTrackingIntoHtml(
  html: string,
  trackingMetadata: TrackingMetadata,
  baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
): string {
  const trackingId = generateTrackingId(trackingMetadata);
  const cleanBase = baseUrl.replace(/\/+$/, '');

  // 1. Wrap external hyperlinks in click tracking route
  let trackedHtml = html.replace(
    /<a\s+(?:[^>]*?\s+)?href=["'](https?:\/\/[^"']+)["']([^>]*)>/gi,
    (match, originalUrl, rest) => {
      // Skip mailto and internal tracking links
      if (originalUrl.includes('/api/emails/track/')) return match;
      const encodedTarget = encodeURIComponent(originalUrl);
      const trackUrl = `${cleanBase}/api/emails/track/click/${trackingId}?url=${encodedTarget}`;
      return `<a href="${trackUrl}" ${rest}>`;
    }
  );

  // 2. Inject transparent 1x1 tracking pixel at the end of the HTML body
  const pixelUrl = `${cleanBase}/api/emails/track/open/${trackingId}`;
  const trackingPixel = `<img src="${pixelUrl}" width="1" height="1" border="0" style="display:none !important; width:1px; height:1px; max-height:1px; max-width:1px; opacity:0; overflow:hidden;" alt="" />`;

  if (trackedHtml.includes('</body>')) {
    trackedHtml = trackedHtml.replace('</body>', `${trackingPixel}</body>`);
  } else {
    trackedHtml += trackingPixel;
  }

  return trackedHtml;
}

/**
 * Processes an open event: records CRM activity, increments lead score, and upgrades stage.
 */
export async function processEmailOpen(trackingId: string, userAgent?: string): Promise<{ success: boolean; leadId?: string }> {
  try {
    const { leadId, campaignId, recipientEmail } = decodeTrackingId(trackingId);
    if (!leadId) return { success: false };

    const lead = await getLeadById(leadId);
    if (!lead) return { success: false, leadId };

    // Record open activity in CRM timeline
    await addActivity({
      leadId,
      type: 'email_opened',
      description: `Prospect opened outreach email${campaignId ? ` from campaign ${campaignId}` : ''}`,
      metadata: {
        campaignId,
        recipientEmail: recipientEmail || lead.email,
        userAgent: userAgent || 'Unknown Client',
        timestamp: new Date().toISOString(),
      },
    });

    // Boost lead score by +15 for opening (capped at 100)
    const currentScore = lead.leadScore || 0;
    const newScore = Math.min(100, currentScore + 15);

    // If still in 'new' or 'contacted', advance to 'engaged'
    const nextStage = lead.stage === 'new' || lead.stage === 'contacted' ? 'engaged' : lead.stage;

    await updateLead(leadId, {
      leadScore: newScore,
      stage: nextStage,
    });

    return { success: true, leadId };
  } catch (err) {
    console.error('[Tracking Engine] Failed to record open event:', err);
    return { success: false };
  }
}

/**
 * Processes a link click event: records CRM activity, boosts lead score (+25), and updates stage.
 */
export async function processEmailClick(
  trackingId: string,
  targetUrl: string,
  userAgent?: string
): Promise<{ success: boolean; leadId?: string }> {
  try {
    const { leadId, campaignId, recipientEmail } = decodeTrackingId(trackingId);
    if (!leadId) return { success: false };

    const lead = await getLeadById(leadId);
    if (!lead) return { success: false, leadId };

    // Record click activity in CRM
    await addActivity({
      leadId,
      type: 'email_clicked',
      description: `Prospect clicked link: ${targetUrl}`,
      metadata: {
        targetUrl,
        campaignId,
        recipientEmail: recipientEmail || lead.email,
        userAgent: userAgent || 'Unknown Client',
        timestamp: new Date().toISOString(),
      },
    });

    // High intent action: boost score by +25 and advance to engaged
    const currentScore = lead.leadScore || 0;
    const newScore = Math.min(100, currentScore + 25);

    await updateLead(leadId, {
      leadScore: newScore,
      stage: 'engaged',
    });

    return { success: true, leadId };
  } catch (err) {
    console.error('[Tracking Engine] Failed to record click event:', err);
    return { success: false };
  }
}
