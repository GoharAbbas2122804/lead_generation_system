// tests/unit/claim-routing.test.ts — Unit Tests for PLG Claim Funnel Sanitization & Redirects
import {
  sanitizeClaimQuery,
  buildSignupLoginRedirect,
  buildClaimRedirectTarget,
  getSafeRelativePath,
} from '@/lib/auth/claim';

export async function runClaimRoutingTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(cond: boolean, name: string, detail?: string) {
    if (cond) {
      console.log(`    ✓ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${name}${detail ? ` (${detail})` : ''}`);
      failed++;
    }
  }

  console.log('  ▶ Testing PLG Claim Query Sanitization & Safe Redirects...');

  // 1. Basic trimming and empty handling
  assert(sanitizeClaimQuery(undefined) === '', 'sanitizeClaimQuery handles undefined');
  assert(sanitizeClaimQuery(null) === '', 'sanitizeClaimQuery handles null');
  assert(sanitizeClaimQuery('   \t\n  ') === '', 'sanitizeClaimQuery strips whitespace/control-only input');
  assert(
    sanitizeClaimQuery('  dentists miami  ') === 'dentists miami',
    'sanitizeClaimQuery trims outer whitespace'
  );

  // 2. Control-character stripping and 120-char cap
  const withControls = 'saas\x00 founders\x1F Austin\x7F';
  assert(
    sanitizeClaimQuery(withControls) === 'saas founders Austin',
    'sanitizeClaimQuery strips ASCII control characters',
    `got "${sanitizeClaimQuery(withControls)}"`
  );

  const longQuery = 'a'.repeat(160);
  const capped = sanitizeClaimQuery(longQuery);
  assert(capped.length === 120, 'sanitizeClaimQuery caps length at 120 chars', `got length ${capped.length}`);

  // Array query param handling
  assert(
    sanitizeClaimQuery(['b2b dental', 'ignored']) === 'b2b dental',
    'sanitizeClaimQuery takes first entry when array is passed'
  );

  // 3. Signup redirect builder
  assert(
    buildSignupLoginRedirect(undefined) === '/login?mode=signup',
    'buildSignupLoginRedirect returns /login?mode=signup when claim is absent'
  );
  assert(
    buildSignupLoginRedirect('   ') === '/login?mode=signup',
    'buildSignupLoginRedirect drops blank claim'
  );
  assert(
    buildSignupLoginRedirect('med spas Miami') === '/login?mode=signup&claim=med%20spas%20Miami',
    'buildSignupLoginRedirect preserves URL-encoded claim alongside mode=signup'
  );

  // 4. Open-redirect prevention on claim target
  assert(
    buildClaimRedirectTarget(null) === null,
    'buildClaimRedirectTarget returns null for empty claim'
  );
  const evilClaimRedirect = buildClaimRedirectTarget('https://evil.com/phish');
  assert(
    evilClaimRedirect === '/dashboard/database?q=https%3A%2F%2Fevil.com%2Fphish',
    'buildClaimRedirectTarget keeps external URL inside relative /dashboard/database?q=',
    `got "${evilClaimRedirect}"`
  );
  const protoRelClaim = buildClaimRedirectTarget('//evil.com');
  assert(
    protoRelClaim === '/dashboard/database?q=%2F%2Fevil.com',
    'buildClaimRedirectTarget keeps protocol-relative payload inside relative /dashboard/database?q=',
    `got "${protoRelClaim}"`
  );

  // 5. Fallback `from` relative-path guard
  assert(getSafeRelativePath('/dashboard/database') === '/dashboard/database', 'getSafeRelativePath allows relative path');
  assert(getSafeRelativePath('https://evil.com') === null, 'getSafeRelativePath rejects full external URL');
  assert(getSafeRelativePath('//evil.com') === null, 'getSafeRelativePath rejects protocol-relative URL');
  assert(getSafeRelativePath('/\\evil.com') === null, 'getSafeRelativePath rejects backslash protocol-relative URL');
  assert(getSafeRelativePath('javascript:alert(1)') === null, 'getSafeRelativePath rejects javascript: URI');

  return { passed, failed };
}

if (require.main === module) {
  runClaimRoutingTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
