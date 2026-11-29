// lib/email/deliverability-checker.ts — Spam Filter & Inbox Placement Predictor

export interface DeliverabilityAudit {
  score: number; // 0 - 100
  predictedPlacement: 'primary' | 'promotions' | 'spam';
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  triggerWordsFound: string[];
  issues: string[];
  recommendations: string[];
}

const HIGH_RISK_SPAM_TRIGGERS = [
  '100% free',
  '100% satisfied',
  'act now',
  'apply now',
  'as seen on',
  'bad credit',
  'bargain',
  'be your own boss',
  'best price',
  'big bucks',
  'billion dollars',
  'buy direct',
  'call now',
  'cancel at any time',
  'cash bonus',
  'cash prize',
  'certified',
  'cheap',
  'claims',
  'clearance',
  'click below',
  'click here',
  'compare rates',
  'credit card offers',
  'cures',
  'dear friend',
  'direct email',
  'direct marketing',
  'discount',
  'double your income',
  'earn extra cash',
  'earn money',
  'eliminate debt',
  'exclusive deal',
  'expect to earn',
  'extra income',
  'fast cash',
  'financial freedom',
  'free consultation',
  'free gift',
  'free hosting',
  'free info',
  'free membership',
  'free money',
  'free preview',
  'free quote',
  'free sample',
  'free trial',
  'full refund',
  'get out of debt',
  'get paid',
  'giveaway',
  'guaranteed',
  'hidden assets',
  'increase sales',
  'increase traffic',
  'incredible deal',
  'instant',
  'investment',
  'join millions',
  'limited time',
  'lowest price',
  'make money',
  'million dollars',
  'miracle',
  'money back',
  'mortgage rates',
  'multi-level marketing',
  'no catch',
  'no cost',
  'no credit check',
  'no experience',
  'no fees',
  'no gimmick',
  'no hidden costs',
  'no obligation',
  'no purchase necessary',
  'no risk',
  'no strings attached',
  'not spam',
  'once in a lifetime',
  'one time',
  'online marketing',
  'open immediately',
  'order now',
  'passwords',
  'pennies a day',
  'potential earnings',
  'prize',
  'promise',
  'pure profit',
  'refund',
  'remove',
  'reverse aging',
  'risk free',
  'save big',
  'save money',
  'score',
  'see for yourself',
  'special promotion',
  'success',
  'terms and conditions',
  'this isn\'t spam',
  'unlimited',
  'unsecured credit',
  'urgent',
  'valuable',
  'viagra',
  'vicodin',
  'warranty',
  'weight loss',
  'while supplies last',
  'win',
  'winner',
  'winning',
  'wire transfer',
  'work from home',
  'you have been selected',
  '$$$',
  '$$',
];

/**
 * Analyzes subject line and body text for spam trigger words, caps, punctuation, and deliverability risk.
 */
export function checkEmailDeliverability(subject: string, bodyText: string): DeliverabilityAudit {
  const combined = `${subject} ${bodyText}`.toLowerCase();
  const triggerWordsFound: string[] = [];
  const issues: string[] = [];
  const recommendations: string[] = [];

  let penalty = 0;

  // 1. Check for spam trigger words
  for (const trigger of HIGH_RISK_SPAM_TRIGGERS) {
    if (combined.includes(trigger.toLowerCase())) {
      triggerWordsFound.push(trigger);
      penalty += 7;
    }
  }

  // 2. Subject Line Checks
  if (subject.trim().length === 0) {
    issues.push('Subject line is missing.');
    penalty += 30;
  } else if (subject.length > 60) {
    issues.push(`Subject line is too long (${subject.length} chars). Keep under 50 for mobile viewing.`);
    penalty += 8;
  } else if (subject.length < 5) {
    issues.push('Subject line is too short.');
    penalty += 10;
  }

  // Check all-caps in subject
  const upperCountSubject = (subject.match(/[A-Z]/g) || []).length;
  if (subject.length > 5 && upperCountSubject / subject.length > 0.4) {
    issues.push('Subject line has excessive capital letters (shouting).');
    penalty += 20;
    recommendations.push('Use sentence case in subject line (e.g. "Quick question regarding your practice").');
  }

  // Check exclamation marks
  const exclamationCount = (combined.match(/!/g) || []).length;
  if (exclamationCount > 2) {
    issues.push(`Found ${exclamationCount} exclamation marks. Excessive exclamation points trigger spam filters.`);
    penalty += exclamationCount * 4;
    recommendations.push('Remove exclamation marks; use professional period-terminated statements.');
  }

  // 3. Link Density Check
  const linkMatches = combined.match(/https?:\/\//g) || [];
  if (linkMatches.length > 3) {
    issues.push(`Found ${linkMatches.length} hyperlinks. Cold outreach emails should contain at most 1 link.`);
    penalty += (linkMatches.length - 1) * 8;
    recommendations.push('Limit your email to 1 core link (e.g. portfolio or booking link) or none in Step 1.');
  }

  // 4. Missing Unsubscribe Check
  const hasUnsubscribe = /unsubscribe|opt out|remove me/i.test(combined);
  if (!hasUnsubscribe) {
    issues.push('No opt-out or unsubscribe clause detected in the email.');
    penalty += 15;
    recommendations.push('Include a polite opt-out sentence (e.g. "If you would prefer not to hear from me, let me know and I will remove you.").');
  }

  // 5. Short/Punchy Length Check
  const wordCount = bodyText.trim().split(/\s+/).length;
  if (wordCount > 180) {
    issues.push(`Email body is long (${wordCount} words). High-converting cold outreach is 50-120 words.`);
    penalty += 10;
    recommendations.push('Condense your message to 3-4 short sentences focused on a single pain point.');
  }

  // Compute final score
  const score = Math.max(10, Math.min(100, 100 - penalty));

  let predictedPlacement: 'primary' | 'promotions' | 'spam';
  let riskLevel: 'low' | 'moderate' | 'high' | 'critical';

  if (score >= 82) {
    predictedPlacement = 'primary';
    riskLevel = 'low';
  } else if (score >= 65) {
    predictedPlacement = 'promotions';
    riskLevel = 'moderate';
  } else if (score >= 45) {
    predictedPlacement = 'spam';
    riskLevel = 'high';
  } else {
    predictedPlacement = 'spam';
    riskLevel = 'critical';
  }

  if (triggerWordsFound.length > 0) {
    recommendations.push(`Replace high-risk trigger phrases: ${triggerWordsFound.slice(0, 4).join(', ')}.`);
  }

  return {
    score,
    predictedPlacement,
    riskLevel,
    triggerWordsFound,
    issues,
    recommendations,
  };
}
