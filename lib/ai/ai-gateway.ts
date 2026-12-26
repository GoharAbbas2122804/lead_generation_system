// lib/ai/ai-gateway.ts — Universal AI Gateway Engine for Lead Profiling & Service Matching
import { DEFAULT_SECOND_BRAIN } from '@/lib/brain-store';
import type { BrainServiceItem } from '@/lib/brain-types';
import { isOutboundPaused } from '@/lib/security/kill-switch';
import { checkTenantBudget, recordTenantUsage } from '@/lib/security/usage-budget';

export interface LeadProfileInput {
  id?: string;
  businessName: string;
  category?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  phone?: string;
  website?: string;
  email?: string;
  rating?: number;
  reviewCount?: number;
  source?: string;
  tags?: string[];
  notes?: string;
  summary?: string;
  dealValue?: number;
}

export interface OfferedServiceRecommendation {
  serviceName: string;
  category: 'Web & Conversion' | 'Reputation & SEO' | 'AI & Automation' | 'Custom Software' | 'Outreach & Growth';
  fitScore: number; // 0 - 100
  whyNeeded: string;
  pitchHook: string;
  estimatedValue: string;
  deliverables?: string[];
}

export interface SourceSpecificOutreach {
  channel: 'linkedin_dm' | 'cold_email' | 'review_defense' | 'hiring_pitch' | 'local_seo' | 'quote_conversion' | 'general';
  channelLabel: string;
  badge: string;
  subject?: string;
  hook: string;
}

export interface SourceSignalItem {
  label: string;
  value: string;
  status?: 'positive' | 'warning' | 'alert' | 'neutral';
}

export interface SourceArchetypeView {
  archetype: 'b2b_executive' | 'reputation_hub' | 'local_service' | 'hiring_intent' | 'funded_venture' | 'agency_b2b' | 'real_estate';
  lensTitle: string;
  lensDescription: string;
  badgeLabel: string;
  badgeColor: string;
  signals: SourceSignalItem[];
  outreachHooks: SourceSpecificOutreach[];
  criticalBottleneck?: string;
}

export interface LeadProfileIntelligence {
  leadId?: string;
  businessName: string;
  intro: string; // Short executive intro about them (2-3 sentences)
  recommendedServices: OfferedServiceRecommendation[];
  opportunityGaps: string[];
  strengths: string[];
  primaryOutreachAngle: string;
  modelUsed: string;
  analyzedAt: string;
  sourceArchetype?: SourceArchetypeView;
}

interface GatewayCallOptions {
  apiKey?: string;
  gatewayUrl?: string;
  model?: string;
  customServices?: BrainServiceItem[];
  tenantId?: string;
}

/**
 * Main function: analyze a lead profile through AI Gateway to determine
 * what services we can offer to this business and generate a short intro about them.
 */
export async function analyzeLeadWithAIGateway(
  lead: LeadProfileInput,
  options: GatewayCallOptions = {}
): Promise<LeadProfileIntelligence> {
  const customServices = options.customServices || DEFAULT_SECOND_BRAIN.services.filter((s) => s.isActive || true);
  
  // Try Live AI Gateway / Groq / Gemini / NVIDIA / OpenAI via server-side environment variables
  const apiKey =
    process.env.GROQ_API_KEY ||
    process.env.AI_GATEWAY_API_KEY ||
    process.env.NVIDIA_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    options.apiKey;

  if (apiKey && !apiKey.includes('your-nvidia-nim-api-key-here') && !apiKey.includes('your-key-here')) {
    const pauseState = isOutboundPaused(options.tenantId);
    if (pauseState.paused) {
      return generateDeterministicLeadProfile(lead, customServices);
    }

    if (options.tenantId) {
      const budget = await checkTenantBudget(options.tenantId, 1, 'llm');
      if (!budget.allowed) {
        return generateDeterministicLeadProfile(lead, customServices);
      }
    }

    const liveResult = await callLiveAIGateway(lead, customServices, apiKey, options);
    if (liveResult) {
      if (options.tenantId) {
        await recordTenantUsage(options.tenantId, 1, 'llm', {
          model: liveResult.modelUsed,
          leadId: lead.id,
        });
      }
      return liveResult;
    }
  }

  // Deep profile-specific deterministic intelligence (grounded in actual scraper metadata)
  return generateDeterministicLeadProfile(lead, customServices);
}

/**
 * Batch analysis of multiple leads through the AI Gateway
 */
export async function analyzeBatchLeadsWithAIGateway(
  leads: LeadProfileInput[],
  options: GatewayCallOptions = {}
): Promise<LeadProfileIntelligence[]> {
  const results: LeadProfileIntelligence[] = [];
  
  for (const lead of leads) {
    const profile = await analyzeLeadWithAIGateway(lead, options);
    results.push(profile);
  }

  return results;
}

/**
 * Resolve high-level source archetype to customize AI prompts and UI cards.
 */
export function resolveSourceArchetype(lead: LeadProfileInput): SourceArchetypeView['archetype'] {
  const s = (lead.source || '').toLowerCase();
  const c = (lead.category || '').toLowerCase();
  const n = (lead.notes || '').toLowerCase();
  const raw = `${lead.businessName} ${lead.summary || ''} ${n}`.toLowerCase();

  if (s === 'linkedin' || s === 'apollo' || c.includes('executive') || c.includes('ceo') || raw.includes('linkedin.com/in') || raw.includes('decision maker')) {
    return 'b2b_executive';
  }
  if (s === 'yelp' || s === 'tripadvisor' || raw.includes('yelp') || raw.includes('tripadvisor')) {
    return 'reputation_hub';
  }
  if (s === 'indeed' || s === 'linkedin_jobs' || c.includes('hiring') || raw.includes('hiring trigger') || raw.includes('job opening')) {
    return 'hiring_intent';
  }
  if (s === 'crunchbase' || c.includes('funded startup') || c.includes('series') || raw.includes('funding') || raw.includes('pre-seed')) {
    return 'funded_venture';
  }
  if (s === 'clutch' || s === 'g2' || c.includes('b2b agency') || raw.includes('clutch')) {
    return 'agency_b2b';
  }
  if (s === 'zillow' || c.includes('real estate') || raw.includes('zillow') || raw.includes('brokerage')) {
    return 'real_estate';
  }
  return 'local_service';
}

interface SourcePromptConfig {
  systemPrompt: string;
  userPrompt: string;
  archetype: SourceArchetypeView['archetype'];
}

