import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { buildPaddleCheckoutConfig, PLAN_CATALOG, type PlanTier } from '@/lib/billing/paddle';

export async function POST(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { plan?: string; organizationId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const plan = body.plan as PlanTier | undefined;
  if (!plan || !(plan in PLAN_CATALOG)) {
    return NextResponse.json(
      { error: 'Invalid plan. Expected free, pro, or agency.' },
      { status: 400 }
    );
  }

  const checkout = buildPaddleCheckoutConfig({
    plan,
    customerEmail: authUser.email,
    userId: authUser.sub,
    organizationId: body.organizationId,
  });

  if (!checkout.configured) {
    return NextResponse.json(
      {
        error: 'Paddle billing is not yet configured in environment variables.',
        missingEnvKeys: checkout.missingEnvKeys,
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    success: true,
    provider: 'paddle',
    plan,
    ...checkout,
  });
}
