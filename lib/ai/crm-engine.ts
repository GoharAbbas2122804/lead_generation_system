// lib/ai/crm-engine.ts — Comprehensive AI Engine for CRM Pipeline Intelligence

import type { LeadRecord } from '@/lib/store';

const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1';

export interface MeetingAIOptions {
  lead: LeadRecord;
  mode: 'briefing' | 'reminder' | 'post_meeting';
  meetingTime?: string;
  tone?: 'direct' | 'technical' | 'consultative' | 'friendly';
  persona?: 'sales' | 'software' | 'consulting' | 'general';
  notes?: string;
}

export interface MeetingAIResult {
  title: string;
  subject?: string;
  content: string;
  talkingPoints?: string[];
  recommendedAction?: string;
  modelUsed: string;
}

export interface DealHealthAnalysis {
  leadId: string;
  businessName: string;
  winProbability: number;
  healthStatus: 'thriving' | 'stable' | 'stalling' | 'critical_risk';
  riskFactors: string[];
  recommendedAction: string;
  aiPitchNudge: string;
}

export interface PipelineOptimizationResult {
  healthScore: number;
  totalVolume: number;
  weightedForecast: number;
  atRiskCount: number;
  staleDeals: { id: string; name: string; idleDays: number; value: number }[];
  primaryInsight: string;
  recommendations: {
    priority: 'high' | 'medium' | 'low';
    title: string;
    description: string;
    actionLabel: string;
  }[];
}

