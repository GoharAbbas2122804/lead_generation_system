// lib/store.ts — Central Lead & Job Data Store (Prisma DB + In-Memory Fallback)

import { db, isDbConfigured } from './db';
import fs from 'fs';
import path from 'path';
import { BusinessListing, type ScrapeFilters } from './scraper';
import { encryptSecret, decryptSecret } from './email/crypto';

const GMAIL_BACKUP_FILE = path.join(process.cwd(), 'data', 'gmail-connection.json');
const INBOXES_BACKUP_FILE = path.join(process.cwd(), 'data', 'inbox-accounts.json');
const CAMPAIGNS_BACKUP_FILE = path.join(process.cwd(), 'data', 'campaigns.json');
const CAMPAIGN_LOGS_BACKUP_FILE = path.join(process.cwd(), 'data', 'campaign-logs.json');

function readCampaignsBackup(): CampaignRecord[] {
  try {
    if (fs.existsSync(CAMPAIGNS_BACKUP_FILE)) {
      return JSON.parse(fs.readFileSync(CAMPAIGNS_BACKUP_FILE, 'utf-8'));
    }
  } catch {}
  return [];
}

function writeCampaignsBackup(c: CampaignRecord[]): void {
  try {
    const dir = path.dirname(CAMPAIGNS_BACKUP_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CAMPAIGNS_BACKUP_FILE, JSON.stringify(c, null, 2), 'utf-8');
  } catch {}
}

function readCampaignLogsBackup(): CampaignLogRecord[] {
  try {
    if (fs.existsSync(CAMPAIGN_LOGS_BACKUP_FILE)) {
      return JSON.parse(fs.readFileSync(CAMPAIGN_LOGS_BACKUP_FILE, 'utf-8'));
    }
  } catch {}
  return [];
}

function writeCampaignLogsBackup(l: CampaignLogRecord[]): void {
  try {
    const dir = path.dirname(CAMPAIGN_LOGS_BACKUP_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CAMPAIGN_LOGS_BACKUP_FILE, JSON.stringify(l, null, 2), 'utf-8');
  } catch {}
}

