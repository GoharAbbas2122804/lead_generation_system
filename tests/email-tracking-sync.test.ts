// tests/email-tracking-sync.test.ts
import { injectTrackingIntoHtml, decodeTrackingId, generateTrackingId } from '../lib/email/tracking';
import { checkEmailDeliverability } from '../lib/email/deliverability-checker';
import { parseRawEmailHeadersAndBody, extractEmailAddress } from '../lib/email/gmail-inbox-sync';
import { classifyInboundReply } from '../lib/email/reply-classifier';
import { encryptSecret, decryptSecret } from '../lib/email/crypto';

async function runTests() {
  console.log('🧪 Starting Email Tracking, Sync & Deliverability Test Suite...\n');

  // Test 1: Tracking ID generation & decoding
  const sampleMeta = { leadId: 'lead-123', campaignId: 'camp-456', recipientEmail: 'ceo@acme.com' };
  const trackingId = generateTrackingId(sampleMeta);
  const decoded = decodeTrackingId(trackingId);

  if (decoded.leadId === sampleMeta.leadId && decoded.campaignId === sampleMeta.campaignId) {
    console.log('✅ Test 1 Passed: Tracking ID correctly encodes and decodes identifiers.');
  } else {
    throw new Error(`Test 1 Failed: Decoded mismatch: ${JSON.stringify(decoded)}`);
  }

  // Test 2: HTML Injection of tracking pixel & link rewrite
  const rawHtml = `
    <div>
      <p>Hello, please check our <a href="https://example.com/portfolio">portfolio</a>.</p>
    </div>
  `;
  const trackedHtml = injectTrackingIntoHtml(rawHtml, sampleMeta, 'http://localhost:3000');
  
  if (
    trackedHtml.includes('/api/emails/track/open/') &&
    trackedHtml.includes('/api/emails/track/click/') &&
    trackedHtml.includes('encodeURIComponent') === false
  ) {
    console.log('✅ Test 2 Passed: Open tracking pixel and click tracking links injected seamlessly.');
  } else {
    throw new Error(`Test 2 Failed: Tracking tags missing from HTML: ${trackedHtml}`);
  }

  // Test 3: Deliverability & Spam Analysis
  const cleanEmail = checkEmailDeliverability(
    'Quick question regarding your dental practice',
    'Hi Dr. Mitchell, saw your clinic on Yelp and wanted to share a quick suggestion on your patient intake flow. Best, Gohar.'
  );
  if (cleanEmail.predictedPlacement === 'primary' && cleanEmail.score >= 80) {
    console.log(`✅ Test 3 Passed: Clean email correctly predicted as PRIMARY (Score: ${cleanEmail.score}/100).`);
  } else {
    throw new Error(`Test 3 Failed: Clean email scored unexpectedly: ${cleanEmail.score}`);
  }

  const spammyEmail = checkEmailDeliverability(
    'URGENT! 100% FREE CASH PRIZE BONUS FOR YOU!!!',
    'ACT NOW! Click here to earn extra cash and win a million dollars with no credit check! No risk guaranteed!'
  );
  if (spammyEmail.predictedPlacement === 'spam' && spammyEmail.triggerWordsFound.length >= 3) {
    console.log(`✅ Test 4 Passed: High-risk email correctly flagged as SPAM (Score: ${spammyEmail.score}/100, Triggers: ${spammyEmail.triggerWordsFound.length}).`);
  } else {
    throw new Error(`Test 4 Failed: Spam email not caught: ${spammyEmail.score}`);
  }

  // Test 5: Email Header & Body parsing
  const rawRFC822 = `From: "Dr. Arthur Mitchell" <dr.mitchell@manhattanadvanceddentistry.com>
To: Gohar Abbas <gohar@ghostscraper.io>
Subject: Re: Connecting regarding Manhattan Advanced Dentistry
Date: Thu, 27 Nov 2026 14:00:00 +0000
Message-ID: <msg-abc@mail.gmail.com>

Hi Gohar, thanks for the note. Let's talk tomorrow at 3pm EST. Send over an invite.`;

  const parsed = parseRawEmailHeadersAndBody(rawRFC822);
  if (
    parsed.fromEmail === 'dr.mitchell@manhattanadvanceddentistry.com' &&
    parsed.subject.includes('Manhattan Advanced') &&
    parsed.bodyText.includes('tomorrow at 3pm')
  ) {
    console.log('✅ Test 5 Passed: RFC822 header and body parsing extracted email and text correctly.');
  } else {
    throw new Error(`Test 5 Failed: Parsed output mismatch: ${JSON.stringify(parsed)}`);
  }

  // Test 6: AI Reply Classifier
  const classification = await classifyInboundReply({
    subject: parsed.subject,
    body: parsed.bodyText,
  });

  if (classification.intent === 'meeting_request' && classification.confidence > 0.85) {
    console.log(`✅ Test 6 Passed: Inbound reply intent classified as '${classification.intent}' with ${(classification.confidence * 100).toFixed(0)}% confidence.`);
  } else {
    throw new Error(`Test 6 Failed: Intent classification failed: ${JSON.stringify(classification)}`);
  }

  // Test 7: AES-256-GCM App Password Encryption
  const samplePass = 'abcd efgh ijkl mnop';
  const encrypted = encryptSecret(samplePass);
  const decrypted = decryptSecret(encrypted);

  if (encrypted.startsWith('enc:v1:') && encrypted !== samplePass && decrypted === samplePass) {
    console.log('✅ Test 7 Passed: App Password AES-256-GCM encryption and decryption verified.');
  } else {
    throw new Error('Test 7 Failed: AES-256-GCM encryption/decryption mismatch.');
  }

  console.log('\n🎉 ALL GMAIL TRACKING, REPLIES & DELIVERABILITY TESTS PASSED!\n');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