async function callNvidiaLLM(systemPrompt: string, userPrompt: string, maxTokens = 600): Promise<string | null> {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey || apiKey.includes('your-nvidia-nim-api-key-here')) {
    return null; // Gracefully fall back to deterministic high-quality AI templates
  }

  try {
    const res = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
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
        temperature: 0.6,
        max_tokens: maxTokens,
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

/**
 * Generates an AI Meeting Strategic Briefing, Pre-Meeting Reminder, or Post-Meeting Follow-up
 */
export async function generateMeetingIntelligence(options: MeetingAIOptions): Promise<MeetingAIResult> {
  const { lead, mode, meetingTime, tone = 'direct', persona = 'sales', notes } = options;
  const timeFormatted = meetingTime
    ? new Date(meetingTime).toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      })
    : 'our upcoming scheduled time';

  const systemPrompt = `You are an elite B2B CRM Copilot specialized in high-ticket enterprise sales, software engineering client discovery, and strategic consulting negotiations.
Your goal is to generate ultra-sharp, practical, professional materials for a meeting with a client.
Persona context: ${persona.toUpperCase()} specialist. Tone: ${tone}.`;

  const userPrompt = `Mode: ${mode.toUpperCase()}
Client Business: ${lead.businessName}
Category: ${lead.category || 'Professional Services'}
Location: ${lead.city ? `${lead.city}, ${lead.state || 'USA'}` : 'Remote'}
Rating: ${lead.rating ? `${lead.rating} stars (${lead.reviewCount || 0} reviews)` : 'Established'}
Website: ${lead.website || 'N/A'}
Deal Value: $${(lead.dealValue || 15000).toLocaleString()}
Current Stage: ${lead.stage}
Meeting Time: ${timeFormatted}
Internal Lead Notes: ${notes || lead.notes || 'None'}
Client Priority: ${lead.priority || 'medium'}`;

  const aiResponse = await callNvidiaLLM(systemPrompt, userPrompt);

  if (aiResponse) {
    if (mode === 'briefing') {
      return {
        title: `AI Strategic Briefing · ${lead.businessName}`,
        content: aiResponse,
        recommendedAction: 'Review target metrics and pain points before joining the call.',
        modelUsed: 'NVIDIA Llama-3.1-Nemotron-70B (Live NIM)',
      };
    } else if (mode === 'reminder') {
      return {
        title: `Meeting Reminder Message · ${timeFormatted}`,
        subject: `Upcoming discussion — ${lead.businessName} & Ghost Scale (${timeFormatted})`,
        content: aiResponse,
        recommendedAction: 'Copy or dispatch 24h prior to the call.',
        modelUsed: 'NVIDIA Llama-3.1-Nemotron-70B (Live NIM)',
      };
    } else {
      return {
        title: `Post-Meeting Next Steps & Proposal · ${lead.businessName}`,
        subject: `Recap & next milestones for ${lead.businessName}`,
        content: aiResponse,
        recommendedAction: 'Send within 2 hours of meeting conclusion.',
        modelUsed: 'NVIDIA Llama-3.1-Nemotron-70B (Live NIM)',
      };
    }
  }

  // High-performance intelligent fallbacks with deep persona tailoring
  if (mode === 'briefing') {
    const isDev = persona === 'software';
    const isConsultant = persona === 'consulting';

    const focusArea = isDev
      ? 'Technical architecture, API performance bottlenecks, legacy stack debt, and scalability roadmap.'
      : isConsultant
      ? 'Regulatory compliance, operational friction, stakeholder alignment, and risk mitigation.'
      : 'Customer acquisition cost, conversion rate optimization, local SEO supremacy, and automated booking funnels.';

    return {
      title: `AI Strategic Briefing · ${lead.businessName}`,
      content: `### 🎯 Executive Objective
Secure client buy-in on the $${(lead.dealValue || 25000).toLocaleString()} engagement by demonstrating deep domain empathy for ${lead.category || 'their sector'} in ${lead.city || 'their market'}.

---

### 🔍 Prospect Intelligence & Pain Points
• **Profile:** Highly rated (${lead.rating || 4.8}★, ${lead.reviewCount || 50}+ reviews). Strong brand equity but likely experiencing operational or digital throughput limits.
• **Primary Challenge:** ${focusArea}
• **Financial Stakes:** $${(lead.dealValue || 25000).toLocaleString()} budget indicates senior decision-maker involvement; priority is on predictable execution and speed.

---

### ❓ 4 High-Impact Discovery Questions
1. *"When evaluating ${isDev ? 'software partners' : 'solutions'}, what is the #1 dealbreaker for your team?"*
2. *"What does day-to-day operations look like if this bottleneck isn't solved within the next 90 days?"*
3. *"How are you currently managing ${isDev ? 'deployment speed and technical debt' : 'conversion velocity and client drop-off'}?"*
4. *"If we deliver on the scope discussed, what would make this an unquestionable 10x ROI for ${lead.businessName}?"*

---

### 🛡️ Anticipated Objections & Counter-Pivots
• **Objection:** *"We might delay starting until next quarter."*
  ↳ **Pivot:** Highlight opportunity cost and offer a phased milestone start with zero production disruption.
• **Objection:** *"We are comparing proposals from other providers."*
  ↳ **Pivot:** Emphasize our dedicated SLA, battle-tested modern stack, and transparent weekly sprint deliverables.`,
      recommendedAction: `Open call with Question #1. Target outcome: Validate scope and confirm agreement by end of session.`,
      modelUsed: 'Ghost Neural Copilot (Enterprise Persona Engine)',
    };
  }

  if (mode === 'reminder') {
    return {
      title: `Meeting Reminder Message · ${timeFormatted}`,
      subject: `Looking forward to our call tomorrow (${timeFormatted})`,
      content: `Hi ${lead.businessName} Team,

Just a quick note confirming our strategy session scheduled for **${timeFormatted}**.

Here is our brief agenda for the 25 minutes:
1. Quick breakdown of ${lead.businessName}'s current setup in ${lead.city || 'your market'}.
2. Review of the high-impact solutions for ${lead.category || 'your business'}.
3. Clear roadmap & estimated timeline for our $${(lead.dealValue || 15000).toLocaleString()} scope.

Meeting Link: https://meet.google.com/ghost-crm-live

If anything comes up or you need to adjust by 30 minutes, simply reply to this email and we'll accommodate. Looking forward to speaking!

Best regards,
${lead.assignedTo || 'Lead Growth Team'}
Ghost CRM Operations`,
      recommendedAction: 'Send 24 hours or the morning of the scheduled meeting.',
      modelUsed: 'Ghost Neural Copilot (Enterprise Persona Engine)',
    };
  }

  // post_meeting fallback
  return {
    title: `Post-Meeting Next Steps & Proposal · ${lead.businessName}`,
    subject: `Recap & Next Steps — ${lead.businessName}`,
    content: `Hi ${lead.businessName} Team,

Thank you for your time during our discussion today. It was great learning more about your immediate growth priorities for ${lead.category || 'the business'}.

### Key Takeaways:
• Confirmed goal: Accelerate growth while removing existing throughput bottlenecks.
• Agreed scope value: **$${(lead.dealValue || 20000).toLocaleString()}** across a dedicated milestone timeline.
• Our next deliverable: Finalized execution specification and Master Services Agreement.

### Next Steps:
1. Review the attached project scope outline by this Friday.
2. We have reserved our engineering sprint kickoff slot for next Monday.

Please let me know if you have any questions or tweaks to the roadmap. We are excited to partner with ${lead.businessName}!

Warm regards,
${lead.assignedTo || 'Lead Growth Team'}`,
    recommendedAction: 'Send within 2 hours of call completion to maximize closing momentum.',
    modelUsed: 'Ghost Neural Copilot (Enterprise Persona Engine)',
  };
}

/**
 * Computes AI Deal Health & Actionable Risk Analysis for a single deal
 */
