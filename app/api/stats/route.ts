import { NextResponse } from 'next/server';
import { getActivities, getLeads, getProjects } from '@/lib/store';

export async function GET() {
  try {
    const [leads, activities, projects] = await Promise.all([getLeads(), getActivities(), getProjects()]);
    const totalLeads = leads.length;
    const qualifiedLeads = leads.filter((lead) => ['qualified', 'meeting', 'proposal', 'negotiation', 'won'].includes(lead.stage)).length;
    const meetingsBooked = leads.filter((lead) => ['meeting', 'proposal', 'negotiation', 'won'].includes(lead.stage)).length;
    const dealsWon = leads.filter((lead) => lead.stage === 'won').length;
    const emailsSent = activities.filter((activity) => activity.type === 'email_sent').length;
    const emailsOpened = activities.filter((activity) => activity.type === 'email_opened').length;
    const emailsReplied = activities.filter((activity) => activity.type === 'email_replied').length;
    const activeProjects = projects.filter((project) => project.status === 'active');
    const wonProjects = projects.filter((project) => project.status === 'completed');
    const pipelineValue = activeProjects.reduce((sum, project) => sum + project.value, 0);
    const monthlyRevenue = wonProjects.reduce((sum, project) => sum + project.value, 0);

    const stageCounts = Object.fromEntries(['new', 'contacted', 'engaged', 'qualified', 'meeting', 'proposal', 'negotiation', 'won', 'lost'].map((stage) => [stage, leads.filter((lead) => lead.stage === stage).length]));

    return NextResponse.json({ metrics: { totalLeads, emailsSent, openRatePercent: emailsSent ? Math.round((emailsOpened / emailsSent) * 100) : 0, replyRatePercent: emailsSent ? Math.round((emailsReplied / emailsSent) * 100) : 0, meetingsBooked, qualifiedLeads, pipelineValue, monthlyRevenue, dealsWon }, stageCounts, recentActivities: activities.slice(0, 10) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to calculate stats.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
