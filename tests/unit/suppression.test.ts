// tests/unit/suppression.test.ts — Unit Test Suite for Global Email Suppression Registry
import {
  normalizeEmail,
  isEmailSuppressed,
  suppressEmail,
  getSuppressedEmails,
} from '../../lib/email/suppression';
import { createLead, getLeadById } from '../../lib/store';
import { signAccessToken } from '../../lib/auth/jwt';
import { POST as sendOneToOnePost } from '../../app/api/emails/send/route';

export async function runSuppressionUnitTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Global Email Suppression & Opt-Out Registry...');

  // 1. Email Normalization
  assert(
    normalizeEmail('john@acme.com') === 'john@acme.com',
    'Normalizes basic lowercase email'
  );
  assert(
    normalizeEmail('  Sarah.Connor@Cyberdyne.IO  ') === 'sarah.connor@cyberdyne.io',
    'Trims whitespace and lowercases domain/user'
  );
  assert(
    normalizeEmail('"John Doe" <john.doe@company.org>') === 'john.doe@company.org',
    'Extracts raw email address from angle bracket display names'
  );

  // 2. Suppression Registration
  const testEmail = `prospect_optout_${Date.now()}@unsubscribeme.com`;
  assert(
    isEmailSuppressed(testEmail) === false,
    'Unregistered email is not suppressed initially'
  );

  const record = await suppressEmail(testEmail, 'unsubscribe');
  assert(record.email === testEmail.toLowerCase(), 'Records normalized suppressed email');
  assert(record.reason === 'unsubscribe', 'Records suppression reason');
  assert(
    isEmailSuppressed(testEmail) === true,
    'Marks email as suppressed immediately'
  );

  // 3. Case & Format Insensitivity
  assert(
    isEmailSuppressed(`"Mr. Prospect" <${testEmail.toUpperCase()}>`) === true,
    'Suppression query recognizes uppercase and angle bracket formats'
  );

  // 4. Registry List
  const allSuppressed = getSuppressedEmails();
  assert(
    allSuppressed.some((r) => r.email === testEmail.toLowerCase()),
    'Suppression list retains recorded entry'
  );

  // 5. Empty-email suppression guard (must not corrupt leads missing an email)
  const noEmailLead = await createLead({
    businessName: 'No Email Dental',
    email: '',
    isEmailVerified: true,
    stage: 'qualified',
    tags: ['VIP'],
  });
  const emptyRecord = await suppressEmail('', 'bounce');
  const untouchedLead = await getLeadById(noEmailLead.id);
  assert(
    emptyRecord.email === '' &&
      untouchedLead?.isEmailVerified === true &&
      untouchedLead?.stage === 'qualified' &&
      !untouchedLead?.tags.includes('bounced'),
    'suppressEmail("", "bounce") leaves leads without an email untouched'
  );

  // 6. 1-on-1 /api/emails/send auth & suppression guard
  const unauthSendRes = await sendOneToOnePost(
    new Request('http://localhost/api/emails/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toEmail: 'valid@example.com',
        subject: 'Hello',
        body: 'Test body',
      }),
    })
  );
  assert(
    unauthSendRes.status === 401,
    'POST /api/emails/send rejects unauthenticated callers with 401'
  );

  const sendToken = await signAccessToken({
    sub: `supp_tester_${Date.now()}`,
    email: 'sender@example.com',
    name: 'Sender',
    role: 'user',
    plan: 'pro',
  });
  const suppressedSendRes = await sendOneToOnePost(
    new Request('http://localhost/api/emails/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sendToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        toEmail: testEmail,
        subject: 'Hello',
        body: 'Should be blocked',
      }),
    })
  );
  const suppressedSendJson = await suppressedSendRes.json();
  assert(
    suppressedSendRes.status === 400 && suppressedSendJson.suppressed === true,
    'POST /api/emails/send blocks suppressed recipient with 400 suppressed=true'
  );

  return { passed, failed };
}

if (process.argv[1]?.endsWith('suppression.test.ts')) {
  runSuppressionUnitTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
