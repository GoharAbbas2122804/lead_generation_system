// tests/unit/preview-masking.test.ts — Unit Tests for Public Preview Masking & Search Auth Guard
import { NextRequest } from 'next/server';
import {
  maskEmailForPreview,
  maskPhoneForPreview,
  projectLeadForPreview,
  resolveSearchRequestAccess,
} from '@/lib/b2b/preview-mask';
import { signAccessToken } from '@/lib/auth/jwt';
import { GlobalLeadRecord } from '@/lib/b2b/types';
import { GET as searchGetHandler } from '@/app/api/b2b-database/search/route';

export async function runPreviewMaskingTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Preview Email & Phone Masking...');

  // 1. Email masking
  const maskedSarah = maskEmailForPreview('dr.sarah@miamismiles.com');
  assert(
    maskedSarah === 'd***@miamismiles.com',
    'maskEmailForPreview masks dr.sarah@miamismiles.com to d***@miamismiles.com',
    `got "${maskedSarah}"`
  );
  assert(
    maskedSarah.endsWith('@miamismiles.com'),
    'maskEmailForPreview preserves email domain'
  );

  const maskedShort = maskEmailForPreview('a@example.org');
  assert(
    maskedShort === 'a***@example.org',
    'maskEmailForPreview handles single-char local part',
    `got "${maskedShort}"`
  );

  assert(
    maskEmailForPreview('') === '',
    'maskEmailForPreview handles empty string safely'
  );

  // 2. Phone masking
  const maskedPhone = maskPhoneForPreview('+1 (305) 555-8492');
  assert(
    maskedPhone === '+1 (305) 555-****',
    'maskPhoneForPreview masks trailing digits of +1 (305) 555-8492',
    `got "${maskedPhone}"`
  );

  const maskedShortPhone = maskPhoneForPreview('123');
  assert(
    maskedShortPhone === '***',
    'maskPhoneForPreview masks short digit-only phone safely',
    `got "${maskedShortPhone}"`
  );

  assert(
    maskPhoneForPreview('') === '',
    'maskPhoneForPreview handles empty phone safely'
  );

  // 3. Lead projection for preview
  const sampleLead: GlobalLeadRecord = {
    id: 'lead_1',
    dedupHash: 'hash_1',
    businessName: 'Miami Smiles Dental',
    domain: 'miamismiles.com',
    website: 'https://miamismiles.com',
    phone: '+1 (305) 555-8492',
    email: 'dr.sarah@miamismiles.com',
    emails: ['dr.sarah@miamismiles.com', 'frontdesk@miamismiles.com'],
    isEmailVerified: true,
    nicheSlug: 'healthcare.dental.dentist',
    parentIndustry: 'Healthcare',
    subCategory: 'Dental Care',
    categoryDisplayName: 'Dentist',
    countryCode: 'US',
    stateCode: 'FL',
    city: 'Miami',
    leadScore: 92,
    techStack: ['wordpress', 'ga4'],
    source: 'google_maps',
    claimedByUserIds: [],
    createdAt: '2026-11-27T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  };

  const projected = projectLeadForPreview(sampleLead);
  assert(
    projected.email === 'd***@miamismiles.com',
    'projectLeadForPreview masks primary email',
    `got "${projected.email}"`
  );
  assert(
    projected.emails.length === 2 &&
      projected.emails[0] === 'd***@miamismiles.com' &&
      projected.emails[1] === 'f***@miamismiles.com',
    'projectLeadForPreview masks all entries in emails array',
    `got ${JSON.stringify(projected.emails)}`
  );
  assert(
    projected.phone === '+1 (305) 555-****',
    'projectLeadForPreview masks phone',
    `got "${projected.phone}"`
  );
  assert(
    projected.businessName === 'Miami Smiles Dental' &&
      projected.domain === 'miamismiles.com' &&
      projected.leadScore === 92,
    'projectLeadForPreview preserves non-PII business metadata'
  );
  assert(
    sampleLead.email === 'dr.sarah@miamismiles.com' &&
      sampleLead.phone === '+1 (305) 555-8492',
    'projectLeadForPreview does not mutate input lead'
  );

  console.log('  ▶ Testing resolveSearchRequestAccess Auth & Preview Gate...');

  // 4. Unauthenticated without preview=true -> denied
  const unauthReqNoPreview = new NextRequest('http://localhost/api/b2b-database/search');
  const deniedAccess = await resolveSearchRequestAccess(unauthReqNoPreview, null, 25);
  assert(
    deniedAccess.allowed === false,
    'resolveSearchRequestAccess denies unauthenticated caller when preview is omitted'
  );

  const deniedFalsePreview = await resolveSearchRequestAccess(unauthReqNoPreview, 'false', 25);
  assert(
    deniedFalsePreview.allowed === false,
    'resolveSearchRequestAccess denies unauthenticated caller when preview=false'
  );

  // 5. Unauthenticated with preview=true -> allowed in preview mode with clamped limit <= 5
  const unauthPreviewReq = new NextRequest('http://localhost/api/b2b-database/search?preview=true&limit=50');
  const previewAccess50 = await resolveSearchRequestAccess(unauthPreviewReq, 'true', 50);
  assert(
    previewAccess50.allowed === true &&
      previewAccess50.isPreview === true &&
      previewAccess50.clampedLimit === 5,
    'resolveSearchRequestAccess allows unauthenticated preview=true and clamps limit 50 -> 5',
    `got ${JSON.stringify(previewAccess50)}`
  );

  const previewAccess3 = await resolveSearchRequestAccess(unauthPreviewReq, 'true', 3);
  assert(
    previewAccess3.allowed === true &&
      previewAccess3.isPreview === true &&
      previewAccess3.clampedLimit === 3,
    'resolveSearchRequestAccess preserves smaller limit 3 in preview mode',
    `got ${JSON.stringify(previewAccess3)}`
  );

  // 6. Authenticated caller even with preview omitted -> allowed, isPreview: false, limit preserved
  const token = await signAccessToken({
    sub: 'usr_test_1',
    email: 'founder@acme.io',
    name: 'Test Founder',
    role: 'user',
    plan: 'pro',
  });
  const authReq = new NextRequest('http://localhost/api/b2b-database/search', {
    headers: { authorization: `Bearer ${token}` },
  });
  const authAccess = await resolveSearchRequestAccess(authReq, null, 25);
  assert(
    authAccess.allowed === true &&
      authAccess.isPreview === false &&
      authAccess.clampedLimit === 25,
    'resolveSearchRequestAccess allows authenticated caller with isPreview=false and limit=25',
    `got ${JSON.stringify(authAccess)}`
  );

  console.log('  ▶ Testing GET /api/b2b-database/search Route Guard...');

  // 7. Route returns 401 when unauthenticated and preview !== 'true'
  const route401 = await searchGetHandler(new NextRequest('http://localhost/api/b2b-database/search'));
  assert(
    route401.status === 401,
    'GET /api/b2b-database/search returns 401 for unauthenticated non-preview request',
    `got status ${route401.status}`
  );

  // 8. Route returns 200 with <= 5 masked leads when unauthenticated and preview=true&limit=50
  const routePreview = await searchGetHandler(
    new NextRequest('http://localhost/api/b2b-database/search?preview=true&limit=50')
  );
  const previewJson = await routePreview.json();
  const hasLeads = Array.isArray(previewJson.leads) && previewJson.leads.length > 0;
  const leadsWithinClamp = Array.isArray(previewJson.leads) && previewJson.leads.length <= 5;
  const allEmailsMasked =
    hasLeads &&
    previewJson.leads.every(
      (l: GlobalLeadRecord) =>
        (!l.email || l.email.includes('***@')) &&
        (l.emails || []).every((e: string) => e.includes('***@'))
    );
  const allPhonesMasked =
    hasLeads &&
    previewJson.leads.every(
      (l: GlobalLeadRecord) => !l.phone || l.phone.includes('*')
    );

  assert(
    routePreview.status === 200 && previewJson.success === true && previewJson.isPreview === true,
    'GET /api/b2b-database/search?preview=true&limit=50 returns 200 with isPreview=true',
    `got status=${routePreview.status}, isPreview=${String(previewJson.isPreview)}`
  );
  assert(
    leadsWithinClamp,
    'Public preview route clamps returned leads to <= 5',
    `got ${previewJson.leads?.length}`
  );
  assert(
    allEmailsMasked && allPhonesMasked,
    'Public preview route masks emails and phones server-side'
  );

  // 8b. Preview search clamps page parameter to 1
  const routePreviewPage3 = await searchGetHandler(
    new NextRequest('http://localhost/api/b2b-database/search?preview=true&page=3&limit=5')
  );
  const previewPage3Json = await routePreviewPage3.json();
  assert(
    routePreviewPage3.status === 200 &&
      previewPage3Json.isPreview === true &&
      previewPage3Json.page === 1,
    'GET /api/b2b-database/search?preview=true&page=3 clamps page to 1',
    `got page=${String(previewPage3Json.page)}, isPreview=${String(previewPage3Json.isPreview)}`
  );

  // 9. Route returns 200 with unmasked leads when authenticated
  const routeAuth = await searchGetHandler(
    new NextRequest('http://localhost/api/b2b-database/search?limit=10', {
      headers: { authorization: `Bearer ${token}` },
    })
  );
  const authJson = await routeAuth.json();
  const hasUnmaskedEmail =
    Array.isArray(authJson.leads) &&
    authJson.leads.some((l: GlobalLeadRecord) => l.email && !l.email.includes('***@'));
  assert(
    routeAuth.status === 200 &&
      authJson.success === true &&
      authJson.isPreview === false &&
      hasUnmaskedEmail,
    'Authenticated GET /api/b2b-database/search returns unmasked leads with isPreview=false',
    `got status=${routeAuth.status}, isPreview=${String(authJson.isPreview)}`
  );

  return { passed, failed };
}

if (process.argv[1]?.endsWith('preview-masking.test.ts')) {
  runPreviewMaskingTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
