// app/api/emails/track/click/[id]/route.ts — Click Tracking & Safe Redirect Handler
import { NextResponse } from 'next/server';
import { processEmailClick } from '@/lib/email/tracking';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const url = new URL(req.url);
  const targetUrl = url.searchParams.get('url');

  if (!targetUrl) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  try {
    const userAgent = req.headers.get('user-agent') || undefined;

    // Asynchronously update lead score and CRM activity
    if (id) {
      processEmailClick(id, targetUrl, userAgent).catch((err) =>
        console.error('[Click Tracking Worker] Async click error:', err)
      );
    }
  } catch (err) {
    console.error('[Click Tracking] Error:', err);
  }

  // Redirect prospect immediately to their intended destination
  return NextResponse.redirect(targetUrl);
}
