import { NextResponse } from 'next/server';
import { getLeads, updateLeadStage } from '@/lib/store';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const stage = searchParams.get('stage');
    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const exportCsv = searchParams.get('export') === 'true';

    let leads = await getLeads();

    if (stage && stage !== 'all') {
      leads = leads.filter((l) => l.stage === stage);
    }

    if (category && category !== 'all') {
      leads = leads.filter((l) => l.category?.toLowerCase() === category.toLowerCase());
    }

    if (search) {
      const q = search.toLowerCase();
      leads = leads.filter(
        (l) =>
          l.businessName.toLowerCase().includes(q) ||
          l.city.toLowerCase().includes(q) ||
          l.email.toLowerCase().includes(q) ||
          l.phone.includes(q)
      );
    }

    if (exportCsv) {
      const headers = ['Business Name', 'Category', 'Address', 'City', 'Phone', 'Website', 'Email', 'Rating', 'Reviews', 'Stage', 'Score'];
      const rows = leads.map((l) => [
        `"${l.businessName.replace(/"/g, '""')}"`,
        `"${l.category || ''}"`,
        `"${(l.address || '').replace(/"/g, '""')}"`,
        `"${l.city || ''}"`,
        `"${l.phone || ''}"`,
        `"${l.website || ''}"`,
        `"${l.email || ''}"`,
        l.rating,
        l.reviewCount,
        l.stage,
        l.leadScore,
      ]);

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

      return new NextResponse(csvContent, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="leads_export_${Date.now()}.csv"`,
        },
      });
    }

    return NextResponse.json({ leads });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch leads.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, stage, notes } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Lead ID is required.' }, { status: 400 });
    }

    if (stage) {
      await updateLeadStage(id, stage);
    }

    if (notes !== undefined) {
      try {
        const { db } = await import('@/lib/db');
        await db.lead.update({
          where: { id },
          data: { notes },
        });
      } catch {
        // Fallback for memory store if needed
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update lead.' }, { status: 500 });
  }
}
