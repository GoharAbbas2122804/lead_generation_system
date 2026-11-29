// lib/email/gmail-inbox-sync.ts — Gmail IMAP (imapflow) Inbound Reply Fetcher & CRM Sync Engine
import { ImapFlow } from 'imapflow';
import { cleanAppPassword, type GmailCredentials } from './gmail-client';
import { classifyInboundReply, type ClassificationResult } from './reply-classifier';
import { getLeads, updateLead, addActivity, type LeadRecord } from '@/lib/store';
import { suppressEmail } from './suppression';

export interface InboundEmailMessage {
  uid?: string;
  from: string;
  fromEmail: string;
  fromName?: string;
  subject: string;
  date: string;
  messageId?: string;
  inReplyTo?: string;
  bodyText: string;
}

export interface SyncReplyResult {
  message: InboundEmailMessage;
  matchedLead?: {
    id: string;
    businessName: string;
    previousStage: string;
    newStage: string;
  };
  classification: ClassificationResult;
}

export interface GmailSyncReport {
  success: boolean;
  inbox: string;
  unreadCount: number;
  repliesProcessed: number;
  matches: SyncReplyResult[];
  errors: string[];
  isSimulated?: boolean;
}

/**
 * Extracts a clean email address from a MIME header line: "John Doe <john@acme.com>" -> "john@acme.com"
 */
export function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/) || raw.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  return match ? match[1].toLowerCase().trim() : raw.toLowerCase().trim();
}

/**
 * Parses raw RFC 822 email headers and body text
 */
export function parseRawEmailHeadersAndBody(rawMessage: string): InboundEmailMessage {
  const parts = rawMessage.split(/\r?\n\r?\n/);
  const headerBlock = parts[0] || '';
  const bodyText = parts.slice(1).join('\n\n').trim();

  const getHeader = (name: string): string => {
    const regex = new RegExp(`^${name}:\\s*(.+)$`, 'im');
    const match = headerBlock.match(regex);
    return match ? match[1].trim() : '';
  };

  const rawFrom = getHeader('From');
  const subject = getHeader('Subject') || '(No Subject)';
  const date = getHeader('Date') || new Date().toISOString();
  const messageId = getHeader('Message-ID');
  const inReplyTo = getHeader('In-Reply-To');

  const fromEmail = extractEmailAddress(rawFrom);
  const fromName = rawFrom.replace(/<[^>]+>/, '').trim() || undefined;

  const cleanBody = bodyText
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    from: rawFrom,
    fromEmail,
    fromName,
    subject,
    date,
    messageId,
    inReplyTo,
    bodyText: cleanBody || bodyText.substring(0, 500),
  };
}

/**
 * Fetches unread messages from imap.gmail.com:993 using imapflow.
 */
async function fetchUnreadGmailMessagesViaImapFlow(
  credentials: GmailCredentials,
  limit = 15
): Promise<InboundEmailMessage[]> {
  const cleanPass = cleanAppPassword(credentials.pass);
  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: credentials.user.trim(),
      pass: cleanPass,
    },
    logger: false,
    connectionTimeout: 15000,
    greetingTimeout: 10000,
  });

  const messages: InboundEmailMessage[] = [];

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');

    try {
      const searchResult = await client.search({ seen: false }, { uid: true });
      const uids = Array.isArray(searchResult) ? searchResult.slice(-limit) : [];

      if (uids.length > 0) {
        for await (const msg of client.fetch(uids, { uid: true, envelope: true, source: true }, { uid: true })) {
          try {
            const rawSource = msg.source ? msg.source.toString('utf8') : '';
            if (rawSource) {
              const parsed = parseRawEmailHeadersAndBody(rawSource);
              parsed.uid = String(msg.uid);
              if (parsed.fromEmail && parsed.fromEmail.includes('@')) {
                messages.push(parsed);
                continue;
              }
            }

            // Fallback to envelope metadata if raw source wasn't parsed
            const fromAddr = msg.envelope?.from?.[0];
            if (fromAddr?.address) {
              messages.push({
                uid: String(msg.uid),
                from: fromAddr.name ? `${fromAddr.name} <${fromAddr.address}>` : fromAddr.address,
                fromEmail: fromAddr.address.toLowerCase(),
                fromName: fromAddr.name || undefined,
                subject: msg.envelope?.subject || '(No Subject)',
                date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : new Date().toISOString(),
                messageId: msg.envelope?.messageId || undefined,
                inReplyTo: msg.envelope?.inReplyTo || undefined,
                bodyText: '',
              });
            }
          } catch {
            // Skip malformed message
          }
        }
      }
    } finally {
      lock.release();
    }

    await client.logout();
    return messages;
  } catch (err) {
    try {
      client.close();
    } catch {}
    throw err;
  }
}

/**
 * Returns mock/simulated replies for demonstration or developer testing without needing live emails
 */
