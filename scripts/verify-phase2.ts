// scripts/verify-phase2.ts — Comprehensive Phase 2 Autonomous AI CRM & Intelligence Verification
import { classifyInboundReply } from '../lib/email/reply-classifier';
import { isEmailSuppressed, suppressEmail, normalizeEmail } from '../lib/email/suppression';
import { analyzeHtmlTechStack } from '../lib/scraper/tech-detector';
import { calculateLeadScore } from '../lib/scoring';
import { createLead, getLeadById, getActivities } from '../lib/store';
import { POST as handleIncomingReply } from '../app/api/webhooks/incoming-reply/route';

async function runVerification() {
  console.log('====================================================');
  console.log('🧪 Starting Market Ladder Phase 2 Verification Suite');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      if (detail) console.error(`     Detail: ${detail}`);
      failed++;
    }
  }

  // --------------------------------------------------------------------------
  // TEST SUITE 1: Autonomous Reply Intent Classifier
  // --------------------------------------------------------------------------
  console.log('📋 Test Suite 1: Inbound Reply Intent Classifier');

  const meetingReply = await classifyInboundReply({
    subject: 'Re: Scaling your inbound pipeline',
    body: "Hi team, thanks for reaching out. Let's hop on a call tomorrow at 3pm to discuss this further. Feel free to book directly on my calendar: https://cal.com/john-acme/15min",
  });
  assert(
    meetingReply.intent === 'meeting_request' && meetingReply.confidence >= 0.9,
    'Classifies meeting request with Cal.com / hop on a call correctly',
    `Got ${meetingReply.intent} (${meetingReply.confidence})`
  );

  const interestedReply = await classifyInboundReply({
    subject: 'Re: Agency software partnerships',
    body: 'Hey Gohar, this sounds interesting. Could you send over more details on your pricing packages and some portfolio examples?',
  });
  assert(
    interestedReply.intent === 'interested' && interestedReply.confidence >= 0.85,
    'Classifies positive interest inquiry with pricing request',
    `Got ${interestedReply.intent} (${interestedReply.confidence})`
  );

  const notInterestedReply = await classifyInboundReply({
    subject: 'Re: Partnership query',
    body: 'Thanks for reaching out, but we already have an agency handling this and are not interested at this time. Pass on this.',
  });
  assert(
    notInterestedReply.intent === 'not_interested',
    'Classifies explicit rejection / already have vendor pattern',
    `Got ${notInterestedReply.intent}`
  );

  const oooReply = await classifyInboundReply({
    subject: 'Automatic reply: Out of Office',
    body: 'I am currently out of the office on annual leave with limited access to email. I will reply when I return next Tuesday.',
  });
  assert(
    oooReply.intent === 'out_of_office',
    'Classifies out-of-office auto-reply',
    `Got ${oooReply.intent}`
  );

  const unsubReply = await classifyInboundReply({
    subject: 'Re: Cold outreach',
    body: 'Please unsubscribe me and remove my email from your database immediately. Do not contact us again.',
  });
  assert(
    unsubReply.intent === 'unsubscribe',
    'Classifies explicit unsubscribe / remove request',
    `Got ${unsubReply.intent}`
  );

  // --------------------------------------------------------------------------
  // TEST SUITE 2: Global Suppression Registry
  // --------------------------------------------------------------------------
  console.log('\n📋 Test Suite 2: Global Email Suppression & Opt-Out Registry');

  const testEmail = 'optout-prospect@targetcorp.io';
  assert(
    isEmailSuppressed(testEmail) === false,
    'Pre-condition: Email is not suppressed initially'
  );

  await suppressEmail(testEmail, 'unsubscribe');
  assert(
    isEmailSuppressed(testEmail) === true,
    'Email is marked as suppressed after opt-out'
  );

  assert(
    isEmailSuppressed(`"John Doe" <${testEmail.toUpperCase()}>`) === true,
    'Suppression check handles full name formatting and case insensitivity'
  );

  // --------------------------------------------------------------------------
  // TEST SUITE 3: Website Tech-Stack & Opportunity Detector
  // --------------------------------------------------------------------------
  console.log('\n📋 Test Suite 3: Website Tech-Stack & Opportunity Detector');

  const mockWpHtml = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link rel="stylesheet" href="/wp-content/themes/custom-theme/style.css">
        <script src="/wp-includes/js/jquery/jquery.min.js"></script>
        <!-- No Meta Pixel or Schema included -->
      </head>
      <body>
        <h1>Apex Dental Clinic</h1>
      </body>
    </html>
  `;
  const wpReport = analyzeHtmlTechStack(mockWpHtml, 'https://apexdental.com');
  assert(
    wpReport.cms === 'WordPress',
    'Identifies WordPress from wp-content / wp-includes signatures',
    `Detected CMS: ${wpReport.cms}`
  );
  assert(
    wpReport.detectedPainPoints.some((p) => p.includes('Meta Pixel')),
    'Flags missing Meta Pixel retargeting pain point'
  );
  assert(
    Boolean(wpReport.opportunityPitchHook && wpReport.opportunityPitchHook.includes('WordPress')),
    'Generates high-converting pitch hook specifically referencing WordPress'
  );

  const mockShopifyHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <script src="https://cdn.shopify.com/s/files/theme.js"></script>
        <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
        <script src="https://www.googletagmanager.com/gtag/js?id=G-12345678"></script>
        <script type="application/ld+json">{"@context":"https://schema.org","@type":"Store"}</script>
      </head>
      <body>Shopify Store</body>
    </html>
  `;
  const shopifyReport = analyzeHtmlTechStack(mockShopifyHtml, 'https://moderngear.shop');
  assert(
    shopifyReport.cms === 'Shopify',
    'Identifies Shopify ecommerce platform',
    `Detected CMS: ${shopifyReport.cms}`
  );
  assert(
    shopifyReport.analytics.includes('Meta Pixel') && shopifyReport.analytics.includes('Google Analytics 4'),
    'Identifies active Meta Pixel and GA4 tracking script'
  );
  assert(
    shopifyReport.hasSchemaJsonLd === true,
    'Confirms present Schema JSON-LD rich data'
  );

  // --------------------------------------------------------------------------
  // TEST SUITE 4: Multi-Signal Lead Scoring Matrix (0–100)
  // --------------------------------------------------------------------------
  console.log('\n📋 Test Suite 4: Multi-Signal ICP Lead Scoring Engine');

  const eliteLead = {
    businessName: 'Vanguard Dynamics',
    email: 'founders@vanguard.io',
    emails: ['founders@vanguard.io', 'support@vanguard.io'],
    phone: '+1 415-555-0199',
    website: 'https://vanguard.io',
    isEmailVerified: true,
    rating: 4.9,
    reviewCount: 88,
    contactPerson: 'David Chen',
    linkedin: 'https://linkedin.com/company/vanguard-dynamics',
    customFields: {
      techStack: {
        cms: 'Shopify',
        analytics: ['Meta Pixel', 'Google Analytics 4'],
      },
    },
  };
  const eliteScore = calculateLeadScore(eliteLead);
  assert(
    eliteScore.score >= 80 && eliteScore.tier === 'hot',
    `Elite lead receives Tier 1 hot score (Scored: ${eliteScore.score}/100)`,
    `Factors: ${JSON.stringify(eliteScore.factors.map((f) => `${f.category}: ${f.points}`))}`
  );

  const coldLead = {
    businessName: 'Unverified Entity',
    email: 'unverified@nomail.xyz',
    isEmailVerified: false,
    rating: 0,
    reviewCount: 0,
  };
  const coldScore = calculateLeadScore(coldLead);
  assert(
    coldScore.score < 30 && coldScore.tier === 'cold',
    `Incomplete lead receives Tier 4 cold score (Scored: ${coldScore.score}/100)`
  );

  // --------------------------------------------------------------------------
  // TEST SUITE 5: Inbound Reply Webhook Live Simulation
  // --------------------------------------------------------------------------
  console.log('\n📋 Test Suite 5: Inbound Reply Webhook Execution');

  const testProspectEmail = `ceo_${Date.now()}@nexustech.co`;
  const createdLead = await createLead({
    businessName: 'Nexus Tech Innovations',
    email: testProspectEmail,
    stage: 'contacted',
    tags: ['ai-saas'],
  });

  assert(
    createdLead.stage === 'contacted',
    'Created test lead initially in contacted stage'
  );

  // 1. Simulate inbound meeting request webhook call
  const meetingWebhookReq = new Request('http://localhost:3000/api/webhooks/incoming-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: testProspectEmail,
      to: 'outreach@ghostlead.ai',
      subject: 'Re: Quick question regarding your software',
      body: "Hi team, we would love to see a demo. Let's talk tomorrow at 2pm. Here is our calendar: https://calendly.com/nexus-ceo/demo",
    }),
  });

  const webhookResponse = await handleIncomingReply(meetingWebhookReq);
  const webhookData = (await webhookResponse.json()) as {
    success: boolean;
    detectedIntent: string;
    stageTransition: { from: string; to: string };
  };

  assert(
    webhookData.success === true && webhookData.detectedIntent === 'meeting_request',
    'Webhook processes meeting request successfully',
    `Detected: ${webhookData.detectedIntent}`
  );

  const updatedLeadAfterMeeting = await getLeadById(createdLead.id);
  assert(
    updatedLeadAfterMeeting?.stage === 'meeting' &&
      updatedLeadAfterMeeting.tags?.includes('meeting-ready'),
    'Autonomous CRM advances lead stage to MEETING with meeting-ready tag',
    `Lead stage is ${updatedLeadAfterMeeting?.stage}`
  );

  // 2. Check CRM Activity log
  const activities = await getActivities(createdLead.id);
  assert(
    activities.some((act) => act.type === 'email_replied' && act.description.includes('MEETING_REQUEST')),
    'CRM Activity timeline records autonomous reply event'
  );

  // --------------------------------------------------------------------------
  // FINAL SCORECARD
  // --------------------------------------------------------------------------
  console.log('\n====================================================');
  console.log(`📊 Phase 2 Verification Completed: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

void runVerification();