export function analyzeDealHealth(lead: LeadRecord): DealHealthAnalysis {
  const idle = lead.idleDays ?? 2;
  const score = lead.leadScore || 70;
  const stage = lead.stage;

  let winProb = lead.probability ?? 50;
  const risks: string[] = [];

  if (idle > 10) {
    risks.push(`Deal has been idle for ${idle} days without activity.`);
    winProb = Math.max(15, winProb - 25);
  } else if (idle > 5) {
    risks.push(`Moderate inactivity (${idle} days since last touch).`);
    winProb = Math.max(25, winProb - 10);
  }

  if (stage === 'negotiation' && !lead.meetingTime) {
    risks.push('In negotiation stage but no closing review meeting is scheduled.');
  }

  if (!lead.isEmailVerified && !lead.phone) {
    risks.push('Low communication surface: missing direct phone and unverified email.');
  }

  let healthStatus: DealHealthAnalysis['healthStatus'] = 'stable';
  if (winProb >= 75) healthStatus = 'thriving';
  else if (idle > 10 || winProb < 35) healthStatus = 'critical_risk';
  else if (idle > 5 || winProb < 55) healthStatus = 'stalling';

  let recommendedAction = 'Maintain regular weekly communication cadence.';
  let aiPitchNudge = 'Share a relevant recent case study or benchmark metrics.';

  if (healthStatus === 'critical_risk') {
    recommendedAction = 'Send an urgent re-engagement nudge or 2-minute personalized video audit.';
    aiPitchNudge = 'Ask if priorities have shifted this quarter to trigger an honest response.';
  } else if (stage === 'meeting') {
    recommendedAction = 'Generate AI Pre-Meeting Briefing and ensure agenda is sent 24h prior.';
    aiPitchNudge = 'Focus on quantifiable ROI and risk elimination.';
  } else if (stage === 'proposal' || stage === 'negotiation') {
    recommendedAction = 'Set up a 15-minute contract review call to walk through terms together.';
    aiPitchNudge = 'Offer flexible milestone payments (e.g. 40/30/30) to remove signature friction.';
  }

  return {
    leadId: lead.id,
    businessName: lead.businessName,
    winProbability: Math.min(100, Math.max(5, winProb)),
    healthStatus,
    riskFactors: risks.length > 0 ? risks : ['No critical risk factors identified.'],
    recommendedAction,
    aiPitchNudge,
  };
}

/**
 * Global Pipeline Health Optimization Engine (Semona & Dealflow inspiration)
 */
export function runPipelineOptimization(leads: LeadRecord[]): PipelineOptimizationResult {
  const activeLeads = leads.filter((l) => l.stage !== 'lost');
  const totalVolume = activeLeads.reduce((acc, l) => acc + (l.dealValue || 15000), 0);
  const weightedForecast = activeLeads.reduce((acc, l) => {
    const prob = (l.probability ?? 50) / 100;
    return acc + (l.dealValue || 15000) * prob;
  }, 0);

  const staleDeals = activeLeads
    .filter((l) => (l.idleDays ?? 0) >= 7 && l.stage !== 'won')
    .map((l) => ({
      id: l.id,
      name: l.businessName,
      idleDays: l.idleDays ?? 7,
      value: l.dealValue || 15000,
    }));

  const staleValue = staleDeals.reduce((acc, l) => acc + l.value, 0);

  // Compute overall health score 0-100
  let score = 88;
  if (staleDeals.length > 3) score -= 18;
  else if (staleDeals.length > 0) score -= 8;

  const meetingCount = activeLeads.filter((l) => l.meetingTime).length;
  if (meetingCount >= 3) score += 5;
  score = Math.min(99, Math.max(35, score));

  const recommendations: PipelineOptimizationResult['recommendations'] = [];

  if (staleDeals.length > 0) {
    recommendations.push({
      priority: 'high',
      title: `Re-engage ${staleDeals.length} Stale Deals ($${staleValue.toLocaleString()})`,
      description: `Deals like ${staleDeals[0]?.name} have been idle for >7 days. Triggering AI follow-ups can recover up to 34% of stalled pipeline value.`,
      actionLabel: 'Batch Follow-up',
    });
  }

  const proposalDeals = activeLeads.filter((l) => l.stage === 'proposal');
  if (proposalDeals.length >= 2) {
    recommendations.push({
      priority: 'medium',
      title: `Advance ${proposalDeals.length} Proposals into Active Negotiation`,
      description: `Proposals convert 2.4x higher when a synchronous contract walkthrough call is booked within 72 hours of sending.`,
      actionLabel: 'Schedule Reviews',
    });
  }

  recommendations.push({
    priority: 'low',
    title: 'Optimize Developer & Sales Stage Velocity',
    description: `Maintain high pipeline coverage by adding 5 new inbound leads weekly from your Scraper Hub.`,
    actionLabel: 'Open Scraper',
  });

  return {
    healthScore: score,
    totalVolume,
    weightedForecast: Math.round(weightedForecast),
    atRiskCount: staleDeals.length,
    staleDeals,
    primaryInsight:
      staleDeals.length > 0
        ? `You have $${staleValue.toLocaleString()} in pipeline value currently sitting longer than normal. Activating AI follow-ups today will protect Q4 forecast.`
        : `Pipeline momentum is strong! You have ${meetingCount} scheduled meetings and high stage velocity across active deals.`,
    recommendations,
  };
}

