// tests/unit/suppression.test.ts — Unit Test Suite for Global Email Suppression Registry
import {
  normalizeEmail,
  isEmailSuppressed,
  suppressEmail,
  getSuppressedEmails,
} from '../../lib/email/suppression';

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

  return { passed, failed };
}

if (process.argv[1]?.endsWith('suppression.test.ts')) {
  runSuppressionUnitTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