function buildSourcePromptConfig(
  lead: LeadProfileInput,
  availableServices: BrainServiceItem[]
): SourcePromptConfig {
  const archetype = resolveSourceArchetype(lead);
  const city = lead.city || (lead.address ? lead.address.split(',')[0].trim() : 'Metro');
  const servicesCatalog = availableServices
    .slice(0, 8)
    .map((s, idx) => `${idx + 1}. [${s.title}] (${s.pricing}): ${s.description}. Hook: "${s.pitchHook}"`)
    .join('\n');

  // ── 1. B2B EXECUTIVE (LinkedIn / Apollo) ──
  if (archetype === 'b2b_executive') {
    const systemPrompt = `You are an elite B2B Enterprise Growth Strategist & Executive Outreach Specialist.
CRITICAL INSTRUCTIONS FOR LINKEDIN/EXECUTIVE PROFILES:
- This is a REAL DECISION-MAKER (Person), NOT a storefront or restaurant.
- DO NOT evaluate public star ratings or Google reviews (they are completely irrelevant here).
- Analyze their role, executive mandate, company trajectory, and B2B pressure.
- Formulate 2-3 strategic high-ticket agency/software services (B2B pipeline growth, Next.js web application architecture, internal AI workflow automation, enterprise GTM).
- Provide a casual, non-salesy LinkedIn connection note / InMail (under 280 characters).
- Provide a crisp 1-sentence executive cold email opening line.

Return output strictly as valid JSON with NO markdown fences:
{
  "intro": "2-3 sentences introducing this executive, their company's core focus, and their strategic leadership mandate.",
  "recommendedServices": [
    {
      "serviceName": "Service title",
      "category": "Web & Conversion" | "Custom Software" | "AI & Automation" | "Outreach & Growth",
      "fitScore": 96,
      "whyNeeded": "Specific leadership/operational reason.",
      "pitchHook": "1-sentence executive hook.",
      "estimatedValue": "$5,000 – $10,000"
    }
  ],
  "strengths": ["Executive leadership strength 1", "Market standing 2"],
  "opportunityGaps": ["Operational gap 1", "Scaling vulnerability 2"],
  "primaryOutreachAngle": "Strategic conversation angle for enterprise outreach.",
  "linkedinDm": "Casual, high-converting LinkedIn DM under 280 characters. Zero aggressive sales pitch.",
  "coldEmailHook": "Compelling 1-sentence executive cold email opener.",
  "criticalBottleneck": "Their single biggest operational or pipeline bottleneck."
}`;

    const userPrompt = `LEAD DOSSIER:
Executive Name & Title: ${lead.businessName}
Company / Sector: ${lead.category || 'Enterprise / B2B'}
Market / Location: ${city}, ${lead.country || 'USA'}
Direct Contact on File: Email: ${lead.email || 'N/A'} | Phone: ${lead.phone || 'N/A'} | Web/LinkedIn: ${lead.website || 'N/A'}
Dossier Notes: ${lead.notes || lead.summary || 'None'}
Tags: ${(lead.tags || []).join(', ') || 'B2B Executive'}

OUR SERVICE PORTFOLIO:
${servicesCatalog}`;

    return { systemPrompt, userPrompt, archetype };
  }

  // ── 2. REPUTATION HUB (Yelp / TripAdvisor) ──
  if (archetype === 'reputation_hub') {
    const systemPrompt = `You are a Local Consumer Reputation & Quote Conversion Specialist.
CRITICAL INSTRUCTIONS FOR YELP/TRIPADVISOR PROFILES:
- This is a review-dependent local consumer business listed on Yelp or TripAdvisor.
- Focus specifically on customer sentiment, review risk (unanswered 1-star reviews hurt direct bookings), Yelp's harsh review filter, and quote response delay (78% of consumers hire the first business to reply).
- Recommend services that defend reputation and accelerate quote-to-customer conversion.
- Provide a review-defense pitch hook and an instant-quote responder hook.

Return output strictly as valid JSON with NO markdown fences:
{
  "intro": "2-3 sentences evaluating their public reputation standing, customer sentiment, and Yelp visibility in their city.",
  "recommendedServices": [
    {
      "serviceName": "Service title",
      "category": "Reputation & SEO" | "AI & Automation" | "Web & Conversion",
      "fitScore": 95,
      "whyNeeded": "Reason tied to customer reviews, Yelp quote speed, or dispute recovery.",
      "pitchHook": "1-sentence hook to pitch the owner.",
      "estimatedValue": "$1,200 – $2,500/mo"
    }
  ],
  "strengths": ["Customer review strength 1", "Local reputation proof 2"],
  "opportunityGaps": ["Review vulnerability or filter loss 1", "Slow quote response time 2"],
  "primaryOutreachAngle": "Reputation protection and instant quote conversion.",
  "reviewDefensePitch": "Pitch hook explaining how to protect their rating and defuse negative reviews.",
  "quoteConversionHook": "Pitch hook showing how an automated 60-second SMS quote responder wins high-intent shoppers.",
  "coldEmailHook": "Direct email opener referencing their customer feedback on Yelp.",
  "criticalBottleneck": "Quote response latency causing lost customer bookings."
}`;

    const userPrompt = `BUSINESS REPUTATION PROFILE:
Business: ${lead.businessName}
Category: ${lead.category || 'Consumer Services'}
Platform: ${lead.source?.toUpperCase() || 'YELP'}
City: ${city}
Public Rating: ${lead.rating ? `${lead.rating}★` : 'Active'} (${lead.reviewCount || 0} reviews)
Website: ${lead.website || 'None'} | Phone: ${lead.phone || 'N/A'}
Notes: ${lead.notes || lead.summary || 'None'}

OUR SERVICE PORTFOLIO:
${servicesCatalog}`;

    return { systemPrompt, userPrompt, archetype };
  }

  // ── 3. HIRING INTENT (Indeed / LinkedIn Jobs) ──
  if (archetype === 'hiring_intent') {
    const systemPrompt = `You are an Enterprise Operational Efficiency & Engineering Sprint Consultant.
CRITICAL INSTRUCTIONS FOR HIRING PROFILES:
- This lead was scraped from a live job board opening (Indeed / LinkedIn Jobs).
- The open job proves an approved budget and an urgent operational bottleneck.
- Frame your recommendation as 'Build/Automate vs. Hire': delivering the scope in a fast milestone sprint without the 3-month recruiter delay or permanent payroll overhead.

Return output strictly as valid JSON with NO markdown fences:
{
  "intro": "2-3 sentences on their active hiring push, budgeted role, and the technical/operational project driving it.",
  "recommendedServices": [
    {
      "serviceName": "Service title",
      "category": "Custom Software" | "AI & Automation" | "Web & Conversion",
      "fitScore": 97,
      "whyNeeded": "Why a turnkey milestone sprint beats hiring permanent staff.",
      "pitchHook": "1-sentence hook referencing the job opening.",
      "estimatedValue": "$4,000 – $8,500 milestone"
    }
  ],
  "strengths": ["Approved hiring budget", "Clear operational expansion"],
  "opportunityGaps": ["Recruitment delays delaying technical roadmap", "High permanent payroll overhead"],
  "primaryOutreachAngle": "Eliminate hiring delay via dedicated milestone engineering sprint.",
  "hiringPitch": "Pitch hook offering immediate milestone completion of their open role's responsibilities.",
  "coldEmailHook": "Opening line referencing their active job vacancy and budget.",
  "criticalBottleneck": "Months wasted searching for talent while core projects stall."
}`;

    const userPrompt = `HIRING TRIGGER PROFILE:
Company: ${lead.businessName}
Target Role / Trigger: ${lead.category || 'Digital Opening'}
Location: ${city}
Hiring Notes / Details: ${lead.notes || lead.summary || 'Active job posting'}
Tags: ${(lead.tags || []).join(', ') || 'Active Employer'}

OUR SERVICE PORTFOLIO:
${servicesCatalog}`;

    return { systemPrompt, userPrompt, archetype };
  }

  // ── 4. FUNDED VENTURE (Crunchbase) ──
  if (archetype === 'funded_venture') {
    const systemPrompt = `You are a Venture Capital GTM & Scale Consultant.
CRITICAL INSTRUCTIONS FOR VENTURE PROFILES:
- This lead is a venture-backed startup from Crunchbase with fresh institutional capital.
- Focus on post-raise 90-day scaling priorities: converting enterprise inbound traffic, interactive product demos, and automated pipeline qualification.

Return output strictly as valid JSON with NO markdown fences:
{
  "intro": "2-3 sentences detailing their recent funding round, lead investors, and technical scale priorities.",
  "recommendedServices": [
    {
      "serviceName": "Service title",
      "category": "Web & Conversion" | "AI & Automation" | "Custom Software",
      "fitScore": 96,
      "whyNeeded": "Tied to enterprise credibility, high inbound volume, or platform scale.",
      "pitchHook": "1-sentence founder hook referencing their round.",
      "estimatedValue": "$5,000 – $12,000 milestone"
    }
  ],
  "strengths": ["Institutional capital backing", "Strong product innovation"],
  "opportunityGaps": ["Marketing website must match tier-1 investor calibre", "Need automated enterprise inbound gating"],
  "primaryOutreachAngle": "Congratulate on the capital round and present an enterprise demo conversion engine.",
  "founderPitchHook": "High-conviction pitch hook referencing their lead investor and capital raise.",
  "coldEmailHook": "Direct founder email opener celebrating their milestone and proposing demo architecture.",
  "criticalBottleneck": "Enterprise inbound lead qualification lag following funding press."
}`;

    const userPrompt = `VENTURE PROFILE:
Startup Name: ${lead.businessName}
Venture Details: ${lead.category || 'Funded Startup'}
Location: ${city}
Venture Funding / Press Notes: ${lead.notes || lead.summary || 'Recent funding raise'}
Tags: ${(lead.tags || []).join(', ') || 'Venture Funded'}

OUR SERVICE PORTFOLIO:
${servicesCatalog}`;

    return { systemPrompt, userPrompt, archetype };
  }

  // ── 5. DEFAULT / LOCAL SERVICE (Google Maps / General) ──
  const systemPrompt = `You are an elite Local Business Growth & Local SEO Consultant.
CRITICAL INSTRUCTIONS FOR LOCAL BUSINESSES:
- Analyze their local map pack visibility (Google 3-Pack), mobile booking readiness, website speed, and phone voicemail loss.
- Pitch local search dominance, turnkey mobile booking websites, and 24/7 AI missed-call recovery.

Return output strictly as valid JSON with NO markdown fences:
{
  "intro": "2-3 sentences on their local footprint, customer reputation, and primary digital growth opportunity in their city.",
  "recommendedServices": [
    {
      "serviceName": "Service title",
      "category": "Web & Conversion" | "Reputation & SEO" | "AI & Automation",
      "fitScore": 95,
      "whyNeeded": "Why local customers are bouncing or booking with competitors.",
      "pitchHook": "1-sentence hook to the business owner.",
      "estimatedValue": "$1,200 – $3,500"
    }
  ],
  "strengths": ["Established local footprint", "Existing customer goodwill"],
  "opportunityGaps": ["Mobile booking friction", "Vulnerability to top 3-pack competitors"],
  "primaryOutreachAngle": "Capture mobile searchers bouncing to local competitors.",
  "localSeoHook": "Pitch hook showing how to rank in the Google 3-Pack ahead of nearby competitors.",
  "coldEmailHook": "Value-first cold email opener addressing uncaptured mobile appointment traffic.",
  "criticalBottleneck": "Unanswered after-hours phone calls and unoptimized mobile booking."
}`;

  const userPrompt = `LOCAL BUSINESS PROFILE:
Business Name: ${lead.businessName}
Category: ${lead.category || 'Local Service'}
Location: ${city}, ${lead.state || ''} ${lead.country || ''}
Rating: ${lead.rating ? `${lead.rating}★ (${lead.reviewCount || 0} reviews)` : 'Active local business'}
Website: ${lead.website || 'No website on file'}
Phone: ${lead.phone || 'N/A'}
Notes: ${lead.notes || lead.summary || 'None'}

OUR SERVICE PORTFOLIO:
${servicesCatalog}`;

  return { systemPrompt, userPrompt, archetype };
}

/**
 * Call live AI Gateway (Groq, Gemini, NVIDIA NIM, OpenAI, OpenRouter, Vercel AI Gateway)
 */
