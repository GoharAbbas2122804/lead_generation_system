// tests/system/b2b-lifecycle-system.test.ts — Full B2B Lead Master & Tenant CRM Lifecycle Test

import { globalB2BSearchEngine } from '../../lib/b2b/search-engine';
import { getLeads, createLead } from '../../lib/store';

export async function runB2BLifecycleSystemTest(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, message: string) {
    if (condition) {
      console.log(`    ✓ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${message}`);
      failed++;
    }
  }

  console.log('  ▶ Running Full B2B Directory & CRM Claiming Integration Test...');

  // Step 1: Ingest batch from Scraper into Master Database
  const batchIngest = globalB2BSearchEngine.upsertBatch([
    {
      businessName: 'Apex Car Rentals Orlando',
      website: 'https://apexcarrentalsorlando.com',
      phone: '+1 407-555-8910',
      email: 'reservations@apexcarrentalsorlando.com',
      category: 'Car Rental',
      city: 'Orlando',
      state: 'FL',
      country: 'US',
      rating: 4.8,
      reviewCount: 380,
      techStack: ['shopify', 'meta_pixel', 'ga4'],
      summary: 'Orlando international airport rental fleet with minivans and economy cars.',
    },
    {
      businessName: 'Dallas Smiles Orthodontics',
      website: 'https://dallassmilesortho.com',
      phone: '+1 214-555-7711',
      email: 'dr.johnson@dallassmilesortho.com',
      category: 'Orthodontist',
      city: 'Dallas',
      state: 'TX',
      country: 'US',
      rating: 4.9,
      reviewCount: 290,
      techStack: ['wordpress', 'ga4'],
      summary: 'Invisalign teen provider and adult braces clinic.',
    },
  ]);

  assert(batchIngest.inserted === 2, 'Step 1: Scraper ingested 2 distinct leads into master directory');

  // Step 2: Query for newly ingested entity
  const searchResult = globalB2BSearchEngine.search({
    nicheSlug: 'automotive.rental.car_rental',
    stateCode: 'FL',
  });

  assert(searchResult.total >= 1, 'Step 2: Discovers newly ingested Car Rental in Florida');
  const targetLead = searchResult.leads.find((l) => l.businessName.includes('Apex Car Rentals'));
  assert(Boolean(targetLead), 'Step 2: Found Apex Car Rentals Orlando in search results');
  assert(
    targetLead?.leadScore !== undefined && targetLead.leadScore >= 60,
    `Step 2: Lead score precomputed (scored ${targetLead?.leadScore}/100)`
  );

  // Step 3: User claims lead to their private CRM
  const testUserId = 'user_agency_director_99';
  const claimResult = globalB2BSearchEngine.claimLeadsForUser(testUserId, [targetLead!.id], 'meeting');

  assert(claimResult.claimedCount === 1, 'Step 3: Lead claimed successfully for user workspace');
  assert(claimResult.userLeads[0].stage === 'meeting', 'Step 3: User CRM lead initialized in "meeting" stage');
  assert(claimResult.userLeads[0].dealValue > 20000, `Step 3: Benchmark deal value assigned ($${claimResult.userLeads[0].dealValue})`);

  // Step 4: Duplicate claim prevention
  const duplicateClaim = globalB2BSearchEngine.claimLeadsForUser(testUserId, [targetLead!.id]);
  assert(duplicateClaim.claimedCount === 0, 'Step 4: Prevents duplicate claiming of same lead by same user');
  assert(duplicateClaim.alreadyClaimedCount === 1, 'Step 4: Returns alreadyClaimedCount = 1');

  // Step 5: Filter exclusion for claimed leads
  const unownedSearch = globalB2BSearchEngine.search({
    nicheSlug: 'automotive.rental.car_rental',
    stateCode: 'FL',
    excludeClaimedByUserId: testUserId,
  });

  assert(
    !unownedSearch.leads.some((l) => l.id === targetLead!.id),
    'Step 5: Successfully excludes claimed lead from prospector when excludeClaimedByUserId is active'
  );

  return { passed, failed };
}
