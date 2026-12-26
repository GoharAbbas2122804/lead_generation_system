// lib/scoring.ts — Dynamic Multi-Signal ICP Lead Scoring Engine (0–100)
import type { LeadRecord } from '@/lib/store';

export interface ScoreFactor {
  category: string;
  points: number;
  maxPoints: number;
  reason: string;
}

export interface LeadScoreBreakdown {
  score: number;
  tier: 'hot' | 'warm' | 'developing' | 'cold';
  tierLabel: string;
  badgeColor: string;
  factors: ScoreFactor[];
}

/**
 * Pure evaluation function computing a multi-signal lead score (0–100).
 */
export function calculateLeadScore(lead: Partial<LeadRecord>): LeadScoreBreakdown {
  const factors: ScoreFactor[] = [];
  let totalScore = 0;

  // 1. Contact Availability & Deliverability (Max 35 pts)
  let contactPoints = 0;
  const contactReasons: string[] = [];

  const hasEmail = Boolean(lead.email || (lead.emails && lead.emails.length > 0));
  if (hasEmail) {
    if (lead.isEmailVerified) {
      contactPoints += 20;
      contactReasons.push('Verified deliverable email (+20)');
    } else {
      contactPoints += 12;
      contactReasons.push('Primary business email found (+12)');
    }
  }

  if (lead.emails && lead.emails.length > 1) {
    contactPoints += 5;
    contactReasons.push(`Multiple email addresses found (${lead.emails.length}) (+5)`);
  }

  if (lead.phone && lead.phone.trim().length >= 7) {
    contactPoints += 10;
    contactReasons.push('Direct telephone line (+10)');
  }

  factors.push({
    category: 'Contact Reachability',
    points: contactPoints,
    maxPoints: 35,
    reason: contactReasons.join(', ') || 'No contact points established',
  });
  totalScore += contactPoints;

  // 2. Web Presence & Tech Footprint (Max 30 pts)
  let webPoints = 0;
  const webReasons: string[] = [];

  const website = (lead.website || '').toLowerCase().trim();
  if (website) {
    if (website.startsWith('https://')) {
      webPoints += 10;
      webReasons.push('Secured HTTPS domain (+10)');
    } else {
      webPoints += 6;
      webReasons.push('Active web domain (+6)');
    }
  }

  // Check detected tech stack if available in customFields
  const customFields = (lead.customFields || {}) as Record<string, unknown>;
  const techStack = customFields?.techStack as { cms?: string; analytics?: string[] } | undefined;

  if (techStack?.cms && techStack.cms !== 'Custom') {
    webPoints += 10;
    webReasons.push(`Detected modern CMS (${techStack.cms}) (+10)`);
  } else if (website) {
    webPoints += 5;
    webReasons.push('Web footprint verified (+5)');
  }

  if (techStack?.analytics && Array.isArray(techStack.analytics) && techStack.analytics.length > 0) {
    const pts = Math.min(10, techStack.analytics.length * 5);
    webPoints += pts;
    webReasons.push(`Active analytics/ad pixels (${techStack.analytics.join(', ')}) (+${pts})`);
  }

  factors.push({
    category: 'Web & Tech Infrastructure',
    points: Math.min(30, webPoints),
    maxPoints: 30,
    reason: webReasons.join(', ') || 'No website verified',
  });
  totalScore += Math.min(30, webPoints);

  // 3. Market Reputation & Social Proof (Max 25 pts)
  let repPoints = 0;
  const repReasons: string[] = [];

  const rating = Number(lead.rating) || 0;
  if (rating >= 4.7) {
    repPoints += 15;
    repReasons.push(`Elite rating: ${rating}★ (+15)`);
  } else if (rating >= 4.0) {
    repPoints += 10;
    repReasons.push(`Strong rating: ${rating}★ (+10)`);
  } else if (rating >= 3.0) {
    repPoints += 5;
    repReasons.push(`Acceptable rating: ${rating}★ (+5)`);
  }

  const reviewCount = Number(lead.reviewCount) || 0;
  if (reviewCount >= 50) {
    repPoints += 10;
    repReasons.push(`High social volume (${reviewCount}+ reviews) (+10)`);
  } else if (reviewCount >= 10) {
    repPoints += 7;
    repReasons.push(`Moderate social volume (${reviewCount} reviews) (+7)`);
  } else if (reviewCount > 0) {
    repPoints += 3;
    repReasons.push(`Verified customer reviews (${reviewCount}) (+3)`);
  }

  factors.push({
    category: 'Market Reputation',
    points: Math.min(25, repPoints),
    maxPoints: 25,
    reason: repReasons.join(', ') || 'No public reviews recorded',
  });
  totalScore += Math.min(25, repPoints);

  // 4. Decision Maker & Social Profiles (Max 10 pts)
  let execPoints = 0;
  const execReasons: string[] = [];

  if (lead.contactPerson && lead.contactPerson.trim().length > 2) {
    execPoints += 5;
    execReasons.push(`Identified Decision Maker (${lead.contactPerson}) (+5)`);
  }

  if (lead.linkedin && lead.linkedin.includes('linkedin.com')) {
    execPoints += 5;
    execReasons.push('Verified LinkedIn profile (+5)');
  }

  factors.push({
    category: 'Executive Intelligence',
    points: Math.min(10, execPoints),
    maxPoints: 10,
    reason: execReasons.join(', ') || 'No decision maker identified',
  });
  totalScore += Math.min(10, execPoints);

  // Clamp total between 0 and 100
  const finalScore = Math.max(0, Math.min(100, totalScore));

  let tier: LeadScoreBreakdown['tier'] = 'cold';
  let tierLabel = 'Cold / incomplete';
  let badgeColor = 'bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border-[var(--surface-hairline)]';

  if (finalScore >= 75) {
    tier = 'hot';
    tierLabel = 'Tier 1: High fit';
    badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (finalScore >= 55) {
    tier = 'warm';
    tierLabel = 'Tier 2: Qualified';
    badgeColor = 'bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border-[var(--signal-emerald)]/25';
  } else if (finalScore >= 35) {
    tier = 'developing';
    tierLabel = 'Tier 3: Developing';
    badgeColor = 'bg-amber-50 text-[var(--signal-amber)] border-amber-200';
  }

  return {
    score: finalScore,
    tier,
    tierLabel,
    badgeColor,
    factors,
  };
}
