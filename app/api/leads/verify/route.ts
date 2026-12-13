// app/api/leads/verify/route.ts — CRM Lead Verification (Dummy Strip + MX/SMTP) & Optional AI Profiling
import { NextResponse } from 'next/server';
import { addActivity, getLeadById, getLeadsFiltered, updateLead, type LeadRecord } from '@/lib/store';
import { verifyAndCleanLeadEmails } from '@/lib/leads/verify-lead';
import { analyzeLeadWithAIGateway } from '@/lib/ai/ai-gateway';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const leadIds: string[] | undefined = Array.isArray(body.leadIds)
      ? body.leadIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
      : undefined;
    const mode: 'unverified' | 'all' | 'selected' =
      leadIds && leadIds.length > 0 ? 'selected' : body.mode === 'all' ? 'all' : 'unverified';
    const skipSmtpSocket = Boolean(body.skipSmtpSocket);
    const runAiProfile = body.runAiProfile !== false;
    const limit = typeof body.limit === 'number' ? Math.max(1, Math.min(100, Math.floor(body.limit))) : 25;
    const apiKey = typeof body.apiKey === 'string' && body.apiKey.trim() ? body.apiKey.trim() : undefined;
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : undefined;
    const gatewayUrl = typeof body.gatewayUrl === 'string' && body.gatewayUrl.trim() ? body.gatewayUrl.trim() : undefined;

    let targetLeads: LeadRecord[] = [];
    if (mode === 'selected' && leadIds) {
      const fetched = await Promise.all(leadIds.slice(0, limit).map((id) => getLeadById(id)));
      targetLeads = fetched.filter((l): l is LeadRecord => l !== null);
    } else {
      const { leads } = await getLeadsFiltered({ limit: mode === 'unverified' ? Math.min(500, limit * 4) : limit });
      targetLeads = mode === 'unverified'
        ? leads.filter((l) => !l.isEmailVerified).slice(0, limit)
        : leads.slice(0, limit);
    }

    if (targetLeads.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        verifiedCount: 0,
        unverifiedCount: 0,
        emailsRemovedCount: 0,
        profiledCount: 0,
        failedCount: 0,
        results: [],
        message: 'No leads matched verification criteria.',
      });
    }

    let verifiedCount = 0;
    let unverifiedCount = 0;
    let emailsRemovedCount = 0;
    let profiledCount = 0;
    let failedCount = 0;

    const results: Array<{
      leadId: string;
      businessName: string;
      isEmailVerified: boolean;
      primaryEmail: string;
      removedEmails: Array<{ email: string; reason: string }>;
      profiled: boolean;
      offeredServicesCount: number;
      error?: string;
    }> = [];

    for (const lead of targetLeads) {
      try {
        const candidateEmails = [lead.email, ...(Array.isArray(lead.emails) ? lead.emails : [])];
        const clean = await verifyAndCleanLeadEmails(candidateEmails, {
          skipSmtpSocket,
          timeoutMs: 2500,
        });

        emailsRemovedCount += clean.removedEmails.length;
        if (clean.isEmailVerified) verifiedCount++;
        else unverifiedCount++;

        const updates: Partial<LeadRecord> = {
          email: clean.primaryEmail,
          emails: clean.validEmails,
          isEmailVerified: clean.isEmailVerified,
        };

        let profiled = false;
        let offeredServicesCount = 0;

        if (runAiProfile) {
          try {
            const leadForAi: LeadRecord = {
              ...lead,
              email: clean.primaryEmail,
              emails: clean.validEmails,
              isEmailVerified: clean.isEmailVerified,
            };
            const intelligence = await analyzeLeadWithAIGateway(leadForAi, {
              apiKey,
              gatewayUrl,
              model,
            });
            const locationParts = [lead.city, lead.state, lead.country].filter(Boolean).join(', ');
            const formattedAiNotes = [
              `### AI Lead Verification Profile (${intelligence.modelUsed})`,
              `**Business:** ${lead.businessName}${lead.category ? ` (${lead.category})` : ''}`,
              locationParts ? `**Location:** ${locationParts}` : '',
              `**Overview:** ${intelligence.intro}`,
              `**Verification:** ${clean.isEmailVerified ? `Verified (${clean.primaryEmail})` : 'No valid email remained'} · Removed ${clean.removedEmails.length} dummy/invalid email(s)`,
              `**Recommended Services:**\n${intelligence.recommendedServices
                .map((s) => `- **${s.serviceName}** (${s.fitScore}% match · ${s.category}): ${s.whyNeeded}\n  *Pitch Hook:* "${s.pitchHook}"`)
                .join('\n')}`,
              intelligence.opportunityGaps.length
                ? `**Gaps & Opportunities:**\n${intelligence.opportunityGaps.map((g) => `- ${g}`).join('\n')}`
                : '',
              `**Primary Outreach Angle:** ${intelligence.primaryOutreachAngle}`,
            ]
              .filter(Boolean)
              .join('\n\n');

            updates.summary = intelligence.intro;
            updates.offeredServices = intelligence.recommendedServices;
            updates.aiNotes = formattedAiNotes;
            profiled = true;
            offeredServicesCount = intelligence.recommendedServices.length;
            profiledCount++;
          } catch (aiErr) {
            console.error(`AI profiling failed for ${lead.id}:`, aiErr);
          }
        }

        await updateLead(lead.id, updates);

        const removedSummary = clean.removedEmails.length > 0
          ? ` Stripped ${clean.removedEmails.length} invalid/dummy email(s).`
          : '';
        const profileSummary = profiled
          ? ` AI profile generated (${offeredServicesCount} recommended services).`
          : '';
        await addActivity({
          leadId: lead.id,
          type: 'note_added',
          description: `CRM Verification: ${clean.isEmailVerified ? `VERIFIED (${clean.primaryEmail})` : 'UNVERIFIED (no valid email)'}.${removedSummary}${profileSummary}`,
        });

        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          isEmailVerified: clean.isEmailVerified,
          primaryEmail: clean.primaryEmail,
          removedEmails: clean.removedEmails,
          profiled,
          offeredServicesCount,
        });
      } catch (err) {
        failedCount++;
        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          isEmailVerified: lead.isEmailVerified,
          primaryEmail: lead.email,
          removedEmails: [],
          profiled: false,
          offeredServicesCount: 0,
          error: err instanceof Error ? err.message : 'Verification failed',
        });
      }
    }

    return NextResponse.json({
      success: true,
      count: results.length,
      verifiedCount,
      unverifiedCount,
      emailsRemovedCount,
      profiledCount,
      failedCount,
      results,
      message: `Processed ${results.length} lead(s): ${verifiedCount} verified, ${emailsRemovedCount} dummy/invalid email(s) removed, ${profiledCount} AI profile(s) generated.`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Lead verification failed.' },
      { status: 500 }
    );
  }
}
