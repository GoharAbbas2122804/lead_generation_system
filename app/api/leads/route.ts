import { NextResponse } from 'next/server';
import { addActivity, getLeadById, getLeadsFiltered, updateLead } from '@/lib/store';
import { cacheDel } from '@/lib/cache/redis';

const VALID_STAGES = new Set(['new', 'contacted', 'engaged', 'qualified', 'meeting', 'proposal', 'negotiation', 'won', 'lost']);
const csv = (value: unknown) => `"${String(value ?? '').replace(/[=+\-@]/g, (match, offset) => offset === 0 ? `'${match}` : match).replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const rawStage = params.get('stage');
    const stage = rawStage && rawStage !== 'all' && VALID_STAGES.has(rawStage) ? rawStage : undefined;
    const category = params.get('category') || undefined;
    const source = params.get('source') || undefined;
    const search = params.get('search')?.trim() || undefined;
    const cursor = params.get('cursor')?.trim() || undefined;
    const rawLimit = Number(params.get('limit'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.floor(rawLimit)) : 50;

    if (params.get('export') === 'true') {
      const { leads } = await getLeadsFiltered({ stage, category, source, search, limit: 500 });
      const headers = ['Business Name', 'Source', 'Category', 'Address', 'City', 'State', 'Phone', 'Website', 'Email', 'Rating', 'Reviews', 'Stage', 'Score', 'Profile / Maps URL'];
      const rows = leads.map((lead) => [lead.businessName, lead.source, lead.category, lead.address, lead.city, lead.state, lead.phone, lead.website, lead.email, lead.rating, lead.reviewCount, lead.stage, lead.leadScore, lead.mapsUrl]);
      const content = [headers, ...rows].map((row) => row.map(csv).join(',')).join('\r\n');
      return new NextResponse(`\ufeff${content}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ghost-export-${Date.now()}.csv"`, 'Cache-Control': 'no-store' } });
    }

    const { leads, nextCursor, total } = await getLeadsFiltered({ stage, category, source, search, cursor, limit });
    return NextResponse.json({ leads, nextCursor, total });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch leads.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { businessName } = body;
    if (!businessName || typeof businessName !== 'string' || !businessName.trim()) {
      return NextResponse.json({ error: 'Business / Deal name is required.' }, { status: 400 });
    }

    const { createLead } = await import('@/lib/store');
    const newLead = await createLead({
      businessName: businessName.trim(),
      category: body.category || 'General Business',
      stage: body.stage || 'new',
      dealValue: typeof body.dealValue === 'number' ? body.dealValue : Number(body.dealValue) || 15000,
      probability: typeof body.probability === 'number' ? body.probability : 50,
      assignedTo: body.assignedTo || 'Henry Wilson',
      meetingTime: body.meetingTime || undefined,
      followupDate: body.followupDate || undefined,
      pipelineType: body.pipelineType || 'sales',
      priority: body.priority || 'medium',
      email: body.email || '',
      phone: body.phone || '',
      website: body.website || '',
      notes: body.notes || '',
      aiNotes: body.aiNotes || '',
      tags: Array.isArray(body.tags) ? body.tags : ['Direct Pipeline Deal'],
      icp: typeof body.icp === 'boolean' ? body.icp : undefined,
      domain: body.domain || undefined,
      contactPerson: body.contactPerson || undefined,
      contactRole: body.contactRole || undefined,
      customFields: body.customFields || undefined,
    });

    await addActivity({
      leadId: newLead.id,
      type: 'stage_changed',
      description: `New deal created in stage ${(newLead.stage || 'new').toUpperCase()} with value $${(newLead.dealValue || 0).toLocaleString()}`,
    });

    await cacheDel('stats:global');
    return NextResponse.json({ success: true, lead: newLead });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create deal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json() as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Lead ID is required.' }, { status: 400 });

    const current = await getLeadById(id);
    if (!current) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });

    const updates: Record<string, unknown> = {};

    if (body.summary !== undefined && typeof body.summary === 'string') {
      updates.summary = body.summary;
    }
    if (body.offeredServices !== undefined && Array.isArray(body.offeredServices)) {
      updates.offeredServices = body.offeredServices;
    }

    if (body.stage && typeof body.stage === 'string') {
      if (!VALID_STAGES.has(body.stage)) return NextResponse.json({ error: 'Invalid pipeline stage.' }, { status: 400 });
      updates.stage = body.stage;
    }

    if (body.notes !== undefined && typeof body.notes === 'string') {
      if (body.notes.length > 10_000) return NextResponse.json({ error: 'Notes must be 10,000 characters or fewer.' }, { status: 400 });
      updates.notes = body.notes;
    }

    if (body.dealValue !== undefined) {
      updates.dealValue = typeof body.dealValue === 'number' ? body.dealValue : Number(body.dealValue) || 0;
    }

    if (body.probability !== undefined) {
      updates.probability = Math.min(100, Math.max(0, Number(body.probability) || 0));
    }

    if (body.assignedTo !== undefined) updates.assignedTo = String(body.assignedTo);
    if (body.meetingTime !== undefined) updates.meetingTime = body.meetingTime ? String(body.meetingTime) : undefined;
    if (body.followupDate !== undefined) updates.followupDate = body.followupDate ? String(body.followupDate) : undefined;
    if (body.pipelineType !== undefined) updates.pipelineType = String(body.pipelineType);
    if (body.priority !== undefined) updates.priority = String(body.priority);
    if (body.aiNotes !== undefined) updates.aiNotes = String(body.aiNotes);
    if (body.icp !== undefined) updates.icp = Boolean(body.icp);
    if (body.domain !== undefined) updates.domain = String(body.domain);
    if (body.contactPerson !== undefined) updates.contactPerson = String(body.contactPerson);
    if (body.contactRole !== undefined) updates.contactRole = String(body.contactRole);
    if (body.customFields !== undefined && typeof body.customFields === 'object') {
      updates.customFields = body.customFields;
    }
    if (Array.isArray(body.tags)) updates.tags = body.tags;

    const updated = await updateLead(id, updates);
    if (!updated) return NextResponse.json({ error: 'Lead could not be updated.' }, { status: 404 });

    // Activity logging
    if (updates.stage && updates.stage !== current.stage) {
      await addActivity({ leadId: id, type: 'stage_changed', description: `Lead stage updated to ${String(updates.stage).toUpperCase()}` });
    }
    if (updates.meetingTime && updates.meetingTime !== current.meetingTime) {
      await addActivity({ leadId: id, type: 'stage_changed', description: `Meeting scheduled for ${new Date(String(updates.meetingTime)).toLocaleString()}` });
    }
    if (updates.notes !== undefined && updates.notes !== current.notes) {
      await addActivity({ leadId: id, type: 'note_added', description: 'Lead notes updated.' });
    }

    await cacheDel('stats:global');
    return NextResponse.json({ success: true, lead: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update lead.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
