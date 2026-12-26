import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { getTenantUsageSummary } from '@/lib/security/usage-budget';

export async function GET(req: Request) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json(
        { error: 'Unauthorized: Authentication credentials required.' },
        { status: 401 }
      );
    }

    const summary = await getTenantUsageSummary(authUser.sub);

    return NextResponse.json({
      success: true,
      tenantId: authUser.sub,
      ...summary,
    });
  } catch (error: unknown) {
    console.error('[API Usage Budget GET Error]:', error);
    const message = error instanceof Error ? error.message : 'Failed to retrieve usage budget summary';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
