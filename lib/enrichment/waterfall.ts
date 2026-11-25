// lib/enrichment/waterfall.ts — Clay-Style Multi-Vendor Enrichment Waterfall (Hunter, Apollo, SerpApi + SMTP)
import { verifyEmailDeep, type EmailVerificationResult } from '../scraper/smtp-verifier';

export interface WaterfallStepTrace {
  provider: 'hunter_io' | 'apollo_io' | 'serpapi' | 'smtp_handshake';
  status: 'hit' | 'miss' | 'skipped_no_key' | 'error';
  latencyMs: number;
  detail: string;
}

export interface WaterfallKeys {
  hunterApiKey?: string;
  apolloApiKey?: string;
  serpApiKey?: string;
}

export interface WaterfallInput {
  companyName: string;
  domain: string;
  contactName?: string;
  city?: string;
  keys?: WaterfallKeys;
  skipSmtpSocket?: boolean;
}

export interface WaterfallResult {
  found: boolean;
  contactPerson?: string;
  title?: string;
  email?: string;
  sourceProvider?: string;
  verification?: EmailVerificationResult;
  trace: WaterfallStepTrace[];
}

function cleanDomain(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split('/')[0]
    .trim()
    .toLowerCase();
}

export async function runWaterfallEnrichment(input: WaterfallInput): Promise<WaterfallResult> {
  const domain = cleanDomain(input.domain);
  const trace: WaterfallStepTrace[] = [];

  let contactPerson: string | undefined = input.contactName;
  let title: string | undefined;
  let email: string | undefined;
  let sourceProvider: string | undefined;

  const hunterKey = input.keys?.hunterApiKey || process.env.HUNTER_API_KEY;
  const apolloKey = input.keys?.apolloApiKey || process.env.APOLLO_API_KEY;
  const serpKey = input.keys?.serpApiKey || process.env.SERPAPI_KEY;

  // ── Tier 1: Hunter.io Domain Search ────────────────────────────────────────
  const t1 = Date.now();
  if (!hunterKey) {
    trace.push({
      provider: 'hunter_io',
      status: 'skipped_no_key',
      latencyMs: 0,
      detail: 'No HUNTER_API_KEY configured',
    });
  } else {
    try {
      const res = await fetch(
        `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&api_key=${encodeURIComponent(hunterKey)}&limit=5`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (res.ok) {
        const json = await res.json();
        const emailsList: any[] = json?.data?.emails || [];
        const executive =
          emailsList.find((e) => /ceo|founder|owner|partner|director|president/i.test(e.position || '')) ||
          emailsList[0];

        if (executive?.value) {
          email = executive.value;
          contactPerson =
            [executive.first_name, executive.last_name].filter(Boolean).join(' ') || contactPerson;
          title = executive.position || title;
          sourceProvider = 'hunter_io';
          trace.push({
            provider: 'hunter_io',
            status: 'hit',
            latencyMs: Date.now() - t1,
            detail: `Matched ${email} (${title || 'Contact'})`,
          });
        } else {
          trace.push({
            provider: 'hunter_io',
            status: 'miss',
            latencyMs: Date.now() - t1,
            detail: `No mailboxes indexed for ${domain}`,
          });
        }
      } else {
        trace.push({
          provider: 'hunter_io',
          status: 'error',
          latencyMs: Date.now() - t1,
          detail: `HTTP ${res.status}`,
        });
      }
    } catch (err: unknown) {
      trace.push({
        provider: 'hunter_io',
        status: 'error',
        latencyMs: Date.now() - t1,
        detail: err instanceof Error ? err.message : 'Request failed',
      });
    }
  }

  // ── Tier 2: Apollo.io People Match (only if Tier 1 missed) ────────────────
  if (!email) {
    const t2 = Date.now();
    if (!apolloKey) {
      trace.push({
        provider: 'apollo_io',
        status: 'skipped_no_key',
        latencyMs: 0,
        detail: 'No APOLLO_API_KEY configured',
      });
    } else {
      try {
        const res = await fetch('https://api.apollo.io/v1/people/match', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': apolloKey,
          },
          body: JSON.stringify({
            organization_name: input.companyName,
            domain,
            name: input.contactName,
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const json = await res.json();
          const person = json?.person;
          if (person?.email) {
            email = person.email;
            contactPerson = person.name || contactPerson;
            title = person.title || title;
            sourceProvider = 'apollo_io';
            trace.push({
              provider: 'apollo_io',
              status: 'hit',
              latencyMs: Date.now() - t2,
              detail: `Matched ${email} (${title || 'Executive'})`,
            });
          } else {
            trace.push({
              provider: 'apollo_io',
              status: 'miss',
              latencyMs: Date.now() - t2,
              detail: 'No executive match found in Apollo graph',
            });
          }
        } else {
          trace.push({
            provider: 'apollo_io',
            status: 'error',
            latencyMs: Date.now() - t2,
            detail: `HTTP ${res.status}`,
          });
        }
      } catch (err: unknown) {
        trace.push({
          provider: 'apollo_io',
          status: 'error',
          latencyMs: Date.now() - t2,
          detail: err instanceof Error ? err.message : 'Request failed',
        });
      }
    }
  }

  // ── Tier 3: SerpApi Google X-Ray Fallback (only if Tier 1 & 2 missed) ─────
  if (!email) {
    const t3 = Date.now();
    if (!serpKey) {
      trace.push({
        provider: 'serpapi',
        status: 'skipped_no_key',
        latencyMs: 0,
        detail: 'No SERPAPI_KEY configured',
      });
    } else {
      try {
        const q = `site:${domain} OR "${input.companyName}" "${input.city || ''}" "@${domain}"`;
        const res = await fetch(
          `https://serpapi.com/search.json?q=${encodeURIComponent(q)}&api_key=${encodeURIComponent(serpKey)}&num=5`,
          { signal: AbortSignal.timeout(4000) }
        );
        if (res.ok) {
          const json = await res.json();
          const combined = JSON.stringify(json?.organic_results || []);
          const emailMatch = combined.match(new RegExp(`[a-zA-Z0-9._%+-]+@${domain.replace('.', '\\.')}`, 'i'));
          if (emailMatch) {
            email = emailMatch[0].toLowerCase();
            sourceProvider = 'serpapi';
            trace.push({
              provider: 'serpapi',
              status: 'hit',
              latencyMs: Date.now() - t3,
              detail: `Extracted ${email} from SERP X-Ray`,
            });
          } else {
            trace.push({
              provider: 'serpapi',
              status: 'miss',
              latencyMs: Date.now() - t3,
              detail: 'No direct domain mailbox in SERP snippets',
            });
          }
        } else {
          trace.push({
            provider: 'serpapi',
            status: 'error',
            latencyMs: Date.now() - t3,
            detail: `HTTP ${res.status}`,
          });
        }
      } catch (err: unknown) {
        trace.push({
          provider: 'serpapi',
          status: 'error',
          latencyMs: Date.now() - t3,
          detail: err instanceof Error ? err.message : 'Request failed',
        });
      }
    }
  }

  // ── Tier 4: Deep SMTP Verification on Discovered Email ─────────────────────
  let verification: EmailVerificationResult | undefined;
  if (email) {
    verification = await verifyEmailDeep(email, {
      skipSmtpSocket: input.skipSmtpSocket,
      timeoutMs: 2000,
    });
    trace.push({
      provider: 'smtp_handshake',
      status: verification.isValid ? 'hit' : 'miss',
      latencyMs: verification.latencyMs,
      detail: `Status: ${verification.status} (${verification.reason})`,
    });
  }

  return {
    found: Boolean(email),
    contactPerson,
    title,
    email,
    sourceProvider,
    verification,
    trace,
  };
}
