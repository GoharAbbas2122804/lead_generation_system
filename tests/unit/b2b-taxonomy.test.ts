// tests/unit/b2b-taxonomy.test.ts — Unit Tests for Hierarchical Niche Taxonomy & Idempotent Dedup Hashing

import {
  normalizeNiche,
  generateDedupHash,
  normalizeDomain,
  normalizeState,
  normalizeCountry,
  NICHE_TAXONOMY,
} from '../../lib/b2b/taxonomy';

export async function runB2BTaxonomyTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Niche Taxonomy Normalization Engine...');

  // 1. Healthcare & Dentist Variations
  const dentist1 = normalizeNiche('Dentist');
  assert(dentist1.slug === 'healthcare.dental.dentist', 'Maps "Dentist" to healthcare.dental.dentist');
  assert(dentist1.parentIndustry === 'Healthcare', 'Assigns Healthcare parent industry');

  const dentist2 = normalizeNiche('Pediatric Teeth Clinic & Oral Surgery');
  assert(dentist2.slug === 'healthcare.dental.dentist', 'Maps "Pediatric Teeth Clinic" to healthcare.dental.dentist');

  const cosmeticDentist = normalizeNiche('Cosmetic Dentist in Beverly Hills');
  assert(cosmeticDentist.slug === 'healthcare.dental.dentist', 'Maps "Cosmetic Dentist" to healthcare.dental.dentist');

  // 2. Automotive & Car Rental Variations
  const carRental1 = normalizeNiche('Car Rental Agency');
  assert(carRental1.slug === 'automotive.rental.car_rental', 'Maps "Car Rental Agency" to automotive.rental.car_rental');
  assert(carRental1.parentIndustry === 'Automotive', 'Assigns Automotive parent industry');

  const carRental2 = normalizeNiche('Miami Luxury Rent A Car');
  assert(carRental2.slug === 'automotive.rental.car_rental', 'Maps "Rent A Car" to automotive.rental.car_rental');

  const mechanic = normalizeNiche('Full Service Auto Repair & Brakes');
  assert(mechanic.slug === 'automotive.repair.mechanic', 'Maps "Auto Repair" to automotive.repair.mechanic');

  // 3. Real Estate Variations
  const realtor1 = normalizeNiche('Real Estate Brokerage');
  assert(realtor1.slug === 'real_estate.agency.brokerage', 'Maps "Real Estate Brokerage" to real_estate.agency.brokerage');
  assert(realtor1.parentIndustry === 'Real Estate', 'Assigns Real Estate parent industry');

  const realtor2 = normalizeNiche('Premier Luxury Realtor Group');
  assert(realtor2.slug === 'real_estate.agency.brokerage', 'Maps "Realtor" to real_estate.agency.brokerage');

  const commercialRe = normalizeNiche('Manhattan Commercial Real Estate & Warehouses');
  assert(commercialRe.slug === 'real_estate.commercial.brokerage', 'Maps "Commercial Real Estate" to commercial.brokerage');

  // 4. Legal & Professional
  const lawFirm = normalizeNiche('Personal Injury Attorney at Law');
  assert(lawFirm.slug === 'legal.law_firm.attorney', 'Maps "Attorney" to legal.law_firm.attorney');

  // 5. Fallback Handling
  const unknownNiche = normalizeNiche('Custom Antique Clock Restorer');
  assert(unknownNiche.parentIndustry === 'General Business', 'Provides fallback parent industry for rare niche');
  assert(unknownNiche.slug.startsWith('general.'), 'Creates sanitized slug with general prefix');

  console.log('  ▶ Testing Idempotent Entity Deduplication Hashing...');

  // 6. Domain Normalization
  assert(normalizeDomain('https://www.drsmithdental.com/services?ref=google') === 'drsmithdental.com', 'Strips protocol, www, path and query');
  assert(normalizeDomain('http://miamirentals.com/') === 'miamirentals.com', 'Strips http and trailing slash');

  // 7. Dedup Hash Invariance
  const hash1 = generateDedupHash('Dr. Smith Dental', 'https://www.smithdental.com', '+1 (212) 555-0199', 'US');
  const hash2 = generateDedupHash('Dr Smith Dental Spa', 'http://smithdental.com/contact', '212-555-0199', 'us');
  assert(hash1 === hash2, 'Generates identical dedupHash regardless of URL formatting or phone punctuation');

  const hashOther = generateDedupHash('Chicago Smiles Dental', 'https://chicagosmiles.com', '+1 312-555-4422', 'US');
  assert(hash1 !== hashOther, 'Distinct companies produce distinct 64-char hex hashes');
  assert(hash1.length === 64, 'Produces standard SHA-256 64-character hex hash');

  // 8. Geo Normalization
  assert(normalizeCountry('United States') === 'US', 'Normalizes "United States" to US');
  assert(normalizeCountry('United Kingdom') === 'GB', 'Normalizes "United Kingdom" to GB');
  assert(normalizeState('California') === 'CA', 'Normalizes "California" to CA');
  assert(normalizeState('New York') === 'NY', 'Normalizes "New York" to NY');
  assert(normalizeState('TX') === 'TX', 'Preserves 2-letter uppercase state codes');

  return { passed, failed };
}
