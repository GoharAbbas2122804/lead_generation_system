// app/api/brain/route.ts — AI Second Brain API Handler
import { NextResponse } from 'next/server';
import { DEFAULT_SECOND_BRAIN } from '@/lib/brain-store';
import { getAuthUser } from '@/lib/auth/jwt';

// In-memory runtime cache for server-side persistence when database profile is optional
let serverCachedBrain = { ...DEFAULT_SECOND_BRAIN };

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    // If logged in, we can also customize name from auth token
    const profile = {
      ...serverCachedBrain,
      personal: {
        ...serverCachedBrain.personal,
        name: user?.name || serverCachedBrain.personal.name,
        company: user?.company || serverCachedBrain.personal.company,
      },
    };

    return NextResponse.json({ success: true, brain: profile });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch Second Brain profile' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid Second Brain payload' }, { status: 400 });
    }

    serverCachedBrain = {
      ...serverCachedBrain,
      ...body,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      brain: serverCachedBrain,
      message: 'AI Second Brain neural profile synced successfully.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update Second Brain profile' },
      { status: 500 }
    );
  }
}
