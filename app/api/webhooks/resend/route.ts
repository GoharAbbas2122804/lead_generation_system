import { NextResponse } from 'next/server';
import { addActivity } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const payload = await req.json() as { type?: unknown; data?: { tags?: { leadId?: unknown }; to?: unknown[] } };
    const eventType = typeof payload.type === 'string' ? payload.type : '';
    const data = payload.data;
    const leadId = typeof data?.tags?.leadId === 'string' ? data.tags.leadId : '';
    const recipient = typeof data?.to?.[0] === 'string' ? data.to[0] : 'lead';

    if (eventType === 'email.opened' || eventType === 'email.clicked' || eventType === 'email.replied') {
      const type = eventType === 'email.opened' ? 'email_opened' : eventType === 'email.clicked' ? 'email_clicked' : 'email_replied';
      await addActivity({ leadId, type, description: `${eventType.replace('email.', '')} event received for ${recipient}.`, metadata: data as Record<string, unknown> | undefined });
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Webhook processing error.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
