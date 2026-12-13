// tests/unit/lead-verification.test.ts — Dummy email stripping & verification helper tests
import assert from 'node:assert';
import { isDummyOrPlaceholderEmail, verifyAndCleanLeadEmails } from '../../lib/leads/verify-lead';

export async function runLeadVerificationTests() {
  let passed = 0;
  let failed = 0;

  const check = (cond: boolean, label: string) => {
    if (cond) {
      passed++;
      console.log(`    ✓ [PASS] ${label}`);
    } else {
      failed++;
      console.error(`    ✗ [FAIL] ${label}`);
    }
  };

  console.log('  ▶ Testing Dummy/Placeholder Email Detection...');
  check(isDummyOrPlaceholderEmail('info@example.com') === true, 'Flags example.com as dummy');
  check(isDummyOrPlaceholderEmail('noreply@clinic.com') === true, 'Flags noreply@ as dummy/placeholder');
  check(isDummyOrPlaceholderEmail('test@realclinic.com') === true, 'Flags test@ as dummy/placeholder');
  check(isDummyOrPlaceholderEmail('not-an-email') === true, 'Flags invalid syntax as dummy/invalid');
  check(isDummyOrPlaceholderEmail('') === true, 'Flags empty string as dummy/invalid');
  check(isDummyOrPlaceholderEmail('dr.smith@realclinic.com') === false, 'Allows normal business email');

  console.log('  ▶ Testing verifyAndCleanLeadEmails (offline, skipSmtpSocket=true)...');
  const res = await verifyAndCleanLeadEmails([
    'INFO@example.com',
    'noreply@google.com',
    'bad-syntax',
    'alex@mailinator.com',
    'sales@realdomain.invalid',
  ], { skipSmtpSocket: true });

  assert.strictEqual(res.validEmails.length, 0);
  assert.strictEqual(res.primaryEmail, '');
  assert.strictEqual(res.isEmailVerified, false);
  check(res.removedEmails.length === 5, 'Removes all dummy, noreply, invalid, disposable, and .invalid emails');
  check(res.removedEmails.some((r) => r.email === 'alex@mailinator.com' && r.reason === 'disposable'), 'Marks mailinator.com as disposable via smtp-verifier');

  return { passed, failed };
}
