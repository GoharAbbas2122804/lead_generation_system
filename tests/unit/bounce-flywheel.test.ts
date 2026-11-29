// tests/unit/bounce-flywheel.test.ts — Unit Tests for Resend Bounce Flywheel & Svix Signature Verification
import crypto from 'node:crypto';
import { createLead, getActivities, getLeadById } from '../../lib/store';
import { getSuppressedEmails, isEmailSuppressed } from '../../lib/email/suppression';
import {
  POST,
  processResendWebhookEvent,
  verifyResendWebhookSignature,
} from '../../app/api/webhooks/resend/route';

function signSvixPayload(rawBody: string, secret: string, msgId = 'msg_test_123', timestamp?: number) {
  const ts = String(timestamp ?? Math.floor(Date.now() / 1000));
  const key = secret.startsWith('whsec_')
    ? Buffer.from(secret.slice('whsec_'.length), 'base64')
    : Buffer.from(secret, 'utf8');
  const signature = crypto
    .createHmac('sha256', key)
    .update(`${msgId}.${ts}.${rawBody}`, 'utf8')
    .digest('base64');

  return new Headers({
    'svix-id': msgId,
    'svix-timestamp': ts,
    'svix-signature': `v1,${signature}`,
  });
}

export async function runBounceFlywheelTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Resend Bounce Flywheel & Svix Signature Verification...');

  const stamp = Date.now();

  // 1. email.bounced suppresses address, marks lead unverified, and logs activity
  const bounceEmail = `bounced_${stamp}@example.com`;
  const bounceLead = await createLead({
    businessName: 'Bounce Flywheel Co',
    email: bounceEmail,
    isEmailVerified: true,
    tags: ['Cold'],
  });

  const bounceResult = await processResendWebhookEvent({
    type: 'email.bounced',
    data: {
      to: [bounceEmail],
      tags: { leadId: bounceLead.id },
    },
  });
  const updatedBounceLead = await getLeadById(bounceLead.id);
  const bounceActivities = await getActivities(bounceLead.id);

  assert(
    bounceResult.received === true && bounceResult.suppressed === true && bounceResult.reason === 'bounce',
    'processResendWebhookEvent returns suppressed=true and reason=bounce for email.bounced'
  );
  assert(
    isEmailSuppressed(bounceEmail) === true &&
      getSuppressedEmails().some((r) => r.email === bounceEmail.toLowerCase() && r.reason === 'bounce'),
    'email.bounced adds recipient to suppression registry with reason bounce'
  );
  assert(
    updatedBounceLead?.isEmailVerified === false && updatedBounceLead.tags.includes('bounced'),
    'email.bounced sets lead isEmailVerified=false and adds bounced tag',
    `verified=${updatedBounceLead?.isEmailVerified}, tags=${JSON.stringify(updatedBounceLead?.tags)}`
  );
  assert(
    bounceActivities.some((a) => a.description.toLowerCase().includes('bounce')),
    'email.bounced records an activity entry on the lead'
  );

  // 2. email.complained suppresses address with reason 'complaint' and marks lead unverified
  const complaintEmail = `complained_${stamp}@example.com`;
  const complaintLead = await createLead({
    businessName: 'Complaint Flywheel Co',
    email: complaintEmail,
    isEmailVerified: true,
    tags: ['Warm'],
  });

  const complaintResult = await processResendWebhookEvent({
    type: 'email.complained',
    data: {
      to: [complaintEmail],
      tags: { leadId: complaintLead.id },
    },
  });
  const updatedComplaintLead = await getLeadById(complaintLead.id);
  const complaintActivities = await getActivities(complaintLead.id);

  assert(
    complaintResult.received === true &&
      complaintResult.suppressed === true &&
      complaintResult.reason === 'complaint',
    'processResendWebhookEvent returns suppressed=true and reason=complaint for email.complained'
  );
  assert(
    isEmailSuppressed(complaintEmail) === true &&
      getSuppressedEmails().some((r) => r.email === complaintEmail.toLowerCase() && r.reason === 'complaint'),
    'email.complained suppresses recipient with reason complaint'
  );
  assert(
    updatedComplaintLead?.isEmailVerified === false,
    'email.complained flags lead isEmailVerified=false'
  );
  assert(
    complaintActivities.some((a) => a.description.toLowerCase().includes('complaint')),
    'email.complained records an activity entry on the lead'
  );

  // 3. Empty/missing/invalid recipient safety (must NOT suppress 'lead' or '' or log bogus suppression)
  const noEmailLead = await createLead({
    businessName: 'Missing Recipient Co',
    email: '',
    isEmailVerified: true,
    tags: ['Warm'],
  });
  const missingResult = await processResendWebhookEvent({
    type: 'email.bounced',
    data: { to: [] },
  });
  const missingWithLeadResult = await processResendWebhookEvent({
    type: 'email.bounced',
    data: { to: [], tags: { leadId: noEmailLead.id } },
  });
  const blankResult = await processResendWebhookEvent({
    type: 'email.bounced',
    data: { to: ['   '] },
  });
  const invalidResult = await processResendWebhookEvent({
    type: 'email.complained',
    data: { to: ['not-an-email'] },
  });
  const missingLeadActivities = await getActivities(noEmailLead.id);
  const noEmailLeadAfter = await getLeadById(noEmailLead.id);

  assert(
    missingResult.suppressed === false &&
      missingWithLeadResult.suppressed === false &&
      blankResult.suppressed === false &&
      invalidResult.suppressed === false,
    'Empty, blank, or invalid recipients do not trigger suppression'
  );
  assert(
    isEmailSuppressed('lead') === false &&
      !getSuppressedEmails().some((r) => !r.email || r.email === 'lead' || r.email === 'not-an-email'),
    'Suppression list does not contain empty string, "lead" fallback, or invalid emails'
  );
  assert(
    missingLeadActivities.some((a) =>
      a.description.includes('Bounce event received without a valid recipient address; no email suppressed.')
    ) &&
      !missingLeadActivities.some((a) => a.description.includes('email suppressed and marked unverified')) &&
      noEmailLeadAfter?.isEmailVerified === true,
    'Empty recipient with leadId logs neutral notice without bogus suppression activity or lead corruption'
  );

  // 4. Existing engagement events keep working properly
  const openEmail = `engaged_${stamp}@example.com`;
  const engagedLead = await createLead({
    businessName: 'Engaged Co',
    email: openEmail,
    isEmailVerified: true,
  });

  const openResult = await processResendWebhookEvent({
    type: 'email.opened',
    data: { to: [openEmail], tags: { leadId: engagedLead.id } },
  });
  const clickResult = await processResendWebhookEvent({
    type: 'email.clicked',
    data: { to: [openEmail], tags: { leadId: engagedLead.id } },
  });
  const replyResult = await processResendWebhookEvent({
    type: 'email.replied',
    data: { to: [openEmail], tags: { leadId: engagedLead.id } },
  });
  const engagedActivities = await getActivities(engagedLead.id);

  assert(
    openResult.suppressed === false &&
      clickResult.suppressed === false &&
      replyResult.suppressed === false &&
      isEmailSuppressed(openEmail) === false &&
      engagedActivities.some((a) => a.type === 'email_opened') &&
      engagedActivities.some((a) => a.type === 'email_clicked') &&
      engagedActivities.some((a) => a.type === 'email_replied'),
    'email.opened, email.clicked, and email.replied record activities without suppressing lead'
  );

  // 5. Svix HMAC-SHA256 signature verification
  const secret = `whsec_${Buffer.from('track3-test-resend-secret-key-01').toString('base64')}`;
  const rawBody = JSON.stringify({ type: 'email.bounced', data: { to: ['sig@example.com'] } });
  const validHeaders = signSvixPayload(rawBody, secret);

  assert(
    verifyResendWebhookSignature(rawBody, validHeaders, secret) === true,
    'verifyResendWebhookSignature returns true for valid Svix HMAC-SHA256 signature'
  );

  const multiSigHeaders = new Headers(validHeaders);
  multiSigHeaders.set('svix-signature', `v1,deadbeef== ${validHeaders.get('svix-signature')}`);
  assert(
    verifyResendWebhookSignature(rawBody, multiSigHeaders, secret) === true,
    'verifyResendWebhookSignature accepts valid signature in space-separated header'
  );

  assert(
    verifyResendWebhookSignature(rawBody, new Headers(), secret) === false,
    'verifyResendWebhookSignature returns false when secret is non-empty and headers are missing'
  );

  const badSigHeaders = new Headers(validHeaders);
  badSigHeaders.set('svix-signature', 'v1,aW52YWxpZHNpZ25hdHVyZQ==');
  assert(
    verifyResendWebhookSignature(rawBody, badSigHeaders, secret) === false,
    'verifyResendWebhookSignature returns false for invalid signature'
  );

  assert(
    verifyResendWebhookSignature(`${rawBody} `, validHeaders, secret) === false,
    'verifyResendWebhookSignature returns false when body is tampered'
  );

  const staleHeaders = signSvixPayload(rawBody, secret, 'msg_stale', Math.floor(Date.now() / 1000) - 600);
  assert(
    verifyResendWebhookSignature(rawBody, staleHeaders, secret) === false,
    'verifyResendWebhookSignature rejects timestamps outside tolerance window'
  );

  // 6. POST endpoint HTTP 401/200 enforcement based on RESEND_WEBHOOK_SECRET
  const prevSecret = process.env.RESEND_WEBHOOK_SECRET;
  try {
    process.env.RESEND_WEBHOOK_SECRET = secret;

    const unauthRes = await POST(
      new Request('http://localhost/api/webhooks/resend', {
        method: 'POST',
        body: rawBody,
      })
    );
    assert(unauthRes.status === 401, 'POST returns 401 when RESEND_WEBHOOK_SECRET is set and headers are missing');

    const badRes = await POST(
      new Request('http://localhost/api/webhooks/resend', {
        method: 'POST',
        headers: badSigHeaders,
        body: rawBody,
      })
    );
    assert(badRes.status === 401, 'POST returns 401 when RESEND_WEBHOOK_SECRET is set and signature is invalid');

    const postBounceEmail = `post_bounced_${stamp}@example.com`;
    const postRawBody = JSON.stringify({
      type: 'email.bounced',
      data: { to: [postBounceEmail] },
    });
    const postValidHeaders = signSvixPayload(postRawBody, secret, 'msg_post_1');
    const validRes = await POST(
      new Request('http://localhost/api/webhooks/resend', {
        method: 'POST',
        headers: postValidHeaders,
        body: postRawBody,
      })
    );
    const validJson = (await validRes.json()) as { received?: boolean };
    assert(
      validRes.status === 200 && validJson.received === true && isEmailSuppressed(postBounceEmail) === true,
      'POST accepts valid signed webhook and suppresses bounced recipient'
    );

    delete process.env.RESEND_WEBHOOK_SECRET;
    const localBounceEmail = `local_bounced_${stamp}@example.com`;
    const localRes = await POST(
      new Request('http://localhost/api/webhooks/resend', {
        method: 'POST',
        body: JSON.stringify({ type: 'email.bounced', data: { to: [localBounceEmail] } }),
      })
    );
    const localJson = (await localRes.json()) as { received?: boolean };
    assert(
      localRes.status === 200 && localJson.received === true && isEmailSuppressed(localBounceEmail) === true,
      'POST allows local unsigned webhook when RESEND_WEBHOOK_SECRET is unset'
    );
  } finally {
    if (prevSecret === undefined) {
      delete process.env.RESEND_WEBHOOK_SECRET;
    } else {
      process.env.RESEND_WEBHOOK_SECRET = prevSecret;
    }
  }

  return { passed, failed };
}

if (process.argv[1]?.endsWith('bounce-flywheel.test.ts')) {
  runBounceFlywheelTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
