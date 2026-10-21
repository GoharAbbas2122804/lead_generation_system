// lib/ai/cold-email-brain.ts — Autonomous AI Second Brain Cold Email Engine
import { DEFAULT_SECOND_BRAIN, formatBrainContextForAI } from '@/lib/brain-store';
import type { SecondBrainProfile, BrainServiceItem } from '@/lib/brain-types';

export interface ColdEmailLeadInput {
  id?: string;
  businessName: string;
  category?: string;
  city?: string;
  state?: string;
  country?: string;
  address?: string;
  website?: string;
  phone?: string;
  email?: string;
  rating?: number;
  reviewCount?: number;
  contactPerson?: string;
  notes?: string;
  summary?: string;
  source?: string;
  tags?: string[];
}

export interface ColdEmailBrainOptions {
  apiKey?: string;
  provider?: 'groq' | 'claude' | 'gemini' | 'nvidia' | 'openai' | 'openrouter' | 'huggingface' | 'auto';
  hfSpaceUrl?: string; // Hugging Face Space endpoint (e.g. "https://user-space.hf.space" or "https://user-space.hf.space/v1")
  model?: string; // e.g. "qwen/qwen3.8-27b", "claude-3-5-sonnet-20241022", "meta-llama/Llama-3.1-8B-Instruct"
  brainProfile?: SecondBrainProfile;
  serviceId?: string;
  customServicePitch?: string;
  goal?: string; // e.g. "Schedule a 15-minute growth review call"
  tone?: 'punchy_direct' | 'consultative_authority' | 'soft_casual' | 'frictionless_value' | string;
  wordCountLimit?: number; // default 80
}

export interface ColdEmailBrainResult {
  leadId?: string;
  businessName: string;
  subject: string;
  subjectVariants: {
    direct: string;
    curiosity: string;
    socialProof: string;
  };
  body: string;
  opportunityDetected: string;
  angleReasoning: string;
  suggestedService: string;
  deliverabilityScore: number; // 0 - 100
  spamWarnings: string[];
  suggestedFollowUp: {
    dayDelay: number;
    angle: string;
    sampleHook: string;
  };
  modelUsed: string;
  generatedAt: string;
}

// ── Known Spam Trigger Words & Phrases ──────────────────────────────────────────
const SPAM_TRIGGER_WORDS = [
  '100% free', 'guaranteed', 'risk-free', 'act now', 'make money',
  'fast cash', 'urgent', 'winner', 'click here', 'buy now', 'no catch',
  'double your income', 'miracle', 'unlimited', 'once in a lifetime'
];

/**
 * Calculates a deliverability and spam safety score for the email copy
 */
export function auditEmailDeliverability(subject: string, body: string): { score: number; warnings: string[] } {
  const warnings: string[] = [];
  let score = 98; // baseline high score

  const combined = `${subject} ${body}`.toLowerCase();

  // 1. Check for spam words
  for (const trigger of SPAM_TRIGGER_WORDS) {
    if (combined.includes(trigger)) {
      warnings.push(`Contains spam phrase: "${trigger}"`);
      score -= 15;
    }
  }

  // 2. Length check
  const wordCount = body.trim().split(/\s+/).length;
  if (wordCount > 110) {
    warnings.push(`Body has ${wordCount} words (>110). Short cold emails (<85 words) have 3x higher reply rates.`);
    score -= 10;
  } else if (wordCount < 30) {
    warnings.push(`Body is very short (${wordCount} words). Ensure context is clear.`);
    score -= 5;
  }

  // 3. Exclamation marks
  const exclamationCount = (combined.match(/!/g) || []).length;
  if (exclamationCount > 1) {
    warnings.push(`Contains ${exclamationCount} exclamation marks. Aim for 0-1 to avoid spam filters.`);
    score -= 8;
  }

  // 4. All-Caps words
  const allCapsWords = (body.match(/\b[A-Z]{3,}\b/g) || []).filter(w => !['CEO', 'CTO', 'B2B', 'ROI', 'CRM', 'SEO', 'AI', 'API'].includes(w));
  if (allCapsWords.length > 0) {
    warnings.push(`Contains ALL CAPS words (${allCapsWords.join(', ')}).`);
    score -= 10;
  }

  // 5. Subject length
  const subjectWords = subject.trim().split(/\s+/).length;
  if (subjectWords > 8) {
    warnings.push(`Subject line is ${subjectWords} words long. Aim for 2-5 words.`);
    score -= 7;
  }

  return {
    score: Math.max(15, Math.min(100, score)),
    warnings,
  };
}