function readGmailBackup(): GmailAccountRecord | null {
  try {
    if (fs.existsSync(GMAIL_BACKUP_FILE)) {
      const content = fs.readFileSync(GMAIL_BACKUP_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch {
    // Ignore
  }
  return null;
}

function writeGmailBackup(account: GmailAccountRecord | null): void {
  try {
    const dir = path.dirname(GMAIL_BACKUP_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (account) {
      fs.writeFileSync(GMAIL_BACKUP_FILE, JSON.stringify(account, null, 2), 'utf-8');
    } else if (fs.existsSync(GMAIL_BACKUP_FILE)) {
      fs.unlinkSync(GMAIL_BACKUP_FILE);
    }
  } catch {
    // Ignore
  }
}

function readInboxesBackup(): InboxAccountRecord[] {
  try {
    if (fs.existsSync(INBOXES_BACKUP_FILE)) {
      const content = fs.readFileSync(INBOXES_BACKUP_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch {
    // Ignore
  }
  return [];
}

function writeInboxesBackup(inboxes: InboxAccountRecord[]): void {
  try {
    const dir = path.dirname(INBOXES_BACKUP_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(INBOXES_BACKUP_FILE, JSON.stringify(inboxes, null, 2), 'utf-8');
  } catch {
    // Ignore
  }
}
import {
  type SequenceNode,
  parseSequenceSteps,
  serializeSequenceSteps,
} from './email/sequence-types';
import type { SecondBrainProfile } from './brain-types';

async function withDbTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  if (!isDbConfigured) {
    promise.catch(() => {});
    throw new Error('Database not configured');
  }
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => reject(new Error('DB Timeout')), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer!));
}

export interface ScrapeJobRecord {
  id: string;
  query: string;
  location: string;
  radius: string;
  businessType: string;
  targetLat?: number;
  targetLng?: number;
  filters: ScrapeFilters;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  resultsCount: number;
  progressMessage?: string;
  logs?: string[];
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface LeadRecord {
  id: string;
  businessName: string;
  summary?: string;
  category: string;
  address: string;
  city: string;
  state: string;
  country: string;
  phone: string;
  website: string;
  email: string;
  emails: string[];
  rating: number;
  reviewCount: number;
  mapsUrl: string;
  latitude?: number;
  longitude?: number;
  operatingHours?: string;
  stage: 'new' | 'contacted' | 'engaged' | 'qualified' | 'meeting' | 'proposal' | 'negotiation' | 'won' | 'lost';
  tags: string[];
  notes: string;
  leadScore: number;
  source: string;
  isEmailVerified: boolean;
  lastContactedAt?: string;
  createdAt: string;
  updatedAt: string;
  linkedin?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
  dealValue?: number;
  probability?: number;
  assignedTo?: string;
  meetingTime?: string;
  followupDate?: string;
  pipelineType?: 'sales' | 'software' | 'consulting' | 'general';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  aiNotes?: string;
  idleDays?: number;
  icp?: boolean; // Twenty CRM Ideal Customer Profile indicator (true/false)
  contactPerson?: string;
  contactRole?: string;
  domain?: string;
  customFields?: Record<string, unknown>;
  offeredServices?: Array<{
    serviceName: string;
    category: string;
    fitScore: number;
    whyNeeded: string;
    pitchHook: string;
    estimatedValue: string;
    deliverables?: string[];
  }>;
}

export interface ActivityRecord {
  id: string;
  leadId: string;
  type: 'email_sent' | 'email_opened' | 'email_clicked' | 'email_replied' | 'note_added' | 'stage_changed' | 'call_made';
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  leadId?: string;
  name: string;
  status: 'active' | 'on_hold' | 'completed' | 'cancelled';
  value: number;
  startDate?: string;
  dueDate?: string;
  milestones: { name: string; dueDate: string; status: 'pending' | 'completed' }[];
  createdAt: string;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  company?: string;
  role: 'user' | 'admin';
  plan: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailListRecord {
  id: string;
  userId?: string;
  name: string;
  description?: string;
  notes?: string;
  leadIds: string[];
  leadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignRecord {
  id: string;
  userId?: string;
  listId?: string;
  name: string;
  subject: string;
  bodyTemplate: string;
  status: 'draft' | 'running' | 'completed' | 'paused' | 'failed';
  provider: 'gmail' | 'resend' | 'simulated';
  senderEmail?: string;
  totalLeads: number;
  sentCount: number;
  failedCount: number;
  notes?: string;
  servicePitch?: string;
  delaySeconds: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignLogRecord {
  id: string;
  campaignId: string;
  leadId?: string;
  recipient: string;
  subject: string;
  status: 'sent' | 'failed';
  error?: string;
  messageId?: string;
  sentAt: string;
}

export interface GmailAccountRecord {
  id: string;
  userId?: string;
  email: string;
  appPassword: string;
  status: 'connected' | 'error' | 'disconnected';
  lastError?: string;
  connectedAt: string;
  updatedAt: string;
}

// In-Memory fallback store for instant interactive prototyping
const inMemoryUsers: UserRecord[] = [
  {
    id: 'user-admin-default',
    email: 'admin@ghostscraper.io',
    passwordHash: '$2b$10$GpUHpXdGL.XQbdIqR9Fmpe9H/53ILyA1RZIEtZenZQICezLxylGHi', // Admin#2026!Secure
    name: 'Ghost Lead Hunter Admin',
    company: 'Ghost Scraper Inc',
    role: 'admin',
    plan: 'enterprise',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'user-client-default',
    email: 'client@example.com',
    passwordHash: '$2b$10$R4sy7.9sjrbgbBTEfpIuKuBJCw901eWKjgul4RfRQ0MjkmWwjTJNu', // Client@12345
    name: 'Alex Mercer',
    company: 'Growth Scale Labs',
    role: 'user',
    plan: 'pro',
    createdAt: '2026-01-15T00:00:00.000Z',
    updatedAt: '2026-01-15T00:00:00.000Z',
  },
];
const inMemoryJobs: ScrapeJobRecord[] = [];
const inMemoryEmailLists: EmailListRecord[] = [
  {
    id: 'list-manhattan-dental',
    name: 'Manhattan Dental & Ortho Leaders',
    description: 'Premier dental clinics in NYC with high review velocity for website & booking upgrades',
    notes: 'Pitch hook: Mobile loading lag and missing instant calendar booking. Highlight 3-pack map visibility.',
    leadIds: ['lead-1', 'lead-2', 'lead-3'],
    leadCount: 3,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: 'list-brooklyn-cosmetic',
    name: 'Brooklyn Cosmetic & Aesthetics',
    description: 'Aesthetic clinics and cosmetic specialists ready for local SEO acceleration',
    notes: 'Highlight AI reputation funnel and automated Google review capture.',
    leadIds: ['lead-4', 'lead-5'],
    leadCount: 2,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const inMemoryCampaigns: CampaignRecord[] = [
  {
    id: 'camp-dental-kickoff',
    name: 'NYC Dental Mobile Booking Modernization',
    listId: 'list-manhattan-dental',
    subject: 'Quick question regarding {{businessName}} booking conversion',
    bodyTemplate: `Hi {{businessName}} team,\n\nI was looking at dental practices in {{city}} and came across {{businessName}}. Your reviews ({{rating}} stars) are impressive, but I noticed a major conversion leak on mobile:\n\n{{servicePitch}}\n\nWould you be open to a 5-minute walkthrough of how we fixed this for similar practices?\n\nBest regards,\n{{senderName}}\n{{portfolio}}`,
    status: 'completed',
    provider: 'gmail',
    senderEmail: 'gohar.nexus@gmail.com',
    totalLeads: 3,
    sentCount: 3,
    failedCount: 0,
    notes: 'Targeted owners & clinic managers with custom mobile performance audits.',
    servicePitch: 'Your current site takes 4.2s to load on mobile and misses direct booking capture.',
    delaySeconds: 5,
    startedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    completedAt: new Date(Date.now() - 86400000 * 2 + 15000).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

const inMemoryCampaignLogs: CampaignLogRecord[] = [
  {
    id: 'log-1',
    campaignId: 'camp-dental-kickoff',
    leadId: 'lead-1',
    recipient: 'dr.smith@manhattandentalcare.com',
    subject: 'Quick question regarding Manhattan Dental Care Studio booking conversion',
    status: 'sent',
    messageId: 'gmail_sim_001',
    sentAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'log-2',
    campaignId: 'camp-dental-kickoff',
    leadId: 'lead-2',
    recipient: 'dr.cohen@empireorthonyc.com',
    subject: 'Quick question regarding Empire State Orthodontics booking conversion',
    status: 'sent',
    messageId: 'gmail_sim_002',
    sentAt: new Date(Date.now() - 86400000 * 2 + 5000).toISOString(),
  },
];

let inMemoryGmailAccount: GmailAccountRecord | null = null;
const jobControllers = new Map<string, AbortController>();

export function registerJobController(id: string, controller: AbortController) {
  jobControllers.set(id, controller);
}

export function unregisterJobController(id: string) {
  jobControllers.delete(id);
}

export async function cancelScrapeJob(id: string): Promise<boolean> {
  const controller = jobControllers.get(id);
  controller?.abort();
  jobControllers.delete(id);
  const job = inMemoryJobs.find((item) => item.id === id);
  if (job) {
    job.status = 'cancelled';
    job.progressMessage = 'Cancellation requested.';
  }
  try {
    await db.scrapeJob.update({ where: { id }, data: { status: 'cancelled', completedAt: new Date() } });
  } catch {
    // Memory fallback remains authoritative when the database is unavailable.
  }
  return Boolean(controller || job);
}
const inMemoryLeads: LeadRecord[] = process.env.USE_DEMO_DATA !== 'false' ? [
  {
    id: 'lead-1',
    businessName: 'Manhattan Dental Care Studio',
    category: 'Dentist / Practice',
    address: '450 Lexington Ave, New York, NY 10017',
    city: 'New York',
    state: 'NY',
    country: 'USA',
    phone: '+1 (212) 555-0198',
    website: 'https://manhattandentalcare.com',
    email: 'dr.smith@manhattandentalcare.com',
    emails: ['dr.smith@manhattandentalcare.com', 'contact@manhattandentalcare.com'],
    rating: 4.9,
    reviewCount: 184,
    mapsUrl: 'https://maps.google.com',
    operatingHours: 'Mon-Fri: 8:00 AM - 6:00 PM',
    stage: 'qualified',
    tags: ['High Value', 'Verified Email', '4.9 Star', 'Site Redesign'],
    notes: 'Owner Dr. Smith interested in complete booking funnel redesign & local SEO expansion.',
    leadScore: 92,
    source: 'google_maps',
    isEmailVerified: true,
    dealValue: 18500,
    probability: 75,
    assignedTo: 'Henry Wilson',
    meetingTime: new Date(Date.now() + 86400000 * 2.5).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 1).toISOString(),
    pipelineType: 'sales',
    priority: 'high',
    idleDays: 4,
    aiNotes: 'High intent prospect. AI recommends highlighting local Google 3-pack case study & patient SMS booking demo.',
    lastContactedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-2',
    businessName: 'Empire State Orthodontics',
    category: 'Orthodontist',
    address: '350 5th Ave #2100, New York, NY 10118',
    city: 'New York',
    state: 'NY',
    country: 'USA',
    phone: '+1 (212) 555-0144',
    website: 'https://empireortho.org',
    email: 'hello@empireortho.org',
    emails: ['hello@empireortho.org'],
    rating: 4.8,
    reviewCount: 96,
    mapsUrl: 'https://maps.google.com',
    operatingHours: 'Mon-Sat: 9:00 AM - 5:00 PM',
    stage: 'contacted',
    tags: ['Needs Website Upgrade', 'Cold Scraped'],
    notes: 'Sent cold outreach email last Tuesday. No response to email 1 yet.',
    leadScore: 78,
    source: 'google_maps',
    isEmailVerified: true,
    dealValue: 9200,
    probability: 45,
    assignedTo: 'Emma Davis',
    followupDate: new Date(Date.now() - 86400000 * 1).toISOString(), // Overdue followup!
    pipelineType: 'sales',
    priority: 'medium',
    idleDays: 14, // Stale!
    aiNotes: 'Stale deal alert: 14 days idle in Contacted stage. Send AI video audit breakdown to resurrect curiosity.',
    lastContactedAt: new Date(Date.now() - 86400000 * 14).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-3',
    businessName: 'SoHo Aesthetic Dentistry',
    category: 'Cosmetic Dentist',
    address: '120 Spring St, New York, NY 10012',
    city: 'New York',
    state: 'NY',
    country: 'USA',
    phone: '+1 (212) 555-0899',
    website: 'https://sohodental.io',
    email: 'info@sohodental.io',
    emails: ['info@sohodental.io', 'manager@sohodental.io'],
    rating: 4.7,
    reviewCount: 312,
    mapsUrl: 'https://maps.google.com',
    stage: 'meeting',
    tags: ['Meeting Scheduled', 'Premium Client', 'Invisalign'],
    notes: 'Strategic demo presentation scheduled for tomorrow 3:00 PM EST.',
    leadScore: 98,
    source: 'google_maps',
    isEmailVerified: true,
    dealValue: 34000,
    probability: 88,
    assignedTo: 'Henry Wilson',
    meetingTime: new Date(Date.now() + 86400000 * 1).toISOString(), // Tomorrow
    followupDate: new Date(Date.now() + 86400000 * 1).toISOString(),
    pipelineType: 'sales',
    priority: 'urgent',
    idleDays: 1,
    aiNotes: 'Meeting tomorrow! AI prep: Target cosmetic porcelain veneer patient acquisition. Emphasize speed index < 0.8s.',
    lastContactedAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-4',
    businessName: 'Broadway Pediatric Dentistry',
    category: 'Pediatric Care',
    address: '1650 Broadway, New York, NY 10019',
    city: 'New York',
    state: 'NY',
    country: 'USA',
    phone: '+1 (212) 555-0311',
    website: 'https://broadwaypediatricdental.com',
    email: 'contact@broadwaypediatricdental.com',
    emails: ['contact@broadwaypediatricdental.com'],
    rating: 4.6,
    reviewCount: 64,
    mapsUrl: 'https://maps.google.com',
    stage: 'new',
    tags: ['New Lead', 'Inbound'],
    notes: 'Inbound inquiry from contact form requesting custom quote.',
    leadScore: 65,
    source: 'google_maps',
    isEmailVerified: true,
    dealValue: 12500,
    probability: 30,
    assignedTo: 'Sarah Connor',
    followupDate: new Date(Date.now() + 86400000 * 1).toISOString(),
    pipelineType: 'sales',
    priority: 'low',
    idleDays: 8,
    aiNotes: 'Lead untouched for 8 days. Schedule quick intro call before interest wanes.',
    createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-5',
    businessName: 'Tribeca Smile Design',
    category: 'Cosmetic Studio',
    address: '44 Hudson St, New York, NY 10013',
    city: 'New York',
    state: 'NY',
    country: 'USA',
    phone: '+1 (212) 555-0772',
    website: 'https://tribecasmiledesign.com',
    email: 'dr.tribeca@tribecasmiledesign.com',
    emails: ['dr.tribeca@tribecasmiledesign.com'],
    rating: 5.0,
    reviewCount: 128,
    mapsUrl: 'https://maps.google.com',
    stage: 'won',
    tags: ['Closed Won', 'Retainer Client', 'Next.js App'],
    notes: 'Closed $3,500/mo website redesign & full local SEO growth retainer!',
    leadScore: 100,
    source: 'google_maps',
    isEmailVerified: true,
    dealValue: 42000,
    probability: 100,
    assignedTo: 'Henry Wilson',
    pipelineType: 'sales',
    priority: 'high',
    idleDays: 0,
    aiNotes: 'Deal closed. Successfully handed off to Development & SEO implementation sprints.',
    lastContactedAt: new Date(Date.now() - 86400000 * 10).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 15).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-6',
    businessName: 'Apex SaaS Cloud Platform',
    category: 'Software Engineering / Cloud',
    address: '500 Howard St, San Francisco, CA 94105',
    city: 'San Francisco',
    state: 'CA',
    country: 'USA',
    phone: '+1 (415) 555-8910',
    website: 'https://apexcloud.io',
    email: 'cto@apexcloud.io',
    emails: ['cto@apexcloud.io', 'eng-leads@apexcloud.io'],
    rating: 4.9,
    reviewCount: 42,
    mapsUrl: 'https://maps.google.com',
    stage: 'proposal',
    tags: ['Tech Dev', 'Next.js 16', 'Microservices', 'High Ticket'],
    notes: 'CTO requested quote for cloud architecture migration and API refactor from AWS ECS to serverless edge.',
    leadScore: 94,
    source: 'linkedin',
    isEmailVerified: true,
    dealValue: 58000,
    probability: 70,
    assignedTo: 'Dario Amodei',
    meetingTime: new Date(Date.now() + 86400000 * 3).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 2).toISOString(),
    pipelineType: 'software',
    priority: 'high',
    idleDays: 3,
    aiNotes: 'Technical proposal review in 3 days. Focus on zero-downtime migration strategy and TypeScript type-safety.',
    lastContactedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-7',
    businessName: 'PulseHealth AI Diagnostic MVP',
    category: 'Software / HealthTech',
    address: '77 Mass Ave, Cambridge, MA 02139',
    city: 'Boston',
    state: 'MA',
    country: 'USA',
    phone: '+1 (617) 555-4300',
    website: 'https://pulsehealth.ai',
    email: 'founders@pulsehealth.ai',
    emails: ['founders@pulsehealth.ai'],
    rating: 5.0,
    reviewCount: 19,
    mapsUrl: 'https://maps.google.com',
    stage: 'negotiation',
    tags: ['React Native', 'AI Model Tuning', 'HIPAA'],
    notes: 'Drafting Master Services Agreement. Negotiating 50% upfront deposit on $75k build.',
    leadScore: 96,
    source: 'referral',
    isEmailVerified: true,
    dealValue: 75000,
    probability: 85,
    assignedTo: 'Sarah Connor',
    meetingTime: new Date(Date.now() + 86400000 * 1.2).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 1).toISOString(),
    pipelineType: 'software',
    priority: 'urgent',
    idleDays: 2,
    aiNotes: 'Final contract call scheduled. Client requested phased milestone escrow. AI suggests agreeing to 40/30/30 split.',
    lastContactedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 18).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-8',
    businessName: 'FinShield SOC2 Security Audit',
    category: 'Consulting / CyberSecurity',
    address: '100 Wall Street, New York, NY 10005',
    city: 'New York',
    state: 'NY',
    country: 'USA',
    phone: '+1 (212) 555-7700',
    website: 'https://finshield.co',
    email: 'security@finshield.co',
    emails: ['security@finshield.co'],
    rating: 4.8,
    reviewCount: 53,
    mapsUrl: 'https://maps.google.com',
    stage: 'proposal',
    tags: ['SOC2 Type II', 'Consulting', 'PenTesting'],
    notes: 'Submitted 3-month advisory roadmap for SOC2 Type II certification.',
    leadScore: 89,
    source: 'clutch',
    isEmailVerified: true,
    dealValue: 28000,
    probability: 60,
    assignedTo: 'Emma Davis',
    meetingTime: new Date(Date.now() + 86400000 * 4).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 2).toISOString(),
    pipelineType: 'consulting',
    priority: 'medium',
    idleDays: 17, // Stale!
    aiNotes: 'Proposal untouched for 17 days! At risk of slipping to competitor. Send executive nudging note today.',
    lastContactedAt: new Date(Date.now() - 86400000 * 17).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 25).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-9',
    businessName: 'Quantum Freight Dispatch API',
    category: 'Software / Logistics',
    address: '300 N LaSalle, Chicago, IL 60654',
    city: 'Chicago',
    state: 'IL',
    country: 'USA',
    phone: '+1 (312) 555-9081',
    website: 'https://quantumfreight.io',
    domain: 'quantumfreight.io',
    email: 'partnerships@quantumfreight.io',
    emails: ['partnerships@quantumfreight.io'],
    rating: 4.7,
    reviewCount: 38,
    mapsUrl: 'https://maps.google.com',
    stage: 'negotiation',
    tags: ['Golang API', 'Next.js Dashboard', 'Enterprise'],
    notes: 'Legal reviewing enterprise SLA & API rate limits. Target close by month-end.',
    leadScore: 97,
    source: 'direct',
    isEmailVerified: true,
    dealValue: 110000,
    probability: 82,
    assignedTo: 'Henry Wilson',
    meetingTime: new Date(Date.now() + 86400000 * 5).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 3).toISOString(),
    pipelineType: 'software',
    priority: 'urgent',
    idleDays: 1,
    icp: true,
    contactPerson: 'Patrick Collison',
    contactRole: 'Head of Infrastructure',
    aiNotes: 'Flagship enterprise deal. Win probability 82%. Deliverable timeline confirmed for 16-week delivery.',
    lastContactedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-10',
    businessName: 'Anthropic AI Systems',
    category: 'Artificial Intelligence / LLM',
    address: '18 Rue De Nav, Paris',
    city: 'San Francisco',
    state: 'CA',
    country: 'USA',
    phone: '+1 (415) 555-0188',
    website: 'https://anthropic.com',
    domain: 'anthropic.com',
    email: 'partnerships@anthropic.com',
    emails: ['partnerships@anthropic.com', 'api@anthropic.com'],
    rating: 5.0,
    reviewCount: 84,
    mapsUrl: 'https://maps.google.com',
    stage: 'negotiation',
    tags: ['AI Safety', 'Inference API', 'Claude Enterprise'],
    notes: 'Enterprise dedicated inference routing & real-time moderation pipeline integration.',
    leadScore: 99,
    source: 'Twenty CRM',
    isEmailVerified: true,
    dealValue: 185000,
    probability: 92,
    assignedTo: 'Dario Amodei',
    meetingTime: new Date(Date.now() + 86400000 * 2).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 1).toISOString(),
    pipelineType: 'software',
    priority: 'urgent',
    idleDays: 0,
    icp: true,
    contactPerson: 'Dario Amodei',
    contactRole: 'CEO & Co-Founder',
    aiNotes: 'Highest value pipeline account ($185k). Scheduled security review call in 48 hours.',
    lastContactedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 45).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-11',
    businessName: 'Stripe Global Payments',
    category: 'FinTech Platform',
    address: '2118 Thornridge, SF, CA',
    city: 'San Francisco',
    state: 'CA',
    country: 'USA',
    phone: '+1 (415) 555-7762',
    website: 'https://stripe.com',
    domain: 'stripe.com',
    email: 'devrel@stripe.com',
    emails: ['devrel@stripe.com'],
    rating: 4.9,
    reviewCount: 310,
    mapsUrl: 'https://maps.google.com',
    stage: 'proposal',
    tags: ['Payments API', 'Webhooks', 'SDK Integration'],
    notes: 'Technical proposal for developer documentation redesign and sandbox interactive playground.',
    leadScore: 98,
    source: 'Twenty CRM',
    isEmailVerified: true,
    dealValue: 140000,
    probability: 78,
    assignedTo: 'Patrick Collison',
    meetingTime: new Date(Date.now() + 86400000 * 4).toISOString(),
    followupDate: new Date(Date.now() + 86400000 * 2).toISOString(),
    pipelineType: 'software',
    priority: 'high',
    idleDays: 2,
    icp: true,
    contactPerson: 'Patrick Collison',
    contactRole: 'CEO',
    aiNotes: 'Proposal review scheduled. Emphasize developer velocity benchmarks.',
    lastContactedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 40).toISOString(),
    updatedAt: new Date().toISOString(),
  },
] : [];

const inMemoryActivities: ActivityRecord[] = [
  {
    id: 'act-1',
    leadId: 'lead-5',
    type: 'stage_changed',
    description: 'Lead stage changed from Proposal to Won ($3,500/mo package).',
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
  },
  {
    id: 'act-2',
    leadId: 'lead-3',
    type: 'email_replied',
    description: 'Client replied: "Sounds great, let\'s book a call for Thursday at 3pm."',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'act-3',
    leadId: 'lead-2',
    type: 'email_sent',
    description: 'Cold outreach email sent via Resend API (Step 1).',
    createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
];

const inMemoryProjects: ProjectRecord[] = [
  {
    id: 'proj-1',
    leadId: 'lead-5',
    name: 'Tribeca Smile Design — Website Redesign & SEO',
    status: 'active',
    value: 3500,
    startDate: new Date(Date.now() - 86400000 * 9).toISOString(),
    dueDate: new Date(Date.now() + 86400000 * 21).toISOString(),
    milestones: [
      { name: 'Wireframe & Design Prototype', dueDate: new Date(Date.now() - 86400000 * 2).toISOString(), status: 'completed' },
      { name: 'Next.js Frontend Development', dueDate: new Date(Date.now() + 86400000 * 5).toISOString(), status: 'pending' },
      { name: 'Local SEO & Schema Markup', dueDate: new Date(Date.now() + 86400000 * 14).toISOString(), status: 'pending' },
      { name: 'Final Launch & Analytics Handover', dueDate: new Date(Date.now() + 86400000 * 21).toISOString(), status: 'pending' },
    ],
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
  },
];

export async function createScrapeJob(jobData: Omit<ScrapeJobRecord, 'id' | 'createdAt' | 'status' | 'resultsCount'>): Promise<ScrapeJobRecord> {
  const initialLog = 'Initializing Playwright stealth browser agent...';
  const newJob: ScrapeJobRecord = {
    id: `job_${Date.now()}`,
    ...jobData,
    status: 'running',
    resultsCount: 0,
    progressMessage: initialLog,
    logs: [initialLog],
    startedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  try {
    const dbJob = await db.scrapeJob.create({
      data: {
        query: jobData.query,
        location: jobData.location,
        radius: jobData.radius,
        businessType: jobData.businessType,
        targetLat: jobData.targetLat,
        targetLng: jobData.targetLng,
        filters: JSON.stringify(jobData.filters),
        status: 'running',
      },
    });
    newJob.id = dbJob.id;
  } catch {
    // Fallback to memory
  }

  inMemoryJobs.unshift(newJob);
  return newJob;
}

export async function updateScrapeJobProgress(id: string, updates: Partial<ScrapeJobRecord>) {
  const idx = inMemoryJobs.findIndex((j) => j.id === id);
  if (idx !== -1) {
    const job = inMemoryJobs[idx];
    const updatedLogs = [...(job.logs || [])];
    if (updates.progressMessage && !updatedLogs.includes(updates.progressMessage)) {
      updatedLogs.push(updates.progressMessage);
    }
    inMemoryJobs[idx] = {
      ...job,
      ...updates,
      logs: updatedLogs,
    };
  }

  try {
    await db.scrapeJob.update({
      where: { id },
      data: {
        status: updates.status,
        resultsCount: updates.resultsCount,
        completedAt: updates.completedAt ? new Date(updates.completedAt) : undefined,
      },
    });
  } catch {
    // Fallback
  }
}

export async function getScrapeJobs(): Promise<ScrapeJobRecord[]> {
  try {
    const dbJobs = await withDbTimeout(db.scrapeJob.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }));
    if (dbJobs.length > 0) {
      return dbJobs.map((j) => {
        const memoryJob = inMemoryJobs.find((item) => item.id === j.id);
        return {
          id: j.id,
          query: j.query,
          location: j.location || '',
          radius: j.radius || '5km',
          businessType: j.businessType || '',
          targetLat: j.targetLat || undefined,
          targetLng: j.targetLng || undefined,
          filters: j.filters ? JSON.parse(j.filters) : {},
          status: j.status as ScrapeJobRecord['status'],
          resultsCount: j.resultsCount,
          progressMessage: memoryJob?.progressMessage || undefined,
          logs: memoryJob?.logs || undefined,
          startedAt: j.startedAt?.toISOString(),
          completedAt: j.completedAt?.toISOString(),
          createdAt: j.createdAt.toISOString(),
        };
      });
    }
  } catch {
    // Memory fallback
  }

  return inMemoryJobs;
}

export async function addScrapedLeads(jobId: string, listings: BusinessListing[], source = 'google'): Promise<LeadRecord[]> {
  const added: LeadRecord[] = [];
  const existing = await getLeads();
  const seen = new Set(existing.map((lead) => `${lead.businessName.toLowerCase()}|${lead.address.toLowerCase()}`));

  for (const listing of listings) {
    const duplicateKey = `${listing.name.trim().toLowerCase()}|${(listing.address || '').trim().toLowerCase()}`;
    if (seen.has(duplicateKey)) continue;
    seen.add(duplicateKey);
    const email = listing.emails[0] || '';

    const effectiveSource = listing.source || source;
    const effectiveTags = listing.tags && listing.tags.length > 0
      ? listing.tags
      : [`${effectiveSource.toUpperCase()} Scraped`, listing.rating >= 4.7 ? 'High Rating' : 'Standard'];

    const effectiveScore = typeof listing.leadScore === 'number'
      ? listing.leadScore
      : Math.min(100, Math.max(0, Math.floor((listing.rating || 0) * 15 + Math.min(listing.reviews || 0, 50))));

    const newLead: LeadRecord = {
      id: `lead_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      businessName: listing.name,
      summary: listing.summary || '',
      category: listing.category || 'Local Business',
      address: listing.address,
      city: listing.city || '',
      state: listing.state || '',
      country: 'USA',
      phone: listing.phone || '',
      website: listing.website || '',
      email,
      emails: listing.emails,
      rating: Number.isFinite(listing.rating) ? listing.rating : 0,
      reviewCount: Number.isFinite(listing.reviews) ? listing.reviews : 0,
      mapsUrl: listing.mapsUrl || '',
      latitude: listing.latitude,
      longitude: listing.longitude,
      operatingHours: listing.operatingHours || '',
      stage: 'new',
      tags: effectiveTags,
      notes: listing.notes || `Scraped via query job ${jobId} from ${effectiveSource}`,
      leadScore: effectiveScore,
      source: effectiveSource,
      isEmailVerified: Boolean(listing.isEmailVerified),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      linkedin: listing.socials?.linkedin || '',
      facebook: listing.socials?.facebook || '',
      instagram: listing.socials?.instagram || '',
      twitter: listing.socials?.twitter || '',
    };

    try {
      await withDbTimeout(db.lead.create({
        data: {
          businessName: newLead.businessName,
          summary: newLead.summary,
          category: newLead.category,
          address: newLead.address,
          city: newLead.city,
          state: newLead.state,
          country: newLead.country,
          phone: newLead.phone,
          website: newLead.website,
          email: newLead.email,
          emails: JSON.stringify(newLead.emails),
          rating: newLead.rating,
          reviewCount: newLead.reviewCount,
          mapsUrl: newLead.mapsUrl,
          latitude: newLead.latitude,
          longitude: newLead.longitude,
          operatingHours: newLead.operatingHours,
          stage: newLead.stage,
          tags: JSON.stringify(newLead.tags),
          notes: newLead.notes,
          leadScore: newLead.leadScore,
          source: newLead.source,
          isEmailVerified: newLead.isEmailVerified,
          linkedin: newLead.linkedin,
          facebook: newLead.facebook,
          instagram: newLead.instagram,
          twitter: newLead.twitter,
        },
      }), 800);
    } catch {
      // Memory fallback
    }

    inMemoryLeads.unshift(newLead);
    added.push(newLead);
  }

  return added;
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export async function updateLead(id: string, updates: Partial<LeadRecord>): Promise<LeadRecord | null> {
  const memoryIndex = inMemoryLeads.findIndex((lead) => lead.id === id);
  if (memoryIndex !== -1) {
    inMemoryLeads[memoryIndex] = {
      ...inMemoryLeads[memoryIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
  }

  try {
    const prismaData: Record<string, unknown> = {};
    if (updates.summary !== undefined) prismaData.summary = updates.summary;
    if (updates.stage !== undefined) prismaData.stage = updates.stage;
    if (updates.notes !== undefined) prismaData.notes = updates.notes;
    if (updates.assignedTo !== undefined) prismaData.assignedTo = updates.assignedTo;
    if (updates.leadScore !== undefined) prismaData.leadScore = updates.leadScore;
    if (updates.tags !== undefined) prismaData.tags = JSON.stringify(updates.tags);
    if (updates.isEmailVerified !== undefined) prismaData.isEmailVerified = updates.isEmailVerified;
    if (updates.lastContactedAt !== undefined) prismaData.lastContactedAt = new Date(updates.lastContactedAt);

    const saved = await withDbTimeout(db.lead.update({ where: { id }, data: prismaData }));
    const existing = inMemoryLeads[memoryIndex] || {};
    return {
      ...existing,
      id: saved.id,
      businessName: saved.businessName,
      stage: saved.stage as LeadRecord['stage'],
      notes: saved.notes || '',
      assignedTo: saved.assignedTo || existing.assignedTo,
      ...updates,
      updatedAt: saved.updatedAt.toISOString(),
    };
  } catch {
    return memoryIndex === -1 ? null : inMemoryLeads[memoryIndex] || null;
  }
}

export async function createLead(data: Partial<LeadRecord> & { businessName: string }): Promise<LeadRecord> {
  const newLead: LeadRecord = {
    id: `lead_${Date.now()}_${Math.random().toString(36).substring(7)}`,
    businessName: data.businessName,
    summary: data.summary || '',
    category: data.category || 'Technology',
    address: data.address || '',
    city: data.city || 'Remote',
    state: data.state || '',
    country: data.country || 'USA',
    phone: data.phone || '',
    website: data.website || '',
    email: data.email || '',
    emails: data.emails || (data.email ? [data.email] : []),
    rating: data.rating || 5.0,
    reviewCount: data.reviewCount || 1,
    mapsUrl: data.mapsUrl || '',
    stage: data.stage || 'new',
    tags: data.tags || ['Direct Opportunity'],
    notes: data.notes || '',
    leadScore: data.leadScore || 80,
    source: data.source || 'pipeline_manual',
    isEmailVerified: data.isEmailVerified ?? true,
    dealValue: data.dealValue ?? 25000,
    probability: data.probability ?? 50,
    assignedTo: data.assignedTo || 'Henry Wilson',
    meetingTime: data.meetingTime,
    followupDate: data.followupDate,
    pipelineType: data.pipelineType || 'sales',
    priority: data.priority || 'medium',
    aiNotes: data.aiNotes || '',
    idleDays: 0,
    icp: data.icp ?? ((data.dealValue ?? 25000) >= 20000),
    contactPerson: data.contactPerson || 'Key Executive',
    contactRole: data.contactRole || 'Leadership',
    domain: data.domain || (data.website ? data.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : ''),
    customFields: data.customFields || {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    const dbLead = await withDbTimeout(db.lead.create({
      data: {
        businessName: newLead.businessName,
        category: newLead.category,
        address: newLead.address,
        city: newLead.city,
        state: newLead.state,
        country: newLead.country,
        phone: newLead.phone,
        website: newLead.website,
        email: newLead.email,
        emails: JSON.stringify(newLead.emails),
        rating: newLead.rating,
        reviewCount: newLead.reviewCount,
        stage: newLead.stage,
        assignedTo: newLead.assignedTo,
        tags: JSON.stringify(newLead.tags),
        notes: newLead.notes,
        leadScore: newLead.leadScore,
        source: newLead.source,
        isEmailVerified: newLead.isEmailVerified,
      },
    }));
    newLead.id = dbLead.id;
  } catch {
    // Memory fallback
  }

  inMemoryLeads.unshift(newLead);
  return newLead;
}

const STAGE_PROBABILITY_MAP: Record<string, number> = {
  won: 100,
  lost: 0,
  negotiation: 85,
  proposal: 70,
  meeting: 50,
  qualified: 35,
  engaged: 35,
  contacted: 20,
  new: 10,
};

function mapDbLeadToRecord(l: {
  id: string;
  businessName: string;
  summary: string | null;
  category: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  emails: string | null;
  rating: number | null;
  reviewCount: number | null;
  mapsUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  operatingHours: string | null;
  stage: string;
  tags: string | null;
  notes: string | null;
  leadScore: number;
  source: string;
  isEmailVerified: boolean;
  lastContactedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  linkedin: string | null;
  facebook: string | null;
  instagram: string | null;
  twitter: string | null;
  assignedTo: string | null;
}): LeadRecord {
  const mem = inMemoryLeads.find((item) => item.id === l.id);
  const tags = parseJson(l.tags, []);
  const summaryText = l.summary || '';

  let contactPerson = mem?.contactPerson;
  let contactRole = mem?.contactRole;
  if (!contactPerson && summaryText.includes('Key Exec:')) {
    const match = summaryText.match(/Key Exec:\s*([^(·]+)(?:\(([^)]+)\))?/i);
    if (match) {
      contactPerson = match[1]?.trim();
      if (match[2]) contactRole = match[2]?.trim();
    }
  }
  if (!contactPerson) {
    contactPerson = l.category?.includes('Dentist') ? 'Dr. Managing Director' : 'Executive Lead';
  }
  if (!contactRole) {
    contactRole = 'Decision Maker';
  }

  let dealValue = mem?.dealValue;
  if (!dealValue) {
    if (summaryText.includes('$') && summaryText.includes('M')) {
      const fundingMatch = summaryText.match(/\$([0-9.]+)\s*M/i);
      const fundingM = fundingMatch ? parseFloat(fundingMatch[1]) : 10;
      dealValue = Math.min(120000, Math.max(25000, Math.round(fundingM * 3000)));
    } else if (l.source === 'clutch' || l.source === 'indeed') {
      dealValue = 28000;
    } else {
      dealValue = (l.leadScore || 80) > 90 ? 35000 : (l.leadScore || 80) > 80 ? 25000 : 15000;
    }
  }

  const probability = mem?.probability ?? STAGE_PROBABILITY_MAP[l.stage] ?? 20;

  return {
    id: l.id,
    businessName: l.businessName,
    summary: l.summary || '',
    category: l.category || '',
    address: l.address || '',
    city: l.city || '',
    state: l.state || '',
    country: l.country || 'USA',
    phone: l.phone || '',
    website: l.website || '',
    email: l.email || '',
    emails: parseJson(l.emails, []),
    rating: l.rating || 0,
    reviewCount: l.reviewCount || 0,
    mapsUrl: l.mapsUrl || '',
    latitude: l.latitude || undefined,
    longitude: l.longitude || undefined,
    operatingHours: l.operatingHours || '',
    stage: l.stage as LeadRecord['stage'],
    tags,
    notes: l.notes || '',
    leadScore: l.leadScore,
    source: l.source,
    isEmailVerified: l.isEmailVerified,
    lastContactedAt: l.lastContactedAt?.toISOString(),
    createdAt: l.createdAt.toISOString(),
    updatedAt: l.updatedAt.toISOString(),
    linkedin: l.linkedin || '',
    facebook: l.facebook || '',
    instagram: l.instagram || '',
    twitter: l.twitter || '',
    dealValue,
    probability,
    assignedTo: l.assignedTo || mem?.assignedTo || 'Henry Wilson',
    meetingTime: mem?.meetingTime,
    followupDate: mem?.followupDate,
    pipelineType: mem?.pipelineType || (l.source === 'crunchbase' ? 'software' : l.source === 'clutch' ? 'software' : 'sales'),
    priority: mem?.priority || ((l.leadScore || 80) >= 95 ? 'urgent' : (l.leadScore || 80) >= 85 ? 'high' : 'medium'),
    aiNotes: mem?.aiNotes || l.notes || '',
    idleDays: mem?.idleDays ?? Math.min(30, Math.floor((Date.now() - new Date(l.createdAt).getTime()) / (1000 * 60 * 60 * 24))),
    icp: mem?.icp ?? (dealValue >= 20000 && (l.rating || 0) >= 4.5),
    contactPerson,
    contactRole,
    domain: mem?.domain || (l.website ? l.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : ''),
    customFields: mem?.customFields || {},
    offeredServices: mem?.offeredServices,
  };
}

export interface LeadQueryOptions {
  stage?: string;
  category?: string;
  source?: string;
  search?: string;
  cursor?: string;
  limit?: number;
}

export interface LeadQueryResult {
  leads: LeadRecord[];
  nextCursor: string | null;
  total: number;
}

export async function getLeadsFiltered(options: LeadQueryOptions = {}): Promise<LeadQueryResult> {
  const limit = Math.min(500, Math.max(1, options.limit ?? 100));
  const where: Record<string, unknown> = {};

  if (options.stage && options.stage !== 'all') where.stage = options.stage;
  if (options.category && options.category !== 'all') {
    where.category = { equals: options.category, mode: 'insensitive' };
  }
  if (options.source && options.source !== 'all') {
    where.source = { equals: options.source, mode: 'insensitive' };
  }
  const search = options.search?.trim();
  if (search) {
    where.OR = [
      { businessName: { contains: search, mode: 'insensitive' } },
      { summary: { contains: search, mode: 'insensitive' } },
      { category: { contains: search, mode: 'insensitive' } },
      { city: { contains: search, mode: 'insensitive' } },
      { state: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
      { address: { contains: search, mode: 'insensitive' } },
      { source: { contains: search, mode: 'insensitive' } },
    ];
  }

  try {
    const [dbLeads, total] = await withDbTimeout(
      Promise.all([
        db.lead.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: limit + 1,
          ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
        }),
        db.lead.count({ where }),
      ])
    );

    const hasMore = dbLeads.length > limit;
    const pageRows = hasMore ? dbLeads.slice(0, limit) : dbLeads;
    const nextCursor = hasMore ? pageRows[pageRows.length - 1]?.id ?? null : null;
    return {
      leads: pageRows.map(mapDbLeadToRecord),
      nextCursor,
      total,
    };
  } catch {
    // Fallback when DB is unavailable (local offline mode)
  }

  let filtered = inMemoryLeads;
  if (options.stage && options.stage !== 'all') filtered = filtered.filter((lead) => lead.stage === options.stage);
  if (options.category && options.category !== 'all') {
    const cat = options.category.toLowerCase();
    filtered = filtered.filter((lead) => lead.category.toLowerCase() === cat);
  }
  if (options.source && options.source !== 'all') {
    const src = options.source.toLowerCase();
    filtered = filtered.filter((lead) => (lead.source || 'google_maps').toLowerCase() === src);
  }
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter((lead) =>
      [lead.businessName, lead.summary || '', lead.category, lead.city, lead.state, lead.email, lead.phone, lead.address, lead.source]
        .some((value) => value?.toLowerCase().includes(q))
    );
  }

  const total = filtered.length;
  let startIndex = 0;
  if (options.cursor) {
    const idx = filtered.findIndex((lead) => lead.id === options.cursor);
    if (idx >= 0) startIndex = idx + 1;
  }
  const page = filtered.slice(startIndex, startIndex + limit);
  const nextCursor = startIndex + limit < total ? page[page.length - 1]?.id ?? null : null;
  return { leads: page, nextCursor, total };
}

export async function getLeads(): Promise<LeadRecord[]> {
  try {
    const dbLeads = await withDbTimeout(db.lead.findMany({ orderBy: { createdAt: 'desc' } }));
    if (dbLeads.length > 0) {
      return dbLeads.map(mapDbLeadToRecord);
    }
  } catch {
    // Memory fallback
  }

  return inMemoryLeads;
}

export async function getLeadById(id: string): Promise<LeadRecord | null> {
  try {
    const dbLead = await withDbTimeout(db.lead.findUnique({ where: { id } }));
    if (dbLead) return mapDbLeadToRecord(dbLead);
  } catch {
    // Memory fallback
  }
  return inMemoryLeads.find((l) => l.id === id) || null;
}

export async function findMatchingLeads(criteria: {
  dataSource: string;
  businessType: string;
  location: string;
  filters?: ScrapeFilters;
}): Promise<LeadRecord[]> {
  const allLeads = await getLeads();
  const searchKeywords = criteria.businessType.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const locationTerms = criteria.location.toLowerCase().split(/[,\s]+/).filter((w) => w.length > 1);
  const filters = criteria.filters || {};

  return allLeads.filter((lead) => {
    // 1. Source matching
    const leadSource = (lead.source || 'google').toLowerCase();
    const targetSource = criteria.dataSource.toLowerCase();
    if (targetSource === 'yelp' && !leadSource.includes('yelp')) return false;
    if (targetSource === 'google' && !leadSource.includes('google')) return false;

    // 2. Business type matching
    if (searchKeywords.length > 0) {
      const leadText = `${lead.businessName} ${lead.category} ${lead.summary || ''} ${(lead.tags || []).join(' ')}`.toLowerCase();
      const hasKeyword = searchKeywords.some((kw) => leadText.includes(kw));
      if (!hasKeyword) return false;
    }

    // 3. Location matching
    if (locationTerms.length > 0) {
      const locText = `${lead.city} ${lead.state} ${lead.address}`.toLowerCase();
      const hasLocation = locationTerms.some((term) => locText.includes(term));
      if (!hasLocation) return false;
    }

    // 4. Rating filter
    if (typeof filters.minRating === 'number' && filters.minRating > 0) {
      if ((lead.rating || 0) < filters.minRating) return false;
    }

    // 5. Review count filter
    if (typeof filters.minReviews === 'number' && filters.minReviews > 0) {
      if ((lead.reviewCount || 0) < filters.minReviews) return false;
    }

    // 6. Has Phone
    if (filters.hasPhone && !lead.phone) return false;

    // 7. Has Website
    if (filters.hasWebsite && !lead.website) return false;

    // 8. Has Email
    if (filters.hasEmail && !lead.email && (!lead.emails || lead.emails.length === 0)) return false;

    return true;
  });
}

export async function updateLeadStage(id: string, stage: LeadRecord['stage']) {
  const idx = inMemoryLeads.findIndex((l) => l.id === id);
  if (idx !== -1) {
    inMemoryLeads[idx].stage = stage;
    inMemoryLeads[idx].updatedAt = new Date().toISOString();
  }

  try {
    await withDbTimeout(db.lead.update({
      where: { id },
      data: { stage },
    }), 800);
  } catch {
    // Fallback
  }

  // Add activity log
  addActivity({
    leadId: id,
    type: 'stage_changed',
    description: `Lead stage updated to ${stage.toUpperCase()}`,
  });
}

export async function addActivity(activity: Omit<ActivityRecord, 'id' | 'createdAt'>): Promise<ActivityRecord> {
  const newAct: ActivityRecord = {
    id: `act_${Date.now()}_${Math.random().toString(36).substring(7)}`,
    ...activity,
    createdAt: new Date().toISOString(),
  };
  inMemoryActivities.unshift(newAct);
  try {
    let validLeadId: string | null = null;
    if (activity.leadId) {
      const dbLeadExists = await withDbTimeout(db.lead.findUnique({ where: { id: activity.leadId }, select: { id: true } }), 400).catch(() => null);
      if (dbLeadExists) {
        validLeadId = activity.leadId;
      }
    }
    const saved = await withDbTimeout(db.activity.create({ data: { leadId: validLeadId, type: activity.type, description: activity.description, metadata: activity.metadata ? JSON.stringify(activity.metadata) : undefined } }), 800);
    newAct.id = saved.id;
    newAct.createdAt = saved.createdAt.toISOString();
  } catch {
    // Memory fallback remains available for local prototyping.
  }
  return newAct;
}

export async function getActivities(leadId?: string): Promise<ActivityRecord[]> {
  try {
    const dbActivities = await withDbTimeout(db.activity.findMany({ where: leadId ? { leadId } : undefined, orderBy: { createdAt: 'desc' }, take: 100 }), 800);
    if (dbActivities.length > 0) return dbActivities.map((activity) => ({ id: activity.id, leadId: activity.leadId || '', type: activity.type as ActivityRecord['type'], description: activity.description, metadata: activity.metadata ? JSON.parse(activity.metadata) : undefined, createdAt: activity.createdAt.toISOString() }));
  } catch {
    // Memory fallback.
  }
  return leadId ? inMemoryActivities.filter((activity) => activity.leadId === leadId) : inMemoryActivities;
}

export async function getProjects(): Promise<ProjectRecord[]> {
  try {
    const dbProjects = await withDbTimeout(db.project.findMany({ orderBy: { createdAt: 'desc' } }), 800);
    if (dbProjects.length > 0) return dbProjects.map((project) => ({ id: project.id, leadId: project.leadId || undefined, name: project.name, status: project.status as ProjectRecord['status'], value: project.value || 0, startDate: project.startDate?.toISOString(), dueDate: project.dueDate?.toISOString(), milestones: parseJson(project.milestones, []), createdAt: project.createdAt.toISOString() }));
  } catch {
    // Memory fallback.
  }
  return inMemoryProjects;
}

export async function createProject(projectData: Omit<ProjectRecord, 'id' | 'createdAt'>): Promise<ProjectRecord> {
  const newProj: ProjectRecord = {
    id: `proj_${Date.now()}`,
    ...projectData,
    createdAt: new Date().toISOString(),
  };
  inMemoryProjects.unshift(newProj);
  try {
    const saved = await db.project.create({ data: { leadId: newProj.leadId, name: newProj.name, status: newProj.status, value: newProj.value, startDate: newProj.startDate ? new Date(newProj.startDate) : undefined, dueDate: newProj.dueDate ? new Date(newProj.dueDate) : undefined, milestones: JSON.stringify(newProj.milestones) } });
    newProj.id = saved.id;
  } catch {
    // Memory fallback.
  }
  return newProj;
}

export async function updateProject(id: string, updates: Partial<ProjectRecord>): Promise<ProjectRecord | null> {
  const idx = inMemoryProjects.findIndex((p) => p.id === id);
  if (idx !== -1) {
    inMemoryProjects[idx] = { ...inMemoryProjects[idx], ...updates } as ProjectRecord;
    try {
      await db.project.update({ where: { id }, data: { name: updates.name, status: updates.status, value: updates.value, startDate: updates.startDate ? new Date(updates.startDate) : undefined, dueDate: updates.dueDate ? new Date(updates.dueDate) : undefined, milestones: updates.milestones ? JSON.stringify(updates.milestones) : undefined } });
    } catch {
      // Memory fallback.
    }
    return inMemoryProjects[idx];
  }
  return null;
}

// -------------------------------------------------------------
// USER & AUTHENTICATION STORE OPERATIONS
// -------------------------------------------------------------

function mapPrismaUser(u: {
  id: string;
  email: string;
  password?: string | null;
  name?: string | null;
  company?: string | null;
  role?: string | null;
  plan?: string | null;
  lastLoginAt?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
}): UserRecord {
  return {
    id: u.id,
    email: u.email,
    passwordHash: u.password || '',
    name: u.name || '',
    company: u.company || undefined,
    role: (u.role === 'admin' ? 'admin' : 'user') as 'user' | 'admin',
    plan: u.plan || 'free',
    lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : undefined,
    createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: u.updatedAt ? new Date(u.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (isDbConfigured) {
    try {
      const dbUser = await withDbTimeout(
        db.user.findUnique({ where: { email: normalizedEmail } }),
        800
      );
      if (dbUser) return mapPrismaUser(dbUser);
    } catch {
      // Database fallback to memory store
    }
  }
  const memUser = inMemoryUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
  return memUser || null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  if (isDbConfigured) {
    try {
      const dbUser = await withDbTimeout(
        db.user.findUnique({ where: { id } }),
        800
      );
      if (dbUser) return mapPrismaUser(dbUser);
    } catch {
      // Database fallback to memory store
    }
  }
  const memUser = inMemoryUsers.find((u) => u.id === id);
  return memUser || null;
}

export async function createUser(data: {
  email: string;
  passwordHash: string;
  name: string;
  company?: string;
  role?: 'user' | 'admin';
  plan?: string;
}): Promise<UserRecord> {
  const normalizedEmail = data.email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('A user with this email address already exists.');
  }

  const newUser: UserRecord = {
    id: `usr_${Date.now()}_${Math.random().toString(36).substring(7)}`,
    email: normalizedEmail,
    passwordHash: data.passwordHash,
    name: data.name.trim(),
    company: data.company?.trim(),
    role: data.role || 'user',
    plan: data.plan || 'free',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  inMemoryUsers.unshift(newUser);

  if (isDbConfigured) {
    try {
      const dbCreated = await withDbTimeout(
        db.user.create({
          data: {
            id: newUser.id,
            email: newUser.email,
            password: newUser.passwordHash,
            name: newUser.name,
            company: newUser.company,
            role: newUser.role,
            plan: newUser.plan,
          },
        }),
        1000
      );
      return mapPrismaUser(dbCreated);
    } catch {
      // Memory store fallback
      return newUser;
    }
  }

  return newUser;
}

function toSafeUser(u: UserRecord): Omit<UserRecord, 'passwordHash'> {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    company: u.company,
    role: u.role,
    plan: u.plan,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export async function getAllUsers(): Promise<Omit<UserRecord, 'passwordHash'>[]> {
  if (isDbConfigured) {
    try {
      const dbUsers = await withDbTimeout(
        db.user.findMany({
          orderBy: { createdAt: 'desc' },
        }),
        1000
      );
      if (dbUsers && dbUsers.length > 0) {
        return dbUsers.map((u) => toSafeUser(mapPrismaUser(u)));
      }
    } catch {
      // Fallback to memory store
    }
  }

  return inMemoryUsers.map(toSafeUser);
}

export async function updateUserLastLogin(id: string): Promise<void> {
  const memUser = inMemoryUsers.find((u) => u.id === id);
  const nowIso = new Date().toISOString();
  if (memUser) {
    memUser.lastLoginAt = nowIso;
  }

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.user.updateMany({
          where: { id },
          data: { lastLoginAt: new Date() },
        }),
        8000
      );
    } catch {
      // Memory fallback updated
    }
  }
}

export async function getUsersCount(): Promise<number> {
  if (isDbConfigured) {
    try {
      const count = await withDbTimeout(db.user.count(), 800);
      return count;
    } catch {
      return inMemoryUsers.length;
    }
  }
  return inMemoryUsers.length;
}

// ─────────────────────────────────────────────────────────────
// Email Automation Engine: Lists, Campaigns, Logs, Gmail Store
// ─────────────────────────────────────────────────────────────

export async function getEmailLists(userId?: string): Promise<EmailListRecord[]> {
  if (isDbConfigured) {
    try {
      const dbLists = await withDbTimeout(
        db.emailList.findMany({
          where: userId ? { userId } : undefined,
          include: { leads: true },
          orderBy: { updatedAt: 'desc' },
        }),
        2500
      );
      if (dbLists && dbLists.length > 0) {
        return dbLists.map((item) => ({
          id: item.id,
          userId: item.userId || undefined,
          name: item.name,
          description: item.description || undefined,
          notes: item.notes || undefined,
          leadIds: item.leads.map((l) => l.leadId),
          leadCount: item.leads.length,
          createdAt: item.createdAt.toISOString(),
          updatedAt: item.updatedAt.toISOString(),
        }));
      }
    } catch {
      // Fallback to memory
    }
  }
  return inMemoryEmailLists;
}

export async function getEmailListById(id: string): Promise<EmailListRecord | null> {
  if (isDbConfigured) {
    try {
      const dbList = await withDbTimeout(
        db.emailList.findUnique({
          where: { id },
          include: { leads: true },
        }),
        2500
      );
      if (dbList) {
        return {
          id: dbList.id,
          userId: dbList.userId || undefined,
          name: dbList.name,
          description: dbList.description || undefined,
          notes: dbList.notes || undefined,
          leadIds: dbList.leads.map((l) => l.leadId),
          leadCount: dbList.leads.length,
          createdAt: dbList.createdAt.toISOString(),
          updatedAt: dbList.updatedAt.toISOString(),
        };
      }
    } catch {
      // Fallback to memory
    }
  }
  return inMemoryEmailLists.find((list) => list.id === id) || null;
}

export async function createEmailList(data: {
  name: string;
  description?: string;
  notes?: string;
  leadIds?: string[];
  userId?: string;
}): Promise<EmailListRecord> {
  const now = new Date().toISOString();
  const id = `list_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  const leads = data.leadIds || [];

  const newList: EmailListRecord = {
    id,
    userId: data.userId,
    name: data.name,
    description: data.description || '',
    notes: data.notes || '',
    leadIds: leads,
    leadCount: leads.length,
    createdAt: now,
    updatedAt: now,
  };

  inMemoryEmailLists.unshift(newList);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.emailList.create({
          data: {
            id,
            userId: data.userId,
            name: data.name,
            description: data.description,
            notes: data.notes,
            leads: {
              create: leads.map((leadId) => ({
                leadId,
              })),
            },
          },
        }),
        3000
      );
    } catch {
      // Memory store is authoritative
    }
  }

  return newList;
}

export async function updateEmailList(
  id: string,
  updates: Partial<EmailListRecord>
): Promise<EmailListRecord | null> {
  const index = inMemoryEmailLists.findIndex((l) => l.id === id);
  if (index !== -1) {
    inMemoryEmailLists[index] = {
      ...inMemoryEmailLists[index],
      ...updates,
      leadCount: updates.leadIds ? updates.leadIds.length : inMemoryEmailLists[index].leadCount,
      updatedAt: new Date().toISOString(),
    };
  }

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.emailList.update({
          where: { id },
          data: {
            name: updates.name,
            description: updates.description,
            notes: updates.notes,
          },
        }),
        3000
      );
    } catch {
      // Memory store updated
    }
  }

  return inMemoryEmailLists[index] || null;
}

