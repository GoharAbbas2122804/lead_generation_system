// app/api/ai/lead-profile/route.ts — AI Gateway Lead Profiler & Service Recommendation API
import { NextResponse } from 'next/server';
import { getLeads, updateLead, addActivity, type LeadRecord } from '@/lib/store';
import { analyzeLeadWithAIGateway, generateDeterministicLeadProfile, type LeadProfileIntelligence } from '@/lib/ai/ai-gateway';
import { getAuthUser } from '@/lib/auth/jwt';
import { isOutboundPaused } from '@/lib/security/kill-switch';
import { checkTenantBudget, recordTenantUsage } from '@/lib/security/usage-budget';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = body.action || 'profile_single';
    const apiKey = body.apiKey || undefined;
    const gatewayUrl = body.gatewayUrl || undefined;
    const model = body.model || undefined;

    // ─────────────────────────────────────────────────────────────
    // 1. Single Lead Profiling
    // ─────────────────────────────────────────────────────────────
    if (action === 'profile_single') {
      let targetLead: LeadRecord | null = body.lead || null;
      const leadId = body.leadId || targetLead?.id;

      if (!targetLead && leadId) {
        const allLeads = await getLeads();
        targetLead = allLeads.find((l) => l.id === leadId) || null;
      }

      if (!targetLead) {
        return NextResponse.json({ error: 'Lead details or valid leadId required.' }, { status: 400 });
      }

      const authUser = await getAuthUser(req).catch(() => null);
      const tenantId = authUser?.sub;
      const pause = isOutboundPaused(tenantId);
      const budget = tenantId ? await checkTenantBudget(tenantId, 1, 'llm') : { allowed: true };

      const intelligence =
        pause.paused || !budget.allowed
          ? generateDeterministicLeadProfile(targetLead)
          : await analyzeLeadWithAIGateway(targetLead, {
              apiKey,
              gatewayUrl,
              model,
              tenantId,
            });

      if (!pause.paused && budget.allowed && tenantId) {
        await recordTenantUsage(tenantId, 1, 'llm', {
          model: intelligence.modelUsed,
          leadId: targetLead.id,
        });
      }

      let updatedLead: LeadRecord | null = targetLead;

      if (body.saveToLead !== false && leadId) {
        const formattedAiNotes = `### 🧠 AI Gateway Intelligence Profile (${intelligence.modelUsed})
**Overview:** ${intelligence.intro}

**Recommended Services:**
${intelligence.recommendedServices
  .map(
    (s) =>
      `• **${s.serviceName}** (${s.fitScore}% Match · ${s.category}): ${s.whyNeeded}\n  *Pitch Hook:* "${s.pitchHook}"`
  )
  .join('\n\n')}

**Key Gaps & Opportunities:**
${intelligence.opportunityGaps.map((g) => `• ${g}`).join('\n')}

**Primary Outreach Angle:** ${intelligence.primaryOutreachAngle}`;

        updatedLead = await updateLead(leadId, {
          summary: intelligence.intro,
          offeredServices: intelligence.recommendedServices,
          aiNotes: formattedAiNotes,
        });

        await addActivity({
          leadId,
          type: 'note_added',
          description: `AI Gateway profiled business: matched ${intelligence.recommendedServices.length} growth services & updated intro.`,
        });
      }

      return NextResponse.json({
        success: true,
        intelligence,
        lead: updatedLead,
      });
    }

    // ─────────────────────────────────────────────────────────────
    // 2. Batch Leads Profiling
    // ─────────────────────────────────────────────────────────────
    if (action === 'profile_batch') {
      const allLeads = await getLeads();
      const leadIds: string[] | undefined = Array.isArray(body.leadIds) ? body.leadIds : undefined;
      const onlyMissingIntros: boolean = Boolean(body.onlyMissingIntros);
      const limit: number = typeof body.limit === 'number' ? Math.max(1, Math.min(100, body.limit)) : 50;

      let targetLeads = allLeads;
      if (leadIds && leadIds.length > 0) {
        targetLeads = targetLeads.filter((l) => leadIds.includes(l.id));
      }
      if (onlyMissingIntros) {
        targetLeads = targetLeads.filter((l) => !l.summary || l.summary.trim().length < 10);
      }

      targetLeads = targetLeads.slice(0, limit);

      if (targetLeads.length === 0) {
        return NextResponse.json({
          success: true,
          message: 'No leads matched the profiling criteria.',
          results: [],
          count: 0,
        });
      }

      const results: { leadId: string; businessName: string; intelligence: LeadProfileIntelligence }[] = [];

      for (const lead of targetLeads) {
        try {
          const intelligence = await analyzeLeadWithAIGateway(lead, {
            apiKey,
            gatewayUrl,
            model,
          });

          await updateLead(lead.id, {
            summary: intelligence.intro,
            offeredServices: intelligence.recommendedServices,
          });

          results.push({
            leadId: lead.id,
            businessName: lead.businessName,
            intelligence,
          });
        } catch (err) {
          console.error(`Failed to profile lead ${lead.id} (${lead.businessName}):`, err);
        }
      }

      return NextResponse.json({
        success: true,
        count: results.length,
        results,
        message: `Successfully profiled ${results.length} leads with AI Gateway.`,
      });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to profile lead with AI Gateway.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
