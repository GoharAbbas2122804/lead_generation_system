// app/api/email-engine/deliverability/route.ts — Email Deliverability & Placement Audit API
import { NextResponse } from 'next/server';
import { checkEmailDeliverability } from '@/lib/email/deliverability-checker';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { subject = '', bodyText = '' } = body;

    const audit = checkEmailDeliverability(subject, bodyText);

    return NextResponse.json({
      success: true,
      audit,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Deliverability audit failed.' },
      { status: 500 }
    );
  }
}
