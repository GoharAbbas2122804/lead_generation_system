import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { getLeads, getAllUsers, getScrapeJobs } from '@/lib/store';
import { checkBackendHealth } from '@/lib/backend-client';

export async function GET(req: Request) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Elevated administrator role required.' },
        { status: 403 }
      );
    }

    const [leads, users, jobs, backendHealth] = await Promise.all([
      getLeads(),
      getAllUsers(),
      getScrapeJobs(),
      checkBackendHealth(),
    ]);

    // Platform breakdown across all 10 sources
    const platformBreakdown: Record<string, number> = {
      google_maps: 0,
      yelp: 0,
      yellowpages: 0,
      clutch: 0,
      g2: 0,
      crunchbase: 0,
      linkedin: 0,
      apollo: 0,
      indeed: 0,
      zillow: 0,
      other: 0,
    };
    leads.forEach((l) => {
      const src = (l.source || '').toLowerCase();
      if (src.includes('google')) platformBreakdown.google_maps++;
      else if (src.includes('yelp')) platformBreakdown.yelp++;
      else if (src.includes('yellow')) platformBreakdown.yellowpages++;
      else if (src.includes('clutch')) platformBreakdown.clutch++;
      else if (src.includes('g2')) platformBreakdown.g2++;
      else if (src.includes('crunchbase')) platformBreakdown.crunchbase++;
      else if (src.includes('linkedin')) platformBreakdown.linkedin++;
      else if (src.includes('apollo')) platformBreakdown.apollo++;
      else if (src.includes('indeed')) platformBreakdown.indeed++;
      else if (src.includes('zillow')) platformBreakdown.zillow++;
      else platformBreakdown.other++;
    });

    // Stage breakdown
    const stageBreakdown: Record<string, number> = {};
    leads.forEach((l) => {
      stageBreakdown[l.stage] = (stageBreakdown[l.stage] || 0) + 1;
    });

    // Top categories
    const categoryMap: Record<string, number> = {};
    leads.forEach((l) => {
      const cat = l.category || 'General';
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    });
    const topCategories = Object.entries(categoryMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Score breakdown
    const scoreRanges = {
      '90-100 (Tier A)': 0,
      '75-89 (Tier B)': 0,
      '50-74 (Tier C)': 0,
      '<50 (Unscored)': 0,
    };
    leads.forEach((l) => {
      const s = l.leadScore || 0;
      if (s >= 90) scoreRanges['90-100 (Tier A)']++;
      else if (s >= 75) scoreRanges['75-89 (Tier B)']++;
      else if (s >= 50) scoreRanges['50-74 (Tier C)']++;
      else scoreRanges['<50 (Unscored)']++;
    });

    // Simulated timeline for visual chart rendering
    const timelineData = [
      { name: 'Mon', leads: Math.max(12, Math.floor(leads.length * 0.1)), scraped: 45 },
      { name: 'Tue', leads: Math.max(19, Math.floor(leads.length * 0.15)), scraped: 72 },
      { name: 'Wed', leads: Math.max(28, Math.floor(leads.length * 0.22)), scraped: 98 },
      { name: 'Thu', leads: Math.max(34, Math.floor(leads.length * 0.28)), scraped: 120 },
      { name: 'Fri', leads: Math.max(42, Math.floor(leads.length * 0.35)), scraped: 165 },
      { name: 'Sat', leads: Math.max(22, Math.floor(leads.length * 0.18)), scraped: 80 },
      { name: 'Sun', leads: Math.max(15, Math.floor(leads.length * 0.12)), scraped: 60 },
    ];

    const avgScore = leads.length > 0
      ? Math.round(leads.reduce((sum, l) => sum + (l.leadScore || 0), 0) / leads.length)
      : 0;

    return NextResponse.json({
      success: true,
      stats: {
        totalLeads: leads.length,
        totalUsers: users.length,
        activeJobs: jobs.filter((j) => j.status === 'running' || j.status === 'pending').length,
        completedJobs: jobs.filter((j) => j.status === 'completed').length,
        totalJobs: jobs.length,
        averageLeadScore: avgScore,
        verifiedEmailsCount: leads.filter((l) => l.isEmailVerified || (l.emails && l.emails.length > 0)).length,
        platformBreakdown,
        stageBreakdown,
        topCategories,
        scoreRanges,
        timelineData,
        backendHealth,
        recentJobs: jobs.slice(0, 8),
      },
    });
  } catch (error: any) {
    console.error('[API Admin Stats Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to retrieve admin analytics' },
      { status: 500 }
    );
  }
}
