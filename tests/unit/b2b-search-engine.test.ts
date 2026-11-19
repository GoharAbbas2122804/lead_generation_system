// tests/unit/b2b-search-engine.test.ts — Unit Tests for Multi-Faceted Inverted Search & Ingestion

import { globalB2BSearchEngine } from '../../lib/b2b/search-engine';

export async function runB2BSearchEngineTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Multi-Faceted Inverted Index Search...');

  // 1. Total Initial Seed Population
  const initialTotal = globalB2BSearchEngine.getTotalCount();
  assert(initialTotal >= 10, `Initial seed database populated with ${initialTotal} global entities`);

  // 2. Query by Niche Slug (Dentists)
  const dentistSearch = globalB2BSearchEngine.search({ nicheSlug: 'healthcare.dental.dentist' });
  assert(dentistSearch.total >= 3, `Finds ${dentistSearch.total} dentists via inverted index`);
  assert(dentistSearch.leads.every((l) => l.nicheSlug === 'healthcare.dental.dentist'), 'All returned leads belong to requested dental niche');

  // 3. Query by Parent Industry (Automotive)
  const autoSearch = globalB2BSearchEngine.search({ parentIndustry: 'Automotive' });
  assert(autoSearch.total >= 3, `Finds ${autoSearch.total} automotive leads`);
  assert(autoSearch.leads.every((l) => l.parentIndustry === 'Automotive'), 'All returned leads belong to Automotive industry');

  // 4. Query by Geo Region (US:CA)
  const caSearch = globalB2BSearchEngine.search({ countryCode: 'US', stateCode: 'CA' });
  assert(caSearch.total >= 2, `Finds ${caSearch.total} leads in California (US:CA)`);
  assert(caSearch.leads.every((l) => l.countryCode === 'US' && l.stateCode === 'CA'), 'All results are strictly located in California');

  // 5. Query by Tech Stack Signal (Meta Pixel)
  const pixelSearch = globalB2BSearchEngine.search({ techStack: ['meta_pixel'] });
  assert(pixelSearch.total >= 4, `Finds ${pixelSearch.total} leads with Meta Pixel active`);
  assert(pixelSearch.leads.every((l) => l.techStack.includes('meta_pixel')), 'All results contain Meta Pixel in techStack');

  // 6. Query by Minimum ICP Lead Score
  const highFitSearch = globalB2BSearchEngine.search({ minScore: 80 });
  assert(highFitSearch.total > 0, `Finds ${highFitSearch.total} Tier 1 leads with score >= 80`);
  assert(highFitSearch.leads.every((l) => l.leadScore >= 80), 'All results satisfy minimum score threshold');

  // 7. Verified Email Filtering
  const verifiedSearch = globalB2BSearchEngine.search({ isEmailVerified: true });
  assert(verifiedSearch.total > 0, `Finds ${verifiedSearch.total} verified email leads`);
  assert(verifiedSearch.leads.every((l) => l.isEmailVerified), 'All results have verified email addresses');

  // 8. Inverted Index Performance Benchmark (< 15ms)
  assert(dentistSearch.executionTimeMs < 15, `Search executed in ${dentistSearch.executionTimeMs}ms (below 15ms SLA)`);

  // 9. Facet Distribution Verification
  const facets = globalB2BSearchEngine.calculateFacets();
  assert(facets.totalLeads === initialTotal, 'Facet total matches database count');
  assert(facets.industries.length >= 4, 'Includes at least 4 distinct industry buckets');
  assert(facets.techStack.length >= 4, 'Includes at least 4 distinct tech stack signals');

  console.log('  ▶ Testing High-Throughput Deduplication & Upsert Pipeline...');

  // 10. Upserting duplicate entity merges data without increasing row count
  const preUpsertCount = globalB2BSearchEngine.getTotalCount();
  const upsertResult = globalB2BSearchEngine.upsertBatch([
    {
      businessName: 'Manhattan Elite Dental Spa', // Existing seed
      website: 'https://manhattanelitedental.com',
      phone: '+1 212-555-0144',
      email: 'dr.smith@manhattanelitedental.com', // Newly discovered secondary email
      category: 'Dentist',
      city: 'New York',
      state: 'NY',
      country: 'US',
      techStack: ['hubspot', 'meta_pixel'], // Newly discovered tech signal
    },
  ]);

  assert(upsertResult.inserted === 0, 'Zero duplicate rows inserted');
  assert(upsertResult.updated === 1, 'Existing entity updated in-place');
  assert(globalB2BSearchEngine.getTotalCount() === preUpsertCount, 'Total table count remains constant');

  const updatedEntity = globalB2BSearchEngine.search({ query: 'Manhattan Elite Dental' }).leads[0];
  assert(updatedEntity.emails.includes('dr.smith@manhattanelitedental.com'), 'Appended newly discovered email to entity email array');
  assert(updatedEntity.techStack.includes('hubspot'), 'Merged new HubSpot tech signal into techStack array');

  return { passed, failed };
}
