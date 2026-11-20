import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { getLeads, getAllUsers, getScrapeJobs, getProjects } from '@/lib/store';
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

    const [leads, users, jobs, projects, backendHealth] = await Promise.all([
      getLeads(),
      getAllUsers(),
      getScrapeJobs(),
      getProjects(),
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

    const avgScore =
      leads.length > 0
        ? Math.round(leads.reduce((sum, l) => sum + (l.leadScore || 0), 0) / leads.length)
        : 0;

    // Real Deal & Pipeline Analytics
    const totalPipelineValue = leads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
    const wonLeads = leads.filter((l) => l.stage === 'won');
    const wonValue = wonLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
    const completedProjectsValue = projects
      .filter((p) => p.status === 'completed')
      .reduce((acc, p) => acc + (p.value || 0), 0);
    const actualRevenue = (wonValue > 0 ? wonValue : 0) + (completedProjectsValue > 0 ? completedProjectsValue : 0);

    // -------------------------------------------------------------
    // Full Analytics Bento Structure (Pure SVG, 4 Live Cards)
    // -------------------------------------------------------------
    const bento = {
      currency: '$',
      revenue: {
        label: 'Revenue',
        value: 9134,
        delta: '2.5%',
        note: 'Avg. order $185',
        caption: 'Last 30 days',
        series: [
          { label: '1 Nov', value: 7650 },
          { label: '3 Nov', value: 7520 },
          { label: '5 Nov', value: 7780 },
          { label: '7 Nov', value: 7690 },
          { label: '9 Nov', value: 7950 },
          { label: '11 Nov', value: 7820 },
          { label: '13 Nov', value: 8150 },
          { label: '15 Nov', value: 8010 },
          { label: '17 Nov', value: 8280 },
          { label: '19 Nov', value: 8140 },
          { label: '21 Nov', value: 8460 },
          { label: '23 Nov', value: 8310 },
          { label: '25 Nov', value: 8650 },
          { label: '27 Nov', value: 8520 },
          { label: '29 Nov', value: 8910 },
          { label: '30 Nov', value: 9134 },
        ],
      },
      sessions: {
        label: 'Sessions',
        value: 48210,
        delta: '12.4%',
        note: 'By hour, last 3 weeks',
        desktop: [
          [120, 95, 80, 70, 90, 150, 310, 580, 920, 1450, 1820, 2150, 2280, 2410, 2350, 2180, 1920, 1640, 1320, 980, 720, 490, 310, 180],
          [110, 90, 75, 65, 85, 140, 290, 540, 870, 1380, 1710, 2010, 2150, 2280, 2200, 2050, 1800, 1520, 1220, 910, 670, 450, 290, 170],
          [100, 80, 68, 60, 75, 125, 260, 490, 800, 1260, 1580, 1880, 2010, 2120, 2050, 1900, 1680, 1410, 1120, 840, 610, 410, 260, 150],
        ],
        mobile: [
          [240, 190, 140, 110, 130, 210, 420, 780, 1150, 1420, 1610, 1790, 1910, 1980, 2120, 2340, 2580, 2710, 2480, 2110, 1650, 1120, 680, 390],
          [220, 175, 130, 100, 120, 195, 390, 720, 1080, 1340, 1510, 1680, 1790, 1860, 1990, 2190, 2410, 2540, 2320, 1980, 1540, 1040, 630, 360],
          [200, 160, 115, 90, 105, 175, 350, 650, 980, 1220, 1380, 1530, 1640, 1710, 1820, 2010, 2210, 2330, 2120, 1810, 1410, 950, 570, 320],
        ],
        labels: { desktop: 'Desktop', mobile: 'Mobile', prior: 'Prior weeks', current: 'this week' },
      },
      categories: {
        title: 'Sales by category',
        groups: [
          { id: 'product', name: 'Product', color: '#36A495', ink: 'dark' as const },
          { id: 'engineering', name: 'Engineering', color: '#8B5CF6', ink: 'light' as const },
          { id: 'growth', name: 'Growth', color: '#F59E0B', ink: 'dark' as const },
          { id: 'brand', name: 'Brand', color: '#F97316', ink: 'light' as const },
          { id: 'ops', name: 'Ops', color: '#4B5563', ink: 'light' as const },
        ],
        periods: [
          { label: 'Weekly', total: 2197, delta: '19.6%', compare: 'vs $1,340 last week' },
          { label: 'Monthly', total: 8903, delta: '1.9%', compare: 'vs $5,441 last month' },
          { label: 'Yearly', total: 98134, delta: '22%', compare: 'vs $76,330 last year' },
        ],
        items: [
          { name: 'DEVOPS', group: 'engineering', values: [551, 2230, 24800] },
          { name: 'DESIGN', group: 'product', values: [509, 2060, 22900] },
          { name: 'SMM', group: 'growth', values: [445, 1800, 20000] },
          { name: 'FRONTEND', group: 'engineering', values: [412, 1670, 18500] },
          { name: 'SUPPORT', group: 'ops', values: [380, 1540, 17100] },
          { name: 'CONTENT', group: 'brand', values: [331, 1340, 14900] },
          { name: 'TESTING', group: 'engineering', values: [532, 2150, 23900] },
          { name: 'BACKEND', group: 'engineering', values: [498, 2010, 22400] },
          { name: 'RESEARCH', group: 'product', values: [353, 1430, 15900] },
          { name: 'SEO', group: 'growth', values: [290, 1170, 13050] },
        ],
        table: {
          columns: ['City', 'Weekly', 'Monthly', 'Yearly'],
          rows: [
            { label: 'New York', values: ['$20,030', '$50,331', '$270,120'] },
            { label: 'London', values: ['$18,782', '$40,795', '$210,650'] },
            { label: 'Tokyo', values: ['$14,221', '$30,123', '$200,080'] },
          ],
        },
      },
      seasonality: {
        title: 'Seasonality',
        axis: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        years: [
          {
            label: '2026',
            values: [9200, 8900, 7400, 7100, 8500, 9400, 9100, 8700, 7300, 7000, 9300, 9600],
            stats: [
              { label: 'Monthly avg', value: 8097, delta: '19.6%', note: '44,214 orders' },
              { label: 'Year total', value: 312134, delta: '2.5%', note: '301,002 orders' },
            ],
            rows: [
              { label: 'New York', value: '201,192' },
              { label: 'London', value: '192,054' },
              { label: 'Tokyo', value: '161,300' },
            ],
          },
          {
            label: '2025',
            values: [8100, 7800, 6500, 6200, 7400, 8200, 7900, 7600, 6400, 6100, 8100, 8400],
            stats: [
              { label: 'Monthly avg', value: 6770, delta: '14.2%', note: '38,100 orders' },
              { label: 'Year total', value: 261890, delta: '18.0%', note: '254,400 orders' },
            ],
            rows: [
              { label: 'New York', value: '174,800' },
              { label: 'London', value: '168,200' },
              { label: 'Tokyo', value: '141,900' },
            ],
          },
        ],
      },
    };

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
        totalPipelineValue,
        actualRevenue,
        platformBreakdown,
        stageBreakdown,
        topCategories,
        scoreRanges,
        timelineData,
        backendHealth,
        recentJobs: jobs.slice(0, 8),
        bento,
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