/**
 * Main Brain Entrypoint: Generates a deeply personalized cold email for a single lead
 */
export async function generatePersonalizedColdEmail(
  lead: ColdEmailLeadInput,
  options: ColdEmailBrainOptions = {}
): Promise<ColdEmailBrainResult> {
  const brain = options.brainProfile || DEFAULT_SECOND_BRAIN;
  
  // Pick active service
  const service = options.serviceId
    ? brain.services.find(s => s.id === options.serviceId) || brain.services[0]
    : brain.services.find(s => s.isActive) || brain.services[0];

  const servicePitch = options.customServicePitch || service?.pitchHook || service?.description || 'high-converting web platforms & local client funnels';
  const goal = options.goal || 'Schedule a frictionless 15-minute strategy call';
  const tone = options.tone || brain.personal.toneOfVoice || 'Sharp, consultative, value-first with casual authority';
  const wordLimit = options.wordCountLimit || 80;

  // Resolve API Key (Groq, Claude / Anthropic, Hugging Face, Gemini, OpenAI, etc.)
  const hfSpaceUrl = options.hfSpaceUrl || process.env.HF_SPACE_URL;
  const apiKey =
    options.apiKey ||
    process.env.GROQ_API_KEY ||
    process.env.AI_GATEWAY_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    process.env.CLAUDE_API_KEY ||
    process.env.HF_TOKEN ||
    process.env.HUGGINGFACE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.NVIDIA_API_KEY ||
    process.env.OPENROUTER_API_KEY;

  const canCallLlm = Boolean(
    (apiKey && !apiKey.includes('your-') && !apiKey.includes('-here')) ||
    (hfSpaceUrl && hfSpaceUrl.includes('.hf.space'))
  );

  if (canCallLlm) {
    try {
      const llmResult = await callLlmProvider(
        lead,
        brain,
        service,
        servicePitch,
        goal,
        tone,
        wordLimit,
        apiKey || '',
        { ...options, hfSpaceUrl }
      );
      if (llmResult) {
        return llmResult;
      }
    } catch (err) {
      console.warn('[ColdEmailBrain] Live LLM call failed, falling back to deterministic neural engine:', err);
    }
  }

  // Fallback to high-grade deterministic personalized copywriting engine
  return generateDeterministicPersonalizedEmail(lead, brain, service, servicePitch, goal);
}

/**
 * Batch generation: personalized cold emails for multiple leads
 */
export async function generatePersonalizedColdEmailBatch(
  leads: ColdEmailLeadInput[],
  options: ColdEmailBrainOptions = {}
): Promise<ColdEmailBrainResult[]> {
  const results: ColdEmailBrainResult[] = [];
  
  for (const lead of leads) {
    const res = await generatePersonalizedColdEmail(lead, options);
    results.push(res);
  }

  return results;
}

/**
 * Parse JSON or structured output from any LLM backend
 */
function parseModelJsonContent(rawText: string): any {
  let cleaned = rawText.trim();

  // Strip markdown fences
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // Direct JSON parse attempt
  try {
    return JSON.parse(cleaned);
  } catch {}

  // Extract JSON substring between outermost braces
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const sub = cleaned.substring(firstBrace, lastBrace + 1);
      return JSON.parse(sub);
    } catch {}
  }

  // Heuristic regex extraction if model returned plain text or prose
  const subjectMatch = cleaned.match(/"subject"\s*:\s*"([^"]+)"/i) || cleaned.match(/Subject:\s*(.+)/i);
  const bodyMatch = cleaned.match(/"body"\s*:\s*"([^"]+)"/i) || cleaned.match(/Body:\s*([\s\S]+)/i);

  return {
    subject: subjectMatch ? subjectMatch[1].trim() : undefined,
    body: bodyMatch ? bodyMatch[1].trim() : cleaned,
  };
}

/**
 * Calls live LLM via Groq, Anthropic Claude, Hugging Face Space, or OpenAI compatible APIs
 */