export async function deleteEmailList(id: string): Promise<boolean> {
  const initialLength = inMemoryEmailLists.length;
  const filtered = inMemoryEmailLists.filter((l) => l.id !== id);
  inMemoryEmailLists.length = 0;
  inMemoryEmailLists.push(...filtered);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.emailList.delete({
          where: { id },
        }),
        2500
      );
    } catch {
      // Memory store deleted
    }
  }

  return inMemoryEmailLists.length < initialLength;
}

export async function addLeadsToEmailList(listId: string, leadIds: string[]): Promise<boolean> {
  const list = inMemoryEmailLists.find((l) => l.id === listId);
  if (list) {
    const existing = new Set(list.leadIds);
    leadIds.forEach((id) => existing.add(id));
    list.leadIds = Array.from(existing);
    list.leadCount = list.leadIds.length;
    list.updatedAt = new Date().toISOString();
  }

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.emailListLead.createMany({
          data: leadIds.map((leadId) => ({ listId, leadId })),
          skipDuplicates: true,
        }),
        3000
      );
    } catch {
      // Memory store updated
    }
  }

  return true;
}

export async function removeLeadsFromEmailList(listId: string, leadIds: string[]): Promise<boolean> {
  const list = inMemoryEmailLists.find((l) => l.id === listId);
  if (list) {
    const removeSet = new Set(leadIds);
    list.leadIds = list.leadIds.filter((id) => !removeSet.has(id));
    list.leadCount = list.leadIds.length;
    list.updatedAt = new Date().toISOString();
  }

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.emailListLead.deleteMany({
          where: {
            listId,
            leadId: { in: leadIds },
          },
        }),
        3000
      );
    } catch {
      // Memory store updated
    }
  }

  return true;
}

