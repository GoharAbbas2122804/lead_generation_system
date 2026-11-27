import { redirect } from 'next/navigation';
import { buildSignupLoginRedirect } from '@/lib/auth/claim';

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ claim?: string | string[] }>;
}) {
  const params = await searchParams;
  redirect(buildSignupLoginRedirect(params?.claim));
}
