import { NextResponse } from 'next/server';
import { getLeadById, updateLead } from '@/lib/store';
import { detectWebsiteTechStack } from '@/lib/scraper/tech-detector';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { leadId?: string; url?: string };
    let targetUrl = body.url || '';
    let targetLeadId = body.leadId;

    if (!targetUrl && targetLeadId) {
      const lead = await getLeadById(targetLeadId);
      if (lead?.website) {
        targetUrl = lead.website;
      }
    }

    if (!targetUrl) {
      return NextResponse.json(
        { error: 'Either a valid website url or a leadId with a recorded website is required.' },
        { status: 400 }
      );
    }

    const report = await detectWebsiteTechStack(targetUrl);

    // If attached to a lead, cache the tech stack in customFields
    if (targetLeadId) {
      const existing = await getLeadById(targetLeadId);
      if (existing) {
        const customFields = (existing.customFields || {}) as Record<string, unknown>;
        await updateLead(targetLeadId, {
          customFields: {
            ...customFields,
            techStack: report,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      report,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error detecting tech stack';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