export async function getLeadsForEmailList(listId: string): Promise<LeadRecord[]> {
  const allLeads = await getLeads();
  const list = await getEmailListById(listId);
  if (!list) return [];
  const leadSet = new Set(list.leadIds);
  return allLeads.filter((lead) => leadSet.has(lead.id));
}

export async function getCampaigns(userId?: string): Promise<CampaignRecord[]> {
  if (isDbConfigured) {
    try {
      const dbCampaigns = await withDbTimeout(
        db.campaign.findMany({
          where: userId ? { userId } : undefined,
          orderBy: { createdAt: 'desc' },
        }),
        2500
      );
      if (dbCampaigns && dbCampaigns.length > 0) {
        return dbCampaigns.map((c) => ({
          id: c.id,
          userId: c.userId || undefined,
          listId: c.listId || undefined,
          name: c.name,
          subject: c.subject,
          bodyTemplate: c.bodyTemplate,
          status: c.status as CampaignRecord['status'],
          provider: c.provider as CampaignRecord['provider'],
          senderEmail: c.senderEmail || undefined,
          totalLeads: c.totalLeads,
          sentCount: c.sentCount,
          failedCount: c.failedCount,
          notes: c.notes || undefined,
          servicePitch: c.servicePitch || undefined,
          delaySeconds: c.delaySeconds,
          startedAt: c.startedAt?.toISOString(),
          completedAt: c.completedAt?.toISOString(),
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        }));
      }
    } catch {
      // Memory fallback
    }
  }

  const diskCampaigns = readCampaignsBackup();
  if (diskCampaigns.length > 0) {
    for (const dc of diskCampaigns) {
      if (!inMemoryCampaigns.some((c) => c.id === dc.id)) {
        inMemoryCampaigns.push(dc);
      }
    }
  }
  return inMemoryCampaigns.filter((c) => !userId || c.userId === userId || c.userId === 'default_user');
}

