// lib/brain-store.ts — AI Second Brain Storage & Context Synthesis Engine
import type {
  SecondBrainProfile,
  BrainReadinessReport,
  BrainServiceItem,
  BrainEmailTemplate,
  BrainDocumentItem,
} from './brain-types';

export const BRAIN_STORAGE_KEY = 'GHOST_AI_SECOND_BRAIN_V1';

export const DEFAULT_SECOND_BRAIN: SecondBrainProfile = {
  personal: {
    name: 'Gohar Abbas',
    role: 'Growth Engineer & Full-Stack Solutions Architect',
    company: 'Nexus Cybernetics & Digital Studio',
    bio: 'Pioneering AI-driven growth funnels, bespoke full-stack platforms, and high-converting local client acquisition architectures.',
    about: 'I bridge high-performance software engineering with aggressive client acquisition systems. Over the past 4+ years, I have engineered custom web platforms, automated scrapers, and AI pipelines that help local businesses and modern enterprises turn cold traffic into recurring revenue.',
    toneOfVoice: 'Sharp, consultative, value-first with casual authority and zero corporate fluff',
    valueProposition: 'We build ultra-fast, bespoke digital infrastructure and automated lead funnels that reliably double inbound inquiries in 60 days.',
    targetAudience: 'Local service businesses (medical, dental, legal, home services) and high-growth B2B SaaS ventures.',
    signOff: 'Best regards,\nGohar Abbas\nFounder & Lead Architect',
  },
  socials: {
    portfolio: 'https://goharabbas.dev',
    linkedin: 'https://linkedin.com/in/gohar-abbas-dev',
    github: 'https://github.com/goharabbas',
    twitter: 'https://x.com/gohar_builds',
    instagram: 'https://instagram.com/gohar.tech',
    facebook: 'https://facebook.com/gohar.solutions',
    threads: 'https://threads.net/@gohar.tech',
    bookingLink: 'https://cal.com/gohar-abbas/15min',
    customLinks: [
      { label: 'Substack / Tech Insights', url: 'https://gohar.substack.com' },
      { label: 'Recent Case Studies Video', url: 'https://loom.com/share/gohar-growth-breakdown' },
    ],
  },
  services: [
    {
      id: 'srv-1',
      title: 'Bespoke Next.js Web App & Conversion Engine',
      description: 'Ultra-fast, responsive web applications built with Next.js, Framer Motion, and high-converting UX architecture to capture 3x more qualified leads.',
      targetClient: 'Local clinics, premium service providers, and established SMBs seeking modern branding.',
      deliverables: [
        'Custom interactive frontend with glassmorphism design',
        'Sub-second page loads and mobile-first responsiveness',
        'Direct CRM & WhatsApp lead routing integrations',
      ],
      pricing: '$2,500 – $5,000 fixed milestone',
      pitchHook: 'Noticed your current site takes 4.2s to load on mobile and misses direct booking capture.',
      isActive: true,
    },
    {
      id: 'srv-2',
      title: 'Automated Local SEO & Reputation Acceleration',
      description: 'Algorithmic optimization for Google Business Profiles, local map pack positioning, and automated 5-star review collection funnels.',
      targetClient: 'Dental practices, cosmetic surgeons, HVAC, and legal firms with under 100 Google reviews.',
      deliverables: [
        'Google Maps 3-Pack optimization & schema markup',
        'Automated SMS/Email review collection flow',
        'Competitor search visibility gap audit',
      ],
      pricing: '$1,200/mo retainer',
      pitchHook: 'Your competitor 2 blocks away is capturing 68% of local map search volume for your exact specialty.',
      isActive: true,
    },
    {
      id: 'srv-3',
      title: 'Full-Cycle AI Lead Gen & Cold Outreach Automation',
      description: 'Custom web scraper and AI email dispatch engine that sources, validates, and engages high-ticket B2B prospects on autopilot.',
      targetClient: 'Agencies, B2B services, and enterprise consultants.',
      deliverables: [
        'Targeted Google Maps / YellowPages scraping engine',
        'AI personalized multi-touch email sequences',
        'Zero-bounce email deliverability infrastructure',
      ],
      pricing: '$3,500 setup + performance fee',
      pitchHook: 'We can put 30 to 45 qualified sales meetings directly onto your calendar next month.',
      isActive: false,
    },
  ],
  resume: {
    summary: 'Senior Software Engineer & Growth Strategist with deep expertise in Next.js, TypeScript, PostgreSQL, AI automation pipelines, and high-ticket B2B lead generation.',
    yearsOfExperience: '5+ years building and deploying scalable web systems',
    coreSkills: [
      'Next.js 16',
      'TypeScript',
      'Prisma ORM',
      'PostgreSQL',
      'Tailwind CSS',
      'NVIDIA NIM / LLM APIs',
      'Playwright / Web Scraping',
      'Cold Email Copywriting',
      'System Architecture',
    ],
    keyAchievements: [
      'Engineered automated lead platform processing 10,000+ local leads per day with automated enrichment',
      'Scaled local clinic client from 12 to 54 new patient inquiries per month within 45 days',
      'Maintained 99.4% email inbox placement rate across 80,000+ personalized cold outreach messages',
      'Delivered 35+ bespoke web engineering projects with 100% 5-star client satisfaction',
    ],
    caseStudies: [
      {
        id: 'cs-1',
        client: 'Manhattan Dental Aesthetics',
        outcome: 'Redesigned booking platform and initiated automated map pack review engine.',
        metrics: '+180% inbound booked appointments, 4.9 star rating across 240+ verified reviews',
      },
      {
        id: 'cs-2',
        client: 'Vanguard Legal Advisors',
        outcome: 'Implemented bespoke automated outreach pipeline targeting high-net-worth real estate syndicates.',
        metrics: '$420,000 pipeline value generated in the first 90 days',
      },
    ],
  },
  emailTemplates: [
    {
      id: 'tpl-1',
      title: 'The Quick Observation & Video Breakdown',
      category: 'observation',
      subject: 'quick observation regarding {businessName}',
      body: `Hi there,

Noticed {businessName} has built a standout reputation with {rating} stars in {city}.

While reviewing your current digital presence, I spotted two subtle friction points on your mobile funnel where potential clients might be dropping off before booking.

Recorded a 90-second Loom showing the exact fix we used for a similar practice to lift bookings by 40%.

Mind if I send over the link? No pressure at all.

{signOff}`,
      tone: 'Helpful, frictionless, zero-pressure',
      isDefault: true,
    },
    {
      id: 'tpl-2',
      title: 'No-Oriented Question (Chris Voss Style)',
      category: 'frictionless',
      subject: 'have you given up on {category} growth this quarter?',
      body: `Hi {ownerName},

Would you be entirely against exploring a simple way to guarantee {businessName} ranks #1 in the local map pack for {city}?

We recently helped another {category} practice in your area add 28 new clients in 30 days without running paid ads.

If this is a bad time, totally understand.

{signOff}`,
      tone: 'Psychological, low-resistance, direct',
      isDefault: false,
    },
    {
      id: 'tpl-3',
      title: 'Case Study & Portfolio Showcase',
      category: 'case_study',
      subject: 'case study: 3x bookings for {category} in {city}',
      body: `Hi {ownerName},

I was looking at {businessName} and loved your customer testimonials.

My team recently wrapped up a project for a {category} provider where we replaced their slow website with a high-speed conversion engine ({portfolioLink}).

Result: their patient inquiries jumped from 12 to 54 in the first 45 days.

Would you be open to seeing the 3-step breakdown of how we did it?

{signOff}`,
      tone: 'Proof-heavy, credible, consultative',
      isDefault: false,
    },
  ],
  documents: [
    {
      id: 'doc-1',
      name: 'Executive_CV_Gohar_Abbas.pdf',
      type: 'cv',
      size: '184 KB',
      summary: 'Comprehensive Curriculum Vitae highlighting 5+ years of full-stack engineering, lead generation systems, and client success milestones.',
      content: 'Gohar Abbas — Full Stack Engineer & Technical Growth Architect. Specialized in building end-to-end web applications, automated web scrapers, and AI email engines. Key technical proficiencies: TypeScript, Next.js, Node.js, Prisma, PostgreSQL, LLMs, Resend, Playwright. Proven track record of boosting client revenues through technical optimization.',
      tags: ['CV', 'Resume', 'Full-Stack', 'Credentials'],
      updatedAt: '2026-10-15',
    },
    {
      id: 'doc-2',
      name: 'Agency_Services_Deck_2026.pdf',
      type: 'deck',
      size: '1.4 MB',
      summary: 'Official services overview deck outlining our web design packages, SEO acceleration sprints, and pricing structures.',
      content: 'Services Deck: High-performance websites starting at $2,500. Local SEO retainers starting at $1,200/mo. Deliverables include Figma prototypes, sub-second Next.js builds, conversion copy, and Google Map Pack ranking blueprints.',
      tags: ['Services', 'Pitch Deck', 'Pricing', 'Deliverables'],
      updatedAt: '2026-10-12',
    },
    {
      id: 'doc-3',
      name: 'Client_Case_Studies_Dentistry_HVAC.md',
      type: 'case_study',
      size: '42 KB',
      summary: 'Deep-dive case studies detailing real numbers, timeline, and ROI for 5 local business transformations.',
      content: 'Case Study 1: Manhattan Dental. Challenge: High bounce rate on mobile. Solution: Next.js redesign with instant appointment widget. Result: 180% more inquiries. Case Study 2: Queens HVAC Services. Challenge: Zero organic map rankings. Solution: Citation cleanup & automated review flow. Result: #1 spot for 14 keywords.',
      tags: ['Case Study', 'Proof', 'Dental', 'Local SEO'],
      updatedAt: '2026-10-08',
    },
    {
      id: 'doc-4',
      name: 'High_Converting_Copywriting_Snippets.txt',
      type: 'template',
      size: '18 KB',
      summary: 'Tested cold email hooks, opening compliments, and soft calls to action that consistently generate 35%+ reply rates.',
      content: 'Key Copywriting Principles: 1. Keep under 80 words. 2. Never ask for a 30-min call right away; ask if they are open to an idea. 3. Compliment a specific metric (rating, review count, location longevity). 4. Use lower-case subject lines that feel like a friend wrote them.',
      tags: ['Copywriting', 'Cold Email', 'Best Practices'],
      updatedAt: '2026-10-01',
    },
  ],
  aiPreferences: {
    defaultTone: 'Sharp, consultative, value-first with casual authority and zero corporate fluff',
    includePortfolio: true,
    includeBooking: false,
    includeSocials: true,
    selectedSocials: ['linkedin', 'github', 'twitter'],
    preferredServiceId: 'srv-1',
    preferredTemplateId: 'tpl-1',
  },
  updatedAt: new Date().toISOString(),
};