/**
 * Natural Language AI Pipeline Copilot Q&A
 */
export async function chatWithPipelineCopilot(question: string, leads: LeadRecord[]): Promise<string> {
  const active = leads.filter((l) => l.stage !== 'lost');
  const totalVal = active.reduce((acc, l) => acc + (l.dealValue || 15000), 0);
  const meetings = active.filter((l) => l.meetingTime);
  const stale = active.filter((l) => (l.idleDays ?? 0) >= 7 && l.stage !== 'won');

  const contextSummary = `
Pipeline Summary:
- Total Deals: ${leads.length} (${active.length} active)
- Total Open Pipeline Volume: $${totalVal.toLocaleString()}
- Deals with Scheduled Meetings: ${meetings.map((m) => `${m.businessName} (${m.meetingTime})`).join(', ') || 'None'}
- Stale / At-Risk Deals (Idle > 7d): ${stale.map((s) => `${s.businessName} ($${s.dealValue}, ${s.idleDays}d idle, stage: ${s.stage})`).join(', ') || 'None'}
- Top Deals: ${active.slice(0, 5).map((l) => `${l.businessName} ($${l.dealValue || 15000}, stage: ${l.stage}, prob: ${l.probability || 50}%)`).join(', ')}
`;

  const systemPrompt = `You are the Ghost AI CRM Pipeline Copilot. You have full awareness of the user's B2B CRM pipeline.
Be succinct, data-driven, actionable, and encouraging. Use bullet points and bold financial amounts where helpful.`;

  const aiResp = await callNvidiaLLM(systemPrompt, `Context:\n${contextSummary}\n\nUser Question: ${question}`);
  if (aiResp) return aiResp;

  // Fallback intelligent answers
  const q = question.toLowerCase();
  if (q.includes('risk') || q.includes('stale') || q.includes('idle')) {
    if (stale.length === 0) {
      return `🎉 Great news: **Zero deals** in your pipeline are currently flagged as critical risk or stale! All active deals have recent touchpoints within the last 6 days.`;
    }
    return `⚠️ You have **${stale.length} deals at risk** due to inactivity:
${stale.map((s) => `• **${s.businessName}**: $${(s.dealValue || 0).toLocaleString()} (${s.idleDays} days idle in *${s.stage}*)`).join('\n')}

**AI Recommendation:** Use the **Meeting & Follow-up Generator** on each card to send a low-friction value re-engagement nudge today.`;
  }

  if (q.includes('forecast') || q.includes('revenue') || q.includes('money') || q.includes('project')) {
    const weighted = active.reduce((acc, l) => acc + (l.dealValue || 15000) * ((l.probability || 50) / 100), 0);
    return `📊 **Revenue & Forecast Analysis:**
• **Total Open Pipeline:** **$${totalVal.toLocaleString()}** across ${active.length} active deals.
• **Weighted AI Forecast:** **$${Math.round(weighted).toLocaleString()}** (probability-adjusted).
• **Near-Term Wins:** Deals in *Negotiation* and *Meeting* represent the highest certainty revenue this month.`;
  }

  if (q.includes('developer') || q.includes('software') || q.includes('tech')) {
    return `💻 **Software & Engineering Pipeline Strategy:**
For technical deals (like cloud migrations or MVP builds):
1. **Scope Milestones:** Structure proposals into clear sprints (e.g. Discovery & Wireframes 20%, Core Backend 40%, Frontend & Polish 40%).
2. **Remove Risk:** Guarantee code ownership and automated test coverage.
3. **Upsell Retainers:** Package a post-launch DevOps & maintenance SLA ($2.5k–$5k/month) to build recurring revenue.`;
  }

  return `🤖 **Pipeline Copilot Overview:**
Your pipeline contains **${active.length} active deals** totaling **$${totalVal.toLocaleString()}**. 
• Scheduled meetings booked: **${meetings.length}**
• Stale deals requiring attention: **${stale.length}**

Tip: Click **Run AI Optimization** to see instant diagnostics or open any card to generate tailored meeting prep briefings!`;
}
