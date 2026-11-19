// lib/email/reply-classifier.ts — Autonomous Inbound Prospect Reply Intent Classifier
export type ReplyIntent = 'meeting_request' | 'interested' | 'not_interested' | 'out_of_office' | 'unsubscribe';

export interface ClassificationResult {
  intent: ReplyIntent;
  confidence: number;
  reasoning: string;
  recommendedAction: string;
  extractedDetails?: {
    proposedTimes?: string[];
    alternativeContact?: string;
  };
}

const INTENT_PATTERNS: Array<{
  intent: ReplyIntent;
  patterns: RegExp[];
  confidence: number;
  action: string;
}> = [
  {
    intent: 'unsubscribe',
    confidence: 0.98,
    action: 'Suppress email immediately, tag lead as unsubscribed, and mark deal as lost.',
    patterns: [
      /\bunsubscribe\b/i,
      /\bremove\s+(me|us|my\s+email|this\s+address)\b/i,
      /\bstop\s+emailing\b/i,
      /\bdo\s+not\s+contact\b/i,
      /\btake\s+(me|us)\s+off\b/i,
      /\bopt\s*-?\s*out\b/i,
      /\bcease\s+and\s+desist\b/i,
      /\bnever\s+contact\b/i,
      /\breport\w*\s+as\s+spam\b/i,
      /\bdelete\s+my\s+(data|info|email)\b/i,
    ],
  },
  {
    intent: 'out_of_office',
    confidence: 0.96,
    action: 'Tag lead as OOO, snooze follow-ups, and resume outreach after returned date.',
    patterns: [
      /\bout\s+of\s+(the\s+)?office\b/i,
      /\bautomatic\s+reply\b/i,
      /\bauto-?\s*reply\b/i,
      /\baway\s+from\s+(my\s+)?(desk|office)\b/i,
      /\bon\s+(annual\s+|maternity\s+|paternity\s+|medical\s+)?leave\b/i,
      /\breturning\s+on\b/i,
      /\bback\s+in\s+the\s+office\b/i,
      /\blimited\s+access\s+to\s+(my\s+)?email\b/i,
      /\bwill\s+reply\s+when\s+I\s+return\b/i,
    ],
  },
  {
    intent: 'meeting_request',
    confidence: 0.94,
    action: 'Advance stage to MEETING, generate prep dossier, and alert account executive.',
    patterns: [
      /calendly\.com/i,
      /cal\.com/i,
      /\blet'?s\s+(talk|chat|connect|speak|jump\s+on\s+a\s+call)\b/i,
      /\bhop\s+on\s+a\s+call\b/i,
      /\bfree\s+(this|next|tomorrow|monday|tuesday|wednesday|thursday|friday|at\s+\d)/i,
      /\bschedule\s+a\s+(call|time|meeting|demo)\b/i,
      /\bsend\s+(me\s+)?a\s+(calendar\s+)?invite\b/i,
      /zoom\.us\/j\//i,
      /meet\.google\.com\//i,
      /\bgive\s+me\s+a\s+call\b/i,
      /\bwhat\s+time\s+(works|are\s+you\s+free)\b/i,
      /\bhow\s+does\s+(tomorrow|next\s+week|monday|tuesday|wednesday|thursday|friday)\s+look\b/i,
      /\bset\s+up\s+a\s+time\b/i,
      /\bbook\s+a\s+slot\b/i,
    ],
  },
  {
    intent: 'interested',
    confidence: 0.90,
    action: 'Advance stage to ENGAGED, send service deck/case study, and trigger follow-up.',
    patterns: [
      /\btell\s+me\s+more\b/i,
      /\bsend\s+(more\s+)?(info|information|details|pricing|deck|case\s+studies|portfolio)\b/i,
      /\bhow\s+much\s+(does\s+it\s+cost|is\s+it)\b/i,
      /\bwhat\s+are\s+your\s+(rates|prices|packages)\b/i,
      /\bsounds\s+(interesting|promising|great|good|like\s+a\s+fit)\b/i,
      /\bwould\s+love\s+to\s+(learn|hear|see)\s+more\b/i,
      /\bshare\s+(some\s+)?(examples|portfolio|details)\b/i,
      /\bdefinitely\s+interested\b/i,
      /\bcan\s+you\s+send\b/i,
      /\bcurious\s+about\b/i,
    ],
  },
  {
    intent: 'not_interested',
    confidence: 0.92,
    action: 'Advance stage to LOST, record reason in CRM, and halt further follow-up sequences.',
    patterns: [
      /\bnot\s+interested\b/i,
      /\bno\s+thanks\b/i,
      /\bno\s+thank\s+you\b/i,
      /\bwe('?re|\s+are)\s+(good|all\s+set)\b/i,
      /\balready\s+have\s+(a\s+|an\s+)?(solution|vendor|agency|team|partner|system)\b/i,
      /\bnot\s+at\s+this\s+time\b/i,
      /\bpass\s+on\s+this\b/i,
      /\bbad\s+timing\b/i,
      /\bnot\s+looking\s+for\b/i,
      /\bno\s+need\b/i,
      /\bnot\s+a\s+priority\b/i,
    ],
  },
];

/**
 * Extracts auxiliary context such as proposed meeting times and alternative contacts.
 */
function extractReplyMetadata(text: string): { proposedTimes?: string[]; alternativeContact?: string } | undefined {
  const proposedTimes: string[] = [];
  const timeRegex = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|next week)\b(?:\s+(?:at|around)?\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?))?/gi;
  let match: RegExpExecArray | null;
  while ((match = timeRegex.exec(text)) !== null) {
    const timeSnippet = match[0].trim();
    if (!proposedTimes.includes(timeSnippet)) {
      proposedTimes.push(timeSnippet);
    }
  }

  let alternativeContact: string | undefined;
  const altContactMatch = text.match(/(?:reach out to|contact|loop in|forward(?:ed)? to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?(?:\s+(?:at|via)\s+[\w.-]+@[\w.-]+\.\w+)?)/i);
  if (altContactMatch) {
    alternativeContact = altContactMatch[1].trim();
  }

  if (proposedTimes.length === 0 && !alternativeContact) {
    return undefined;
  }

  return {
    proposedTimes: proposedTimes.length > 0 ? proposedTimes : undefined,
    alternativeContact,
  };
}

