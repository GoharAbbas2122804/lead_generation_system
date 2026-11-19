// tests/system/market-ladder-system.test.ts — End-to-End System-Level Integration Test Suite
import { createLead, getLeadById, getActivities } from '../../lib/store';
import { calculateLeadScore } from '../../lib/scoring';
import { analyzeHtmlTechStack } from '../../lib/scraper/tech-detector';
import { parseSpintax, countSpintaxVariations } from '../../lib/email/spintax';
import { isEmailSuppressed } from '../../lib/email/suppression';
import { POST as handleIncomingReply } from '../../app/api/webhooks/incoming-reply/route';

export async function runMarketLadderSystemTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Running Full Lead Lifecycle System Integration Test...');

  const timestamp = Date.now();
  const testProspectEmail = `ceo_${timestamp}@apexretailers.co`;
  const companyWebsite = 'https://apexretailers.co';

  // 1. Stage 1: Lead Ingestion & Profile Creation
  const newLead = await createLead({
    businessName: 'Apex Retailers Global',
    email: testProspectEmail,
    emails: [testProspectEmail, `support_${timestamp}@apexretailers.co`],
    website: companyWebsite,
    phone: '+1 415-555-8822',
    category: 'Ecommerce & Retail',
    city: 'Austin',
    state: 'TX',
    rating: 4.8,
    reviewCount: 38,
    stage: 'contacted',
    tags: ['retail-saas'],
  });
  assert(newLead.stage === 'contacted', 'Step 1: Lead successfully ingested into CRM in CONTACTED stage');

  // 2. Stage 2: Automated Website Tech Stack Analysis
  const mockStoreHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <script src="https://cdn.shopify.com/s/files/1/0000/theme.js"></script>
        <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
        <script type="application/ld+json">{"@context":"https://schema.org","@type":"OnlineStore"}</script>
      </head>
      <body>Apex Retailers Storefront</body>
    </html>
  `;
  const techReport = analyzeHtmlTechStack(mockStoreHtml, companyWebsite);
  assert(techReport.cms === 'Shopify', 'Step 2: Correctly identifies Shopify platform from website HTML');
  assert(
    techReport.opportunityPitchHook.length > 20,
    'Step 2: Generates customized pitch hook for cold email outbound'
  );

  // 3. Stage 3: Multi-Signal Lead Scoring Matrix
  const scoredProfile = calculateLeadScore({
    ...newLead,
    customFields: { techStack: techReport },
  });
  assert(
    scoredProfile.score >= 70,
    `Step 3: Lead score calculated at high tier (${scoredProfile.score}/100 - ${scoredProfile.tierLabel})`
  );

  // 4. Stage 4: Outbound Spintax Generation
  const coldTemplate = '{Hi|Hello} {{contactPerson|there}}, {saw|noticed} your {{businessName}} storefront in {{city}}. {Would love to connect|Are you open to a call}?';
  const outboundCopy = parseSpintax(coldTemplate);
  assert(
    countSpintaxVariations(coldTemplate) === 8,
    'Step 4: Calculates 8 unique Spintax combinations for deliverability'
  );
  assert(
    outboundCopy.includes('{{businessName}}'),
    'Step 4: Preserves variable tokens during Spintax resolution'
  );

  // 5. Stage 5: Autonomous Inbound Reply Webhook — Meeting Request
  const meetingRequestPayload = new Request('http://localhost:3000/api/webhooks/incoming-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: testProspectEmail,
      to: 'outreach@ghostlead.ai',
      subject: 'Re: Scaling your storefront conversion rate',
      body: "Hi team, thanks for reaching out. We are actually interested. Let's hop on a call tomorrow at 2pm. Here is our link: https://cal.com/apex-ceo/demo",
    }),
  });

  const webhookRes = await handleIncomingReply(meetingRequestPayload);
  const webhookData = (await webhookRes.json()) as {
    success: boolean;
    detectedIntent: string;
    stageTransition: { from: string; to: string };
  };

  assert(
    webhookData.success === true && webhookData.detectedIntent === 'meeting_request',
    'Step 5: Webhook classifies inbound meeting request'
  );

  // 6. Stage 6: Verify Autonomous Stage Transition & Activity Log
  const leadAfterMeeting = await getLeadById(newLead.id);
  assert(
    leadAfterMeeting?.stage === 'meeting',
    `Step 6: CRM autonomous pipeline advances lead to MEETING stage (actual: ${leadAfterMeeting?.stage})`
  );
  assert(
    leadAfterMeeting?.tags?.includes('meeting-ready') === true,
    'Step 6: Automatically adds meeting-ready tag to lead record'
  );

  const activities = await getActivities(newLead.id);
  assert(
    activities.some((act) => act.type === 'email_replied'),
    'Step 6: Activity timeline records email_replied event with intent metadata'
  );

  // 7. Stage 7: Inbound Reply Webhook — Subsequent Opt-Out
  const unsubscribePayload = new Request('http://localhost:3000/api/webhooks/incoming-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: testProspectEmail,
      to: 'outreach@ghostlead.ai',
      subject: 'Re: Follow-up',
      body: 'Actually, circumstances changed. Please unsubscribe me and remove our company from your mailing list.',
    }),
  });

  const unsubRes = await handleIncomingReply(unsubscribePayload);
  const unsubData = (await unsubRes.json()) as {
    success: boolean;
    detectedIntent: string;
  };

  assert(
    unsubData.success === true && unsubData.detectedIntent === 'unsubscribe',
    'Step 7: Webhook classifies unsubscribe opt-out intent'
  );

  // 8. Stage 8: Verify Global Suppression & Lead Stage Update
  const leadAfterUnsub = await getLeadById(newLead.id);
  assert(
    leadAfterUnsub?.stage === 'lost',
    `Step 8: Advances lead to LOST stage on unsubscribe (actual: ${leadAfterUnsub?.stage})`
  );
  assert(
    leadAfterUnsub?.tags?.includes('unsubscribed') === true,
    'Step 8: Tags lead with unsubscribed marker'
  );
  assert(
    isEmailSuppressed(testProspectEmail) === true,
    'Step 8: Registers email in global suppression registry preventing future outreach'
  );

  return { passed, failed };
}

if (process.argv[1]?.endsWith('market-ladder-system.test.ts')) {
  runMarketLadderSystemTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