/**
 * Retrieve the current Second Brain profile from localStorage or default seed
 */
export function getStoredSecondBrain(): SecondBrainProfile {
  if (typeof window === 'undefined') {
    return DEFAULT_SECOND_BRAIN;
  }

  try {
    const raw = localStorage.getItem(BRAIN_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(DEFAULT_SECOND_BRAIN));
      return DEFAULT_SECOND_BRAIN;
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SECOND_BRAIN,
      ...parsed,
      personal: { ...DEFAULT_SECOND_BRAIN.personal, ...(parsed.personal || {}) },
      socials: { ...DEFAULT_SECOND_BRAIN.socials, ...(parsed.socials || {}) },
      services: parsed.services?.length ? parsed.services : DEFAULT_SECOND_BRAIN.services,
      resume: { ...DEFAULT_SECOND_BRAIN.resume, ...(parsed.resume || {}) },
      emailTemplates: parsed.emailTemplates?.length ? parsed.emailTemplates : DEFAULT_SECOND_BRAIN.emailTemplates,
      documents: parsed.documents?.length ? parsed.documents : DEFAULT_SECOND_BRAIN.documents,
      aiPreferences: { ...DEFAULT_SECOND_BRAIN.aiPreferences, ...(parsed.aiPreferences || {}) },
    };
  } catch (error) {
    console.error('Failed to load Second Brain profile:', error);
    return DEFAULT_SECOND_BRAIN;
  }
}