export async function getCampaignById(id: string): Promise<CampaignRecord | null> {
  if (isDbConfigured) {
    try {
      const c = await withDbTimeout(
        db.campaign.findUnique({
          where: { id },
        }),
        2500
      );
      if (c) {
        return {
          id: c.id,
          userId: c.userId || undefined,
          listId: c.listId || undefined,
          name: c.name,
          subject: c.subject,
          bodyTemplate: c.bodyTemplate,
          status: c.status as CampaignRecord['status'],
          provider: c.provider as CampaignRecord['provider'],
          senderEmail: c.senderEmail || undefined,
          totalLeads: c.totalLeads,
          sentCount: c.sentCount,
          failedCount: c.failedCount,
          notes: c.notes || undefined,
          servicePitch: c.servicePitch || undefined,
          delaySeconds: c.delaySeconds,
          startedAt: c.startedAt?.toISOString(),
          completedAt: c.completedAt?.toISOString(),
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        };
      }
    } catch {
      // Fallback
    }
  }
  return inMemoryCampaigns.find((c) => c.id === id) || null;
}

export async function createCampaign(data: Partial<CampaignRecord>): Promise<CampaignRecord> {
  const now = new Date().toISOString();
  const id = data.id || `camp_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  const newCampaign: CampaignRecord = {
    id,
    userId: data.userId,
    listId: data.listId,
    name: data.name || 'Untitled Campaign',
    subject: data.subject || '',
    bodyTemplate: data.bodyTemplate || '',
    status: data.status || 'draft',
    provider: data.provider || 'gmail',
    senderEmail: data.senderEmail,
    totalLeads: data.totalLeads || 0,
    sentCount: data.sentCount || 0,
    failedCount: data.failedCount || 0,
    notes: data.notes,
    servicePitch: data.servicePitch,
    delaySeconds: data.delaySeconds ?? 5,
    startedAt: data.startedAt,
    completedAt: data.completedAt,
    createdAt: now,
    updatedAt: now,
  };

  inMemoryCampaigns.unshift(newCampaign);
  writeCampaignsBackup(inMemoryCampaigns);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.campaign.create({
          data: {
            id,
            userId: data.userId,
            listId: data.listId,
            name: newCampaign.name,
            subject: newCampaign.subject,
            bodyTemplate: newCampaign.bodyTemplate,
            status: newCampaign.status,
            provider: newCampaign.provider,
            senderEmail: newCampaign.senderEmail,
            totalLeads: newCampaign.totalLeads,
            sentCount: newCampaign.sentCount,
            failedCount: newCampaign.failedCount,
            notes: newCampaign.notes,
            servicePitch: newCampaign.servicePitch,
            delaySeconds: newCampaign.delaySeconds,
            startedAt: data.startedAt ? new Date(data.startedAt) : undefined,
            completedAt: data.completedAt ? new Date(data.completedAt) : undefined,
          },
        }),
        3000
      );
    } catch {
      // Memory store updated
    }
  }

  return newCampaign;
}

export async function updateCampaign(
  id: string,
  updates: Partial<CampaignRecord>
): Promise<CampaignRecord | null> {
  const index = inMemoryCampaigns.findIndex((c) => c.id === id);
  if (index !== -1) {
    inMemoryCampaigns[index] = {
      ...inMemoryCampaigns[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    writeCampaignsBackup(inMemoryCampaigns);
  }

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.campaign.update({
          where: { id },
          data: {
            status: updates.status,
            sentCount: updates.sentCount,
            failedCount: updates.failedCount,
            completedAt: updates.completedAt ? new Date(updates.completedAt) : undefined,
            notes: updates.notes,
          },
        }),
        3000
      );
    } catch {
      // Memory store updated
    }
  }

  return inMemoryCampaigns[index] || null;
}

export async function addCampaignLog(
  log: Omit<CampaignLogRecord, 'id' | 'sentAt'>
): Promise<CampaignLogRecord> {
  const id = `log_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  const now = new Date().toISOString();
  const newLog: CampaignLogRecord = {
    id,
    ...log,
    sentAt: now,
  };

  inMemoryCampaignLogs.unshift(newLog);
  writeCampaignLogsBackup(inMemoryCampaignLogs);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.campaignLog.create({
          data: {
            id,
            campaignId: log.campaignId,
            leadId: log.leadId,
            recipient: log.recipient,
            subject: log.subject,
            status: log.status,
            error: log.error,
            messageId: log.messageId,
          },
        }),
        3000
      );
    } catch {
      // Memory store updated
    }
  }

  return newLog;
}

