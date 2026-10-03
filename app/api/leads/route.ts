import { NextResponse } from 'next/server';
import { addActivity, getLeads, updateLead } from '@/lib/store';

const VALID_STAGES = new Set(['new', 'contacted', 'engaged', 'qualified', 'meeting', 'proposal', 'negotiation', 'won', 'lost']);
const csv = (value: unknown) => `"${String(value ?? '').replace(/[=+\-@]/g, (match, offset) => offset === 0 ? `'${match}` : match).replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const stage = params.get('stage');
    const category = params.get('category');
    const source = params.get('source');
    const search = params.get('search')?.trim().toLowerCase();
    let leads = await getLeads();

    if (stage && stage !== 'all' && VALID_STAGES.has(stage)) leads = leads.filter((lead) => lead.stage === stage);
    if (category && category !== 'all') leads = leads.filter((lead) => lead.category.toLowerCase() === category.toLowerCase());
    if (source && source !== 'all') leads = leads.filter((lead) => (lead.source || 'google_maps').toLowerCase() === source.toLowerCase());
    if (search) leads = leads.filter((lead) => [lead.businessName, lead.summary || '', lead.category, lead.city, lead.state, lead.email, lead.phone, lead.address, lead.source].some((value) => value?.toLowerCase().includes(search)));

    if (params.get('export') === 'true') {
      const headers = ['Business Name', 'Source', 'Category', 'Address', 'City', 'State', 'Phone', 'Website', 'Email', 'Rating', 'Reviews', 'Stage', 'Score', 'Profile / Maps URL'];
      const rows = leads.map((lead) => [lead.businessName, lead.source, lead.category, lead.address, lead.city, lead.state, lead.phone, lead.website, lead.email, lead.rating, lead.reviewCount, lead.stage, lead.leadScore, lead.mapsUrl]);
      const content = [headers, ...rows].map((row) => row.map(csv).join(',')).join('\r\n');
      return new NextResponse(`\ufeff${content}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ghost-export-${Date.now()}.csv"`, 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json({ leads });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch leads.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json() as { id?: unknown; stage?: unknown; notes?: unknown };
    const id = typeof body.id === 'string' ? body.id : '';
    const stage = typeof body.stage === 'string' ? body.stage : undefined;
    const notes = typeof body.notes === 'string' ? body.notes : undefined;
    if (!id) return NextResponse.json({ error: 'Lead ID is required.' }, { status: 400 });
    if (stage && !VALID_STAGES.has(stage)) return NextResponse.json({ error: 'Invalid pipeline stage.' }, { status: 400 });
    if (notes !== undefined && notes.length > 10_000) return NextResponse.json({ error: 'Notes must be 10,000 characters or fewer.' }, { status: 400 });

    const current = (await getLeads()).find((lead) => lead.id === id);
    if (!current) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
    const updated = await updateLead(id, { ...(stage ? { stage: stage as typeof current.stage } : {}), ...(notes !== undefined ? { notes } : {}) });
    if (!updated) return NextResponse.json({ error: 'Lead could not be updated.' }, { status: 404 });
    if (stage && stage !== current.stage) await addActivity({ leadId: id, type: 'stage_changed', description: `Lead stage updated to ${stage.toUpperCase()}` });
    if (notes !== undefined && notes !== current.notes) await addActivity({ leadId: id, type: 'note_added', description: 'Lead notes updated.' });
    return NextResponse.json({ success: true, lead: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update lead.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
