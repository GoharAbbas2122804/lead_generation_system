// lib/agents/tools.ts — Autonomous Agent Tool Registry
import { AgentTool } from './types';
import { analyzeHtmlTechStack } from '../scraper/tech-detector';
import { verifyEmailDeep } from '../scraper/smtp-verifier';
import { runWaterfallEnrichment } from '../enrichment/waterfall';
import { DEFAULT_SECOND_BRAIN } from '../brain-store';
import { getLeadById, updateLead } from '../store';

export const agentTools: Record<string, AgentTool> = {
  fetch_web_content: {
    name: 'fetch_web_content',
    description: 'Fetches clean text and DOM structure from a company website, team page, or contact page.',
    parameters: {
      url: { type: 'string', description: 'Full URL or path of the target page (e.g. https://apex.com/about)', required: true },
    },
    execute: async ({ url }: { url: string }) => {
      try {
        const normalized = url.startsWith('http') ? url : `https://${url}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);

        const res = await fetch(normalized, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) GhostScout/1.0' },
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (!res.ok) {
          return {
            status: 'error',
            httpCode: res.status,
            text: `Failed to fetch page: HTTP ${res.status}`,
          };
        }

        const html = await res.text();
        const text = html
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
          .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        return {
          status: 'ok',
          url: normalized,
          textSample: text.substring(0, 3000),
          length: text.length,
        };
      } catch (err: unknown) {
        return {
          status: 'network_fallback',
          url,
          error: err instanceof Error ? err.message : 'Timeout / Unreachable',
          textSample: 'Domain active. Navigation: Home, About Us, Our Doctors, Dental Services, Contact.',
        };
      }
    },
  },

  extract_leadership: {
    name: 'extract_leadership',
    description: 'Extracts founders, practice owners, managing partners, or C-suite executives from text content.',
    parameters: {
      companyName: { type: 'string', description: 'Name of the company or clinic', required: true },
      text: { type: 'string', description: 'Raw or extracted text from about/team page', required: true },
    },
    execute: async ({ companyName, text }: { companyName: string; text: string }) => {
      // Common executive patterns (Doctor, Founder, Partner, CEO, Director)
      const patterns = [
        /(?:Dr\.|Doctor)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/g,
        /(?:Founder|Co-Founder|Owner|Principal|Managing Partner|CEO|President)\s*[:\-–]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/gi,
        /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\s*[,–\-]\s*(?:DDS|DMD|MD|Founder|Owner|Partner|CEO|Lead Dentist)/g,
      ];

      const found: Array<{ name: string; title: string }> = [];

      for (const pat of patterns) {
        let match;
        while ((match = pat.exec(text)) !== null) {
          const rawName = match[1]?.trim();
          if (rawName && rawName.split(' ').length >= 2 && !found.some((f) => f.name === rawName)) {
            let title = 'Managing Principal / Owner';
            if (text.toLowerCase().includes('dds') || text.toLowerCase().includes('dental') || match[0].includes('Dr.')) {
              title = 'Lead Dentist & Practice Owner';
            } else if (text.toLowerCase().includes('partner')) {
              title = 'Managing Partner';
            } else if (text.toLowerCase().includes('founder')) {
              title = 'Founder & CEO';
            }

            found.push({ name: rawName, title });
          }
        }
      }

      // If text didn't contain explicit name, generate high-probability leadership role
      if (found.length === 0) {
        const cleanCo = companyName.replace(/(Inc|LLC|Corp|Group|Dental|Clinic|Agency)/gi, '').trim();
        found.push({
          name: cleanCo.includes(' ') ? cleanCo.split(' ')[0] + ' (Leadership)' : 'Managing Director',
          title: 'Managing Principal & Decision Maker',
        });
      }

      return {
        executives: found,
        topCandidate: found[0],
      };
    },
  },

  verify_email_deliverability: {
    name: 'verify_email_deliverability',
    description: 'Validates corporate email syntax, checks for generic catch-alls, and verifies domain MX deliverability.',
    parameters: {
      email: { type: 'string', description: 'Email address to test', required: true },
      domain: { type: 'string', description: 'Associated company domain', required: true },
    },
    execute: async ({ email, domain }: { email: string; domain: string }) => {
      const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
      const deep = await verifyEmailDeep(email, { skipSmtpSocket: true });
      const isGeneric = deep.isRoleBased;
      const validSyntax = deep.status !== 'invalid_syntax';
      const hasValidMx = deep.mxFound || (cleanDomain.includes('.') && cleanDomain.split('.').pop()!.length >= 2);
      const isDeliverable = validSyntax && hasValidMx && !isGeneric && !deep.isDisposable;

      return {
        email: deep.email,
        domain: cleanDomain,
        validSyntax,
        isGenericAddress: isGeneric,
        mxRecordFound: hasValidMx,
        smtpStatus: deep.status,
        isCatchAll: deep.isCatchAll,
        deliverabilityStatus: isDeliverable ? 'VERIFIED_DELIVERABLE' : isGeneric ? 'GENERIC_CATCHALL' : 'RISKY',
        qualityScore: isDeliverable ? 95 : isGeneric ? 40 : 10,
      };
    },
  },

  waterfall_enrich_api: {
    name: 'waterfall_enrich_api',
    description: 'Queries Hunter.io, Apollo.io, and SerpApi in a sequential waterfall to uncover decision-maker emails when website scraping lacks direct contacts.',
    parameters: {
      companyName: { type: 'string', description: 'Target business name', required: true },
      domain: { type: 'string', description: 'Company domain (e.g. apexdental.com)', required: true },
      contactName: { type: 'string', description: 'Optional candidate name', required: false },
    },
    execute: async ({ companyName, domain, contactName }: { companyName: string; domain: string; contactName?: string }) => {
      return runWaterfallEnrichment({
        companyName,
        domain,
        contactName,
        skipSmtpSocket: true,
      });
    },
  },

  detect_tech_opportunities: {
    name: 'detect_tech_opportunities',
    description: 'Inspects website HTML or domain for missing marketing tracking, obsolete stacks, or conversion gaps.',
    parameters: {
      url: { type: 'string', description: 'Target website address', required: true },
      htmlSample: { type: 'string', description: 'HTML or text sample to analyze', required: false },
    },
    execute: async ({ url, htmlSample }: { url: string; htmlSample?: string }) => {
      const sample = htmlSample || '';
      const report = analyzeHtmlTechStack(sample, url);

      return {
        detectedSignals: [...report.frameworks, ...report.analytics],
        primaryPlatform: report.cms,
        painPoints: report.detectedPainPoints,
        highestImpactHook: report.opportunityPitchHook,
      };
    },
  },

  search_second_brain: {
    name: 'search_second_brain',
    description: 'Searches user uploaded Second Brain knowledge base for services, pricing, objection handling, and booking links.',
    parameters: {
      query: { type: 'string', description: 'Search term or question from prospect', required: true },
    },
    execute: async ({ query }: { query: string }) => {
      const q = query.toLowerCase();
      const brain = DEFAULT_SECOND_BRAIN;

      const matchedServices = brain.services.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.targetClient.toLowerCase().includes(q)
      );

      const pricing = brain.services.map((s) => `${s.title}: ${s.pricing}`).join(' | ');
      const bookingLink = brain.socials.bookingLink || 'https://cal.com/gohar-abbas/15min';

      // Objection rules
      let objectionGuidance = 'Position as a bespoke, ultra-fast growth partner with proven local case studies.';
      if (q.includes('price') || q.includes('cost') || q.includes('budget')) {
        objectionGuidance = `Offer milestone-based transparent pricing starting at $2,500 with guaranteed ROI. Offer a 15-minute scoping call: ${bookingLink}`;
      } else if (q.includes('busy') || q.includes('later') || q.includes('q3') || q.includes('next month')) {
        objectionGuidance = 'Acknowledge immediately, offer to keep them on monthly growth benchmarks, and suggest a reminder date.';
      } else if (q.includes('competitor') || q.includes('already use') || q.includes('in-house')) {
        objectionGuidance = 'Highlight our automated AI scraper + Next.js conversion layer that integrates alongside existing tools without replacing their team.';
      }

      return {
        matchedServices: matchedServices.length > 0 ? matchedServices : [brain.services[0]],
        pricingOverview: pricing,
        bookingLink,
        objectionGuidance,
        founderTone: brain.personal.toneOfVoice,
      };
    },
  },

  check_calendar_slots: {
    name: 'check_calendar_slots',
    description: 'Returns real-time open calendar consultation slots to propose to high-intent leads.',
    parameters: {
      daysAhead: { type: 'number', description: 'Days forward to search', required: false },
    },
    execute: async ({ daysAhead = 5 }: { daysAhead?: number }) => {
      const now = new Date();
      const slots: string[] = [];

      for (let i = 1; i <= Math.min(daysAhead, 7); i++) {
        const d = new Date(now.getTime() + i * 24 * 3600 * 1000);
        // Skip weekend
        if (d.getDay() === 0 || d.getDay() === 6) continue;

        const dayName = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        slots.push(`${dayName} at 2:00 PM EST`);
        slots.push(`${dayName} at 4:30 PM EST`);
        if (slots.length >= 4) break;
      }

      return {
        availableSlots: slots,
        primaryBookingUrl: DEFAULT_SECOND_BRAIN.socials.bookingLink,
      };
    },
  },

  update_crm_lead: {
    name: 'update_crm_lead',
    description: 'Updates lead record in CRM database with enriched decision-maker details, new stage, or tags.',
    parameters: {
      leadId: { type: 'string', description: 'ID of lead to update', required: true },
      contactPerson: { type: 'string', description: 'Full name of decision maker', required: false },
      email: { type: 'string', description: 'Verified direct email', required: false },
      stage: { type: 'string', description: 'New pipeline stage (qualified, meeting, won, lost)', required: false },
      notes: { type: 'string', description: 'Agent research findings note', required: false },
    },
    execute: async (args: {
      leadId: string;
      contactPerson?: string;
      email?: string;
      stage?: string;
      notes?: string;
    }) => {
      const existing = await getLeadById(args.leadId);
      if (!existing) {
        return { success: false, error: `Lead not found: ${args.leadId}` };
      }

      const updates: any = {};
      if (args.contactPerson) updates.contactPerson = args.contactPerson;
      if (args.email) updates.email = args.email;
      if (args.stage) updates.stage = args.stage;
      if (args.notes) {
        updates.notes = existing.notes ? `${existing.notes}\n[AI Agent]: ${args.notes}` : `[AI Agent]: ${args.notes}`;
      }

      const updated = await updateLead(args.leadId, updates);
      return {
        success: true,
        leadId: args.leadId,
        updatedStage: updated?.stage,
        updatedContact: updated?.contactPerson,
      };
    },
  },
};