/**
 * Persist updated Second Brain profile to localStorage and sync with PostgreSQL database
 */
export function saveStoredSecondBrain(data: SecondBrainProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const updated = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(updated));

    // Non-blocking background sync to PostgreSQL API
    fetch('/api/brain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).catch((err) => {
      console.warn('Background sync of Second Brain to DB failed (offline cache active):', err);
    });
  } catch (error) {
    console.error('Failed to save Second Brain profile:', error);
  }
}

/**
 * Async fetch of Second Brain from PostgreSQL with localStorage fallback
 */
export async function syncSecondBrainWithCloud(): Promise<SecondBrainProfile> {
  const local = getStoredSecondBrain();
  if (typeof window === 'undefined') return local;

  try {
    const res = await fetch('/api/brain', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.brain) {
        const merged: SecondBrainProfile = {
          ...DEFAULT_SECOND_BRAIN,
          ...local,
          ...data.brain,
          personal: { ...DEFAULT_SECOND_BRAIN.personal, ...local.personal, ...(data.brain.personal || {}) },
          socials: { ...DEFAULT_SECOND_BRAIN.socials, ...local.socials, ...(data.brain.socials || {}) },
          services: data.brain.services?.length ? data.brain.services : local.services,
          resume: { ...DEFAULT_SECOND_BRAIN.resume, ...local.resume, ...(data.brain.resume || {}) },
        };
        localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(merged));
        return merged;
      }
    }
  } catch (err) {
    console.warn('Failed to sync Second Brain from cloud, using local cache:', err);
  }

  return local;
}

