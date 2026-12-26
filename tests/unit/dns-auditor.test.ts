// tests/unit/dns-auditor.test.ts — Unit Tests for Live DNS Auditor & Deliverability Scoring
process.env.APP_ENCRYPTION_KEY ||= '0000000000000000000000000000000000000000000000000000000000000001';
import { NextRequest } from 'next/server';
import {
  type DnsAuditChecks,
  type DnsResolver,
  auditDomainDns,
  calculateDeliverabilityScore,
  evaluateDmarcRecords,
  evaluateSpfRecords,
  isValidAuditDomain,
} from '../../lib/email/dns-auditor';
import { signAccessToken } from '../../lib/auth/jwt';
import {
  computeEffectiveDailyQuota,
  parseBoundedQuotaInt,
} from '../../lib/email/deliverability-score';
import { createInboxAccount, deleteInboxAccount } from '../../lib/store';
import { POST as dnsCheckPost } from '../../app/api/email-engine/dns-check/route';
import {
  GET as inboxesGet,
  POST as inboxesPost,
} from '../../app/api/email-engine/inboxes/route';
import {
  POST as inboxTestPost,
  PATCH as inboxPatch,
  DELETE as inboxDelete,
} from '../../app/api/email-engine/inboxes/[id]/route';

export async function runDnsAuditorTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Live DNS Auditor & Deliverability Scoring...');

  // 1. isValidAuditDomain validation & SSRF guards
  const rejectedInputs = [
    '127.0.0.1',
    '192.168.1.10',
    '10.0.0.1',
    '::1',
    '[::1]',
    '2001:db8::1',
    'localhost',
    'mail.localhost',
    'service.internal',
    'printer.local',
    'http://evil.com',
    'https://mail.company.io/login',
    'bad domain.com',
    ' mail.company.io',
    'mail.company.io ',
    'mail.company.io:8080',
    'user@company.io',
    'singlelabel',
    'domain.123',
    '-leading.com',
    'trailing-.com',
    'double..dot.com',
    '',
  ];

  for (const input of rejectedInputs) {
    assert(
      isValidAuditDomain(input) === false,
      `isValidAuditDomain rejects "${input}"`
    );
  }

  const acceptedInputs = [
    'mail.company.io',
    'company.com',
    'outreach-1.agency.co.uk',
    'SubDomain.Example.ORG',
  ];
  for (const input of acceptedInputs) {
    assert(
      isValidAuditDomain(input) === true,
      `isValidAuditDomain accepts "${input}"`
    );
  }

  // 2. evaluateSpfRecords
  const spfPass = evaluateSpfRecords([['v=spf1 include:_spf.google.com ~all']]);
  assert(
    spfPass.status === 'pass' && spfPass.records.length === 1,
    'evaluateSpfRecords returns pass for valid ~all SPF record'
  );

  const spfMultiChunkPass = evaluateSpfRecords([
    ['v=spf1 include:spf.protection.outlook.com ', '-all'],
  ]);
  assert(
    spfMultiChunkPass.status === 'pass' &&
      spfMultiChunkPass.records[0] === 'v=spf1 include:spf.protection.outlook.com -all',
    'evaluateSpfRecords joins multi-chunk TXT records and returns pass for -all'
  );

  const spfEmpty = evaluateSpfRecords([]);
  assert(
    spfEmpty.status === 'fail' && Boolean(spfEmpty.remediation),
    'evaluateSpfRecords returns fail with remediation on empty TXT records'
  );

  const spfPlusAll = evaluateSpfRecords([['v=spf1 +all']]);
  assert(
    spfPlusAll.status === 'fail' && Boolean(spfPlusAll.remediation),
    'evaluateSpfRecords rejects dangerous +all SPF policy as fail'
  );

  const spfSoftWarn = evaluateSpfRecords([['v=spf1 include:_spf.google.com ?all']]);
  assert(
    spfSoftWarn.status === 'warn' && Boolean(spfSoftWarn.remediation),
    'evaluateSpfRecords warns on neutral ?all SPF policy'
  );

  const spfDuplicate = evaluateSpfRecords([
    ['v=spf1 include:_spf.google.com ~all'],
    ['v=spf1 include:sendgrid.net ~all'],
  ]);
  assert(
    spfDuplicate.status === 'fail' && Boolean(spfDuplicate.remediation),
    'evaluateSpfRecords fails on multiple v=spf1 records (RFC 7208 PermError)'
  );

  // 3. evaluateDmarcRecords
  const dmarcNone = evaluateDmarcRecords([['v=DMARC1; p=none;']]);
  assert(
    dmarcNone.status === 'warn' && Boolean(dmarcNone.remediation),
    'evaluateDmarcRecords returns warn for p=none monitoring-only policy'
  );

  const dmarcQuarantine = evaluateDmarcRecords([
    ['v=DMARC1; p=quarantine; rua=mailto:dmarc@company.io'],
  ]);
  assert(
    dmarcQuarantine.status === 'pass',
    'evaluateDmarcRecords returns pass for p=quarantine policy'
  );

  const dmarcReject = evaluateDmarcRecords([['v=DMARC1; p=reject;']]);
  assert(
    dmarcReject.status === 'pass',
    'evaluateDmarcRecords returns pass for p=reject policy'
  );

  const dmarcEmpty = evaluateDmarcRecords([]);
  assert(
    dmarcEmpty.status === 'fail' && Boolean(dmarcEmpty.remediation),
    'evaluateDmarcRecords returns fail with remediation when missing'
  );

  // 4. calculateDeliverabilityScore
  const allPassChecks: DnsAuditChecks = {
    mx: { status: 'pass', summary: 'MX configured', records: ['10 aspmx.l.google.com'] },
    spf: { status: 'pass', summary: 'SPF valid', records: ['v=spf1 include:_spf.google.com ~all'] },
    dmarc: { status: 'pass', summary: 'DMARC enforced', records: ['v=DMARC1; p=reject;'] },
    dkim: { status: 'pass', summary: 'DKIM found', records: ['v=DKIM1; k=rsa; p=MIIBIj...'] },
  };

  const perfectScore = calculateDeliverabilityScore({
    dnsChecks: allPassChecks,
    totalQuota: 100,
    sentToday: 20,
    bounceRatePct: 0,
  });
  assert(
    perfectScore === 100,
    `calculateDeliverabilityScore returns 100 for full pass + healthy headroom + 0% bounce (got ${perfectScore})`
  );

  const missingDmarcScore = calculateDeliverabilityScore({
    dnsChecks: {
      ...allPassChecks,
      dmarc: { status: 'fail', summary: 'Missing DMARC', records: [] },
    },
    totalQuota: 100,
    sentToday: 20,
    bounceRatePct: 0,
  });
  assert(
    missingDmarcScore === 90,
    `calculateDeliverabilityScore drops proportionally on missing DMARC (got ${missingDmarcScore})`
  );

  const warnDmarcScore = calculateDeliverabilityScore({
    dnsChecks: {
      ...allPassChecks,
      dmarc: { status: 'warn', summary: 'DMARC p=none', records: ['v=DMARC1; p=none;'] },
    },
    totalQuota: 100,
    sentToday: 20,
    bounceRatePct: 0,
  });
  assert(
    warnDmarcScore > missingDmarcScore && warnDmarcScore < perfectScore,
    `calculateDeliverabilityScore gives partial credit for p=none warn (${warnDmarcScore})`
  );

  const highBounceScore = calculateDeliverabilityScore({
    dnsChecks: allPassChecks,
    totalQuota: 100,
    sentToday: 20,
    bounceRatePct: 12,
  });
  assert(
    highBounceScore <= 75 && highBounceScore >= 0,
    `calculateDeliverabilityScore drops sharply on 12% bounce rate (got ${highBounceScore})`
  );

  const zeroQuotaScore = calculateDeliverabilityScore({
    dnsChecks: allPassChecks,
    totalQuota: 0,
    sentToday: 0,
    bounceRatePct: 0,
  });
  assert(
    zeroQuotaScore === 65,
    `calculateDeliverabilityScore drops when totalQuota is 0 (got ${zeroQuotaScore})`
  );

  // 5. auditDomainDns resilience against NXDOMAIN, ENODATA, and ETIMEOUT
  const healthyResolver: DnsResolver = {
    resolveMx: async () => [{ exchange: 'mx1.company.io', priority: 10 }],
    resolveTxt: async (hostname: string) => {
      if (hostname === 'company.io') {
        return [['v=spf1 include:_spf.google.com ~all']];
      }
      if (hostname === '_dmarc.company.io') {
        return [['v=DMARC1; p=quarantine;']];
      }
      if (hostname === 'google._domainkey.company.io') {
        return [['v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC']];
      }
      const err = new Error('queryTxt ENODATA') as NodeJS.ErrnoException;
      err.code = 'ENODATA';
      throw err;
    },
  };

  const healthyReport = await auditDomainDns('company.io', undefined, healthyResolver);
  assert(
    healthyReport.domain === 'company.io' &&
      healthyReport.scoreContribution === 40 &&
      healthyReport.checks.mx.status === 'pass' &&
      healthyReport.checks.spf.status === 'pass' &&
      healthyReport.checks.dmarc.status === 'pass' &&
      healthyReport.checks.dkim.status === 'pass',
    'auditDomainDns returns 40/40 scoreContribution when MX, SPF, DMARC, and DKIM pass'
  );

  const flakyResolver: DnsResolver = {
    resolveMx: async () => {
      const err = new Error('queryMx NXDOMAIN') as NodeJS.ErrnoException;
      err.code = 'NXDOMAIN';
      throw err;
    },
    resolveTxt: async (hostname: string) => {
      if (hostname === '_dmarc.broken.example') {
        const err = new Error('queryTxt ENODATA') as NodeJS.ErrnoException;
        err.code = 'ENODATA';
        throw err;
      }
      const err = new Error('queryTxt ETIMEOUT') as NodeJS.ErrnoException;
      err.code = 'ETIMEOUT';
      throw err;
    },
  };

  const degradedReport = await auditDomainDns('broken.example', 'custom', flakyResolver);
  assert(
    degradedReport.checks.mx.status === 'fail' &&
      degradedReport.checks.spf.status === 'warn' &&
      degradedReport.checks.dmarc.status === 'fail' &&
      degradedReport.checks.dkim.status === 'warn' &&
      Boolean(degradedReport.checks.mx.remediation) &&
      Boolean(degradedReport.checks.spf.remediation) &&
      Boolean(degradedReport.checks.dmarc.remediation) &&
      Boolean(degradedReport.checks.dkim.remediation),
    'auditDomainDns converts NXDOMAIN/ENODATA/ETIMEOUT into structured fail/warn items with remediation'
  );

  let invalidThrew = false;
  try {
    await auditDomainDns('127.0.0.1', undefined, healthyResolver);
  } catch {
    invalidThrew = true;
  }
  assert(
    invalidThrew,
    'auditDomainDns throws before running any DNS query on invalid domain 127.0.0.1'
  );

  // 6. Authenticated API Route POST /api/email-engine/dns-check
  const unauthRes = await dnsCheckPost(
    new NextRequest('http://localhost/api/email-engine/dns-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: 'company.io' }),
    })
  );
  assert(
    unauthRes.status === 401,
    'POST /api/email-engine/dns-check rejects unauthenticated requests with 401'
  );

  const token = await signAccessToken({
    sub: `dns_tester_${Date.now()}`,
    email: 'dns@example.com',
    name: 'DNS Tester',
    role: 'user',
    plan: 'pro',
  });
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  for (const badDomain of ['127.0.0.1', '::1', 'localhost', 'http://evil.com', 'bad domain.com', 'bad.123']) {
    const badRes = await dnsCheckPost(
      new NextRequest('http://localhost/api/email-engine/dns-check', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ domain: badDomain }),
      })
    );
    assert(
      badRes.status === 400,
      `POST /api/email-engine/dns-check returns 400 for invalid domain "${badDomain}"`
    );
  }

  const badSelectorRes = await dnsCheckPost(
    new NextRequest('http://localhost/api/email-engine/dns-check', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ domain: 'mail.company.io', dkimSelector: 'bad selector!' }),
    })
  );
  assert(
    badSelectorRes.status === 400,
    'POST /api/email-engine/dns-check returns 400 for invalid dkimSelector'
  );

  const nxRes = await dnsCheckPost(
    new NextRequest('http://localhost/api/email-engine/dns-check', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ domain: 'nonexistent-check-9999.invalid' }),
    })
  );
  const nxJson = await nxRes.json();
  assert(
    nxRes.status === 200 &&
      nxJson.success === true &&
      nxJson.domain === 'nonexistent-check-9999.invalid' &&
      Boolean(nxJson.checks?.mx?.status) &&
      Boolean(nxJson.checks?.spf?.status) &&
      Boolean(nxJson.checks?.dmarc?.status) &&
      Boolean(nxJson.checks?.dkim?.status) &&
      typeof nxJson.scoreContribution === 'number',
    'POST /api/email-engine/dns-check returns structured 200 diagnostic payload on nonexistent domain'
  );

  // 7. Warmup effective quota calculation & bounded integer validation
  const now = new Date('2026-11-27T12:00:00Z');
  assert(
    computeEffectiveDailyQuota({ dailyQuota: 50, warmupEnabled: false }, now) === 50,
    'computeEffectiveDailyQuota returns dailyQuota when warmup is disabled'
  );
  assert(
    computeEffectiveDailyQuota(
      {
        dailyQuota: 50,
        warmupEnabled: true,
        warmupStartQuota: 5,
        warmupStepPerDay: 3,
        warmupTargetQuota: 40,
        connectedAt: '2026-11-27T12:00:00Z',
      },
      now
    ) === 5,
    'computeEffectiveDailyQuota starts at warmupStartQuota on day 0'
  );
  assert(
    computeEffectiveDailyQuota(
      {
        dailyQuota: 50,
        warmupEnabled: true,
        warmupStartQuota: 5,
        warmupStepPerDay: 3,
        warmupTargetQuota: 40,
        connectedAt: '2026-11-22T12:00:00Z',
      },
      now
    ) === 20,
    'computeEffectiveDailyQuota ramps by elapsedDays * warmupStepPerDay (5 + 5*3 = 20)'
  );
  assert(
    computeEffectiveDailyQuota(
      {
        dailyQuota: 30,
        warmupEnabled: true,
        warmupStartQuota: 5,
        warmupStepPerDay: 3,
        warmupTargetQuota: 40,
        connectedAt: '2026-10-01T12:00:00Z',
      },
      now
    ) === 30,
    'computeEffectiveDailyQuota caps ramped quota by dailyQuota and warmupTargetQuota'
  );

  assert(
    parseBoundedQuotaInt(30, 'dailyQuota').ok === true &&
      parseBoundedQuotaInt('40', 'warmupTargetQuota').ok === true &&
      parseBoundedQuotaInt(0, 'dailyQuota').ok === false &&
      parseBoundedQuotaInt(-5, 'dailyQuota').ok === false &&
      parseBoundedQuotaInt(NaN, 'dailyQuota').ok === false &&
      parseBoundedQuotaInt(1.5, 'dailyQuota').ok === false &&
      parseBoundedQuotaInt(1001, 'dailyQuota').ok === false,
    'parseBoundedQuotaInt validates finite positive integers in [1, 1000]'
  );

  // 8. Inbox Pool Auth, Cross-Tenant Isolation (IDOR), & Validation
  const unauthInboxGet = await inboxesGet(new NextRequest('http://localhost/api/email-engine/inboxes'));
  const unauthInboxPost = await inboxesPost(
    new NextRequest('http://localhost/api/email-engine/inboxes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', appPassword: 'secret' }),
    })
  );
  const unauthInboxTest = await inboxTestPost(
    new NextRequest('http://localhost/api/email-engine/inboxes/inbox_1', { method: 'POST' }),
    { params: Promise.resolve({ id: 'inbox_1' }) }
  );
  const unauthInboxPatch = await inboxPatch(
    new NextRequest('http://localhost/api/email-engine/inboxes/inbox_1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dailyQuota: 20 }),
    }),
    { params: Promise.resolve({ id: 'inbox_1' }) }
  );
  const unauthInboxDelete = await inboxDelete(
    new NextRequest('http://localhost/api/email-engine/inboxes/inbox_1', { method: 'DELETE' }),
    { params: Promise.resolve({ id: 'inbox_1' }) }
  );
  assert(
    unauthInboxGet.status === 401 &&
      unauthInboxPost.status === 401 &&
      unauthInboxTest.status === 401 &&
      unauthInboxPatch.status === 401 &&
      unauthInboxDelete.status === 401,
    'Inbox pool endpoints reject unauthenticated callers with 401'
  );

  const ownerUserId = `inbox_owner_${Date.now()}`;
  const otherUserId = `inbox_other_${Date.now()}`;
  const ownerToken = await signAccessToken({
    sub: ownerUserId,
    email: 'owner@example.com',
    name: 'Owner',
    role: 'user',
    plan: 'pro',
  });
  const otherToken = await signAccessToken({
    sub: otherUserId,
    email: 'other@example.com',
    name: 'Other',
    role: 'user',
    plan: 'pro',
  });
  const createdInbox = await createInboxAccount({
    userId: ownerUserId,
    email: `pool_${Date.now()}@example.com`,
    appPassword: 'app-password',
    dailyQuota: 25,
  });

  const crossPatch = await inboxPatch(
    new NextRequest(`http://localhost/api/email-engine/inboxes/${createdInbox.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${otherToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ dailyQuota: 10 }),
    }),
    { params: Promise.resolve({ id: createdInbox.id }) }
  );
  const crossDelete = await inboxDelete(
    new NextRequest(`http://localhost/api/email-engine/inboxes/${createdInbox.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${otherToken}` },
    }),
    { params: Promise.resolve({ id: createdInbox.id }) }
  );
  assert(
    crossPatch.status === 404 && crossDelete.status === 404,
    'Cross-tenant PATCH/DELETE on another user inbox returns 404'
  );

  const badQuotaPost = await inboxesPost(
    new NextRequest('http://localhost/api/email-engine/inboxes', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'badquota@example.com',
        appPassword: 'secret',
        dailyQuota: -10,
      }),
    })
  );
  const badQuotaPatch = await inboxPatch(
    new NextRequest(`http://localhost/api/email-engine/inboxes/${createdInbox.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ warmupStartQuota: 0 }),
    }),
    { params: Promise.resolve({ id: createdInbox.id }) }
  );
  assert(
    badQuotaPost.status === 400 && badQuotaPatch.status === 400,
    'POST and PATCH inbox endpoints reject invalid/non-positive quota values with 400'
  );

  await deleteInboxAccount(createdInbox.id, ownerUserId);

  return { passed, failed };
}

if (process.argv[1]?.endsWith('dns-auditor.test.ts')) {
  runDnsAuditorTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
