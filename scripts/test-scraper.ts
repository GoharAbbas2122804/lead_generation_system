// scripts/test-scraper.ts — Scraper Verification Test Script

import { GoogleMapsScraper, parseAddressLocation } from '../lib/scraper/google-maps-scraper';
import { isSafeUrl, discoverEmailsFromWebsite } from '../lib/scraper/email-discovery';

async function testSSRFValidation() {
  console.log('\n--- Test 1: SSRF Validation ---');
  const testCases = [
    { url: 'https://google.com', expected: true },
    { url: 'http://example.com/about', expected: true },
    { url: 'http://localhost', expected: false },
    { url: 'https://127.0.0.1/admin', expected: false },
    { url: 'http://169.254.169.254/latest/meta-data/', expected: false },
    { url: 'http://192.168.1.1', expected: false },
    { url: 'ftp://google.com', expected: false },
  ];

  let success = true;
  for (const tc of testCases) {
    const res = isSafeUrl(tc.url);
    console.log(`URL: ${tc.url.padEnd(50)} -> Safe: ${res} (Expected: ${tc.expected})`);
    if (res !== tc.expected) {
      success = false;
      console.error(`❌ SSRF validation mismatch for ${tc.url}`);
    }
  }
  if (success) {
    console.log('✅ SSRF validation passed all cases!');
  }
}

async function testZoomLevelCalculator() {
  console.log('\n--- Test 2: Radius-to-Zoom Mapping ---');
  // Use public/private method test
  const scraper = new GoogleMapsScraper({ location: 'Dallas, TX', businessType: 'Dentist' });
  const calculateZoom = (scraper as unknown as { calculateZoomLevel: (radius?: string) => number }).calculateZoomLevel.bind(scraper);

  const testCases = [
    { radius: '1 mile', expectedMin: 14, expectedMax: 16 },
    { radius: '5 miles', expectedMin: 12, expectedMax: 14 },
    { radius: '10 miles', expectedMin: 11, expectedMax: 13 },
    { radius: '20 miles', expectedMin: 10, expectedMax: 12 },
    { radius: '5km', expectedMin: 12, expectedMax: 14 },
    { radius: '10km', expectedMin: 11, expectedMax: 13 },
  ];

  let success = true;
  for (const tc of testCases) {
    const zoom = calculateZoom(tc.radius);
    console.log(`Radius: ${tc.radius.padEnd(15)} -> Calculated Zoom: ${zoom} (Range: ${tc.expectedMin}-${tc.expectedMax})`);
    if (zoom < tc.expectedMin || zoom > tc.expectedMax) {
      success = false;
      console.error(`❌ Zoom calculation out of expected range for ${tc.radius}`);
    }
  }
  if (success) {
    console.log('✅ Radius-to-zoom calculation validation passed!');
  }
}

async function testAddressParsing() {
  console.log('\n--- Test 3: Address Parsing ---');
  const testCases = [
    {
      address: '14550 State Hwy 121 #100, Frisco, TX 75035, United States',
      expected: { city: 'Frisco', state: 'TX' },
    },
    {
      address: '4900 Long Prairie Rd #300, Flower Mound, TX 75028, United States',
      expected: { city: 'Flower Mound', state: 'TX' },
    },
    {
      address: '450 Lexington Ave, New York, NY 10017',
      expected: { city: 'New York', state: 'NY' },
    },
  ];

  for (const testCase of testCases) {
    const actual = parseAddressLocation(testCase.address);
    if (actual.city !== testCase.expected.city || actual.state !== testCase.expected.state) {
      throw new Error(`Address parsing mismatch: ${testCase.address} -> ${JSON.stringify(actual)}`);
    }
    console.log(`${testCase.address} -> ${actual.city}, ${actual.state}`);
  }
  console.log('✅ Address parsing passed all cases!');
}

async function testParallelEmailDiscovery() {
  console.log('\n--- Test 4: Parallel Email Discovery ---');
  console.log('Starting parallel email discovery for example.com...');
  const start = Date.now();
  const res = await discoverEmailsFromWebsite('example.com');
  const duration = Date.now() - start;
  console.log(`Finished in ${duration}ms`);
  console.log(`Discovered Emails: ${JSON.stringify(res.emails)}`);
  console.log(`Discovered Socials: ${JSON.stringify(res.socials)}`);
  // Example domains should not produce fabricated contact addresses.
  if (!res.emails.includes('info@example.com') && !res.emails.includes('contact@example.com')) {
    console.log('✅ Email discovery did not fabricate fallback addresses.');
  } else {
    console.error('❌ Email discovery returned a fabricated fallback address.');
  }
}

async function runScraperExecutionTest() {
  console.log('\n--- Test 5: Live Playwright Scraper Execution ---');
  // Configure scraper for quick testing
  const scraper = new GoogleMapsScraper({
    location: 'Frisco, TX',
    businessType: 'dentist',
    radius: '5 miles',
    maxResults: 2, // Limit results for quick test
  });

  console.log('Running scraper with location "Frisco, TX" and niche "dentist" (radius: 5 miles, maxResults: 2)...');
  
  try {
    const start = Date.now();
    const results = await scraper.run((count, progressMsg) => {
      console.log(`[Scraper Progress] Count: ${count} | Info: ${progressMsg}`);
    });
    const duration = Date.now() - start;

    console.log(`\nScrape finished in ${(duration / 1000).toFixed(2)}s. Total Listings Scraped: ${results.length}`);
    console.log('Results Preview:');
    
    for (const [idx, item] of results.entries()) {
      console.log(`\nListing #${idx + 1}:`);
      console.log(`- Name:           ${item.name}`);
      console.log(`- Rating:         ${item.rating} (${item.reviews} reviews)`);
      console.log(`- Address:        ${item.address}`);
      console.log(`- City:           ${item.city}`);
      console.log(`- State:          ${item.state}`);
      console.log(`- Phone:          ${item.phone || 'None'}`);
      console.log(`- Website:        ${item.website || 'None'}`);
      console.log(`- Emails:         ${JSON.stringify(item.emails)}`);
      console.log(`- OperatingHours: ${item.operatingHours || 'None'}`);
    }

    if (results.length > 0) {
      console.log('\n✅ Scraper execution completed successfully!');
    } else {
      console.error('\n❌ Scraper returned 0 results (possibly mock fallback failed or DOM issues).');
    }
  } catch (err) {
    console.error('\n❌ Scraper execution failed with error:', err);
  }
}

async function runAll() {
  try {
    await testSSRFValidation();
    await testZoomLevelCalculator();
    await testAddressParsing();
    await testParallelEmailDiscovery();
    
    // Live scraper test runs Playwright, so we make sure headless option is correctly honored
    process.env.PLAYWRIGHT_HEADLESS = 'true';
    await runScraperExecutionTest();
  } catch (err) {
    console.error('Test run failed:', err);
  }
}

runAll();
