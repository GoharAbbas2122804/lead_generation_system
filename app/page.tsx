import { cookies } from 'next/headers';
import { COOKIE_NAME, verifyToken } from '@/lib/auth/jwt';
import { LandingPageClient } from './landing-page-client';

export const metadata = {
  title: 'Ghost — Autonomous B2B Lead Intelligence & Cold Pipeline Acceleration',
  description: 'Deploy AI-powered discovery across Google Maps, LinkedIn, Clutch & Yelp. Turn hidden intent signals into high-converting outbound pipelines.',
};

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const isAuthenticated = Boolean(token && (await verifyToken(token)));

  return <LandingPageClient isAuthenticated={isAuthenticated} />;
}
