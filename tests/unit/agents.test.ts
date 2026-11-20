// tests/unit/agents.test.ts — Unit & ReAct Loop Tests for Ghost Scout & Ghost Closer Agents
import { agentTools } from '@/lib/agents/tools';
import { runGhostScout } from '@/lib/agents/ghost-scout';
import { runGhostCloser } from '@/lib/agents/ghost-closer';
import { createLead, getLeadById } from '@/lib/store';

export async function runAgentUnitTests(): Promise<{ passed: number; failed: number }> {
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

  console.log('  ▶ Testing Autonomous Agent Tool Registry...');

  // 1. Leadership Extraction Tool
  const sampleTeamHtml = `
    <h1>Meet Our Leadership</h1>
    <p>Dr. Sarah Jenkins, Lead Dentist & Practice Owner, has been serving the California area for 15 years.</p>
    <p>Marcus Vance, Managing Partner, oversees operational growth.</p>
  `;
  const leadershipResult = await agentTools.extract_leadership.execute({
    companyName: 'Apex Family Dental',
    text: sampleTeamHtml,
  });

  assert(leadershipResult.executives.length >= 1, 'Extracts at least one executive candidate');
  assert(leadershipResult.topCandidate.name.includes('Sarah Jenkins'), 'Detects Dr. Sarah Jenkins as top candidate');
  assert(leadershipResult.topCandidate.title.includes('Owner'), 'Identifies practice owner role accurately');

  // 2. Email Deliverability Tool
  const corporateEmail = await agentTools.verify_email_deliverability.execute({
    email: 's.jenkins@apexdental.com',
    domain: 'apexdental.com',
  });
  assert(corporateEmail.validSyntax === true, 'Validates valid corporate email syntax');
  assert(corporateEmail.isGenericAddress === false, 'Recognizes direct decision-maker mailbox');
  assert(corporateEmail.deliverabilityStatus === 'VERIFIED_DELIVERABLE', 'Assigns VERIFIED_DELIVERABLE status');

  const genericEmail = await agentTools.verify_email_deliverability.execute({
    email: 'info@apexdental.com',
    domain: 'apexdental.com',
  });
  assert(genericEmail.isGenericAddress === true, 'Flags info@ as generic catch-all');
  assert(genericEmail.deliverabilityStatus === 'GENERIC_CATCHALL', 'Deprecates generic catchall score');

  // 3. Tech Stack Opportunities Tool
  const techOpportunities = await agentTools.detect_tech_opportunities.execute({
    url: 'https://apexdental.com',
    htmlSample: '<html><body><script src="jquery-1.12.4.js"></script><p>Call us at 555-0192 to book an appointment.</p></body></html>',
  });
  assert(techOpportunities.painPoints.length >= 1, 'Flags technical conversion pain points');
  assert(
    techOpportunities.painPoints.some((p: string) => p.includes('Pixel') || p.includes('Appointment')),
    'Identifies missing retargeting pixel or instant appointment widget'
  );

  // 4. Second Brain Knowledge Base Tool
  const brainSearch = await agentTools.search_second_brain.execute({
    query: 'What is your pricing for website redesign and growth engines?',
  });
  assert(brainSearch.pricingOverview.includes('$2,500'), 'Extracts milestone pricing ($2,500 - $5,000) from Second Brain');
  assert(brainSearch.bookingLink.includes('cal.com'), 'Provides booking calendar link');

  // 5. Calendar Slots Tool
  const calendarSlots = await agentTools.check_calendar_slots.execute({ daysAhead: 5 });
  assert(calendarSlots.availableSlots.length >= 2, 'Generates real consultation time proposals');

  console.log('  ▶ Testing Ghost Scout (Deep Lead Enrichment Agent)...');
  // Seed mock lead in store
  const mockLead = await createLead({
    businessName: 'Apex Family Dental Studio',
    website: 'https://apexfamilydental.com',
    email: 'info@apexfamilydental.com',
    category: 'dentist',
    city: 'Los Angeles',
    stage: 'new',
    source: 'google_maps',
  });

  const scoutResult = await runGhostScout({
    leadId: mockLead.id,
    companyName: 'Apex Family Dental Studio',
    website: 'https://apexfamilydental.com',
    niche: 'dentist',
  });

  assert(scoutResult.success === true, 'Ghost Scout completes multi-turn ReAct loop');
  assert(scoutResult.steps.length >= 4, 'Executes complete research trajectory (min 4 turns)');
  assert(scoutResult.data?.decisionMaker !== undefined, 'Synthesizes decision maker profile');
  assert(scoutResult.data?.verifiedEmail !== undefined, 'Produces verified corporate email');
  assert(scoutResult.data?.pitchHook !== undefined, 'Extracts high-impact opportunity sales hook');

  // Verify lead was enriched in store
  const enrichedLead = await getLeadById(mockLead.id);
  assert(enrichedLead?.contactPerson !== undefined, 'Auto-updates CRM lead with decision-maker name');
  assert(Boolean(enrichedLead?.notes?.includes('Ghost Scout')), 'Appends agent evidence audit log to CRM notes');

  console.log('  ▶ Testing Ghost Closer (Autonomous Inbound SDR Agent)...');
  const closerResult = await runGhostCloser({
    leadId: mockLead.id,
    companyName: 'Apex Family Dental Studio',
    leadName: enrichedLead?.contactPerson,
    incomingReplyText: 'Sounds great. How much does this cost and when can we jump on a call?',
  });

  assert(closerResult.success === true, 'Ghost Closer completes objection/inbound triage');
  assert(closerResult.data?.draftedReply.includes('$2,500'), 'Answers pricing objection citing Second Brain knowledge');
  assert(closerResult.data?.proposedSlots.length >= 1, 'Proposes specific consultation slots in drafted reply');
  assert(closerResult.data?.recommendedStage === 'meeting', 'Recommends advancing CRM pipeline stage to [meeting]');

  return { passed, failed };
}
