import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { findUserById } from '@/lib/store';

export async function GET(req: Request) {
  try {
    const authPayload = await getAuthUser(req);
    if (!authPayload) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 401 }
      );
    }

    // Attempt to pull latest user record
    const userRecord = await findUserById(authPayload.sub);

    return NextResponse.json({
      authenticated: true,
      user: {
        id: authPayload.sub,
        email: userRecord?.email || authPayload.email,
        name: userRecord?.name || authPayload.name,
        role: userRecord?.role || authPayload.role,
        company: userRecord?.company || authPayload.company,
        plan: userRecord?.plan || authPayload.plan,
        lastLoginAt: userRecord?.lastLoginAt,
        createdAt: userRecord?.createdAt,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { authenticated: false, error: error?.message || 'Unauthorized' },
      { status: 401 }
    );
  }
}
