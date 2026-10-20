// lib/store.ts — Central Lead & Job Data Store (Prisma DB + In-Memory Fallback)

import { db, isDbConfigured } from './db';
import { BusinessListing, type ScrapeFilters } from './scraper';

async function withDbTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  if (!isDbConfigured) {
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
  customFields?: Record<string, string | number | boolean>;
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

export async function getLeads(): Promise<LeadRecord[]> {
  try {
    const dbLeads = await withDbTimeout(db.lead.findMany({ orderBy: { createdAt: 'desc' } }));
    if (dbLeads.length > 0) {
      return dbLeads.map((l) => {
        const mem = inMemoryLeads.find((item) => item.id === l.id);
        const tags = parseJson(l.tags, []);
        const summaryText = l.summary || '';

        // Extract key executive name & role from summary if present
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

        // Deal value: calculate realistic deal value based on lead funding/score or existing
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

        // Win probability aligned with pipeline stage
        const stageProbabilityMap: Record<string, number> = {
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
        const probability = mem?.probability ?? stageProbabilityMap[l.stage] ?? 20;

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
        };
      });
    }
  } catch {
    // Memory fallback
  }

  return inMemoryLeads;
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

function mapPrismaUser(u: any): UserRecord {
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
        return dbUsers.map((u) => {
          const mapped = mapPrismaUser(u);
          const { passwordHash, ...safeUser } = mapped;
          return safeUser;
        });
      }
    } catch {
      // Fallback to memory store
    }
  }

  return inMemoryUsers.map(({ passwordHash, ...safeUser }) => safeUser);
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
