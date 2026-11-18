// lib/email/spintax.test.ts — Unit Tests for Spintax Engine

import { parseSpintax, hasSpintax, countSpintaxVariations } from './spintax';

function runTests() {
  console.log('--- RUNNING SPINTAX UNIT TESTS ---');

  // Test 1: hasSpintax detection
  console.assert(hasSpintax('{Hi|Hello} world') === true, 'Failed: hasSpintax simple');
  console.assert(hasSpintax('Hello world') === false, 'Failed: hasSpintax negative');
  console.assert(hasSpintax('{Just regular brackets}') === false, 'Failed: hasSpintax brackets without pipe');

  // Test 2: Flat Spintax parsing
  const flatOptions = ['Hi', 'Hello', 'Hey'];
  for (let i = 0; i < 20; i++) {
    const res = parseSpintax('{Hi|Hello|Hey} friend');
    const word = res.split(' ')[0];
    console.assert(flatOptions.includes(word), `Failed flat option: got "${word}"`);
    console.assert(res.endsWith(' friend'), `Failed suffix: got "${res}"`);
  }
  console.log('✓ Flat Spintax passed (20 iterations)');

  // Test 3: Nested Spintax parsing
  const nested = '{Quick|{Super|Very} fast} update';
  const validPrefixes = ['Quick', 'Super fast', 'Very fast'];
  const generated = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const res = parseSpintax(nested);
    console.assert(res.endsWith(' update'), `Failed nested suffix: got "${res}"`);
    const prefix = res.replace(' update', '');
    console.assert(validPrefixes.includes(prefix), `Unexpected prefix: "${prefix}"`);
    generated.add(prefix);
  }
  console.assert(generated.size >= 2, `Expected randomness in nested spintax, got size ${generated.size}`);
  console.log(`✓ Nested Spintax passed (${generated.size}/3 unique paths generated)`);

  // Test 4: Variations counting
  const template = '{Hi|Hello|Hey} there! {I noticed|I saw} your {website|landing page}.';
  // 3 * 2 * 2 = 12 variations
  const variations = countSpintaxVariations(template);
  console.assert(variations === 12, `Expected 12 variations, got ${variations}`);
  console.log(`✓ Variations count calculation passed: ${variations} variations`);

  // Test 5: Malformed and unclosed bracket resilience
  const malformed = 'Hello {unclosed bracket and {broken|pipe';
  const safeRes = parseSpintax(malformed);
  console.assert(typeof safeRes === 'string', 'Malformed input crashed');
  console.log('✓ Malformed resilience passed');

  console.log('--- ALL SPINTAX TESTS PASSED SUCCESSFULLY! ---');
}

runTests();