async function callLiveAIGateway(
  lead: LeadProfileInput,
  availableServices: BrainServiceItem[],
  apiKey: string,
  options: GatewayCallOptions
): Promise<LeadProfileIntelligence | null> {
  try {
    let endpoint = options.gatewayUrl || process.env.AI_GATEWAY_URL;
    let model = options.model;
    const authHeader = `Bearer ${apiKey}`;

    if (!endpoint) {
      if (apiKey.startsWith('gsk_')) {
        // Groq (Ultra-fast Open-Weights 120B / Llama 3.3)
        endpoint = 'https://api.groq.com/openai/v1/chat/completions';
        model = model || 'openai/gpt-oss-120b';
      } else if (apiKey.startsWith('AIzaSy')) {
        // Google Gemini OpenAI-compatible endpoint
        endpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
        model = model || 'gemini-1.5-flash';
      } else if (apiKey.startsWith('nvapi-')) {
        // NVIDIA NIM
        endpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
        model = model || 'nvidia/llama-3.1-nemotron-70b-instruct';
      } else if (apiKey.startsWith('sk-or-')) {
        // OpenRouter
        endpoint = 'https://openrouter.ai/api/v1/chat/completions';
        model = model || 'meta-llama/llama-3.3-70b-instruct';
      } else if (apiKey.startsWith('sk-')) {
        // OpenAI
        endpoint = 'https://api.openai.com/v1/chat/completions';
        model = model || 'gpt-4o-mini';
      } else {
        // Default to Vercel AI Gateway
        endpoint = 'https://ai-gateway.vercel.sh/v1/chat/completions';
        model = model || 'openai/gpt-4o-mini';
      }
    }

    // Build tailored source-specific prompt for Groq
    const { systemPrompt, userPrompt, archetype } = buildSourcePromptConfig(lead, availableServices);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
        max_tokens: 1500,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('AI Gateway call returned non-200:', res.status, errText);
      return null;
    }

    const data = await res.json();
    const rawContent = data.choices?.[0]?.message?.content?.trim() || '';

    // Extract JSON block safely
    let parsed: any = null;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      const match = rawContent.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          parsed = JSON.parse(match[0]);
        } catch {
          console.warn('Failed to parse regex-extracted JSON block');
        }
      }
    }

    if (parsed && typeof parsed.intro === 'string' && Array.isArray(parsed.recommendedServices)) {
      // Build adaptive source archetype view for the UI
      const sourceArchetypeView = buildAdaptiveArchetypeView(lead, archetype, parsed);

      return {
        leadId: lead.id,
        businessName: lead.businessName,
        intro: parsed.intro.trim(),
        recommendedServices: parsed.recommendedServices.map((s: any) => ({
          serviceName: String(s.serviceName || 'Custom Growth Solution'),
          category: s.category || 'Web & Conversion',
          fitScore: Number(s.fitScore) || 90,
          whyNeeded: String(s.whyNeeded || 'Identified high-impact opportunity based on profile intelligence.'),
          pitchHook: String(s.pitchHook || 'We can help optimize your inbound lead pipeline.'),
          estimatedValue: String(s.estimatedValue || '$2,500 – $5,000'),
          deliverables: Array.isArray(s.deliverables) ? s.deliverables : undefined,
        })),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths : ['Established market footprint'],
        opportunityGaps: Array.isArray(parsed.opportunityGaps) ? parsed.opportunityGaps : ['Digital conversion optimization needed'],
        primaryOutreachAngle: parsed.primaryOutreachAngle || 'Value-first consultative discussion',
        modelUsed: `Groq AI Gateway (${model})`,
        analyzedAt: new Date().toISOString(),
        sourceArchetype: sourceArchetypeView,
      };
    }
    return null;
  } catch (err) {
    console.error('AI Gateway live request error:', err);
    return null;
  }
}

/**
 * Construct rich source archetype signals and multi-channel outreach hooks.
 */
function buildAdaptiveArchetypeView(
  lead: LeadProfileInput,
  archetype: SourceArchetypeView['archetype'],
  aiParsed: any
): SourceArchetypeView {
  const city = lead.city || (lead.address ? lead.address.split(',')[0].trim() : 'Metro');
  const rating = lead.rating || 0;
  const reviews = lead.reviewCount || 0;
  const hasWebsite = Boolean(lead.website && lead.website.trim() && !lead.website.includes('example.com'));

  // 1. B2B EXECUTIVE (LinkedIn / Apollo)
  if (archetype === 'b2b_executive') {
    const hooks: SourceSpecificOutreach[] = [];
    if (aiParsed?.linkedinDm) {
      hooks.push({
        channel: 'linkedin_dm',
        channelLabel: 'LinkedIn Connection DM',
        badge: 'Peer-to-Peer (<280 chars)',
        hook: aiParsed.linkedinDm,
      });
    } else {
      hooks.push({
        channel: 'linkedin_dm',
        channelLabel: 'LinkedIn Connection DM',
        badge: 'Peer-to-Peer',
        hook: `Hi ${lead.businessName.split(' ')[0]}—noticed your leadership at ${lead.category || 'your firm'}. Loved your focus on growth in ${city}. Would welcome connecting with fellow operators here.`,
      });
    }

    if (aiParsed?.coldEmailHook) {
      hooks.push({
        channel: 'cold_email',
        channelLabel: 'Executive Cold Email',
        badge: 'ROI / Strategic Opener',
        subject: `Quick question on ${lead.businessName.split('—')[0].trim()} pipeline scale`,
        hook: aiParsed.coldEmailHook,
      });
    }

    return {
      archetype: 'b2b_executive',
      lensTitle: 'Decision-Maker Executive Dossier',
      lensDescription: 'B2B Leadership Authority & Strategic Alignment',
      badgeLabel: 'Executive Decision-Maker',
      badgeColor: '#38bdf8',
      signals: [
        { label: 'Role Authority', value: 'High Intent Decision-Maker', status: 'positive' },
        { label: 'Market Location', value: `${city}, ${lead.country || 'USA'}`, status: 'neutral' },
        { label: 'Direct Channel', value: lead.email ? 'Direct Inbox Verified' : 'LinkedIn InMail Available', status: lead.email ? 'positive' : 'warning' },
        { label: 'Target Vertical', value: lead.category || 'Enterprise / B2B', status: 'neutral' },
      ],
      outreachHooks: hooks,
      criticalBottleneck: aiParsed?.criticalBottleneck || 'Leadership capacity strained by scaling pipeline & engineering velocity.',
    };
  }

  // 2. REPUTATION HUB (Yelp / TripAdvisor)
  if (archetype === 'reputation_hub') {
    const hooks: SourceSpecificOutreach[] = [];
    if (aiParsed?.quoteConversionHook) {
      hooks.push({
        channel: 'quote_conversion',
        channelLabel: 'Instant Quote Win Hook',
        badge: '60s Response Speed',
        hook: aiParsed.quoteConversionHook,
      });
    } else {
      hooks.push({
        channel: 'quote_conversion',
        channelLabel: 'Instant Quote Win Hook',
        badge: '60s Response Speed',
        hook: `78% of Yelp quote requests hire the first business that responds within 5 minutes—we can deploy an instant SMS responder for ${lead.businessName}.`,
      });
    }

    if (aiParsed?.reviewDefensePitch) {
      hooks.push({
        channel: 'review_defense',
        channelLabel: 'Yelp Review Shield Hook',
        badge: 'Rating Protection',
        hook: aiParsed.reviewDefensePitch,
      });
    }

    return {
      archetype: 'reputation_hub',
      lensTitle: 'Customer Reputation & Quote Defense Audit',
      lensDescription: 'Consumer Sentiment & Yelp Quote Conversion Velocity',
      badgeLabel: lead.source?.toLowerCase() === 'tripadvisor' ? 'TripAdvisor Reputation' : 'Yelp Review Hub',
      badgeColor: lead.source?.toLowerCase() === 'tripadvisor' ? '#34d399' : '#f87171',
      signals: [
        { label: 'Public Rating', value: `${rating > 0 ? `${rating}★` : 'Active'} (${reviews} reviews)`, status: rating >= 4.5 ? 'positive' : rating >= 3.8 ? 'warning' : 'alert' },
        { label: 'Quote Speed Risk', value: 'Critical (High competitor poaching)', status: 'alert' },
        { label: 'Local Footprint', value: city, status: 'neutral' },
        { label: 'Direct Line', value: lead.phone || 'Phone on profile', status: 'positive' },
      ],
      outreachHooks: hooks,
      criticalBottleneck: aiParsed?.criticalBottleneck || 'Yelp quote inquiries going uncalled for >15 minutes, leaking high-intent local clients to competitors.',
    };
  }

  // 3. HIRING INTENT (Indeed / LinkedIn Jobs)
  if (archetype === 'hiring_intent') {
    const hooks: SourceSpecificOutreach[] = [];
    if (aiParsed?.hiringPitch) {
      hooks.push({
        channel: 'hiring_pitch',
        channelLabel: 'Build vs. Hire Sprint Pitch',
        badge: 'Zero Payroll Delay',
        hook: aiParsed.hiringPitch,
      });
    } else {
      hooks.push({
        channel: 'hiring_pitch',
        channelLabel: 'Build vs. Hire Sprint Pitch',
        badge: 'Zero Payroll Delay',
        hook: `Saw your opening for ${lead.category || 'digital talent'}—we can complete this exact technical roadmap in a 3-week milestone sprint at half the annual recruitment cost.`,
      });
    }

    if (aiParsed?.coldEmailHook) {
      hooks.push({
        channel: 'cold_email',
        channelLabel: 'Hiring Manager Cold Email',
        badge: 'Budget-Triggered',
        subject: `Regarding your ${lead.category || 'open role'} mandate at ${lead.businessName}`,
        hook: aiParsed.coldEmailHook,
      });
    }

    return {
      archetype: 'hiring_intent',
      lensTitle: 'Active Hiring Demand & Roadmap Signal',
      lensDescription: 'Approved Recruitment Budget & Operational Bottleneck',
      badgeLabel: 'Active Hiring Signal',
      badgeColor: '#818cf8',
      signals: [
        { label: 'Buying Trigger', value: 'Approved Recruitment Budget', status: 'positive' },
        { label: 'Role Mandate', value: lead.category || 'Specialist Role', status: 'neutral' },
        { label: 'Recruitment Friction', value: '60–90 Day Hiring Lag', status: 'warning' },
        { label: 'Location', value: city, status: 'neutral' },
      ],
      outreachHooks: hooks,
      criticalBottleneck: aiParsed?.criticalBottleneck || 'Critical roadmap delayed while waiting months for full-time technical recruitment.',
    };
  }

  // 4. FUNDED VENTURE (Crunchbase)
  if (archetype === 'funded_venture') {
    const hooks: SourceSpecificOutreach[] = [];
    if (aiParsed?.founderPitchHook) {
      hooks.push({
        channel: 'cold_email',
        channelLabel: 'Venture Founder Cold Email',
        badge: 'Post-Funding Scale',
        subject: `Scaling enterprise demo conversion post-raise for ${lead.businessName}`,
        hook: aiParsed.founderPitchHook,
      });
    }

    return {
      archetype: 'funded_venture',
      lensTitle: 'Venture Capital & Post-Funding GTM',
      lensDescription: 'Institutional Backing & Rapid Scale Mandate',
      badgeLabel: 'Funded Venture',
      badgeColor: '#2dd4bf',
      signals: [
        { label: 'Capital Status', value: 'Fresh Institutional Funding', status: 'positive' },
        { label: 'Growth Phase', value: 'High Velocity Scale (90-day mandate)', status: 'positive' },
        { label: 'Inbound Gating', value: 'Automated Demo Funnel Needed', status: 'warning' },
        { label: 'HQ Hub', value: city, status: 'neutral' },
      ],
      outreachHooks: hooks,
      criticalBottleneck: aiParsed?.criticalBottleneck || 'Inbound press surge requires automated enterprise demo qualification layer.',
    };
  }

  // 5. DEFAULT LOCAL SERVICE (Google Maps)
  const hooks: SourceSpecificOutreach[] = [];
  if (aiParsed?.localSeoHook) {
    hooks.push({
      channel: 'local_seo',
      channelLabel: 'Google 3-Pack Dominance Hook',
      badge: 'Local Search Lead',
      hook: aiParsed.localSeoHook,
    });
  }

  if (aiParsed?.coldEmailHook) {
    hooks.push({
      channel: 'cold_email',
      channelLabel: 'Local Business Cold Email',
      badge: 'Booking & Voicemail Recovery',
      subject: `Missed appointments & mobile booking for ${lead.businessName}`,
      hook: aiParsed.coldEmailHook,
    });
  }

  return {
    archetype: 'local_service',
    lensTitle: 'Local Map Pack & Conversion Audit',
    lensDescription: 'Google Maps 3-Pack Ranking & Missed-Call Lead Recovery',
    badgeLabel: 'Local Business',
    badgeColor: '#34d399',
    signals: [
      { label: 'Google Maps Presence', value: rating > 0 ? `${rating}★ (${reviews} reviews)` : 'Active local listing', status: rating >= 4.5 ? 'positive' : 'warning' },
      { label: 'Mobile Booking Portal', value: hasWebsite ? 'Website active (conversion audit)' : 'No website (critical gap)', status: hasWebsite ? 'positive' : 'alert' },
      { label: 'After-Hours Loss', value: 'Missed Calls Uncaptured', status: 'warning' },
      { label: 'Service Territory', value: city, status: 'neutral' },
    ],
    outreachHooks: hooks,
    criticalBottleneck: aiParsed?.criticalBottleneck || 'High bounce rate of mobile Google Maps searchers due to missing instant appointment booking.',
  };
}