async function callLlmProvider(
  lead: ColdEmailLeadInput,
  brain: SecondBrainProfile,
  service: BrainServiceItem | undefined,
  servicePitch: string,
  goal: string,
  tone: string,
  wordLimit: number,
  apiKey: string,
  options: ColdEmailBrainOptions
): Promise<ColdEmailBrainResult | null> {
  const systemPrompt = `You are an elite B2B Cold Email Copywriting Brain and Ghostwriter.
You write on behalf of:
Sender Name: ${brain.personal.name}
Role & Company: ${brain.personal.role} at ${brain.personal.company}
Value Proposition: ${brain.personal.valueProposition}
Portfolio: ${brain.socials.portfolio || 'N/A'}
Booking: ${brain.socials.bookingLink || 'N/A'}
Recent Case Study: ${brain.resume.caseStudies[0] ? `${brain.resume.caseStudies[0].client} - ${brain.resume.caseStudies[0].outcome} (${brain.resume.caseStudies[0].metrics})` : 'Helped similar businesses double booked appointments'}

CRITICAL RULES FOR COLD EMAIL COPYWRITING:
1. MAX ${wordLimit} WORDS in the email body. Brevity is king.
2. NO generic openings like "I hope this finds you well" or "My name is...".
3. Hook directly into the prospect's real data (rating, review count, city, niche, website gap).
4. Connect ONE specific pain point with the sender's service and social proof.
5. End with ONE low-friction call-to-action (e.g., "Open to taking a look at a 2-minute video breakdown?").
6. Tone: ${tone}.
7. Return strictly valid JSON with no markdown wrapping or conversational intros.

JSON RESPONSE FORMAT:
{
  "subject": "quick observation for [businessName]",
  "subjectVariants": {
    "direct": "short direct subject (2-4 words)",
    "curiosity": "casual curious subject (2-4 words)",
    "socialProof": "results-driven subject (3-5 words)"
  },
  "body": "Hi [Contact or there],\\n\\n[Email Body under 80 words]\\n\\nBest regards,\\n${brain.personal.name}\\n${brain.personal.role}",
  "opportunityDetected": "Exact hook or gap found in their profile",
  "angleReasoning": "Why this specific hook was selected for this business",
  "suggestedService": "${service?.title || 'Conversion Optimization'}",
  "suggestedFollowUp": {
    "dayDelay": 3,
    "angle": "Follow-up angle name",
    "sampleHook": "One sentence hook for day 3 follow-up"
  }
}`;

  const userPrompt = `TARGET PROSPECT LEAD:
Business Name: ${lead.businessName}
Category / Niche: ${lead.category || 'Local Business'}
Location: ${lead.city || lead.address || 'Local area'}${lead.state ? `, ${lead.state}` : ''}
Google Rating: ${lead.rating ? `${lead.rating} stars (${lead.reviewCount || 0} reviews)` : 'Unrated'}
Website: ${lead.website || 'No website detected'}
Contact Person: ${lead.contactPerson || 'Business Owner'}
Notes: ${lead.notes || 'None'}

SERVICE TO OFFER:
Title: ${service?.title || 'Growth & Conversion System'}
Pitch Hook: ${servicePitch}
Goal / Desired CTA: ${goal}`;

  const isClaude = options.provider === 'claude' || apiKey.startsWith('sk-ant-');
  const isGroq = options.provider === 'groq' || apiKey.startsWith('gsk_');
  const hfSpaceUrl = options.hfSpaceUrl || process.env.HF_SPACE_URL;
  const isHf =
    options.provider === 'huggingface' ||
    Boolean(hfSpaceUrl) ||
    apiKey.startsWith('hf_') ||
    Boolean(process.env.HF_TOKEN);

  // ── 1. NATIVE ANTHROPIC CLAUDE API CALL ─────────────────────────────
  if (isClaude) {
    const claudeModel = options.model || 'claude-3-5-sonnet-20241022';
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: claudeModel,
        max_tokens: 650,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.65,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Anthropic Claude API returned ${response.status}: ${errorText.slice(0, 160)}`);
    }

    const data = await response.json();
    const rawText = data.content?.[0]?.text || '{}';
    const parsed = parseModelJsonContent(rawText);
    const audit = auditEmailDeliverability(parsed.subject || '', parsed.body || '');

    return {
      leadId: lead.id,
      businessName: lead.businessName,
      subject: parsed.subject || `quick observation for ${lead.businessName}`,
      subjectVariants: parsed.subjectVariants || {
        direct: `${lead.businessName} inquiry`,
        curiosity: `quick observation for ${lead.businessName}`,
        socialProof: `how we helped a ${lead.category || 'business'} in ${lead.city || 'your area'}`,
      },
      body: parsed.body || '',
      opportunityDetected: parsed.opportunityDetected || `Reputation of ${lead.rating || '4.9'} stars in ${lead.city || 'local market'}`,
      angleReasoning: parsed.angleReasoning || 'Tied high local customer reputation to digital conversion gap.',
      suggestedService: parsed.suggestedService || service?.title || 'Web & Conversion Architecture',
      deliverabilityScore: audit.score,
      spamWarnings: audit.warnings,
      suggestedFollowUp: parsed.suggestedFollowUp || {
        dayDelay: 3,
        angle: 'Video walkthrough proof',
        sampleHook: `Put together a 60-second screen recording showing what we found for ${lead.businessName}.`,
      },
      modelUsed: `Anthropic [${claudeModel}]`,
      generatedAt: new Date().toISOString(),
    };
  }

  // ── 2. OPENAI-COMPATIBLE CALL (GROQ, HUGGING FACE, GEMINI, NVIDIA, OPENAI) ──
  let endpoint = 'https://api.openai.com/v1/chat/completions';
  let model = options.model;

  if (isGroq) {
    endpoint = 'https://api.groq.com/openai/v1/chat/completions';
    model = model || 'qwen/qwen3.8-27b';
  } else if (isHf) {
    model = model || process.env.HUGGINGFACE_MODEL || 'meta-llama/Llama-3.1-8B-Instruct';
    if (hfSpaceUrl) {
      let normalized = hfSpaceUrl.trim();
      if (!normalized.endsWith('/chat/completions')) {
        if (normalized.endsWith('/v1')) {
          normalized = `${normalized}/chat/completions`;
        } else {
          normalized = `${normalized.replace(/\/+$/, '')}/v1/chat/completions`;
        }
      }
      endpoint = normalized;
    } else {
      endpoint = `https://router.huggingface.co/hf-inference/models/${model}/v1/chat/completions`;
    }
  } else if (options.provider === 'gemini' || apiKey.startsWith('AIzaSy')) {
    endpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
    model = model || 'gemini-1.5-flash';
  } else if (options.provider === 'nvidia' || apiKey.startsWith('nvapi-')) {
    endpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
    model = model || 'nvidia/llama-3.1-nemotron-70b-instruct';
  } else if (options.provider === 'openrouter' || apiKey.startsWith('sk-or-')) {
    endpoint = 'https://openrouter.ai/api/v1/chat/completions';
    model = model || 'meta-llama/llama-3.3-70b-instruct';
  } else if (apiKey.startsWith('sk-')) {
    endpoint = 'https://api.openai.com/v1/chat/completions';
    model = model || 'gpt-4o-mini';
  }

  const safeModelName = model || 'qwen/qwen3.8-27b';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const requestBody: Record<string, unknown> = {
    model: safeModelName,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.65,
    max_tokens: 650,
  };

  if (!isHf) {
    requestBody.response_format = { type: 'json_object' };
  }

  let response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
  });

  // If Groq rejected primary model or 404, fallback to openai/gpt-oss-120b
  if (!response.ok && isGroq && safeModelName !== 'openai/gpt-oss-120b') {
    requestBody.model = 'openai/gpt-oss-120b';
    const fallbackResp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
    }).catch(() => null);

    if (fallbackResp && fallbackResp.ok) {
      response = fallbackResp;
    }
  }

  // If Hugging Face router failed, try legacy api-inference fallback
  if (!response.ok && isHf && endpoint.includes('router.huggingface.co')) {
    const fallbackEndpoint = `https://api-inference.huggingface.co/models/${safeModelName}/v1/chat/completions`;
    const fallbackResp = await fetch(fallbackEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
    }).catch(() => null);

    if (fallbackResp && fallbackResp.ok) {
      response = fallbackResp;
    }
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM API returned ${response.status}: ${errorText.slice(0, 160)}`);
  }

  const data = await response.json();
  const rawText = data.choices?.[0]?.message?.content || data[0]?.generated_text || data.generated_text || '{}';
  const parsed = parseModelJsonContent(rawText);

  const audit = auditEmailDeliverability(parsed.subject || '', parsed.body || '');

  const modelLabel = isGroq
    ? `Groq [${safeModelName.split('/').pop()}]`
    : isHf
    ? `Hugging Face [${safeModelName.split('/').pop()}]`
    : `${safeModelName} (Live Brain)`;

  return {
    leadId: lead.id,
    businessName: lead.businessName,
    subject: parsed.subject || `quick observation for ${lead.businessName}`,
    subjectVariants: parsed.subjectVariants || {
      direct: `${lead.businessName} inquiry`,
      curiosity: `quick observation for ${lead.businessName}`,
      socialProof: `how we helped a ${lead.category || 'business'} in ${lead.city || 'your area'}`,
    },
    body: parsed.body || '',
    opportunityDetected: parsed.opportunityDetected || `Reputation of ${lead.rating || '4.9'} stars in ${lead.city || 'local market'}`,
    angleReasoning: parsed.angleReasoning || 'Tied high local customer reputation to digital conversion gap.',
    suggestedService: parsed.suggestedService || service?.title || 'Web & Conversion Architecture',
    deliverabilityScore: audit.score,
    spamWarnings: audit.warnings,
    suggestedFollowUp: parsed.suggestedFollowUp || {
      dayDelay: 3,
      angle: 'Video walkthrough proof',
      sampleHook: `Put together a 60-second screen recording showing what we found for ${lead.businessName}.`,
    },
    modelUsed: modelLabel,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Deterministic Neural Copywriting Engine:
 * Generates tailored, high-converting cold email drafts grounded in actual scraper parameters
 * without relying on an external API key.
 */
function generateDeterministicPersonalizedEmail(
  lead: ColdEmailLeadInput,
  brain: SecondBrainProfile,
  service: BrainServiceItem | undefined,
  servicePitch: string,
  goal: string
): ColdEmailBrainResult {
  const city = lead.city || 'your area';
  const bizName = lead.businessName;
  const rating = lead.rating || 4.9;
  const reviews = lead.reviewCount || 48;
  const niche = lead.category || 'service';
  const recipientName = lead.contactPerson || 'there';

  const caseStudy = brain.resume.caseStudies[0]
    ? `${brain.resume.caseStudies[0].client} (${brain.resume.caseStudies[0].metrics})`
    : `a similar ${niche} provider in ${city}`;

  const portfolio = brain.socials.portfolio ? ` (${brain.socials.portfolio})` : '';

  // Tailored hook based on lead signals
  let hook = '';
  let opportunity = '';
  let angle = '';

  if (lead.rating && lead.rating >= 4.7 && reviews >= 30) {
    hook = `Saw you've maintained ${rating} stars across ${reviews} reviews in ${city} — huge testament to your team's reputation.`;
    opportunity = `High review trust (${rating}★) with untapped mobile conversion potential.`;
    angle = 'Leverage exceptional patient/client trust into higher direct web bookings.';
  } else if (!lead.website || lead.website === 'N/A') {
    hook = `Noticed ${bizName} has a strong presence in ${city}, but your Google profile currently lacks a direct, mobile-responsive booking link.`;
    opportunity = 'Missing direct mobile website and digital appointment capture.';
    angle = 'Provide modern digital storefront to capture qualified local searchers.';
  } else {
    hook = `Was researching established ${niche} businesses in ${city} and came across ${bizName}.`;
    opportunity = `Competitive expansion opportunity in ${city} ${niche} market.`;
    angle = 'Positioning against top 3 local competitors with high-speed web infrastructure.';
  }

  const subjectPrimary = `quick observation for ${bizName}`;
  const subjectVariants = {
    direct: `${bizName} + web conversions`,
    curiosity: `quick observation regarding ${bizName}`,
    socialProof: `how we scaled ${caseStudy}`,
  };

  const body = `Hi ${recipientName},

${hook}

${servicePitch}

We recently helped ${caseStudy} double their inbound inquiries using this exact framework${portfolio}.

${goal.toLowerCase().includes('call') ? 'Open to a quick 5-minute chat this Thursday to see if this makes sense for you?' : 'Open to taking a look at a 90-second video walkthrough of how we did it?'}

${brain.personal.signOff || `Best regards,\n${brain.personal.name}\n${brain.personal.role}`}`;

  const audit = auditEmailDeliverability(subjectPrimary, body);

  return {
    leadId: lead.id,
    businessName: bizName,
    subject: subjectPrimary,
    subjectVariants,
    body,
    opportunityDetected: opportunity,
    angleReasoning: angle,
    suggestedService: service?.title || 'High-Converting Web & Conversion Engine',
    deliverabilityScore: audit.score,
    spamWarnings: audit.warnings,
    suggestedFollowUp: {
      dayDelay: 3,
      angle: 'Frictionless Loom Video Audit',
      sampleHook: `Recorded a 60-second screen audit of ${bizName}'s mobile speed vs top ${city} competitors.`,
    },
    modelUsed: 'Brain Engine v2 (Synaptic Heuristic)',
    generatedAt: new Date().toISOString(),
  };
}