/**
 * Classifies an inbound reply email into high-fidelity CRM sales intent.
 */
export async function classifyInboundReply(params: {
  subject: string;
  body: string;
  overrideIntent?: ReplyIntent;
}): Promise<ClassificationResult> {
  const { subject, body, overrideIntent } = params;
  const combinedText = `${subject}\n${body}`.trim();
  const extractedDetails = extractReplyMetadata(combinedText);

  // 1. Explicit override (e.g. from human triage or test fixtures)
  if (overrideIntent) {
    const matchedCategory = INTENT_PATTERNS.find((item) => item.intent === overrideIntent);
    return {
      intent: overrideIntent,
      confidence: 1.0,
      reasoning: `Manual or webhook override specified intent as '${overrideIntent}'.`,
      recommendedAction: matchedCategory?.action || 'Handle prospect inquiry.',
      extractedDetails,
    };
  }

  // 2. Fast Heuristic Multi-Pattern Matching (High Precision)
  for (const item of INTENT_PATTERNS) {
    for (const pattern of item.patterns) {
      if (pattern.test(combinedText)) {
        return {
          intent: item.intent,
          confidence: item.confidence,
          reasoning: `Matched high-confidence intent pattern '${pattern.source}'.`,
          recommendedAction: item.action,
          extractedDetails,
        };
      }
    }
  }

  // 3. Fallback: Short negative sentiment check
  const lower = combinedText.toLowerCase();
  if (lower.includes('no') && (lower.includes('thanks') || lower.includes('busy') || lower.includes('pass'))) {
    return {
      intent: 'not_interested',
      confidence: 0.85,
      reasoning: 'Detected conversational decline pattern.',
      recommendedAction: 'Advance stage to LOST and record rejection.',
      extractedDetails,
    };
  }

  // 4. Default fallback: Prospect replied with questions/general text -> treat as Interested
  return {
    intent: 'interested',
    confidence: 0.70,
    reasoning: 'Inbound response received without negative indicators; treated as engaged lead.',
    recommendedAction: 'Advance stage to ENGAGED and follow up with tailored service proposal.',
    extractedDetails,
  };
}
