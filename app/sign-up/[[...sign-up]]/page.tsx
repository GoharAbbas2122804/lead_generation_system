import Link from 'next/link';
import { SignUp } from '@clerk/nextjs';
import { isClerkConfigured } from '@/lib/auth/clerk-config';

export default function SignUpPage() {
  if (!isClerkConfigured()) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--surface-void)] px-6 text-[var(--ink-primary)]">
        <div className="max-w-md space-y-4 rounded-3xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-8">
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em]">
            Clerk not configured yet
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Add <code className="font-mono text-xs text-[var(--signal-emerald)]">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{' '}
            <code className="font-mono text-xs text-[var(--signal-emerald)]">CLERK_SECRET_KEY</code> to your <code className="font-mono text-xs">.env</code> file to enable Google OAuth and Clerk Sign Up.
          </p>
          <Link
            href="/login?mode=signup"
            className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--signal-emerald)] px-5 text-sm font-medium text-[var(--signal-emerald-ink)] transition-opacity hover:opacity-90"
          >
            Use existing signup
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--surface-void)] px-6 py-12">
      <SignUp fallbackRedirectUrl="/dashboard" />
    </main>
  );
}