function getSimulatedReplies(): InboundEmailMessage[] {
  return [
    {
      from: 'Dr. Arthur Mitchell <dr.mitchell@manhattanadvanceddentistry.com>',
      fromEmail: 'dr.mitchell@manhattanadvanceddentistry.com',
      fromName: 'Dr. Arthur Mitchell',
      subject: 'Re: Connecting regarding Manhattan Advanced Dentistry',
      date: new Date().toISOString(),
      messageId: '<sim-msg-101@mail.gmail.com>',
      bodyText:
        "Hi Gohar,\n\nThanks for reaching out. We actually have been looking to optimize our local search presence and patient booking flow. Do you have 15 minutes this Thursday afternoon around 3 PM EST to hop on a quick call?\n\nBest,\nDr. Mitchell",
    },
    {
      from: 'Dr. Elena Rostova <frontdesk@chelseadentalboutique.com>',
      fromEmail: 'frontdesk@chelseadentalboutique.com',
      fromName: 'Dr. Elena Rostova',
      subject: 'Re: Quick inquiry for Chelsea Dental',
      date: new Date().toISOString(),
      messageId: '<sim-msg-102@mail.gmail.com>',
      bodyText:
        "Hello,\n\nCould you send over your pricing deck and some case studies of other dental practices you have worked with? We are interested in seeing some numbers.\n\nRegards,\nElena",
    },
  ];
}

/**
 * Matches an incoming message to a lead in the database by exact email or company domain
 */
function matchLeadByEmail(email: string, leads: LeadRecord[]): LeadRecord | undefined {
  const clean = email.toLowerCase().trim();
  const domain = clean.includes('@') ? clean.split('@')[1] : '';

  let matched = leads.find((l) => {
    if (l.email && l.email.toLowerCase().trim() === clean) return true;
    if (l.emails && l.emails.some((e) => e.toLowerCase().trim() === clean)) return true;
    return false;
  });

  if (matched) return matched;

  if (domain && domain !== 'gmail.com' && domain !== 'yahoo.com' && domain !== 'outlook.com' && domain !== 'hotmail.com') {
    matched = leads.find((l) => {
      if (l.website && l.website.toLowerCase().includes(domain)) return true;
      return false;
    });
  }

  return matched;
}

/**
 * Main Sync Pipeline:
 * 1. Connects to Gmail IMAP via imapflow (imap.gmail.com:993)
 * 2. Fetches unread replies
 * 3. Matches messages with leads in Ghost Lead Hunter
 * 4. Runs AI Intent Classifier (meeting_request, interested, etc.)
 * 5. Automatically updates Lead CRM stage, tags, lead score, and activity history
 */
export async function syncGmailInboundReplies(credentials: GmailCredentials): Promise<GmailSyncReport> {
  const cleanPass = cleanAppPassword(credentials.pass || '');
  const isSimulated = cleanPass.startsWith('sim_') || cleanPass === 'test-simulated-app-pass';

  let rawMessages: InboundEmailMessage[] = [];
  const errors: string[] = [];

  if (isSimulated) {
    rawMessages = getSimulatedReplies();
  } else {
    try {
      rawMessages = await fetchUnreadGmailMessagesViaImapFlow(credentials, 15);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to Gmail IMAP';
      errors.push(msg);
      console.warn(`[Gmail IMAP Sync] Live sync encountered error: ${msg}`);
    }
  }

  const allLeads = await getLeads();
  const matches: SyncReplyResult[] = [];

  for (const message of rawMessages) {
    const classification = await classifyInboundReply({
      subject: message.subject,
      body: message.bodyText,
    });

    const matchedLead = matchLeadByEmail(message.fromEmail, allLeads);

    if (matchedLead) {
      const prevStage = matchedLead.stage || 'contacted';
      let newStage = prevStage;
      let scoreBoost = 0;
      const currentTags = matchedLead.tags || [];
      const newTags = [...currentTags];

      if (classification.intent === 'meeting_request') {
        newStage = 'meeting';
        scoreBoost = 35;
        if (!newTags.includes('meeting-requested')) newTags.push('meeting-requested');
      } else if (classification.intent === 'interested') {
        newStage = 'engaged';
        scoreBoost = 20;
        if (!newTags.includes('interested')) newTags.push('interested');
      } else if (classification.intent === 'unsubscribe' || classification.intent === 'not_interested') {
        newStage = 'lost';
        if (!newTags.includes('unsubscribed')) newTags.push('unsubscribed');
        suppressEmail(message.fromEmail, 'unsubscribe');
      } else if (classification.intent === 'out_of_office') {
        if (!newTags.includes('out-of-office')) newTags.push('out-of-office');
      }

      const updatedScore = Math.min(100, (matchedLead.leadScore || 0) + scoreBoost);

      await updateLead(matchedLead.id, {
        stage: newStage,
        leadScore: updatedScore,
        tags: newTags,
        lastContactedAt: new Date().toISOString(),
      });

      await addActivity({
        leadId: matchedLead.id,
        type: 'email_replied',
        description: `Prospect replied: "${message.subject}" [Intent: ${classification.intent.toUpperCase()}]`,
        metadata: {
          from: message.from,
          intent: classification.intent,
          confidence: classification.confidence,
          bodySnippet: message.bodyText.substring(0, 300),
          action: classification.recommendedAction,
        },
      });

      matches.push({
        message,
        matchedLead: {
          id: matchedLead.id,
          businessName: matchedLead.businessName,
          previousStage: prevStage,
          newStage,
        },
        classification,
      });
    } else {
      matches.push({
        message,
        classification,
      });
    }
  }

  return {
    success: errors.length === 0,
    inbox: credentials.user,
    unreadCount: rawMessages.length,
    repliesProcessed: matches.length,
    matches,
    errors,
    isSimulated,
  };
}
