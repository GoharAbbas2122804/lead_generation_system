// app/api/emails/track/open/[id]/route.ts — Invisible 1x1 GIF Open Tracking Pixel
import { NextResponse } from 'next/server';
import { processEmailOpen } from '@/lib/email/tracking';

// Transparent 1x1 GIF bytes (43 bytes)
const TRANSPARENT_GIF_BUFFER = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userAgent = req.headers.get('user-agent') || undefined;

    // Asynchronously log the open event without delaying the image delivery
    if (id) {
      processEmailOpen(id, userAgent).catch((err) =>
        console.error('[Open Tracking Worker] Async open error:', err)
      );
    }
  } catch (err) {
    console.error('[Open Tracking] Error:', err);
  }

  // Return non-cacheable 1x1 transparent image
  return new NextResponse(TRANSPARENT_GIF_BUFFER, {
    status: 200,
    headers: {
      'Content-Type': 'image/gif',
      'Content-Length': TRANSPARENT_GIF_BUFFER.length.toString(),
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}