export async function getCampaignLogs(campaignId: string): Promise<CampaignLogRecord[]> {
  if (isDbConfigured) {
    try {
      const dbLogs = await withDbTimeout(
        db.campaignLog.findMany({
          where: { campaignId },
          orderBy: { sentAt: 'desc' },
        }),
        2500
      );
      if (dbLogs && dbLogs.length > 0) {
        return dbLogs.map((l) => ({
          id: l.id,
          campaignId: l.campaignId,
          leadId: l.leadId || undefined,
          recipient: l.recipient,
          subject: l.subject,
          status: l.status as 'sent' | 'failed',
          error: l.error || undefined,
          messageId: l.messageId || undefined,
          sentAt: l.sentAt.toISOString(),
        }));
      }
    } catch {
      // Fallback
    }
  }

  const diskLogs = readCampaignLogsBackup();
  if (diskLogs.length > 0) {
    for (const dl of diskLogs) {
      if (!inMemoryCampaignLogs.some((l) => l.id === dl.id)) {
        inMemoryCampaignLogs.push(dl);
      }
    }
  }

  return inMemoryCampaignLogs.filter((l) => l.campaignId === campaignId);
}

export async function getGmailConnection(userId?: string): Promise<GmailAccountRecord | null> {
  if (isDbConfigured) {
    try {
      const account = await withDbTimeout(
        db.gmailAccount.findFirst({
          where: userId ? { OR: [{ userId }, { userId: 'default_user' }] } : undefined,
        }),
        2000
      );
      if (account) {
        return {
          id: account.id,
          userId: account.userId || undefined,
          email: account.email,
          appPassword: decryptSecret(account.appPassword),
          status: account.status as GmailAccountRecord['status'],
          lastError: account.lastError || undefined,
          connectedAt: account.connectedAt.toISOString(),
          updatedAt: account.updatedAt.toISOString(),
        };
      }
    } catch {
      // Fallback to disk or memory
    }
  }

  const fallback = inMemoryGmailAccount || readGmailBackup();
  if (!fallback) return null;
  return {
    ...fallback,
    appPassword: decryptSecret(fallback.appPassword),
  };
}

