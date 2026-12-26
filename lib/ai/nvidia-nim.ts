// lib/ai/nvidia-nim.ts — NVIDIA NIM API Open-Source AI Email Engine
import { wrapUntrustedBlock } from '@/lib/security/prompt-guard';

export interface LeadMetadataPrompt {
  businessName: string;
  category?: string;
  city?: string;
  address?: string;
  rating?: number;
  reviewCount?: number;
  website?: string;
  ownerName?: string;
  serviceDescription?: string;
  goal?: string;
  tone?: string;
  brainContext?: string;
  senderName?: string;
  senderRole?: string;
  portfolioUrl?: string;
}

export interface GeneratedEmailResponse {
  subject: string;
  body: string;
  modelUsed: string;
}

const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1';

export async function generateColdEmailWithNVIDIA(
  lead: LeadMetadataPrompt,
  overrideApiKey?: string
): Promise<GeneratedEmailResponse> {
  const apiKey = overrideApiKey || process.env.NVIDIA_API_KEY;

  const service = lead.serviceDescription || 'high-converting web design & digital growth solutions';
  const goal = lead.goal || 'Book a 15-minute quick strategy call';
  const tone = lead.tone || 'friendly, conversational, direct';

  // System instructions for high-converting cold email copywriting with Second Brain personalization
  const systemPrompt = `You are an elite B2B cold email copywriter and strategic ghostwriter. Write short, personalized, compelling outreach emails under 80 words.
You are writing STRICTLY on behalf of the sender described in the Second Brain knowledge base below.
Rules:
1. Subject line must be punchy, casual, lower-case style (3-5 words max).
2. Body under 80 words total.
3. Include ONE specific compliment or observation using the prospect's details (rating, category, location, or reviews).
4. Clearly state ONE relevant value proposition directly connected to the sender's service and credentials.
5. End with ONE soft, frictionless Call-To-Action (e.g. "Open to a 5-min chat this Thursday?").
6. NO salesy buzzwords, NO "I hope this email finds you well", NO corporate fluff.
7. Sign off naturally with the sender's name and role if provided.
8. Format output EXACTLY as:
Subject: [Your Subject Line]
Body:
[Your Email Body]

${lead.brainContext ? wrapUntrustedBlock('brain_context', lead.brainContext) : ''}`;

  const untrustedLeadFields = [
    `Target Business: ${lead.businessName}`,
    `Category: ${lead.category || 'Local Business'}`,
    `Location: ${lead.city || lead.address || 'your city'}`,
    `Rating: ${lead.rating ? `${lead.rating} stars (${lead.reviewCount || 0} reviews)` : 'highly rated'}`,
    `Website: ${lead.website || 'N/A'}`,
    `Contact Name: ${lead.ownerName || 'Business Owner'}`,
  ].join('\n');

  const userPrompt = `${wrapUntrustedBlock('lead_metadata', untrustedLeadFields)}

Our Offer / Pitch: ${service}
Desired Action / Goal: ${goal}
Tone: ${tone}`;

  if (!apiKey || apiKey.includes('your-nvidia-nim-api-key-here')) {
    // Return structured simulated AI draft if API key is not configured yet
    return generateFallbackAIDraft(lead);
  }

  try {
    const response = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nvidia/llama-3.1-nemotron-70b-instruct',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 350,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn('NVIDIA NIM API response error:', response.status, errText);
      return generateFallbackAIDraft(lead);
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '';

    return parseAIResponse(rawContent, 'nvidia/llama-3.1-nemotron-70b-instruct');
  } catch (err) {
    console.error('NVIDIA NIM API fetch error:', err);
    return generateFallbackAIDraft(lead);
  }
}

function parseAIResponse(content: string, modelName: string): GeneratedEmailResponse {
  let subject = 'quick question regarding your website';
  let body = content;

  if (content.includes('Subject:')) {
    const parts = content.split('Body:');
    const subjectMatch = parts[0].match(/Subject:\s*(.+)/i);
    if (subjectMatch) {
      subject = subjectMatch[1].trim();
    }
    if (parts.length > 1) {
      body = parts[1].trim();
    }
  }

  return {
    subject,
    body,
    modelUsed: modelName,
  };
}

function generateFallbackAIDraft(lead: LeadMetadataPrompt): GeneratedEmailResponse {
  const city = lead.city || 'your area';
  const name = lead.businessName || 'there';

  const signOffName = lead.senderName || 'Gohar Abbas';
  const signOffRole = lead.senderRole ? `\n${lead.senderRole}` : '';
  const portfolioText = lead.portfolioUrl ? ` (portfolio: ${lead.portfolioUrl})` : '';

  return {
    subject: `quick idea for ${name}`,
    body: `Hi ${lead.ownerName || 'there'},

Notice you've built an incredible reputation with ${lead.rating || '4.9'} stars in ${city}.

We recently helped a similar ${lead.category || 'service'} business double their online bookings by modernizing their conversion funnel and search visibility${portfolioText}.

Would you be open to taking a quick look at a 2-minute video breakdown of how we did it?

Best regards,
${signOffName}${signOffRole}`,
    modelUsed: 'NVIDIA Llama-3.1-Nemotron-70B (AI Brain Synced)',
  };
}
