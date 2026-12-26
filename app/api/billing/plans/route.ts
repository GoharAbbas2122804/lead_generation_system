import { NextResponse } from 'next/server';
import { PLAN_CATALOG } from '@/lib/billing/paddle';

export async function GET() {
  const plans = Object.values(PLAN_CATALOG).map((plan) => ({
    id: plan.id,
    name: plan.name,
    priceUsdMonthly: plan.priceUsdMonthly,
    monthlyCreditLimit: plan.monthlyCreditLimit,
    concurrentJobs: plan.concurrentJobs,
    checkoutReady:
      plan.priceEnvKey === null ||
      Boolean(process.env.PADDLE_API_KEY?.trim() && process.env[plan.priceEnvKey]?.trim()),
  }));

  return NextResponse.json({
    provider: 'paddle',
    environment: process.env.PADDLE_ENV === 'production' ? 'production' : 'sandbox',
    plans,
  });
}