/**
 * Calculate the synaptic readiness of the AI Second Brain
 */
export function calculateBrainReadiness(brain: SecondBrainProfile): BrainReadinessReport {
  const checklist = [
    {
      id: 'name_role',
      label: 'Your Name & Professional Title',
      category: 'Profile',
      completed: Boolean(brain.personal.name?.trim() && brain.personal.role?.trim()),
      recommendation: 'Specify your name and exact title so the AI introduces you accurately.',
    },
    {
      id: 'about_you',
      label: 'About You & Value Proposition',
      category: 'Profile',
      completed: Boolean(brain.personal.about?.trim() && brain.personal.valueProposition?.trim()),
      recommendation: 'Write a short founder story and value proposition for rich AI framing.',
    },
    {
      id: 'portfolio_link',
      label: 'Portfolio / Website Link',
      category: 'Socials',
      completed: Boolean(brain.socials.portfolio?.trim()),
      recommendation: 'Add your portfolio website URL so the AI can showcase your proof of work.',
    },
    {
      id: 'social_channels',
      label: 'Key Social Profiles (LinkedIn, GitHub, etc.)',
      category: 'Socials',
      completed: Boolean(brain.socials.linkedin || brain.socials.github || brain.socials.twitter || brain.socials.instagram),
      recommendation: 'Connect at least 2 social accounts (LinkedIn, GitHub, Threads, Instagram).',
    },
    {
      id: 'services_catalog',
      label: 'At Least 1 Active Service with Pitch Hook',
      category: 'Services',
      completed: brain.services.some((s) => s.isActive && s.title && s.description),
      recommendation: 'Define at least one service offering with clear deliverables and pricing.',
    },
    {
      id: 'resume_proof',
      label: 'CV Summary & Quantified Achievements',
      category: 'Credentials',
      completed: Boolean(brain.resume.summary?.trim() && brain.resume.keyAchievements?.length > 0),
      recommendation: 'Add key metrics and achievements so the AI can cite verified proof points.',
    },
    {
      id: 'email_templates',
      label: 'Favorite Email Copy Templates',
      category: 'Outreach',
      completed: brain.emailTemplates.length > 0,
      recommendation: 'Save at least one email template you love for the AI to mirror your writing style.',
    },
    {
      id: 'documents_vault',
      label: 'Knowledge Documents & Notes',
      category: 'Knowledge',
      completed: brain.documents.length > 0,
      recommendation: 'Add documents (CV, pitch deck, case studies) to give the AI deep contextual memory.',
    },
  ];

  const completedCount = checklist.filter((item) => item.completed).length;
  const score = Math.round((completedCount / checklist.length) * 100);

  let level: BrainReadinessReport['level'] = 'Initial';
  if (score >= 90) level = 'Supercharged';
  else if (score >= 70) level = 'Operational';
  else if (score >= 40) level = 'Learning';

  return {
    score,
    level,
    stats: {
      documents: brain.documents.length,
      templates: brain.emailTemplates.length,
      services: brain.services.length,
      socials: Object.values(brain.socials).filter(Boolean).length,
      proofPoints: brain.resume.keyAchievements.length + brain.resume.caseStudies.length,
    },
    checklist,
  };
}

