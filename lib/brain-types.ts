// lib/brain-types.ts — TypeScript interfaces for the AI Second Brain Knowledge Engine

export interface BrainPersonalProfile {
  name: string;
  role: string;
  company: string;
  bio: string;
  about: string;
  toneOfVoice: string;
  valueProposition: string;
  targetAudience: string;
  signOff: string;
}

export interface BrainSocialLinks {
  portfolio: string;
  linkedin: string;
  github: string;
  twitter: string;
  instagram: string;
  facebook: string;
  threads: string;
  bookingLink: string;
  customLinks?: { label: string; url: string }[];
}

export interface BrainServiceItem {
  id: string;
  title: string;
  description: string;
  targetClient: string;
  deliverables: string[];
  pricing: string;
  pitchHook: string;
  isActive: boolean;
}

export interface BrainCaseStudy {
  id: string;
  client: string;
  outcome: string;
  metrics: string;
}

export interface BrainResumeData {
  summary: string;
  yearsOfExperience: string;
  coreSkills: string[];
  keyAchievements: string[];
  caseStudies: BrainCaseStudy[];
}

export interface BrainEmailTemplate {
  id: string;
  title: string;
  category: 'audit' | 'case_study' | 'observation' | 'frictionless' | 'followup' | 'custom';
  subject: string;
  body: string;
  tone: string;
  isDefault: boolean;
}

export interface BrainDocumentItem {
  id: string;
  name: string;
  type: 'cv' | 'deck' | 'case_study' | 'faq' | 'template' | 'notes';
  size: string;
  summary: string;
  content: string;
  tags: string[];
  updatedAt: string;
}

export interface BrainAiPreferences {
  defaultTone: string;
  includePortfolio: boolean;
  includeBooking: boolean;
  includeSocials: boolean;
  selectedSocials: ('linkedin' | 'github' | 'instagram' | 'facebook' | 'threads' | 'twitter')[];
  preferredServiceId?: string;
  preferredTemplateId?: string;
}

export interface SecondBrainProfile {
  personal: BrainPersonalProfile;
  socials: BrainSocialLinks;
  services: BrainServiceItem[];
  resume: BrainResumeData;
  emailTemplates: BrainEmailTemplate[];
  documents: BrainDocumentItem[];
  aiPreferences: BrainAiPreferences;
  updatedAt: string;
}

export interface BrainReadinessReport {
  score: number; // 0 - 100
  level: 'Initial' | 'Learning' | 'Operational' | 'Supercharged';
  stats: {
    documents: number;
    templates: number;
    services: number;
    socials: number;
    proofPoints: number;
  };
  checklist: {
    id: string;
    label: string;
    category: string;
    completed: boolean;
    recommendation: string;
  }[];
}
