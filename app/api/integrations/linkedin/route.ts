// app/api/integrations/linkedin/route.ts — Next.js Proxy Route for In-App LinkedIn Integration
import { NextRequest, NextResponse } from 'next/server';
import {
  getLinkedInStatus,
  loginLinkedIn,
  launchInteractiveLinkedIn,
  verifyLinkedIn2FA,
  saveLinkedInCookie,
  testLinkedInConnection,
  disconnectLinkedIn,
} from '@/lib/backend-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const status = await getLinkedInStatus();
    return NextResponse.json(status);
  } catch (err: any) {
    return NextResponse.json(
      { connected: false, status: 'disconnected', error: err.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    switch (action) {
      case 'login': {
        const { email, password } = body;
        if (!email || !password) {
          return NextResponse.json(
            { success: false, error: 'Email and password are required.' },
            { status: 400 }
          );
        }
        const result = await loginLinkedIn({ email, password });
        return NextResponse.json(result);
      }

      case 'interactive': {
        const result = await launchInteractiveLinkedIn();
        return NextResponse.json(result);
      }

      case 'verify-2fa': {
        const { challengeId, pin } = body;
        if (!challengeId || !pin) {
          return NextResponse.json(
            { success: false, error: 'Challenge ID and 6-digit PIN are required.' },
            { status: 400 }
          );
        }
        const result = await verifyLinkedIn2FA({ challengeId, pin });
        return NextResponse.json(result);
      }

      case 'cookie': {
        const { cookie, email } = body;
        if (!cookie) {
          return NextResponse.json(
            { success: false, error: 'Valid li_at session cookie is required.' },
            { status: 400 }
          );
        }
        const result = await saveLinkedInCookie({ cookie, email });
        return NextResponse.json(result);
      }

      case 'test': {
        const { cookie } = body;
        const result = await testLinkedInConnection(cookie);
        return NextResponse.json(result);
      }

      case 'disconnect': {
        const result = await disconnectLinkedIn();
        return NextResponse.json(result);
      }

      default:
        return NextResponse.json(
          { success: false, error: `Invalid action "${action}". Supported: login, verify-2fa, cookie, disconnect.` },
          { status: 400 }
        );
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Internal proxy error' },
      { status: 500 }
    );
  }
}
