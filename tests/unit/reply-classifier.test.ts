// tests/unit/reply-classifier.test.ts — Unit Test Suite for Inbound Reply Intent Classifier
import { classifyInboundReply } from '../../lib/email/reply-classifier';

export async function runReplyClassifierUnitTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Autonomous Inbound Reply Intent Classifier...');

  // 1. Meeting Request Classification
  const meeting1 = await classifyInboundReply({
    subject: 'Re: Our conversation',
    body: "Hi Henry, thanks for reaching out. Let's hop on a call tomorrow at 3pm. My calendar is https://cal.com/john-acme/15min",
  });
  assert(
    meeting1.intent === 'meeting_request' && meeting1.confidence >= 0.9,
    'Classifies meeting request with Cal.com link'
  );
  assert(
    Boolean(meeting1.extractedDetails?.proposedTimes && meeting1.extractedDetails.proposedTimes.length > 0),
    'Extracts proposed time snippet ("tomorrow at 3pm")'
  );

  const meeting2 = await classifyInboundReply({
    subject: 'Quick chat',
    body: "Let's talk next week. Are you free Tuesday around 10am? Send me a calendar invite.",
  });
  assert(meeting2.intent === 'meeting_request', 'Classifies verbal calendar invitation');

  // 2. High-Interest Inquiries
  const interested1 = await classifyInboundReply({
    subject: 'Re: Outreach',
    body: 'Hey team, this sounds interesting. Could you send over more details on your pricing packages and some portfolio examples?',
  });
  assert(
    interested1.intent === 'interested' && interested1.confidence >= 0.85,
    'Classifies positive interest inquiry with pricing request'
  );

  const interested2 = await classifyInboundReply({
    subject: 'Info request',
    body: 'Tell me more about how this works. What are your rates for a small startup?',
  });
  assert(interested2.intent === 'interested', 'Classifies rate inquiry as interested');

  // 3. Not Interested
  const notInterested1 = await classifyInboundReply({
    subject: 'Re: Proposition',
    body: 'Thanks for reaching out, but we already have an agency handling this and are not interested at this time. Pass on this.',
  });
  assert(
    notInterested1.intent === 'not_interested',
    'Classifies explicit decline with existing vendor rationale'
  );

  const notInterested2 = await classifyInboundReply({
    subject: 'No thank you',
    body: 'No thanks, we are all set right now. Bad timing.',
  });
  assert(notInterested2.intent === 'not_interested', 'Classifies polite short decline');

  // 4. Out of Office
  const ooo1 = await classifyInboundReply({
    subject: 'Automatic reply: Out of Office',
    body: 'I am currently out of the office on annual leave with limited access to email. I will reply when I return next Tuesday.',
  });
  assert(ooo1.intent === 'out_of_office', 'Classifies standard vacation auto-reply');

  // 5. Unsubscribe / Opt-Out
  const unsub1 = await classifyInboundReply({
    subject: 'Re: Cold outreach',
    body: 'Please unsubscribe me and remove my email from your database immediately. Do not contact us again.',
  });
  assert(
    unsub1.intent === 'unsubscribe' && unsub1.confidence >= 0.95,
    'Classifies stern unsubscribe and removal request'
  );

  // 6. Manual Override Mode
  const overridden = await classifyInboundReply({
    subject: 'Generic text',
    body: 'Just a regular note without obvious keywords.',
    overrideIntent: 'meeting_request',
  });
  assert(
    overridden.intent === 'meeting_request' && overridden.confidence === 1.0,
    'Respects explicit manual override intent with 100% confidence'
  );

  // 7. Metadata Extraction: Alternative Contact
  const delegation = await classifyInboundReply({
    subject: 'Re: Discussion',
    body: 'I am not the right person for this. Please reach out to Sarah Connor at sarah@cyberdyne.io.',
  });
  assert(
    Boolean(delegation.extractedDetails?.alternativeContact),
    'Extracts alternative contact person and email from delegation response'
  );

  return { passed, failed };
}

if (process.argv[1]?.endsWith('reply-classifier.test.ts')) {
  runReplyClassifierUnitTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
