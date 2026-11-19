// app/api/b2b-database/claim/route.ts — Bulk Claim Global Leads into Tenant CRM
import { NextRequest, NextResponse } from 'next/server';
import { globalB2BSearchEngine } from '@/lib/b2b/search-engine';
import { createLead, getLeads } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { leadIds, targetStage = 'new', userId = 'usr_default_agent' } = body;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'leadIds array is required' },
        { status: 400 }
      );
    }

    // 1. Claim in high-performance B2B engine (decoupled reference)
    const claimResult = globalB2BSearchEngine.claimLeadsForUser(userId, leadIds, targetStage);

    // 2. Synchronize to CRM store for pipeline & email engine visibility
    const existingCrmLeads = await getLeads();
    const existingEmails = new Set(existingCrmLeads.map((l) => (l.email || '').toLowerCase()).filter(Boolean));
    const syncedCrmLeads = [];

    for (const gId of leadIds) {
      const globalLead = globalB2BSearchEngine.getGlobalLeadById(gId);
      if (!globalLead) continue;

      // Avoid creating duplicates in CRM if already present
      if (globalLead.email && existingEmails.has(globalLead.email.toLowerCase())) {
        continue;
      }

      const crmLead = await createLead({
        businessName: globalLead.businessName,
        category: globalLead.categoryDisplayName,
        city: globalLead.city,
        state: globalLead.stateCode,
        country: globalLead.countryCode,
        address: globalLead.address || `${globalLead.city}, ${globalLead.stateCode}`,
        phone: globalLead.phone || '',
        website: globalLead.website || '',
        email: globalLead.email || '',
        emails: globalLead.emails,
        rating: globalLead.rating || 5.0,
        reviewCount: globalLead.reviewCount || 10,
        stage: targetStage,
        tags: [globalLead.parentIndustry, ...globalLead.techStack, 'B2B Database'],
        notes: `Imported from B2B Global Database (${globalLead.categoryDisplayName}).`,
        leadScore: globalLead.leadScore,
        source: 'b2b_database',
        isEmailVerified: globalLead.isEmailVerified,
        dealValue: Math.round(35000 * (globalLead.leadScore / 80)),
        probability: targetStage === 'meeting' ? 60 : 25,
      });

      syncedCrmLeads.push(crmLead);
    }

    return NextResponse.json({
      success: true,
      claimedCount: claimResult.claimedCount,
      alreadyClaimedCount: claimResult.alreadyClaimedCount,
      syncedToCrmCount: syncedCrmLeads.length,
      syncedCrmLeads,
    });
  } catch (error) {
    console.error('Error claiming B2B leads:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to claim leads',
      },
      { status: 500 }
    );
  }
}