/**
 * Synthesize Second Brain profile into structured AI context block for LLM prompts
 */
export function formatBrainContextForAI(
  brain: SecondBrainProfile,
  overrides?: {
    serviceId?: string;
    templateId?: string;
    leadName?: string;
  }
): string {
  const activeService = overrides?.serviceId
    ? brain.services.find((s) => s.id === overrides.serviceId)
    : brain.services.find((s) => s.id === brain.aiPreferences.preferredServiceId) ||
      brain.services.find((s) => s.isActive) ||
      brain.services[0];

  const selectedTemplate = overrides?.templateId
    ? brain.emailTemplates.find((t) => t.id === overrides.templateId)
    : brain.emailTemplates.find((t) => t.id === brain.aiPreferences.preferredTemplateId) ||
      brain.emailTemplates.find((t) => t.isDefault) ||
      brain.emailTemplates[0];

  const socialLinksFormatted = Object.entries(brain.socials)
    .filter(([key, val]) => typeof val === 'string' && val.trim() && key !== 'customLinks')
    .map(([key, val]) => `${key.toUpperCase()}: ${val}`)
    .join('\n');

  const achievementsFormatted = brain.resume.keyAchievements
    .slice(0, 3)
    .map((ach) => `• ${ach}`)
    .join('\n');

  const caseStudy = brain.resume.caseStudies[0]
    ? `Recent Win: ${brain.resume.caseStudies[0].client} — ${brain.resume.caseStudies[0].outcome} (${brain.resume.caseStudies[0].metrics})`
    : '';

  const docSnippets = brain.documents
    .slice(0, 2)
    .map((d) => `[Doc: ${d.name} (${d.tags.join(', ')})]: ${d.summary}`)
    .join('\n');

  return `
=== AUTHORITATIVE SENDER IDENTITY (AI SECOND BRAIN KNOWLEDGE) ===
Sender Name: ${brain.personal.name}
Role / Title: ${brain.personal.role}
Company / Studio: ${brain.personal.company}
About the Sender: ${brain.personal.about || brain.personal.bio}
Value Proposition: ${brain.personal.valueProposition}
Preferred Tone of Voice: ${brain.personal.toneOfVoice || brain.aiPreferences.defaultTone}
Sign-off: ${brain.personal.signOff}

=== PRIMARY SERVICE OFFERED ===
Service: ${activeService ? activeService.title : 'Custom Digital Growth & Web Systems'}
Description: ${activeService ? activeService.description : 'High-converting custom web platforms'}
Pitch Hook / Observation: ${activeService ? activeService.pitchHook : ''}
Key Deliverables: ${activeService ? activeService.deliverables.join(', ') : 'Custom development'}

=== CREDENTIALS & QUANTIFIED PROOF ===
Experience: ${brain.resume.yearsOfExperience}
Key Achievements:
${achievementsFormatted}
${caseStudy}

=== VERIFIED PORTFOLIO & SOCIAL CHANNELS ===
Portfolio URL: ${brain.socials.portfolio || 'N/A'}
Booking Link: ${brain.socials.bookingLink || 'N/A'}
${socialLinksFormatted}

=== TARGET EMAIL STRUCTURE & STYLE GUIDE ===
Preferred Template Title: ${selectedTemplate ? selectedTemplate.title : 'Frictionless Value Hook'}
Template Tone: ${selectedTemplate ? selectedTemplate.tone : 'Punchy, conversational'}
Style Reference Example:
"""
${selectedTemplate ? selectedTemplate.body : ''}
"""

=== RELEVANT VAULT KNOWLEDGE ===
${docSnippets}
=================================================================
`.trim();
}
