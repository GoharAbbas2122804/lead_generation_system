import { NextResponse } from 'next/server';
import { addActivity } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    const eventType = payload.type;
    const data = payload.data;

    console.log('[Resend Webhook Event Received]', eventType, data);

    if (eventType === 'email.opened') {
      await addActivity({
        leadId: data?.tags?.leadId || 'general',
        type: 'email_opened',
        description: `Email opened by recipient (${data?.to?.[0] || 'lead'}).`,
        metadata: data,
      });
    } else if (eventType === 'email.clicked') {
      await addActivity({
        leadId: data?.tags?.leadId || 'general',
        type: 'email_opened',
        description: `Link clicked by recipient (${data?.to?.[0] || 'lead'}).`,
        metadata: data,
      });
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Webhook processing error.' }, { status: 400 });
  }
}
