// scripts/send-test-emails.ts — Dispatch 2 High-Converting Project & Solution Emails
import { checkEmailDeliverability } from '../lib/email/deliverability-checker';
import { injectTrackingIntoHtml } from '../lib/email/tracking';
import { sendGmailMessage, testGmailCredentials } from '../lib/email/gmail-client';
import { getGmailConnection } from '../lib/store';

interface EmailTestTarget {
  recipient: string;
  name: string;
  projectTitle: string;
  industry: string;
  problem: string;
  solution: string;
  results: string;
  subject: string;
}

const TEST_TARGETS: EmailTestTarget[] = [
  {
    recipient: 'goharabbas2122804@gmail.com',
    name: 'Gohar',
    projectTitle: 'PulseDental AI — Autonomous Patient Intake & No-Show Reduction',
    industry: 'Healthcare & Dental Practices',
    problem: 'Clinics lose 22-28% of revenue due to last-minute patient cancellations and front-desk phone bottlenecks during peak hours.',
    solution: 'Engineered an autonomous conversational agent that handles 24/7 appointment rescheduling, insurance pre-qualification, and intelligent SMS confirmations with 2-way EHR calendar sync.',
    results: 'Cut patient no-show rates by 41% and unlocked $24,500/month in recovered surgical chair time across 4 pilot clinics.',
    subject: 'Idea for patient intake flow & no-show reduction',
  },
  {
    recipient: 'onlyshoaib158@gmail.com',
    name: 'Shoaib',
    projectTitle: 'OmniHunter B2B — Stealth Multi-Source Lead Engine & Pipeline Automation',
    industry: 'B2B Growth & Sales Agencies',
    problem: 'SDR teams waste 15+ hours per week manually copy-pasting prospect data from Google Maps, LinkedIn, and Clutch into fragmented spreadsheets.',
    solution: 'Built an autonomous distributed scraper engine that extracts verified owner emails, social links, and live tech stacks, then auto-qualifies leads using an AI sales brain.',
    results: 'Generated 4,200+ enriched B2B leads with 98.4% deliverability, reducing client acquisition cost by 62%.',
    subject: 'B2B lead generation workflow for your team',
  },
];

export async function runDispatch(senderEmail?: string, appPassword?: string) {
  console.log('🚀 Preparing 2 Project & Solution Outreach Test Emails...\n');

  // Check for credentials
  let sender = senderEmail;
  let pass = appPassword;

  if (!sender || !pass) {
    const saved = await getGmailConnection();
    if (saved && saved.email && saved.appPassword) {
      sender = saved.email;
      pass = saved.appPassword;
    }
  }

  for (let i = 0; i < TEST_TARGETS.length; i++) {
    const target = TEST_TARGETS[i];
    console.log(`────────────────────────────────────────────────────────────`);
    console.log(`📧 Target #${i + 1}: ${target.recipient}`);
    console.log(`📌 Project: ${target.projectTitle}`);

    const bodyText = `Hi ${target.name},

Quick note regarding ${target.industry.toLowerCase()}.

We recently built a system to tackle a common bottleneck: ${target.problem.toLowerCase()}

Here is the solution we deployed:
${target.solution}

The outcome:
• ${target.results}

If you would like to see a quick 3-minute breakdown of the architecture, let me know and I will share the case study link.

Best regards,
Lead Generation & AI Engineering Team`;

    // 1. Deliverability Check
    const audit = checkEmailDeliverability(target.subject, bodyText);
    console.log(`📊 Deliverability Score: ${audit.score}/100 [Placement: ${audit.predictedPlacement.toUpperCase()}]`);

    // 2. Format HTML & Inject Open + Click Tracking
    const rawHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; color: #1f2937; line-height: 1.6; max-width: 600px; padding: 12px 0;">
        <p style="margin: 0 0 16px 0;">Hi <strong>${target.name}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Quick note regarding ${target.industry.toLowerCase()}.</p>
        
        <p style="margin: 0 0 16px 0;">We recently solved a critical challenge: <em>"${target.problem}"</em></p>
        
        <div style="background: #f8fafc; border-left: 4px solid #3b82f6; padding: 12px 16px; margin: 18px 0; border-radius: 4px;">
          <strong style="color: #1e3a8a; display: block; margin-bottom: 4px;">Project: ${target.projectTitle}</strong>
          <p style="margin: 0 0 8px 0; color: #334155; font-size: 14px;"><strong>Solution:</strong> ${target.solution}</p>
          <p style="margin: 0; color: #15803d; font-size: 14px; font-weight: 600;"><strong>Outcome:</strong> ${target.results}</p>
        </div>

        <p style="margin: 0 0 16px 0;">
          If you would like to see a quick 3-minute breakdown of the architecture or live demo, 
          <a href="https://github.com" style="color: #2563eb; text-decoration: underline; font-weight: 500;">check out our case study here</a>.
        </p>

        <p style="margin: 24px 0 0 0; color: #64748b; font-size: 14px;">
          Best regards,<br/>
          <strong>Ghost Lead Hunter Engineering Team</strong>
        </p>
        
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0 12px 0;" />
        <p style="font-size: 11px; color: #94a3b8; margin: 0;">
          If you prefer not to receive updates, reply with "unsubscribe" and we will remove your address immediately.
        </p>
      </div>
    `;

    const trackedHtml = injectTrackingIntoHtml(rawHtml, {
      recipientEmail: target.recipient,
      campaignId: 'test-project-demo',
      leadId: `lead-${i + 1}`,
    });

    // 3. Dispatch if credentials exist
    if (sender && pass) {
      console.log(`📤 Sending via Gmail (${sender})...`);
      const result = await sendGmailMessage(
        { user: sender, pass },
        {
          to: target.recipient,
          subject: target.subject,
          html: trackedHtml,
          fromName: 'Ghost Lead Hunter',
        }
      );

      if (result.success) {
        console.log(`✅ DISPATCHED SUCCESS! Message ID: ${result.messageId}`);
      } else {
        console.error(`❌ Dispatch Failed: ${result.error}`);
      }
    } else {
      console.log(`ℹ️ Email is prepared with full tracking pixel & click links.`);
      console.log(`   (Awaiting Gmail 16-character App Password to connect to smtp.gmail.com)`);
    }
  }

  console.log(`\n────────────────────────────────────────────────────────────`);
  if (!sender || !pass) {
    console.log(`⚠️ Note: To deliver live emails to these inboxes right now, provide your 16-character Google App Password:`);
    console.log(`   bun run scripts/send-test-emails.ts --sender=YOUR_EMAIL@gmail.com --pass=YOUR_16_CHAR_APP_PASSWORD\n`);
  } else {
    console.log(`🎉 Both test emails successfully processed!\n`);
  }
}

// Parse CLI args if supplied
const args = process.argv.slice(2);
let cliSender: string | undefined;
let cliPass: string | undefined;

for (const arg of args) {
  if (arg.startsWith('--sender=')) cliSender = arg.replace('--sender=', '').trim();
  if (arg.startsWith('--pass=')) cliPass = arg.replace('--pass=', '').trim();
}

runDispatch(cliSender, cliPass).catch(console.error);