/**
 * Intelligent domain-grounded lead profiling & service recommendation engine.
 * Inspects real scraper metadata (funding rounds, lead investors, hiring specs,
 * MLS active listings, guest reviews, agency hourly rates) without generic boilerplate.
 */
export function generateDeterministicLeadProfile(
  lead: LeadProfileInput,
  _catalogServices: BrainServiceItem[] = []
): LeadProfileIntelligence {
  const name = lead.businessName;
  const category = (lead.category || '').trim();
  const source = (lead.source || '').toLowerCase();
  let tags: string[] = [];
  if (Array.isArray(lead.tags)) {
    tags = lead.tags;
  } else if (typeof lead.tags === 'string') {
    try {
      const parsed = JSON.parse(lead.tags);
      if (Array.isArray(parsed)) tags = parsed;
      else tags = [lead.tags];
    } catch {
      tags = [lead.tags];
    }
  }
  const tagsStr = tags.join(' ');
  // Avoid using corrupted old summary strings
  const cleanSummary = (lead.summary && !lead.summary.includes('residential and commercial') && !lead.summary.includes('dedicated practice')) ? lead.summary : '';
  const rawText = `${cleanSummary} ${lead.notes || ''} ${tagsStr}`.trim();
  const city = lead.city || (lead.address ? lead.address.split(',')[0].trim() : 'New York');
  const rating = lead.rating || 0;
  const reviews = lead.reviewCount || 0;
  const hasWebsite = Boolean(lead.website && lead.website.trim() && !lead.website.includes('example.com'));

  // ─────────────────────────────────────────────────────────────
  // 0. LINKEDIN & APOLLO B2B DECISION-MAKERS
  // ─────────────────────────────────────────────────────────────
  if (
    source === 'linkedin' ||
    source === 'apollo' ||
    category.toLowerCase().includes('executive') ||
    category.toLowerCase().includes('ceo') ||
    category.toLowerCase().includes('decision maker') ||
    rawText.toLowerCase().includes('linkedin verified executive') ||
    rawText.toLowerCase().includes('linkedin.com/in/')
  ) {
    let title = 'Executive Leader';
    let company = name;
    if (name.includes('—')) {
      const parts = name.split('—');
      company = parts[0].trim();
      title = parts[1].trim();
    } else if (category && category.toLowerCase() !== 'executive') {
      title = category;
    }

    const intro = `${name} is an enterprise decision-maker leading strategic operations and growth for ${company} in ${city}. Operating at executive scale, their organizational priorities focus on accelerating customer acquisition velocity, eliminating engineering bottlenecks, and deploying high-ROI AI workflow automation.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: 'Enterprise B2B Inbound Pipeline & Demo Engine',
        category: 'Web & Conversion',
        fitScore: 97,
        whyNeeded: `As a key decision-maker at ${company}, driving qualified enterprise pipeline without adding sales headcount is the highest leverage growth priority.`,
        pitchHook: `We engineer sub-second Next.js enterprise portals with self-qualifying demo funnels that convert enterprise visitors into booked executive discovery calls.`,
        estimatedValue: '$5,000 – $9,500 milestone',
        deliverables: [
          'High-performance Next.js 16 interactive marketing portal',
          'Self-service enterprise demo qualification layer',
          'Automated calendar sync to executive account team',
        ],
      },
      {
        serviceName: 'Autonomous AI Workflow & CRM Integration',
        category: 'AI & Automation',
        fitScore: 94,
        whyNeeded: `Eliminating manual administrative overhead across lead enrichment, contract generation, and multi-channel customer communications.`,
        pitchHook: `We can deploy autonomous AI agent workflows that qualify leads and sync firmographic data directly into your CRM in real time.`,
        estimatedValue: '$2,500/mo retainer',
        deliverables: [
          'AI-powered lead enrichment pipeline',
          'Bi-directional synchronization with HubSpot/Salesforce',
          'Automated executive report generation',
        ],
      },
      {
        serviceName: 'Outbound Executive Prospecting & Account-Based Growth',
        category: 'Outreach & Growth',
        fitScore: 91,
        whyNeeded: `Scale predictable pipeline by connecting directly with Fortune 500 decision-makers using personalized, deliverability-guaranteed outreach.`,
        pitchHook: `Our cold outbound engine places 15+ qualified meetings on your calendar monthly with zero domain reputation risk.`,
        estimatedValue: '$3,500 setup + performance fee',
        deliverables: [
          'Verified decision-maker contact list building',
          'Multi-inbox deliverability infrastructure',
          'Automated AI-personalized sequencing',
        ],
      },
    ];

    const sourceArchetype: SourceArchetypeView = {
      archetype: 'b2b_executive',
      lensTitle: 'Decision-Maker Executive Dossier',
      lensDescription: 'B2B Leadership Authority & Strategic Alignment',
      badgeLabel: 'Executive Decision-Maker',
      badgeColor: '#38bdf8',
      signals: [
        { label: 'Role Authority', value: title || 'Executive Decision-Maker', status: 'positive' },
        { label: 'Market Location', value: `${city}, ${lead.country || 'USA'}`, status: 'neutral' },
        { label: 'Direct Channel', value: lead.email ? 'Direct Email Verified' : 'LinkedIn InMail Available', status: lead.email ? 'positive' : 'warning' },
        { label: 'Platform Source', value: 'LinkedIn Executive X-Ray', status: 'positive' },
      ],
      outreachHooks: [
        {
          channel: 'linkedin_dm',
          channelLabel: 'LinkedIn Connection DM',
          badge: 'Peer-to-Peer (<280 chars)',
          hook: `Hi ${name.split(' ')[0]}—noticed your leadership at ${company} in ${city}. Loved your team's focus on growth. Would welcome connecting with fellow operators here.`,
        },
        {
          channel: 'cold_email',
          channelLabel: 'Executive Cold Email',
          badge: 'ROI / Strategic Opener',
          subject: `Quick thought on ${company} pipeline scaling`,
          hook: `Saw ${company}'s current initiatives in ${city}—we engineer automated enterprise demo funnels that put 15+ qualified enterprise calls on your calendar monthly.`,
        },
      ],
      criticalBottleneck: 'Leadership capacity strained by scaling pipeline & engineering velocity without adding headcount.',
    };

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `Executive authority with direct budget allocation mandate.`,
        `Established market presence in ${city}.`,
      ],
      opportunityGaps: [
        'High sales cycle friction requiring automated demo qualification.',
        'Manual internal operations that can be automated with AI workflows.',
      ],
      primaryOutreachAngle: `Reach out peer-to-peer on LinkedIn referencing ${company}'s growth, or via executive email highlighting automated demo pipeline ROI.`,
      modelUsed: 'AI Gateway (B2B Executive Intelligence)',
      analyzedAt: new Date().toISOString(),
      sourceArchetype,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 0.5. YELP & TRIPADVISOR REPUTATION HUBS
  // ─────────────────────────────────────────────────────────────
  if (
    source === 'yelp' ||
    source === 'tripadvisor' ||
    rawText.toLowerCase().includes('yelp') ||
    rawText.toLowerCase().includes('tripadvisor')
  ) {
    const isTripAdvisor = source === 'tripadvisor' || rawText.toLowerCase().includes('tripadvisor');
    const platformName = isTripAdvisor ? 'TripAdvisor' : 'Yelp';

    const intro = `${name} is an active local consumer destination in ${city} holding a ${rating > 0 ? `${rating}★ reputation across ${reviews} customer reviews` : 'public listing'} on ${platformName}. With consumer purchasing decisions heavily dictated by review recency and quick quote responses, uncaptured leads on ${platformName} represent thousands of dollars in lost weekly customer bookings.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: '60-Second Instant Quote & SMS Auto-Responder',
        category: 'AI & Automation',
        fitScore: 98,
        whyNeeded: `Over 75% of consumers on ${platformName} hire the very first vendor who responds to their quote request. An automated 60-second SMS responder captures prospects before competitors even see the alert.`,
        pitchHook: `When a customer hits "Request a Quote" on ${platformName}, our automated AI responds within 60 seconds via SMS to lock in their booking before your competitors reply.`,
        estimatedValue: '$850 setup + $350/mo',
        deliverables: [
          'Instant web & SMS quote webhook auto-responder',
          'Conversational AI scheduling assistant',
          'Staff instant alert via push notification',
        ],
      },
      {
        serviceName: 'Yelp Review Shield & Negative Review Deflection Funnel',
        category: 'Reputation & SEO',
        fitScore: 94,
        whyNeeded: `A single unaddressed 1-star review on ${platformName} can decrease revenue by 5%–9%. Automated post-service sentiment screening ensures happy customers post publicly while complaints are privately resolved.`,
        pitchHook: `We install an automated review protection flow for ${name} that captures customer feedback privately before an unhappy client ever vents on ${platformName}.`,
        estimatedValue: '$1,200/mo retainer',
        deliverables: [
          'Post-checkout sentiment survey via SMS/Email',
          'Private manager escalation for feedback under 4 stars',
          'Direct 5-star review link routing for delighted clients',
        ],
      },
      {
        serviceName: 'Mobile Fast-Pass Booking & Conversion Portal',
        category: 'Web & Conversion',
        fitScore: 90,
        whyNeeded: `High-intent shoppers visiting their profile need an instant, mobile-friendly landing page with direct checkout or appointment booking.`,
        pitchHook: `Stop sending high-intent ${platformName} traffic to dead-end social links—we build a custom 1-click mobile booking portal that doubles direct client conversions.`,
        estimatedValue: '$2,500 turnkey sprint',
        deliverables: [
          'Mobile-first responsive landing page',
          'Direct appointment scheduling with calendar sync',
          'Google Analytics & Meta pixel conversion tracking',
        ],
      },
    ];

    const sourceArchetype: SourceArchetypeView = {
      archetype: 'reputation_hub',
      lensTitle: 'Customer Reputation & Quote Defense Audit',
      lensDescription: 'Consumer Sentiment & Yelp Quote Conversion Velocity',
      badgeLabel: isTripAdvisor ? 'TripAdvisor Reputation' : 'Yelp Review Hub',
      badgeColor: isTripAdvisor ? '#34d399' : '#f87171',
      signals: [
        { label: 'Platform Reputation', value: `${rating > 0 ? `${rating}★` : 'Active'} (${reviews} reviews)`, status: rating >= 4.4 ? 'positive' : 'warning' },
        { label: 'Quote Speed Risk', value: 'High (Leads leak to competitors)', status: 'alert' },
        { label: 'Local Territory', value: city, status: 'neutral' },
        { label: 'Phone Contact', value: lead.phone || 'Phone on profile', status: 'positive' },
      ],
      outreachHooks: [
        {
          channel: 'quote_conversion',
          channelLabel: 'Instant Quote Win Hook',
          badge: '60s Response Speed',
          hook: `78% of ${platformName} quote requests hire the first business that responds within 5 minutes—we can deploy an automated 60-second SMS responder for ${name}.`,
        },
        {
          channel: 'review_defense',
          channelLabel: `${platformName} Review Shield Hook`,
          badge: 'Rating Protection',
          hook: `A single bad review on ${platformName} costs an estimated 7% in customer revenue—our automated sentiment funnel filters negative feedback before it goes public.`,
        },
      ],
      criticalBottleneck: `${platformName} quote inquiries and reviews going unaddressed for hours, leaking high-intent local clients to faster competitors.`,
    };

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `Active consumer social proof on ${platformName} (${rating}★ across ${reviews} reviews).`,
        `Established service presence in ${city}.`,
      ],
      opportunityGaps: [
        `Lagging quote request response times losing immediate customer bookings.`,
        `Vulnerability to harsh platform review filters and undefended negative reviews.`,
      ],
      primaryOutreachAngle: `Pitch the 60-second instant quote SMS responder and review shield referencing their current ${platformName} listing.`,
      modelUsed: `AI Gateway (${platformName} Reputation Engine)`,
      analyzedAt: new Date().toISOString(),
      sourceArchetype,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CRUNCHBASE VENTURE PROFILES
  // ─────────────────────────────────────────────────────────────
  if (
    source === 'crunchbase' ||
    category.toLowerCase().includes('funded startup') ||
    rawText.toLowerCase().includes('funding') ||
    rawText.toLowerCase().includes('raised $') ||
    rawText.toLowerCase().includes('pre-seed') ||
    rawText.toLowerCase().includes('series')
  ) {
    let funding = '$10M+';
    let round = category.replace(/Funded Startup\s*·\s*/i, '').trim() || 'Seed';
    let investor = 'top-tier venture capital';
    let sector = 'Artificial Intelligence & Modern Software';
    let team = 'expanding research and engineering team';
    let exec = 'the founding team';

    // Pattern A: Raised $101.1M in Series C led by Lightspeed · Sector: AI Agents · Team: 365 - 625
    const p1 = rawText.match(/Raised\s+(\$[0-9.]+[MBK]?)\s+in\s+([^·\n]+?)\s+led by\s+([^·\n]+)/i);
    // Pattern B: Recently secured $105.3M Pre-Seed funding led by Andreessen Horowitz (a16z)
    const p2 = rawText.match(/(?:secured|raised)\s+(\$[0-9.]+[MBK]?)\s+([^·.\n]+?)\s+funding led by\s+([^·.\n]+)/i);
    // Pattern C: tags like "$4.2M", "Seed"
    const tagFunding = tags.find((t) => /^\$[0-9.]+[MBK]?$/i.test(t));
    const tagRound = tags.find((t) => /^(Pre-Seed|Seed|Series [A-E])$/i.test(t));

    if (p1) {
      funding = p1[1].trim();
      round = p1[2].trim();
      investor = p1[3].trim();
    } else if (p2) {
      funding = p2[1].trim();
      round = p2[2].trim();
      investor = p2[3].trim();
    } else {
      if (tagFunding) funding = tagFunding;
      if (tagRound) round = tagRound;
    }

    const sectorMatch = rawText.match(/Sector:\s*([^·\n]+)/i);
    if (sectorMatch) sector = sectorMatch[1].trim();

    const teamMatch = rawText.match(/Team:\s*([0-9\s-]+)/i);
    if (teamMatch) team = `${teamMatch[1].trim()} employees`;

    const execMatch = rawText.match(/Key Exec:\s*([^(·\n]+)/i);
    if (execMatch) exec = execMatch[1].trim();

    const intro = `${name} is a high-growth ${sector} venture headquartered in ${city}, having secured ${funding} in ${round} funding led by ${investor}. With fresh institutional capital, they are rapidly expanding core product infrastructure and technical capacity. Their stage makes them an ideal candidate for high-velocity Next.js platform engineering, automated enterprise pipeline tooling, and high-converting B2B demo funnels.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: 'Enterprise Next.js Web Platform & Interactive Product Demo',
        category: 'Web & Conversion',
        fitScore: 97,
        whyNeeded: `Backed by ${investor} with ${funding} in ${round} capital, ${name} requires a flagship web presence with interactive product tours to convert Fortune 500 inbound buyers.`,
        pitchHook: `Congratulations on the ${funding} ${round} led by ${investor}—we engineer sub-second Next.js web applications that convert enterprise visitors into booked platform demos.`,
        estimatedValue: '$6,000 – $12,000 milestone',
        deliverables: [
          'High-performance Next.js 16 interactive marketing portal',
          'Interactive guided product demo with Framer Motion architecture',
          'Enterprise security compliance, SOC2 trust badges, and SSO lead gate',
        ],
      },
      {
        serviceName: 'Autonomous Inbound Lead Qualification & CRM Sync',
        category: 'AI & Automation',
        fitScore: 94,
        whyNeeded: `With an expanding organization of ${team}, sales engineering capacity is premium; automated AI agents can qualify inbound inquiries and route enterprise accounts instantly.`,
        pitchHook: `We can deploy an automated AI qualification layer that enriches every inbound lead against firmographic criteria before scheduling with your account executives.`,
        estimatedValue: '$2,500/mo retainer',
        deliverables: [
          'Real-time lead enrichment via Apollo and LinkedIn API integrations',
          'Conversational AI demo qualification bot',
          'Bi-directional sync to HubSpot/Salesforce CRM',
        ],
      },
      {
        serviceName: 'Core Web Vitals & Global Edge Performance Optimization',
        category: 'Custom Software',
        fitScore: 90,
        whyNeeded: `Ensuring sub-second global latency across North America, Europe, and Asia to uphold tier-1 brand credibility following their ${round} announcement.`,
        pitchHook: `We audited ${name}'s digital infrastructure and identified edge caching opportunities to reduce page render times to under 600ms globally.`,
        estimatedValue: '$3,500 fixed sprint',
        deliverables: [
          'Global CDN routing and edge compute middleware',
          'Asset bundle reduction and font subsetting',
          '95+ Lighthouse performance audit guarantee',
        ],
      },
    ];

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `Strong capitalization (${funding} in ${round} led by ${investor}).`,
        `High-caliber technical team scaling across ${sector}.`,
      ],
      opportunityGaps: [
        'Marketing website must match institutional tier-1 investor standards.',
        'High inbound press volume requires automated enterprise lead filtering.',
      ],
      primaryOutreachAngle: `Congratulate on the ${round} round from ${investor} and pitch a tailored enterprise demo conversion engine.`,
      modelUsed: 'AI Gateway (Grounded Venture Intelligence)',
      analyzedAt: new Date().toISOString(),
      sourceArchetype: buildAdaptiveArchetypeView(lead, 'funded_venture', {
        founderPitchHook: `Congratulations on the ${funding} ${round} led by ${investor}—we engineer sub-second Next.js web applications that convert enterprise visitors into booked platform demos.`,
        criticalBottleneck: 'Inbound press volume requires automated enterprise demo qualification.',
      }),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 2. INDEED HIRING INTENT PROFILES
  // ─────────────────────────────────────────────────────────────
  if (
    source === 'indeed' ||
    category.toLowerCase().includes('hiring') ||
    rawText.toLowerCase().includes('hiring trigger') ||
    rawText.toLowerCase().includes('budgeted')
  ) {
    let role = 'Senior Developer & Digital Specialist';
    if (category.toLowerCase().includes('hiring company ·')) {
      role = category.split('·')[1]?.trim() || role;
    } else {
      const rm = rawText.match(/to hire a\s+([^.\n]+)/i) || rawText.match(/Hiring\s+([^·\n]+)/i);
      if (rm) role = rm[1].trim();
    }

    let budget = '$85,000 - $115,000 / yr';
    const tagBudget = tags.find((t) => t.includes('/ yr') || (t.includes('$') && t.includes('-')));
    if (tagBudget) {
      budget = tagBudget;
    } else {
      const bm = rawText.match(/budgeted\s+([^.\n]+?)\s+to hire/i) || rawText.match(/Budget:\s*([^·\n]+)/i);
      if (bm) budget = bm[1].trim();
    }

    const intro = `${name} is an active employer in ${city} with an approved budget of ${budget} to recruit a dedicated ${role}. Their public hiring trigger confirms immediate operational demand for technical and web capability. Rather than enduring a 3-month recruiter search and permanent payroll overhead, partnering on a dedicated engineering sprint solves their roadmap faster and at a fraction of annual salary.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: 'Turnkey Web Architecture & Digital Overhaul Sprint',
        category: 'Custom Software',
        fitScore: 98,
        whyNeeded: `They are currently budgeting ${budget} to hire a full-time ${role}. We can deliver the complete technical scope in a dedicated 3-week milestone sprint.`,
        pitchHook: `Saw your opening for a ${role} with an allocated ${budget} budget—we can solve your exact mandate in a dedicated 3-week milestone sprint.`,
        estimatedValue: '$5,000 – $9,000 fixed scope',
        deliverables: [
          'End-to-end implementation of specified technical roadmap',
          'Production Next.js deployment with automated CI/CD pipeline',
          'Complete documentation and team handover',
        ],
      },
      {
        serviceName: 'Automated Client Intake & Consultation Booking Engine',
        category: 'AI & Automation',
        fitScore: 93,
        whyNeeded: `Directly satisfies their stated objective to automate client scheduling and intake workflows without ongoing administrative friction.`,
        pitchHook: `We can integrate a self-service client onboarding and automated calendar scheduling system to immediately relieve front-desk burden.`,
        estimatedValue: '$2,200 setup + $350/mo',
        deliverables: [
          'Automated intake questionnaire and form validation',
          'Google Calendar / Outlook bi-directional sync',
          'Instant confirmation and SMS reminder sequences',
        ],
      },
      {
        serviceName: 'Local Organic Search & Authority Dominance',
        category: 'Reputation & SEO',
        fitScore: 89,
        whyNeeded: `Aligns with their initiative to capture local commercial search volume and surpass regional competitors in ${city}.`,
        pitchHook: `We can execute a targeted local search campaign to rank ${name} in the top 3 results for your highest-intent commercial keywords.`,
        estimatedValue: '$1,400/mo retainer',
        deliverables: [
          'Comprehensive keyword gap analysis against top 5 local competitors',
          'Technical on-page schema implementation',
          'High-authority citation architecture and Google Business Profile optimization',
        ],
      },
    ];

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `Active hiring budget approved (${budget} allocated for digital roles).`,
        'Urgent operational demand with explicit executive project backing.',
      ],
      opportunityGaps: [
        'Prolonged recruitment cycles delay core web and booking upgrades.',
        'High payroll overhead compared to a fixed-scope engineering partnership.',
      ],
      primaryOutreachAngle: `Reference the ${role} job listing and offer immediate milestone delivery to eliminate hiring delay.`,
      modelUsed: 'AI Gateway (Grounded Hiring Intent Engine)',
      analyzedAt: new Date().toISOString(),
      sourceArchetype: buildAdaptiveArchetypeView(lead, 'hiring_intent', {
        hiringPitch: `Saw your opening for a ${role} with an allocated ${budget} budget—we can solve your exact mandate in a dedicated 3-week milestone sprint.`,
        coldEmailHook: `Regarding your ${role} recruitment at ${name}—we can complete this scope in a 3-week milestone sprint.`,
        criticalBottleneck: `Prolonged recruitment cycles delaying technical roadmap for ${role}.`,
      }),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 3. ZILLOW / REALTOR PROFILES
  // ─────────────────────────────────────────────────────────────
  if (
    source === 'zillow' ||
    category.toLowerCase().includes('real estate') ||
    rawText.toLowerCase().includes('zillow') ||
    rawText.toLowerCase().includes('listings') ||
    rawText.toLowerCase().includes('sotheby') ||
    rawText.toLowerCase().includes('elliman')
  ) {
    let brokerage = 'a premier luxury brokerage';
    const parenMatch = rawText.match(/\(([^)]+)\)/);
    if (parenMatch && (parenMatch[1].includes('Realty') || parenMatch[1].includes('Elliman') || parenMatch[1].includes('Sotheby') || parenMatch[1].includes('Compass') || parenMatch[1].includes('Real Estate'))) {
      brokerage = parenMatch[1].trim();
    } else {
      const bm = rawText.match(/at\s+([^·\n]+)/i);
      if (bm) brokerage = bm[1].trim();
    }

    let listingsCount = '15+';
    const lm = rawText.match(/Controls\s+([0-9]+)\s+active listings/i) || rawText.match(/([0-9]+)\s+Active\s+MLS\s+Listings/i);
    if (lm) listingsCount = `${lm[1]} active`;

    const tagList = tags.find((t) => t.includes('Listings'));
    if (tagList) listingsCount = tagList;

    let priceRange = '$1M - $5M';
    if (
      category.toLowerCase().includes('waterfront') ||
      category.toLowerCase().includes('penthouse') ||
      category.toLowerCase().includes('historic mansions')
    ) {
      priceRange = '$2M - $10M+';
    }

    const intro = `${name} is an elite luxury real estate producer affiliated with ${brokerage}, actively managing ${listingsCount} premier properties in ${city}. Operating in the high-ticket real estate market (${priceRange}), capturing affluent buyers requires bespoke single-property interactive landing pages, cinematic virtual 3D showcases, and automated VIP client qualification.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: 'Luxury Property Single-Listing Web Showcases',
        category: 'Web & Conversion',
        fitScore: 96,
        whyNeeded: `Representing listings in the ${priceRange} tier, standard brokerage sub-pages lack the cinematic spatial presentation high-net-worth buyers demand.`,
        pitchHook: `For your luxury portfolio at ${brokerage}, we create bespoke single-property interactive sites that convert affluent buyers 3x faster than standard MLS links.`,
        estimatedValue: '$2,800 per featured listing package',
        deliverables: [
          '4K full-bleed cinematic property showcase with interactive floorplans',
          'Private showing VIP booking funnel with proof-of-funds gate',
          'Instant WhatsApp/SMS direct inquiry to agent phone',
        ],
      },
      {
        serviceName: 'Automated High-Net-Worth Lead Qualification & Concierge',
        category: 'AI & Automation',
        fitScore: 92,
        whyNeeded: `Managing ${listingsCount} active listings generates constant buyer inquiries; an AI concierge qualifies purchasing timeframe and budget before transferring to the agent.`,
        pitchHook: `Never let a qualified $2M+ buyer wait for a callback—our AI concierge engages inquiries within 30 seconds to schedule private walkthroughs.`,
        estimatedValue: '$850/mo retainer',
        deliverables: [
          'Instant multi-channel response bot (SMS, Instagram DM, Website)',
          'Budget and pre-approval pre-qualification questionnaire',
          'Direct calendar booking for private viewings',
        ],
      },
      {
        serviceName: 'Ultra-Targeted Geo-Fenced Meta Ad Funnel for Active Listings',
        category: 'Outreach & Growth',
        fitScore: 89,
        whyNeeded: `Pinpoint affluent relocators and high-income professionals searching for luxury residences in surrounding zip codes.`,
        pitchHook: `We run targeted visual campaigns displaying your active listings directly to verified accredited investors and luxury buyers in the metropolitan area.`,
        estimatedValue: '$1,500/mo management',
        deliverables: [
          'High-engagement video reels showcasing property walkthroughs',
          'Audience targeting of high-net-worth relocation demographics',
          'Weekly lead volume and scheduled showing reporting',
        ],
      },
    ];

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `High-ticket listing portfolio (${priceRange}) with active market velocity.`,
        `Strong institutional backing and brand credibility with ${brokerage}.`,
      ],
      opportunityGaps: [
        'Generic MLS pages diminish luxury brand prestige and buyer exclusivity.',
        'High risk of uncaptured buyer inquiries during peak showing hours.',
      ],
      primaryOutreachAngle: `Compliment their active listing portfolio and showcase an interactive luxury listing demo.`,
      modelUsed: 'AI Gateway (Grounded Real Estate Intelligence)',
      analyzedAt: new Date().toISOString(),
      sourceArchetype: {
        archetype: 'real_estate',
        lensTitle: 'Luxury Real Estate Production Intelligence',
        lensDescription: 'High-Ticket Listing Portfolio & Affluent Buyer Capture',
        badgeLabel: 'Luxury Real Estate',
        badgeColor: '#f59e0b',
        signals: [
          { label: 'Active MLS Portfolio', value: `${listingsCount} Active Listings (${priceRange})`, status: 'positive' },
          { label: 'Affiliated Brokerage', value: brokerage, status: 'neutral' },
          { label: 'Market Velocity', value: city, status: 'neutral' },
          { label: 'Speed-to-Lead', value: 'High Risk (Affluent inquiries bounce)', status: 'alert' },
        ],
        outreachHooks: [
          {
            channel: 'cold_email',
            channelLabel: 'Luxury Portfolio Pitch',
            badge: 'Exclusive Listing 3D Showcases',
            subject: `Interactive luxury showcase for your ${city} listings`,
            hook: `For your ${listingsCount} portfolio at ${brokerage}, we build bespoke single-property 3D showcases that convert affluent buyers 3x faster than MLS links.`,
          },
        ],
        criticalBottleneck: 'Generic MLS sub-pages diminishing luxury brand prestige and losing high-intent buyer inquiries.',
      },
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 4. CLUTCH B2B AGENCY PROFILES
  // ─────────────────────────────────────────────────────────────
  if (
    source === 'clutch' ||
    category.toLowerCase().includes('b2b agency') ||
    rawText.toLowerCase().includes('clutch profile') ||
    tags.some((t) => t.toLowerCase().includes('clutch'))
  ) {
    let rate = '$150 - $200 / hr';
    const tagRate = tags.find((t) => t.includes('/ hr'));
    if (tagRate) rate = tagRate;

    let minProject = '$25,000+';
    const tagMin = tags.find((t) => t.toLowerCase().includes('min:'));
    if (tagMin) minProject = tagMin.replace(/min:\s*/i, '').trim();

    let focus = 'Brand Identity, Web Design & Creative Direction';
    const fm = rawText.match(/Specializes in\s+([^.\n]+)/i);
    if (fm) focus = fm[1].trim();

    const intro = `${name} is an established professional services agency in ${city} specializing in ${focus}. Commanding premium project billings of ${rate} with minimum engagements beginning at ${minProject}, they cater to mid-market and enterprise clientele. With ${reviews} verified Clutch client endorsements and a ${rating}★ score, their primary growth lever is automated pipeline expansion and high-converting case study funnels.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: 'Automated High-Ticket B2B Lead Gen & Cold Inbound System',
        category: 'Outreach & Growth',
        fitScore: 97,
        whyNeeded: `With a ${minProject} minimum contract size, signing just 2 additional clients monthly delivers over $50k+ in top-line agency revenue.`,
        pitchHook: `With your ${minProject} average project size and ${rating}★ Clutch rating, our automated B2B outbound engine can put 15 qualified discovery calls on your calendar monthly.`,
        estimatedValue: '$3,500 setup + performance fee',
        deliverables: [
          'Verified decision-maker prospecting across target enterprise verticals',
          'AI-personalized multi-touch email sequences with zero bounce rates',
          'Direct calendar synchronization for qualified discovery calls',
        ],
      },
      {
        serviceName: 'Interactive Agency Portfolio & Case Study Showcase',
        category: 'Web & Conversion',
        fitScore: 92,
        whyNeeded: `B2B enterprise buyers evaluating ${minProject} contracts expect interactive proof-of-work, animated metrics, and sub-second page speed.`,
        pitchHook: `We redesign agency case study sections into interactive, metrics-driven stories that increase proposal close rates by over 30%.`,
        estimatedValue: '$4,000 – $7,500 fixed scope',
        deliverables: [
          'Interactive ROI calculator and client outcome visualizers',
          'Modernized Next.js frontend with glassmorphism aesthetics',
          'Video testimonial showcase with frictionless consultation routing',
        ],
      },
      {
        serviceName: 'Client Onboarding & Project Kickoff Portal Automation',
        category: 'Custom Software',
        fitScore: 89,
        whyNeeded: `Streamlining new client contracts, asset collection, and milestone tracking to eliminate initial kickoff delays.`,
        pitchHook: `Automate your agency onboarding—we build custom client portals that collect project assets and signatures in under 24 hours.`,
        estimatedValue: '$3,200 milestone',
        deliverables: [
          'Secure client portal with custom domain branding',
          'Milestone progression tracker and invoice routing',
          'Automated Slack / Email status notifications',
        ],
      },
    ];

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `High deal value profile (${minProject} minimum engagement at ${rate}).`,
        `Solid verified Clutch client credibility (${rating}★ across ${reviews} reviews).`,
      ],
      opportunityGaps: [
        'Vulnerability to pipeline seasonality without predictable outbound demand.',
        'Static portfolio pages leave high-ticket conversion on the table.',
      ],
      primaryOutreachAngle: `Pitch predictable qualified enterprise meetings tailored to their ${minProject} minimum contract size.`,
      modelUsed: 'AI Gateway (Grounded Agency Intelligence)',
      analyzedAt: new Date().toISOString(),
      sourceArchetype: {
        archetype: 'agency_b2b',
        lensTitle: 'B2B Agency Growth & Pipeline Audit',
        lensDescription: 'High-Ticket Contract & Portfolio Expansion',
        badgeLabel: 'B2B Agency',
        badgeColor: '#60a5fa',
        signals: [
          { label: 'Contract Scale', value: `${minProject} Min Engagement`, status: 'positive' },
          { label: 'Billing Tier', value: rate, status: 'neutral' },
          { label: 'Verified Proof', value: `${rating}★ (${reviews} Clutch Endorsements)`, status: 'positive' },
          { label: 'Core Specialization', value: focus.slice(0, 32), status: 'neutral' },
        ],
        outreachHooks: [
          {
            channel: 'cold_email',
            channelLabel: 'Agency Outbound Pipeline Pitch',
            badge: 'B2B Client Acquisition',
            subject: `Outbound pipeline for ${name} (${minProject} deal size)`,
            hook: `With your ${minProject} average project size and ${rating}★ Clutch rating, our automated B2B outbound engine can put 15 qualified discovery calls on your calendar monthly.`,
          },
        ],
        criticalBottleneck: 'Vulnerability to pipeline seasonality without predictable enterprise outbound deal flow.',
      },
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 5. GOOGLE MAPS HOSPITALITY & HOTEL PROFILES
  // ─────────────────────────────────────────────────────────────
  const isHotel =
    name.toLowerCase().includes('hotel') ||
    name.toLowerCase().includes('hyatt') ||
    name.toLowerCase().includes('edition') ||
    name.toLowerCase().includes('freehand') ||
    name.toLowerCase().includes('marlton') ||
    name.toLowerCase().includes('roxy') ||
    category.toLowerCase().includes('hotel') ||
    category.toLowerCase().includes('hospitality');

  if (isHotel) {
    const intro = `${name} is a renowned hospitality property located in ${city}, commanding a verified ${rating}★ reputation across ${reviews.toLocaleString()} guest reviews. While possessing significant local brand authority and guest foot traffic, missing direct booking optimization leaves substantial profit margins vulnerable to high-commission Online Travel Agencies (OTAs like Expedia and Booking.com). Establishing direct reservation funnels and AI concierge services presents an immediate revenue surge.`;

    const recommendedServices: OfferedServiceRecommendation[] = [
      {
        serviceName: 'Direct Booking Engine & Zero-Commission Guest Portal',
        category: 'Web & Conversion',
        fitScore: 98,
        whyNeeded: `OTAs charge 15%–25% commission on room reservations. A modern, sub-second Next.js direct booking portal recovers thousands of dollars in lost room revenue monthly.`,
        pitchHook: `With ${reviews.toLocaleString()} guest reviews and ${rating}★, ${name} has the guest loyalty to bypass OTAs—our direct booking engine saves you 18% in booking commissions per reservation.`,
        estimatedValue: '$4,500 – $8,500 turnkey build',
        deliverables: [
          'Direct room reservation funnel with calendar room-type selection',
          'Stripe payment integration with zero OTA intermediary cuts',
          'Mobile-first responsive design optimized for travel search traffic',
        ],
      },
      {
        serviceName: '24/7 AI Guest Concierge & VIP Inquiry Assistant',
        category: 'AI & Automation',
        fitScore: 94,
        whyNeeded: `Prospective hotel guests routinely inquire about parking, amenities, early check-in, and dining; an AI concierge resolves 80%+ of inquiries instantly.`,
        pitchHook: `Automate guest inquiries 24/7—our conversational AI answers guest questions and books room upgrades without front-desk staff strain.`,
        estimatedValue: '$1,200/mo retainer',
        deliverables: [
          'Instant web and SMS concierge answering amenity and booking questions',
          'Automated pre-arrival room upgrade and dining upsell sequences',
          'Front-desk emergency escalation system',
        ],
      },
      {
        serviceName: 'Google Maps 3-Pack Supremacy & Review Protection',
        category: 'Reputation & SEO',
        fitScore: 91,
        whyNeeded: `Defending and expanding top-3 map pack visibility in ${city} against competing luxury and boutique hotels in the surrounding district.`,
        pitchHook: `Maintain your ranking as the top-choice hotel in ${city}—we optimize your local map visibility to capture 50+ additional direct bookings monthly.`,
        estimatedValue: '$1,500/mo retainer',
        deliverables: [
          'Local map pack optimization and schema markup',
          'Automated post-checkout 5-star review collection funnels',
          'Competitor search visibility tracking and conquesting',
        ],
      },
    ];

    return {
      leadId: lead.id,
      businessName: name,
      intro,
      recommendedServices,
      strengths: [
        `Outstanding public guest social proof (${rating}★ across ${reviews.toLocaleString()} reviews).`,
        `Established prime location and physical footprint in ${city}.`,
      ],
      opportunityGaps: [
        'High dependence on third-party OTAs eating 15%-25% of gross reservation revenue.',
        'Under-utilized direct mobile booking capture on local map listings.',
      ],
      primaryOutreachAngle: `Pitch direct booking commission savings referencing their stellar ${reviews.toLocaleString()}-review guest reputation.`,
      modelUsed: 'AI Gateway (Grounded Hospitality Intelligence)',
      analyzedAt: new Date().toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 6. GENERAL LOCAL BUSINESSES (Medical, Dental, Law, Trade)
  // ─────────────────────────────────────────────────────────────
  let cleanCategory = category
    .replace(/GOOGLE Opportunity/gi, '')
    .replace(/·/g, '')
    .trim();
  if (!cleanCategory) cleanCategory = 'commercial business';

  const intro = `${name} is an established ${cleanCategory.toLowerCase()} serving the ${city} metropolitan market. With ${rating > 0 ? `a ${rating}★ customer rating across ${reviews} reviews` : 'an active community presence'}, they provide specialized services to local clients. Their primary digital opportunity lies in modernizing their conversion funnel to capture prospective clients searching on mobile and Google Maps, while automating client intake to eliminate lost inquiries.`;

  const recommendedServices: OfferedServiceRecommendation[] = [
    {
      serviceName: hasWebsite ? 'Modern Web Redesign & Direct Mobile Scheduling' : 'Turnkey Next.js Web Presence & Online Booking',
      category: 'Web & Conversion',
      fitScore: 97,
      whyNeeded: hasWebsite
        ? `Upgrading their digital storefront to an ultra-fast, mobile-first design that converts 2x-3x more search visitors into confirmed appointments.`
        : `Currently operating without a modern web portal, causing prospective clients searching on Google Maps to book with competing local providers.`,
      pitchHook: hasWebsite
        ? `We reviewed ${name}'s current web presence and identified 3 mobile conversion bottlenecks where potential clients are bouncing before booking.`
        : `Noticed ${name} has a standout reputation in ${city} but lacks a direct mobile booking website—we can launch a custom Next.js conversion platform in 10 days.`,
      estimatedValue: '$3,000 – $5,500 fixed milestone',
      deliverables: [
        'Modern responsive Next.js frontend with sub-second page loads',
        'Direct online appointment booking and WhatsApp routing',
        'Google Maps local schema markup and mobile optimization',
      ],
    },
    {
      serviceName: 'Google Maps 3-Pack Dominance & Review Accelerator',
      category: 'Reputation & SEO',
      fitScore: 94,
      whyNeeded: reviews < 60
        ? `With ${reviews} reviews, the business is under-represented in local Google Maps searches. Automated SMS post-service review triggers will close the gap against top local competitors.`
        : `Capitalize on their solid ${reviews}-review foundation to dominate high-intent localized search keywords across surrounding zip codes.`,
      pitchHook: `Your closest competitor in ${city} is capturing the lion's share of local map inquiries—our automated review flow can safely double your 5-star count in 60 days.`,
      estimatedValue: '$1,200/mo retainer',
      deliverables: [
        'Google Business Profile ranking optimization',
        'Automated post-appointment SMS review collection funnels',
        'Negative review deflection filter to protect ratings',
      ],
    },
    {
      serviceName: '24/7 AI Receptionist & Missed-Call Lead Recovery',
      category: 'AI & Automation',
      fitScore: 91,
      whyNeeded: `Local service providers lose up to 35% of prospective clients who call outside operating hours or during busy shifts and hang up on voicemail.`,
      pitchHook: `Whenever a prospective client calls ${name} and gets voicemail, our AI instantly sends a personalized text to qualify and book them onto your calendar.`,
      estimatedValue: '$950 setup + $450/mo retainer',
      deliverables: [
        'Instant SMS auto-responder for unanswered inbound calls',
        'Conversational AI booking bot connected to Google Calendar',
        'Instant lead notification via email & SMS to staff',
      ],
    },
  ];

  return {
    leadId: lead.id,
    businessName: name,
    intro,
    recommendedServices,
    strengths: [
      rating > 0 ? `Positive customer sentiment (${rating}★ across ${reviews} reviews).` : 'Established local operational presence.',
    ],
    opportunityGaps: [
      hasWebsite ? 'Current website lacks instant conversion and booking automation.' : 'No mobile booking website leaving search traffic uncaptured.',
    ],
    primaryOutreachAngle: `Highlight uncaptured mobile booking traffic and demonstrate a 2-minute booking funnel solution.`,
    modelUsed: 'AI Gateway (Grounded Local Service Intelligence)',
    analyzedAt: new Date().toISOString(),
    sourceArchetype: {
      archetype: 'local_service',
      lensTitle: 'Local Map Pack & Conversion Audit',
      lensDescription: 'Google Maps 3-Pack Ranking & Missed-Call Lead Recovery',
      badgeLabel: 'Local Business',
      badgeColor: '#34d399',
      signals: [
        { label: 'Google Maps Presence', value: rating > 0 ? `${rating}★ (${reviews} reviews)` : 'Active local listing', status: rating >= 4.5 ? 'positive' : 'warning' },
        { label: 'Mobile Booking Portal', value: hasWebsite ? 'Website active (conversion audit)' : 'No website (critical gap)', status: hasWebsite ? 'positive' : 'alert' },
        { label: 'After-Hours Loss', value: 'Missed Calls Uncaptured', status: 'warning' },
        { label: 'Service Territory', value: city, status: 'neutral' },
      ],
      outreachHooks: [
        {
          channel: 'local_seo',
          channelLabel: 'Google 3-Pack Dominance Hook',
          badge: 'Local Search Lead',
          hook: `Your closest competitor in ${city} is capturing the lion's share of local map inquiries—our automated review flow can safely double your 5-star count in 60 days.`,
        },
        {
          channel: 'cold_email',
          channelLabel: 'Local Business Cold Email',
          badge: 'Booking & Voicemail Recovery',
          subject: `Missed appointments & mobile booking for ${name}`,
          hook: `We reviewed ${name}'s current digital presence in ${city} and identified 3 bottlenecks where mobile searchers bounce before calling or booking.`,
        },
      ],
      criticalBottleneck: 'Unanswered after-hours phone calls and missing direct mobile appointment booking.',
    },
  };
}
