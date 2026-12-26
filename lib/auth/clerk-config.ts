/**
 * Returns true only when real Clerk keys are configured in the environment.
 * Keeps localhost and CI running smoothly until the user supplies Clerk keys.
 */
export function isClerkConfigured(): boolean {
  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || '';
  const sk = process.env.CLERK_SECRET_KEY?.trim() || '';
  return (
    pk.length > 10 &&
    sk.length > 10 &&
    !pk.includes('YOUR_') &&
    !sk.includes('YOUR_') &&
    !pk.includes('placeholder')
  );
}