export async function saveGmailConnection(data: {
  email: string;
  appPassword: string;
  userId?: string;
}): Promise<GmailAccountRecord> {
  const now = new Date().toISOString();
  const id = `gmail_${Date.now()}`;
  const cleanEmail = data.email.trim();
  const encryptedPassword = encryptSecret(data.appPassword.trim());

  const account: GmailAccountRecord = {
    id,
    userId: data.userId,
    email: cleanEmail,
    appPassword: encryptedPassword,
    status: 'connected',
    connectedAt: now,
    updatedAt: now,
  };

  inMemoryGmailAccount = account;
  writeGmailBackup(account);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.gmailAccount.upsert({
          where: { userId: data.userId || 'default_user' },
          update: {
            email: cleanEmail,
            appPassword: encryptedPassword,
            status: 'connected',
            lastError: null,
          },
          create: {
            id,
            userId: data.userId,
            email: cleanEmail,
            appPassword: encryptedPassword,
            status: 'connected',
          },
        }),
        3000
      );
    } catch {
      // Memory & disk backup updated
    }
  }

  return {
    ...account,
    appPassword: data.appPassword.trim(),
  };
}

export async function disconnectGmail(userId?: string): Promise<boolean> {
  inMemoryGmailAccount = null;
  writeGmailBackup(null);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.gmailAccount.deleteMany({
          where: userId ? { userId } : undefined,
        }),
        2500
      );
    } catch {
      // Memory & disk backup cleared
    }
  }

  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. MULTI-INBOX ACCOUNT POOLING
// ─────────────────────────────────────────────────────────────────────────────

export interface InboxAccountRecord {
  id: string;
  userId?: string;
  email: string;
  provider: string;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean;
  appPassword?: string;
  displayName?: string | null;
  dailyQuota: number;
  sentToday: number;
  warmupEnabled?: boolean;
  warmupStartQuota?: number;
  warmupStepPerDay?: number;
  warmupTargetQuota?: number;
  status: 'connected' | 'error' | 'paused';
  lastError?: string | null;
  lastSentAt?: string | null;
  connectedAt: string;
  updatedAt: string;
}

const inMemoryInboxAccounts: InboxAccountRecord[] = [];

interface PrismaInboxRow {
  id: string;
  userId: string;
  email: string;
  provider: string;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean;
  appPassword: string;
  displayName: string | null;
  dailyQuota: number;
  sentToday: number;
  warmupEnabled?: boolean | null;
  warmupStartQuota?: number | null;
  warmupStepPerDay?: number | null;
  warmupTargetQuota?: number | null;
  status: string;
  lastError: string | null;
  lastSentAt: Date | null;
  connectedAt: Date;
  updatedAt: Date;
}

function mapInboxRecord(acc: PrismaInboxRow): InboxAccountRecord {
  return {
    id: acc.id,
    userId: acc.userId,
    email: acc.email,
    provider: acc.provider,
    smtpHost: acc.smtpHost,
    smtpPort: acc.smtpPort,
    smtpSecure: acc.smtpSecure,
    appPassword: acc.appPassword,
    displayName: acc.displayName,
    dailyQuota: acc.dailyQuota,
    sentToday: acc.sentToday,
    warmupEnabled: acc.warmupEnabled ?? false,
    warmupStartQuota: acc.warmupStartQuota ?? 5,
    warmupStepPerDay: acc.warmupStepPerDay ?? 3,
    warmupTargetQuota: acc.warmupTargetQuota ?? 40,
    status: acc.status as 'connected' | 'error' | 'paused',
    lastError: acc.lastError,
    lastSentAt: acc.lastSentAt ? acc.lastSentAt.toISOString() : null,
    connectedAt: acc.connectedAt.toISOString(),
    updatedAt: acc.updatedAt.toISOString(),
  };
}

export async function getInboxAccounts(userId?: string): Promise<InboxAccountRecord[]> {
  if (isDbConfigured) {
    try {
      const records = await withDbTimeout(
        db.inboxAccount.findMany({
          where: userId ? { userId } : undefined,
          orderBy: { connectedAt: 'desc' },
        }),
        3000
      );

      return records.map(mapInboxRecord);
    } catch {
      // Fallback to disk / memory
    }
  }

  // Load from disk if in-memory is empty
  if (inMemoryInboxAccounts.length === 0) {
    const fromDisk = readInboxesBackup();
    if (fromDisk.length > 0) {
      inMemoryInboxAccounts.splice(0, inMemoryInboxAccounts.length, ...fromDisk);
    }
  }

  // If still empty and we have a connected Gmail account, seed it into the pool
  const legacyGmail = inMemoryGmailAccount || readGmailBackup();
  if (inMemoryInboxAccounts.length === 0 && legacyGmail) {
    inMemoryInboxAccounts.push({
      id: `inbox_${legacyGmail.id}`,
      userId: legacyGmail.userId,
      email: legacyGmail.email,
      provider: 'gmail',
      appPassword: legacyGmail.appPassword,
      displayName: legacyGmail.email.split('@')[0],
      dailyQuota: 30,
      sentToday: 0,
      status: 'connected',
      connectedAt: legacyGmail.connectedAt,
      updatedAt: legacyGmail.updatedAt,
    });
    writeInboxesBackup(inMemoryInboxAccounts);
  }

  return inMemoryInboxAccounts.filter((acc) => !userId || acc.userId === userId || acc.userId === 'default_user');
}

