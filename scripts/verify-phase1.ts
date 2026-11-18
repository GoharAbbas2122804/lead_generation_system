// scripts/verify-phase1.ts — Phase 1 Market Ladder End-to-End Verification Suite

import { parseSpintax, countSpintaxVariations, hasSpintax } from '../lib/email/spintax';
import {
  createInboxAccount,
  getInboxAccounts,
  updateInboxAccount,
  deleteInboxAccount,
  saveSecondBrainDb,
  getSecondBrainDb,
} from '../lib/store';

async function verifyAll() {
  console.log('================================================================');
  console.log('🚀 GHOST LEAD HUNTER: MARKET LADDER PHASE 1 VERIFICATION');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, desc: string) {
    total++;
    if (condition) {
      console.log(`  ✓ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ [FAIL] ${desc}`);
      process.exitCode = 1;
    }
  }

  // ── 1. SPINTAX SUITE ──
  console.log('1. Testing Spintax Engine...');
  const template = '{Hi|Hello|Hey} {{contactPerson}}, {I saw|I noticed} your {site|landing page}.';
  assert(hasSpintax(template) === true, 'Detects Spintax formatting properly');
  const count = countSpintaxVariations(template);
  assert(count === 12, `Calculates variations accurately (expected 12, got ${count})`);

  const results = new Set<string>();
  for (let i = 0; i < 50; i++) {
    const parsed = parseSpintax(template);
    results.add(parsed);
    if (!parsed.includes('{{contactPerson}}')) {
      assert(false, 'Variables corrupted during Spintax parsing');
    }
  }
  assert(results.size >= 6, `Generates distinct email variations (${results.size}/12 generated in 50 tries)`);

  // ── 2. MULTI-INBOX POOLING STORE ──
  console.log('\n2. Testing Multi-Inbox Pooling Store...');
  const testUserId = `test_user_${Date.now()}`;
  const inbox1 = await createInboxAccount({
    userId: testUserId,
    email: 'rep1@agency.com',
    displayName: 'Sales Rep 1',
    dailyQuota: 40,
    appPassword: 'sim_test_password_1',
  });
  assert(inbox1.email === 'rep1@agency.com', 'Created InboxAccount 1 in pool');

  const inbox2 = await createInboxAccount({
    userId: testUserId,
    email: 'rep2@agency.com',
    displayName: 'Sales Rep 2',
    dailyQuota: 50,
    appPassword: 'sim_test_password_2',
  });
  assert(inbox2.email === 'rep2@agency.com', 'Created InboxAccount 2 in pool');

  const inboxes = await getInboxAccounts(testUserId);
  assert(inboxes.length >= 2, `Retrieved ${inboxes.length} inboxes for test user`);

  // Update quota & sent count
  const updated = await updateInboxAccount(inbox1.id, {
    sentToday: 15,
  });
  assert(updated?.sentToday === 15, 'Updated sent count for inbox1');

  // Clean up
  await deleteInboxAccount(inbox1.id);
  await deleteInboxAccount(inbox2.id);
  const remaining = await getInboxAccounts(testUserId);
  assert(remaining.length === 0, 'Cleaned up test inboxes from pool');

  // ── 3. PERSISTENT SECOND BRAIN STORE ──
  console.log('\n3. Testing PostgreSQL Persistent Second Brain Store...');
  const testBrain = {
    personal: {
      name: 'Gohar Abbas',
      role: 'Growth Engineer',
      company: 'Nexus Cybernetics',
      bio: 'B2B Growth Architect',
      about: 'Pioneering AI-driven client acquisition systems.',
      toneOfVoice: 'Sharp, consultative, value-first',
      valueProposition: 'Double inbound pipeline in 60 days.',
      targetAudience: 'High-ticket B2B & local service firms',
      signOff: 'Best regards,\nGohar Abbas',
    },
    socials: {
      portfolio: 'https://goharabbas.dev',
      linkedin: 'https://linkedin.com/in/gohar-abbas-dev',
      bookingLink: 'https://cal.com/gohar-abbas/15min',
    },
    services: [
      {
        id: 'srv-1',
        title: 'Bespoke Next.js Conversion Engine',
        pricing: '$3,500',
        pitchHook: 'Noticed your current site takes 4.2s to load on mobile.',
        isActive: true,
      },
    ],
    resume: {
      summary: '5+ years full-stack engineering & outreach automation',
      coreSkills: ['Next.js 16', 'TypeScript', 'Playwright', 'Prisma'],
      keyAchievements: ['Scaled clients to 50+ monthly inbound appointments'],
    },
  };

  await saveSecondBrainDb(testUserId, testBrain);
  const fetchedBrain = await getSecondBrainDb(testUserId);
  assert(fetchedBrain !== null, 'Saved and retrieved Second Brain profile from store');
  assert(fetchedBrain?.personal?.name === 'Gohar Abbas', 'Verified Second Brain personal identity preservation');
  assert(fetchedBrain?.services?.length === 1, 'Verified services array integrity in Second Brain');

  console.log('\n================================================================');
  console.log(`SUMMARY: ${passed}/${total} TESTS PASSED SUCCESSFULLY!`);
  console.log('================================================================');
}

verifyAll().catch((err) => {
  console.error('Verification failed with error:', err);
  process.exit(1);
});
