// tests/unit/scoring.test.ts — Unit Test Suite for Dynamic Multi-Signal Lead Scoring Matrix
import { calculateLeadScore } from '../../lib/scoring';

export async function runScoringUnitTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(cond: boolean, name: string, detail?: string) {
    if (cond) {
      console.log(`    ✓ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${name} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  console.log('  ▶ Testing Dynamic Multi-Signal ICP Lead Scoring Engine...');

  // 1. Elite Enterprise Lead (All Signals Active)
  const eliteLead = {
    businessName: 'Apex Cybernetics',
    email: 'founders@apex.io',
    emails: ['founders@apex.io', 'press@apex.io'],
    phone: '+1 415-555-0199',
    website: 'https://apex.io',
    isEmailVerified: true,
    rating: 4.9,
    reviewCount: 75,
    contactPerson: 'David Chen',
    linkedin: 'https://linkedin.com/company/apex-cybernetics',
    customFields: {
      techStack: {
        cms: 'Shopify',
        analytics: ['Meta Pixel', 'Google Analytics 4'],
      },
    },
  };
  const eliteScore = calculateLeadScore(eliteLead);
  assert(eliteScore.score === 100, `Caps elite lead at 100/100 (scored ${eliteScore.score})`);
  assert(eliteScore.tier === 'hot', 'Assigns Tier 1 hot tier to elite lead');
  assert(eliteScore.factors.length === 4, 'Includes all 4 evaluation pillars');

  // 2. Qualified Growth Lead (Mid Tier)
  const qualifiedLead = {
    businessName: 'Metro Logistics',
    email: 'ops@metrologistics.com',
    isEmailVerified: true,
    phone: '+1 312-555-4422',
    website: 'https://metrologistics.com',
    rating: 4.2,
    reviewCount: 15,
  };
  const qualifiedScore = calculateLeadScore(qualifiedLead);
  assert(
    qualifiedScore.score >= 55 && qualifiedScore.score < 75,
    `Scores mid-market growth lead in Tier 2 range (scored ${qualifiedScore.score}/100)`
  );
  assert(qualifiedScore.tier === 'warm', 'Assigns Tier 2 warm classification');

  // 3. Raw / Incomplete Lead (Cold Tier)
  const coldLead = {
    businessName: 'Incomplete Entry',
    email: 'unverified@nomail.xyz',
    isEmailVerified: false,
    rating: 0,
    reviewCount: 0,
  };
  const coldScore = calculateLeadScore(coldLead);
  assert(
    coldScore.score < 35,
    `Incomplete lead stays below threshold (scored ${coldScore.score}/100)`
  );
  assert(coldScore.tier === 'cold', 'Assigns Tier 4 cold classification');

  // 4. Clamping and Resilience
  const emptyScore = calculateLeadScore({});
  assert(emptyScore.score >= 0 && emptyScore.score <= 100, 'Score is strictly bounded between 0 and 100');
  assert(typeof emptyScore.badgeColor === 'string', 'Provides CSS badge color tokens');

  return { passed, failed };
}

if (process.argv[1]?.endsWith('scoring.test.ts')) {
  runScoringUnitTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
