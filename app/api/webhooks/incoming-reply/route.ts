import { NextResponse } from 'next/server';
import { getLeads, updateLead, addActivity, type LeadRecord } from '@/lib/store';
import { classifyInboundReply, type ReplyIntent } from '@/lib/email/reply-classifier';
import { normalizeEmail, suppressEmail } from '@/lib/email/suppression';
import { runGhostCloser } from '@/lib/agents/ghost-closer';

export interface InboundReplyPayload {
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp?: string;
  replyTypeOverride?: ReplyIntent;
}

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as Partial<InboundReplyPayload>;

    const from = typeof payload.from === 'string' ? payload.from : '';
    const to = typeof payload.to === 'string' ? payload.to : '';
    const subject = typeof payload.subject === 'string' ? payload.subject : '(No Subject)';
    const body = typeof payload.body === 'string' ? payload.body : '';
    const overrideIntent = payload.replyTypeOverride;

    if (!from || !body) {
      return NextResponse.json(
        { error: 'Missing required fields: from and body are mandatory.' },
        { status: 400 }
      );
    }

    const cleanSender = normalizeEmail(from);
    const cleanRecipient = normalizeEmail(to);

    // 1. Run Autonomous Intent Classification
    const classification = await classifyInboundReply({
      subject,
      body,
      overrideIntent,
    });

    // 2. Locate Matching Lead in Store / Database
    const leads = await getLeads();
    const matchedLead = leads.find((l) => {
      const primaryEmail = normalizeEmail(l.email);
      if (primaryEmail && (primaryEmail === cleanSender || primaryEmail === cleanRecipient)) {
        return true;
      }
      if (Array.isArray(l.emails)) {
        return l.emails.some((em) => {
          const norm = normalizeEmail(em);
          return norm && (norm === cleanSender || norm === cleanRecipient);
        });
      }
      return false;
    });

    let previousStage = 'new';
    let nextStage: LeadRecord['stage'] = 'engaged';
    let actionTaken = classification.recommendedAction;

    if (matchedLead) {
      previousStage = matchedLead.stage;

      // Determine next pipeline stage
      switch (classification.intent) {
        case 'meeting_request':
          nextStage = 'meeting';
          break;
        case 'interested':
          // If already in meeting/proposal/negotiation/won, preserve advanced status
          if (['meeting', 'proposal', 'negotiation', 'won'].includes(previousStage)) {
            nextStage = previousStage as LeadRecord['stage'];
          } else {
            nextStage = 'engaged';
          }
          break;
        case 'not_interested':
          nextStage = 'lost';
          break;
        case 'out_of_office':
          nextStage = matchedLead.stage; // Maintain current stage
          break;
        case 'unsubscribe':
          nextStage = 'lost';
          break;
        default:
          nextStage = matchedLead.stage;
      }

      // Handle tags
      const currentTags = Array.isArray(matchedLead.tags) ? [...matchedLead.tags] : [];
      if (classification.intent === 'out_of_office' && !currentTags.includes('ooo')) {
        currentTags.push('ooo');
      }
      if (classification.intent === 'unsubscribe' && !currentTags.includes('unsubscribed')) {
        currentTags.push('unsubscribed');
      }
      if (classification.intent === 'meeting_request' && !currentTags.includes('meeting-ready')) {
        currentTags.push('meeting-ready');
      }

      // If unsubscribed, add to global suppression list
      if (classification.intent === 'unsubscribe') {
        await suppressEmail(cleanSender, 'unsubscribe', matchedLead.id);
      }

      // If interested or meeting request, run Ghost Closer to consult Second Brain and draft objection/meeting reply
      let closerOutput: any = null;
      if (['meeting_request', 'interested'].includes(classification.intent)) {
        try {
          const closerResult = await runGhostCloser({
            leadId: matchedLead.id,
            companyName: matchedLead.businessName,
            leadName: matchedLead.contactPerson,
            incomingReplyText: body,
          });
          closerOutput = closerResult.data;
        } catch (closerErr) {
          console.error('Ghost Closer execution warning:', closerErr);
        }
      }

      // Update lead in database & store
      await updateLead(matchedLead.id, {
        stage: nextStage,
        tags: currentTags,
        lastContactedAt: new Date().toISOString(),
        notes:
          (matchedLead.notes ? matchedLead.notes + '\n\n' : '') +
          `[${new Date().toISOString()}] INBOUND REPLY (${classification.intent.toUpperCase()}):\n"${body.slice(0, 300)}"` +
          (closerOutput?.draftedReply ? `\n\n[GHOST CLOSER AUTO-DRAFT]:\n"${closerOutput.draftedReply}"` : ''),
      });

      // Log CRM Activity Record
      await addActivity({
        leadId: matchedLead.id,
        type: 'email_replied',
        description: `Prospect reply classified as ${classification.intent.toUpperCase()} (${Math.round(classification.confidence * 100)}%): "${subject}"`,
        metadata: {
          from,
          to,
          subject,
          detectedIntent: classification.intent,
          confidence: classification.confidence,
          reasoning: classification.reasoning,
          stageTransition: {
            from: previousStage,
            to: nextStage,
          },
          closerDraft: closerOutput?.draftedReply || null,
          snippet: body.slice(0, 200),
        },
      });

      actionTaken = `Advanced pipeline stage from ${previousStage} to ${nextStage}.${closerOutput ? ' Ghost Closer drafted meeting response.' : ''} Logged activity.`;
    } else {
      // If email has unsubscribe intent but no direct lead matched, still suppress email
      if (classification.intent === 'unsubscribe') {
        await suppressEmail(cleanSender, 'unsubscribe');
      }

      actionTaken = 'Analyzed reply without matching an existing lead in the CRM.';
    }

    return NextResponse.json({
      success: true,
      leadId: matchedLead?.id,
      businessName: matchedLead?.businessName,
      detectedIntent: classification.intent,
      confidence: classification.confidence,
      reasoning: classification.reasoning,
      stageTransition: {
        from: previousStage,
        to: nextStage,
      },
      actionTaken,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error handling incoming reply webhook';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