export async function createInboxAccount(data: {
  userId?: string;
  email: string;
  provider?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  appPassword: string;
  displayName?: string;
  dailyQuota?: number;
  warmupEnabled?: boolean;
  warmupStartQuota?: number;
  warmupStepPerDay?: number;
  warmupTargetQuota?: number;
}): Promise<InboxAccountRecord> {
  const now = new Date().toISOString();
  const id = `inbox_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const cleanEmail = data.email.trim().toLowerCase();

  const record: InboxAccountRecord = {
    id,
    userId: data.userId || 'default_user',
    email: cleanEmail,
    provider: data.provider || 'gmail',
    smtpHost: data.smtpHost || null,
    smtpPort: data.smtpPort || null,
    smtpSecure: data.smtpSecure ?? true,
    appPassword: data.appPassword.trim(),
    displayName: data.displayName?.trim() || cleanEmail.split('@')[0],
    dailyQuota: data.dailyQuota || 30,
    sentToday: 0,
    warmupEnabled: data.warmupEnabled ?? false,
    warmupStartQuota: data.warmupStartQuota ?? 5,
    warmupStepPerDay: data.warmupStepPerDay ?? 3,
    warmupTargetQuota: data.warmupTargetQuota ?? 40,
    status: 'connected',
    connectedAt: now,
    updatedAt: now,
  };

  // Upsert in memory and disk backup
  const existingIdx = inMemoryInboxAccounts.findIndex(
    (a) => a.email.toLowerCase() === cleanEmail && (!data.userId || a.userId === data.userId)
  );
  if (existingIdx >= 0) {
    inMemoryInboxAccounts[existingIdx] = record;
  } else {
    inMemoryInboxAccounts.unshift(record);
  }
  writeInboxesBackup(inMemoryInboxAccounts);

  // Also seed as legacy active Gmail connection if provider is gmail
  if (record.provider === 'gmail' && record.appPassword) {
    void saveGmailConnection({
      email: record.email,
      appPassword: record.appPassword,
      userId: record.userId,
    });
  }

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.inboxAccount.upsert({
          where: {
            userId_email: {
              userId: data.userId || 'default_user',
              email: cleanEmail,
            },
          },
          update: {
            provider: record.provider,
            smtpHost: record.smtpHost,
            smtpPort: record.smtpPort,
            smtpSecure: record.smtpSecure,
            appPassword: record.appPassword || '',
            displayName: record.displayName,
            dailyQuota: record.dailyQuota,
            warmupEnabled: record.warmupEnabled,
            warmupStartQuota: record.warmupStartQuota,
            warmupStepPerDay: record.warmupStepPerDay,
            warmupTargetQuota: record.warmupTargetQuota,
            status: 'connected',
            lastError: null,
          },
          create: {
            id,
            userId: data.userId || 'default_user',
            email: cleanEmail,
            provider: record.provider,
            smtpHost: record.smtpHost,
            smtpPort: record.smtpPort,
            smtpSecure: record.smtpSecure,
            appPassword: record.appPassword || '',
            displayName: record.displayName,
            dailyQuota: record.dailyQuota,
            sentToday: 0,
            warmupEnabled: record.warmupEnabled,
            warmupStartQuota: record.warmupStartQuota,
            warmupStepPerDay: record.warmupStepPerDay,
            warmupTargetQuota: record.warmupTargetQuota,
            status: 'connected',
          },
        }),
        3500
      );
    } catch {
      // Memory store updated
    }
  }

  return record;
}

export async function updateInboxAccount(
  id: string,
  userId: string,
  updates: Partial<InboxAccountRecord>
): Promise<InboxAccountRecord | null> {
  const idx = inMemoryInboxAccounts.findIndex((a) => a.id === id && a.userId === userId);
  if (idx >= 0) {
    inMemoryInboxAccounts[idx] = {
      ...inMemoryInboxAccounts[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
  }

  if (isDbConfigured) {
    try {
      const res = await withDbTimeout(
        db.inboxAccount.updateMany({
          where: { id, userId },
          data: {
            displayName: updates.displayName,
            dailyQuota: updates.dailyQuota,
            sentToday: updates.sentToday,
            warmupEnabled: updates.warmupEnabled,
            warmupStartQuota: updates.warmupStartQuota,
            warmupStepPerDay: updates.warmupStepPerDay,
            warmupTargetQuota: updates.warmupTargetQuota,
            status: updates.status,
            lastError: updates.lastError,
            lastSentAt: updates.lastSentAt ? new Date(updates.lastSentAt) : undefined,
          },
        }),
        3000
      );
      if (res.count === 0) {
        return idx >= 0 ? inMemoryInboxAccounts[idx] : null;
      }
      const updated = await withDbTimeout(
        db.inboxAccount.findFirst({ where: { id, userId } }),
        2500
      );
      if (updated) {
        return mapInboxRecord(updated);
      }
    } catch {
      // Return memory updated if owned
    }
  }

  return idx >= 0 ? inMemoryInboxAccounts[idx] : null;
}

export async function deleteInboxAccount(id: string, userId: string): Promise<boolean> {
  const idx = inMemoryInboxAccounts.findIndex((a) => a.id === id && a.userId === userId);
  let deletedFromMemory = false;
  if (idx >= 0) {
    inMemoryInboxAccounts.splice(idx, 1);
    deletedFromMemory = true;
  }

  if (isDbConfigured) {
    try {
      const res = await withDbTimeout(
        db.inboxAccount.deleteMany({
          where: { id, userId },
        }),
        2500
      );
      return res.count > 0 || deletedFromMemory;
    } catch {
      // Fallback to memory result
    }
  }

  return deletedFromMemory;
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. PERSISTENT AI SECOND BRAIN STORE
// ─────────────────────────────────────────────────────────────────────────────

type StoredSecondBrain = Partial<SecondBrainProfile> & { customKnowledge?: unknown };

const inMemorySecondBrains = new Map<string, StoredSecondBrain>();

export async function getSecondBrainDb(userId?: string): Promise<StoredSecondBrain | null> {
  const targetId = userId || 'default_user';

  if (isDbConfigured) {
    try {
      const record = await withDbTimeout(
        db.secondBrain.findUnique({
          where: { userId: targetId },
        }),
        3000
      );

      if (record) {
        return {
          personal: JSON.parse(record.personalInfo) as SecondBrainProfile['personal'],
          socials: JSON.parse(record.socials) as SecondBrainProfile['socials'],
          services: JSON.parse(record.services) as SecondBrainProfile['services'],
          resume: JSON.parse(record.resume) as SecondBrainProfile['resume'],
          customKnowledge: record.customKnowledge ? (JSON.parse(record.customKnowledge) as unknown) : undefined,
          updatedAt: record.updatedAt.toISOString(),
        };
      }
    } catch {
      // Fall back to memory
    }
  }

  return inMemorySecondBrains.get(targetId) || null;
}

export async function saveSecondBrainDb(
  userId: string,
  profile: StoredSecondBrain
): Promise<StoredSecondBrain> {
  const targetId = userId || 'default_user';
  const now = new Date().toISOString();
  const serialized = {
    personal: profile.personal,
    socials: profile.socials,
    services: profile.services,
    resume: profile.resume,
    customKnowledge: profile.customKnowledge ?? undefined,
    updatedAt: now,
  };

  inMemorySecondBrains.set(targetId, serialized);

  if (isDbConfigured) {
    try {
      await withDbTimeout(
        db.secondBrain.upsert({
          where: { userId: targetId },
          update: {
            personalInfo: JSON.stringify(profile.personal || {}),
            socials: JSON.stringify(profile.socials || {}),
            services: JSON.stringify(profile.services || []),
            resume: JSON.stringify(profile.resume || {}),
            customKnowledge: profile.customKnowledge ? JSON.stringify(profile.customKnowledge) : null,
          },
          create: {
            userId: targetId,
            personalInfo: JSON.stringify(profile.personal || {}),
            socials: JSON.stringify(profile.socials || {}),
            services: JSON.stringify(profile.services || []),
            resume: JSON.stringify(profile.resume || {}),
            customKnowledge: profile.customKnowledge ? JSON.stringify(profile.customKnowledge) : null,
          },
        }),
        3500
      );
    } catch {
      // In-memory saved
    }
  }

  return serialized;
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. PERSISTENT FLOWCHART SEQUENCES STORE
// ─────────────────────────────────────────────────────────────────────────────

export interface SequenceRecord {
  id: string;
  userId?: string;
  name: string;
  steps: SequenceNode[];
  status: 'active' | 'paused' | 'archived' | 'draft';
  createdAt: string;
}

let inMemorySequences: SequenceRecord[] = [];

export async function getSequences(userId?: string): Promise<SequenceRecord[]> {
  if (isDbConfigured) {
    try {
      const rows = await withDbTimeout(
        db.sequence.findMany({
          where: userId ? { userId } : undefined,
          orderBy: { createdAt: 'desc' },
        }),
        3000
      );
      return rows.map((row) => ({
        id: row.id,
        userId: row.userId || undefined,
        name: row.name,
        steps: parseSequenceSteps(row.steps),
        status: (row.status as SequenceRecord['status']) || 'active',
        createdAt: row.createdAt.toISOString(),
      }));
    } catch {
      // Fall back to in-memory sequences
    }
  }

  return inMemorySequences.filter((seq) => !userId || seq.userId === userId);
}

export async function getSequenceById(id: string, userId?: string): Promise<SequenceRecord | null> {
  if (isDbConfigured) {
    try {
      const row = await withDbTimeout(
        db.sequence.findUnique({ where: { id } }),
        2500
      );
      if (row) {
        if (userId && row.userId !== userId) {
          return null;
        }
        return {
          id: row.id,
          userId: row.userId || undefined,
          name: row.name,
          steps: parseSequenceSteps(row.steps),
          status: (row.status as SequenceRecord['status']) || 'active',
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch {
      // Fall back to in-memory sequences
    }
  }

  const found = inMemorySequences.find((s) => s.id === id);
  if (!found) return null;
  if (userId && found.userId !== userId) return null;
  return found;
}

export async function upsertSequence(input: {
  id?: string;
  userId?: string;
  name: string;
  steps: SequenceNode[];
  status?: SequenceRecord['status'];
}): Promise<SequenceRecord> {
  const id = input.id?.trim() || `seq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const serializedSteps = serializeSequenceSteps(input.steps);
  const existingIdx = inMemorySequences.findIndex((s) => s.id === id);

  if (existingIdx >= 0 && input.userId && inMemorySequences[existingIdx].userId !== input.userId) {
    throw new Error('Sequence not found.');
  }

  const createdAt = existingIdx >= 0 ? inMemorySequences[existingIdx].createdAt : new Date().toISOString();

  const record: SequenceRecord = {
    id,
    userId: input.userId ?? (existingIdx >= 0 ? inMemorySequences[existingIdx].userId : undefined),
    name: input.name.trim(),
    steps: parseSequenceSteps(serializedSteps),
    status: input.status || (existingIdx >= 0 ? inMemorySequences[existingIdx].status : 'active'),
    createdAt,
  };

  if (isDbConfigured) {
    try {
      if (input.id && input.userId) {
        const existingRow = await withDbTimeout(
          db.sequence.findUnique({ where: { id }, select: { userId: true } }),
          2000
        );
        if (existingRow && existingRow.userId !== input.userId) {
          throw new Error('Sequence not found.');
        }
      }
      const saved = await withDbTimeout(
        db.sequence.upsert({
          where: { id },
          update: {
            name: record.name,
            steps: serializedSteps,
            status: record.status,
          },
          create: {
            id,
            userId: record.userId || null,
            name: record.name,
            steps: serializedSteps,
            status: record.status,
          },
        }),
        3000
      );
      const savedRecord: SequenceRecord = {
        id: saved.id,
        userId: saved.userId || undefined,
        name: saved.name,
        steps: parseSequenceSteps(saved.steps),
        status: (saved.status as SequenceRecord['status']) || 'active',
        createdAt: saved.createdAt.toISOString(),
      };
      if (existingIdx >= 0) {
        inMemorySequences[existingIdx] = savedRecord;
      } else {
        inMemorySequences.unshift(savedRecord);
      }
      return savedRecord;
    } catch (err) {
      if (err instanceof Error && err.message === 'Sequence not found.') {
        throw err;
      }
      // Memory store fallback
    }
  }

  if (existingIdx >= 0) {
    inMemorySequences[existingIdx] = record;
  } else {
    inMemorySequences.unshift(record);
  }

  return record;
}

export async function deleteSequence(id: string, userId?: string): Promise<boolean> {
  const existing = inMemorySequences.find((s) => s.id === id);
  let deletedFromMemory = false;

  if (existing) {
    if (userId && existing.userId !== userId) {
      return false;
    }
    inMemorySequences = inMemorySequences.filter((s) => s.id !== id);
    deletedFromMemory = true;
  }

  if (isDbConfigured) {
    try {
      const res = await withDbTimeout(
        db.sequence.deleteMany({
          where: userId ? { id, userId } : { id },
        }),
        2500
      );
      return res.count > 0 || deletedFromMemory;
    } catch {
      // Fall back to memory result
    }
  }

  return deletedFromMemory;
}
