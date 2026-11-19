// tests/unit/spintax.test.ts — Unit Test Suite for Spintax Deliverability Engine
import { parseSpintax, hasSpintax, countSpintaxVariations } from '../../lib/email/spintax';

export async function runSpintaxUnitTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Spintax Engine...');

  // 1. Detection
  assert(hasSpintax('{A|B}') === true, 'Detects basic Spintax');
  assert(hasSpintax('{Hello|Hi|Hey} there!') === true, 'Detects multi-option Spintax');
  assert(hasSpintax('Hello world') === false, 'Rejects plain text');
  assert(hasSpintax('{{businessName}}') === false, 'Ignores interpolation tags without pipes');
  assert(hasSpintax('{single block}') === false, 'Ignores single curly blocks without pipes');

  // 2. Flat Spintax Parsing
  const flat = '{Good morning|Good afternoon|Hello} {{contactPerson}}, hope all is well.';
  const possibleGreetings = ['Good morning', 'Good afternoon', 'Hello'];
  for (let i = 0; i < 25; i++) {
    const parsed = parseSpintax(flat);
    assert(
      possibleGreetings.some((g) => parsed.startsWith(g)),
      `Flat parsing selects valid option (trial ${i + 1})`
    );
    assert(
      parsed.includes('{{contactPerson}}'),
      'Preserves variable interpolation syntax {{contactPerson}}'
    );
  }

  // 3. Nested Spintax Parsing
  const nested = '{Quick|{Very|Super} brief} note';
  const validPrefixes = ['Quick', 'Very brief', 'Super brief'];
  const generatedVariants = new Set<string>();
  for (let i = 0; i < 50; i++) {
    const res = parseSpintax(nested);
    const prefix = res.replace(' note', '');
    assert(validPrefixes.includes(prefix), `Nested output "${prefix}" is within allowed set`);
    generatedVariants.add(prefix);
  }
  assert(
    generatedVariants.size >= 2,
    `Nested random choices produce variety (generated ${generatedVariants.size}/3)`
  );

  // 4. Variation Counting
  assert(
    countSpintaxVariations('{A|B}') === 2,
    'Calculates 2 variations for binary Spintax'
  );
  assert(
    countSpintaxVariations('{Hi|Hello|Hey} {there|friend} {today|now}') === 12,
    'Calculates 3 * 2 * 2 = 12 variations accurately'
  );
  assert(
    countSpintaxVariations('Static plain message without spintax') === 1,
    'Returns 1 variation for plain text'
  );

  // 5. Resilience to Malformed and Escaped Inputs
  assert(parseSpintax('') === '', 'Handles empty input cleanly');
  assert(typeof parseSpintax('{unclosed|broken') === 'string', 'Handles unclosed brackets without throwing');
  assert(typeof parseSpintax(null as unknown as string) === 'string', 'Handles null safely');

  return { passed, failed };
}

if (process.argv[1]?.endsWith('spintax.test.ts')) {
  runSpintaxUnitTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
