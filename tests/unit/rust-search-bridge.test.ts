// tests/unit/rust-search-bridge.test.ts — Tests Geospatial Radius & Rust RoaringBitmap Engine
import { globalB2BSearchEngine } from '@/lib/b2b/search-engine';
import { searchViaRustEngine, ingestToRustEngine } from '@/lib/b2b/rust-search-client';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

export async function runRustSearchBridgeTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`    ✓ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${desc}`);
      failed++;
    }
  }

  console.log('  ▶ Testing Geospatial Haversine Radius Filtering...');

  const geoIngest = globalB2BSearchEngine.upsertBatch([
    {
      businessName: 'Beverly Hills Implant Center',
      website: 'https://bhimplants.com',
      category: 'Dentist',
      city: 'Beverly Hills',
      state: 'CA',
      country: 'US',
      latitude: 34.0736,
      longitude: -118.4004,
      techStack: ['meta_pixel'],
    },
    {
      businessName: 'San Diego Surf Dental',
      website: 'https://sdsurfdental.com',
      category: 'Dentist',
      city: 'San Diego',
      state: 'CA',
      country: 'US',
      latitude: 32.7157,
      longitude: -117.1611,
      techStack: ['meta_pixel'],
    },
  ]);

  assert(geoIngest.inserted === 2 || geoIngest.total >= 2, 'Ingests leads with lat/lng coordinates');

  // Query 25 miles around Downtown LA (34.0522, -118.2437) -> Beverly Hills (~9mi) included, San Diego (~112mi) excluded
  const radiusSearch = globalB2BSearchEngine.search({
    lat: 34.0522,
    lng: -118.2437,
    radiusMiles: 25,
    nicheSlug: 'healthcare.dental.dentist',
  });

  assert(
    radiusSearch.leads.some((l) => l.businessName === 'Beverly Hills Implant Center'),
    'Includes lead within 25-mile radius of Los Angeles'
  );
  assert(
    !radiusSearch.leads.some((l) => l.businessName === 'San Diego Surf Dental'),
    'Excludes lead outside 25-mile radius (San Diego is ~112 miles away)'
  );

  console.log('  ▶ Testing Rust ghost-search RoaringBitmap Daemon...');
  const rustBinPath = path.resolve(process.cwd(), 'rust/ghost-search/target/release/ghost-search');
  if (!fs.existsSync(rustBinPath)) {
    console.log(`    ⏭️ [SKIP] Optional ghost-search binary not found at ${rustBinPath}`);
    return { passed, failed };
  }
  assert(true, `Compiled Rust search binary exists at ${rustBinPath}`);

  // Spawn temporary ghost-search daemon on isolated test port 5055
  const testPort = '5055';
  const snapshotTmp = path.resolve(process.cwd(), 'data/test-ghost-search-snapshot.json');
  if (fs.existsSync(snapshotTmp)) fs.unlinkSync(snapshotTmp);

  const daemon = spawn(rustBinPath, [], {
    env: {
      ...process.env,
      GHOST_SEARCH_PORT: testPort,
      GHOST_SEARCH_SNAPSHOT: snapshotTmp,
    },
    stdio: 'ignore',
  });

  // Poll /health for up to 5s until daemon is ready
  const healthUrl = `http://127.0.0.1:${testPort}/health`;
  const deadline = Date.now() + 5000;
  let daemonReady = false;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(healthUrl);
      if (res.ok) {
        daemonReady = true;
        break;
      }
    } catch {
      // Daemon not listening yet
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  assert(daemonReady, `Rust ghost-search daemon became healthy on port ${testPort} within 5s`);

  try {
    process.env.GHOST_SEARCH_URL = `http://127.0.0.1:${testPort}`;

    // Push records into Rust RoaringBitmap engine
    const sampleRecords = globalB2BSearchEngine.search({ limit: 20 }).leads;
    const synced = await ingestToRustEngine(sampleRecords);
    assert(synced === true, 'Ingested B2B lead batch into Rust RoaringBitmap engine via HTTP');

    // Execute faceted + geospatial query against Rust
    const rustRes = await searchViaRustEngine({
      lat: 34.0522,
      lng: -118.2437,
      radiusMiles: 25,
      nicheSlug: 'healthcare.dental.dentist',
    });

    assert(rustRes !== null, 'Received valid response from Rust ghost-search daemon');
    assert(
      rustRes?.engine === 'ghost-search-rust-roaring',
      `Confirmed execution engine: ${rustRes?.engine}`
    );
    assert(
      Boolean(rustRes?.leads.some((l) => l.businessName === 'Beverly Hills Implant Center')),
      'Rust RoaringBitmap + Haversine returned Beverly Hills Implant Center'
    );
    assert(
      !rustRes?.leads.some((l) => l.businessName === 'San Diego Surf Dental'),
      'Rust RoaringBitmap + Haversine excluded San Diego Surf Dental'
    );
    assert(
      (rustRes?.executionTimeMs ?? 999) < 10,
      `Rust query latency was sub-10ms (${rustRes?.executionTimeMs}ms)`
    );
  } finally {
    daemon.kill('SIGTERM');
    if (fs.existsSync(snapshotTmp)) fs.unlinkSync(snapshotTmp);
    delete process.env.GHOST_SEARCH_URL;
  }

  return { passed, failed };
}
