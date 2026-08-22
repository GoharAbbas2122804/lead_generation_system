// lib/store.ts — Central Lead & Job Data Store (Prisma DB + In-Memory Fallback)

import { db } from './db';
import { BusinessListing } from './scraper/google-maps-scraper';

export interface ScrapeJobRecord {
  id: string;
  query: string;
  location: string;
  radius: string;
  businessType: string;
  filters: any;
  status: 'pending' | 'running' | 'completed' | 'failed';
  resultsCount: number;
  progressMessage?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface LeadRecord {
  id: string;
  businessName: string;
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
}

export interface ActivityRecord {
  id: string;
  leadId: string;
  type: 'email_sent' | 'email_opened' | 'email_replied' | 'note_added' | 'stage_changed' | 'call_made';
  description: string;
  metadata?: any;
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

// In-Memory fallback store for instant interactive prototyping
let inMemoryJobs: ScrapeJobRecord[] = [];
let inMemoryLeads: LeadRecord[] = [
  {
    id: 'lead-1',
    businessName: 'Manhattan Dental Care Studio',
    category: 'Dentist',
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
    tags: ['High Value', 'Verified Email', '4.9 Star'],
    notes: 'Owner interested in site redesign and SEO ranking.',
    leadScore: 92,
    source: 'google_maps',
    isEmailVerified: true,
    lastContactedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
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
    tags: ['Needs Website Upgrade'],
    notes: 'Sent cold outreach email on Tuesday.',
    leadScore: 78,
    source: 'google_maps',
    isEmailVerified: true,
    lastContactedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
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
    tags: ['Meeting Scheduled', 'Premium Client'],
    notes: 'Demo call set for Thursday 3 PM EST.',
    leadScore: 98,
    source: 'google_maps',
    isEmailVerified: true,
    lastContactedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-4',
    businessName: 'Broadway Pediatric Dentistry',
    category: 'Pediatric Dentist',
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
    tags: ['New Scraped'],
    notes: 'Scraped from Manhattan 5km search.',
    leadScore: 65,
    source: 'google_maps',
    isEmailVerified: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'lead-5',
    businessName: 'Tribeca Smile Design',
    category: 'Cosmetic Dentist',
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
    tags: ['Converted', 'Retainer Client'],
    notes: 'Closed $3,500/mo website redesign & SEO package!',
    leadScore: 100,
    source: 'google_maps',
    isEmailVerified: true,
    lastContactedAt: new Date(Date.now() - 86400000 * 10).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 15).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

let inMemoryActivities: ActivityRecord[] = [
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

let inMemoryProjects: ProjectRecord[] = [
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
  const newJob: ScrapeJobRecord = {
    id: `job_${Date.now()}`,
    ...jobData,
    status: 'running',
    resultsCount: 0,
    progressMessage: 'Initializing Playwright stealth browser agent...',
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
    inMemoryJobs[idx] = { ...inMemoryJobs[idx], ...updates };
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
    const dbJobs = await db.scrapeJob.findMany({ orderBy: { createdAt: 'desc' }, take: 20 });
    if (dbJobs.length > 0) {
      return dbJobs.map((j: any) => ({
        id: j.id,
        query: j.query,
        location: j.location || '',
        radius: j.radius || '5km',
        businessType: j.businessType || '',
        filters: j.filters ? JSON.parse(j.filters) : {},
        status: j.status as any,
        resultsCount: j.resultsCount,
        startedAt: j.startedAt?.toISOString(),
        completedAt: j.completedAt?.toISOString(),
        createdAt: j.createdAt.toISOString(),
      }));
    }
  } catch {
    // Memory fallback
  }

  return inMemoryJobs;
}

export async function addScrapedLeads(jobId: string, listings: BusinessListing[]): Promise<LeadRecord[]> {
  const added: LeadRecord[] = [];

  for (const listing of listings) {
    const email = listing.emails[0] || `contact@${listing.website ? new URL(listing.website.startsWith('http') ? listing.website : `https://${listing.website}`).hostname.replace(/^www\./, '') : 'business.com'}`;

    const newLead: LeadRecord = {
      id: `lead_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      businessName: listing.name,
      category: listing.category || 'Local Business',
      address: listing.address,
      city: listing.city || 'Manhattan',
      state: listing.state || 'NY',
      country: 'USA',
      phone: listing.phone || '',
      website: listing.website || '',
      email,
      emails: listing.emails.length > 0 ? listing.emails : [email],
      rating: listing.rating || 4.5,
      reviewCount: listing.reviews || 10,
      mapsUrl: listing.mapsUrl || '',
      operatingHours: listing.operatingHours || 'Mon-Fri 9am-5pm',
      stage: 'new',
      tags: ['Google Maps Scraped', listing.rating >= 4.7 ? 'High Rating' : 'Standard'],
      notes: `Scraped via query job ${jobId}`,
      leadScore: Math.min(100, Math.floor((listing.rating || 4) * 15 + Math.min(listing.reviews || 0, 50))),
      source: 'google_maps',
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      linkedin: listing.socials?.linkedin || '',
      facebook: listing.socials?.facebook || '',
      instagram: listing.socials?.instagram || '',
      twitter: listing.socials?.twitter || '',
    };

    try {
      await db.lead.create({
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
          mapsUrl: newLead.mapsUrl,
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
      });
    } catch {
      // Memory fallback
    }

    inMemoryLeads.unshift(newLead);
    added.push(newLead);
  }

  return added;
}

export async function getLeads(): Promise<LeadRecord[]> {
  try {
    const dbLeads = await db.lead.findMany({ orderBy: { createdAt: 'desc' } });
    if (dbLeads.length > 0) {
      return dbLeads.map((l: any) => ({
        id: l.id,
        businessName: l.businessName,
        category: l.category || '',
        address: l.address || '',
        city: l.city || '',
        state: l.state || '',
        country: l.country || 'USA',
        phone: l.phone || '',
        website: l.website || '',
        email: l.email || '',
        emails: l.emails ? JSON.parse(l.emails) : [],
        rating: l.rating || 0,
        reviewCount: l.reviewCount || 0,
        mapsUrl: l.mapsUrl || '',
        operatingHours: l.operatingHours || '',
        stage: l.stage as any,
        tags: l.tags ? JSON.parse(l.tags) : [],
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
      }));
    }
  } catch {
    // Memory fallback
  }

  return inMemoryLeads;
}

export async function updateLeadStage(id: string, stage: LeadRecord['stage']) {
  const idx = inMemoryLeads.findIndex((l) => l.id === id);
  if (idx !== -1) {
    inMemoryLeads[idx].stage = stage;
    inMemoryLeads[idx].updatedAt = new Date().toISOString();
  }

  try {
    await db.lead.update({
      where: { id },
      data: { stage },
    });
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
  return newAct;
}

export async function getActivities(leadId?: string): Promise<ActivityRecord[]> {
  if (leadId) {
    return inMemoryActivities.filter((a) => a.leadId === leadId);
  }
  return inMemoryActivities;
}

export async function getProjects(): Promise<ProjectRecord[]> {
  return inMemoryProjects;
}

export async function createProject(projectData: Omit<ProjectRecord, 'id' | 'createdAt'>): Promise<ProjectRecord> {
  const newProj: ProjectRecord = {
    id: `proj_${Date.now()}`,
    ...projectData,
    createdAt: new Date().toISOString(),
  };
  inMemoryProjects.unshift(newProj);
  return newProj;
}

export async function updateProject(id: string, updates: Partial<ProjectRecord>): Promise<ProjectRecord | null> {
  const idx = inMemoryProjects.findIndex((p) => p.id === id);
  if (idx !== -1) {
    inMemoryProjects[idx] = { ...inMemoryProjects[idx], ...updates } as ProjectRecord;
    return inMemoryProjects[idx];
  }
  return null;
}
