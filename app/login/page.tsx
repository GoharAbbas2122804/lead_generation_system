'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import {
  buildClaimRedirectTarget,
  getSafeRelativePath,
  sanitizeClaimQuery,
} from '@/lib/auth/claim';

// ─── Shared Obsidian Control Classes ────────────────────────────────────────

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

const AUTH_LABEL_CLASS = 'text-sm font-medium text-[var(--ink-primary)] leading-[1.4]';

const AUTH_INPUT_CLASS = [
  'flex w-full h-11 rounded-[var(--radius-inputs)] border border-[var(--surface-hairline)]',
  'bg-[var(--surface-obsidian)] px-3.5 text-sm text-[var(--ink-primary)]',
  'placeholder:text-[var(--ink-tertiary)] transition-colors duration-150',
  'focus:border-[var(--signal-emerald)] disabled:cursor-not-allowed disabled:opacity-50',
  FOCUS_RING_CLASS,
].join(' ');

// ─── Typewriter Effect ──────────────────────────────────────────────────────

function Typewriter({ text, speed = 55, cursor = '|' }: { text: string; speed?: number; cursor?: string }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(() => setIdx(text.length), 0);
      return () => clearTimeout(t);
    }
    if (idx >= text.length) return;
    const t = setTimeout(() => {
      setIdx((prev) => prev + 1);
    }, speed);
    return () => clearTimeout(t);
  }, [idx, text, speed]);

  const done = idx >= text.length;

  return (
    <span>
      {text.slice(0, idx)}
      {!done && (
        <span className="motion-safe:animate-pulse" aria-hidden="true">
          {cursor}
        </span>
      )}
    </span>
  );
}

// ─── Shared Auth Primitives ─────────────────────────────────────────────────

function PasswordInput({
  id,
  name,
  placeholder,
  required,
  autoComplete,
}: {
  id?: string;
  name: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={show ? 'text' : 'password'}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        className={`${AUTH_INPUT_CLASS} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow((prev) => !prev)}
        className={`absolute inset-y-0 right-0 flex h-full w-11 items-center justify-center rounded-r-[var(--radius-inputs)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer ${FOCUS_RING_CLASS}`}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
      >
        {show ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

function ClaimNotice({ claim, isSignUp }: { claim: string; isSignUp: boolean }) {
  if (!claim) return null;

  return (
    <div className="rounded-[var(--radius-inputs)] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-3.5 py-2.5 text-sm text-[var(--ink-secondary)] leading-relaxed">
      {isSignUp ? 'Create a free account to unlock leads matching: ' : 'Sign in to unlock leads matching: '}
      <span className="font-mono text-[var(--ink-primary)] break-words">{claim}</span>
    </div>
  );
}

function AuthErrorAlert({ error }: { error: string }) {
  if (!error) return null;

  return (
    <div
      role="alert"
      className="rounded-[var(--radius-inputs)] border border-[var(--signal-crimson)]/35 bg-[var(--signal-crimson)]/10 px-3.5 py-2.5 text-sm text-[var(--signal-crimson)] text-center"
    >
      {error}
    </div>
  );
}

function AuthSubmitButton({
  loading,
  idleLabel,
  loadingLabel,
}: {
  loading: boolean;
  idleLabel: string;
  loadingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className={`mt-2 flex h-11 w-full items-center justify-center rounded-full bg-[var(--signal-emerald)] text-sm font-medium text-[var(--signal-emerald-ink)] transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
    >
      {loading ? (
        <span className="flex items-center justify-center gap-2">
          <span
            className="h-4 w-4 rounded-full border-2 border-[var(--signal-emerald-ink)]/30 border-t-[var(--signal-emerald-ink)] motion-safe:animate-spin"
            aria-hidden="true"
          />
          {loadingLabel}
        </span>
      ) : (
        idleLabel
      )}
    </button>
  );
}

function GoogleOAuthSection() {
  return (
    <>
      <div className="relative text-center text-sm">
        <span className="absolute inset-0 top-1/2 border-t border-[var(--surface-hairline)]" />
        <span className="relative bg-[var(--surface-void)] px-3 text-[var(--ink-secondary)]">Or continue with</span>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className={`flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-sm font-medium text-[var(--ink-secondary)] opacity-60 cursor-not-allowed ${FOCUS_RING_CLASS}`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 text-[var(--ink-secondary)]" fill="currentColor" aria-hidden="true">
            <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
          </svg>
          Continue with Google
        </button>
        <p className="text-center text-xs text-[var(--ink-tertiary)]">Google OAuth coming soon</p>
      </div>
    </>
  );
}

// ─── Sign In Form ───────────────────────────────────────────────────────────

function SignInForm({
  onToggle,
  cleanClaim,
  safeFrom,
}: {
  onToggle: () => void;
  cleanClaim: string;
  safeFrom: string | null;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const email = form.get('email') as string;
    const password = form.get('password') as string;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');

      const claimTarget = buildClaimRedirectTarget(cleanClaim);
      const apiRedirect = getSafeRelativePath(data.redirectUrl);
      const defaultTarget = data.user?.role === 'admin' ? '/admin' : '/dashboard';
      window.location.href = claimTarget || safeFrom || apiRedirect || defaultTarget;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="on" className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-display font-normal text-[var(--text-heading-sm)] leading-[var(--leading-heading-sm)] tracking-[-0.025em] text-[var(--ink-primary)] text-balance">
          Sign in to your account
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] text-balance">Enter your email below to sign in</p>
      </div>

      <ClaimNotice claim={cleanClaim} isSignUp={false} />
      <AuthErrorAlert error={error} />

      <div className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="signin-email" className={AUTH_LABEL_CLASS}>
            Email
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            placeholder="m@example.com"
            required
            autoComplete="email"
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="signin-password" className={AUTH_LABEL_CLASS}>
            Password
          </label>
          <PasswordInput
            id="signin-password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Password"
          />
        </div>

        <AuthSubmitButton loading={loading} idleLabel="Sign In" loadingLabel="Signing in…" />
      </div>

      <div className="text-center text-sm text-[var(--ink-secondary)]">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          onClick={onToggle}
          className={`ml-1 rounded-sm font-medium text-[var(--ink-primary)] underline-offset-4 hover:underline transition-colors duration-150 cursor-pointer ${FOCUS_RING_CLASS}`}
        >
          Sign up
        </button>
      </div>

      <GoogleOAuthSection />
    </form>
  );
}

// ─── Sign Up Form ───────────────────────────────────────────────────────────

function SignUpForm({
  onToggle,
  cleanClaim,
  safeFrom,
}: {
  onToggle: () => void;
  cleanClaim: string;
  safeFrom: string | null;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const name = form.get('name') as string;
    const email = form.get('email') as string;
    const password = form.get('password') as string;

    try {
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        throw new Error('Password must be at least 8 characters and include both letters and numbers.');
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role: 'user' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');

      const claimTarget = buildClaimRedirectTarget(cleanClaim);
      const apiRedirect = getSafeRelativePath(data.redirectUrl);
      window.location.href = claimTarget || safeFrom || apiRedirect || '/dashboard';
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create account. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="on" className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-display font-normal text-[var(--text-heading-sm)] leading-[var(--leading-heading-sm)] tracking-[-0.025em] text-[var(--ink-primary)] text-balance">
          Create an account
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] text-balance">Enter your details below to sign up</p>
      </div>

      <ClaimNotice claim={cleanClaim} isSignUp />
      <AuthErrorAlert error={error} />

      <div className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="signup-name" className={AUTH_LABEL_CLASS}>
            Full Name
          </label>
          <input
            id="signup-name"
            name="name"
            type="text"
            placeholder="John Doe"
            required
            autoComplete="name"
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="signup-email" className={AUTH_LABEL_CLASS}>
            Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            placeholder="m@example.com"
            required
            autoComplete="email"
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="signup-password" className={AUTH_LABEL_CLASS}>
            Password
          </label>
          <PasswordInput
            id="signup-password"
            name="password"
            required
            autoComplete="new-password"
            placeholder="Password"
          />
          <p className="text-xs text-[var(--ink-secondary)]">At least 8 characters with letters and numbers</p>
        </div>

        <AuthSubmitButton loading={loading} idleLabel="Sign Up" loadingLabel="Creating account…" />
      </div>

      <div className="text-center text-sm text-[var(--ink-secondary)]">
        Already have an account?{' '}
        <button
          type="button"
          onClick={onToggle}
          className={`ml-1 rounded-sm font-medium text-[var(--ink-primary)] underline-offset-4 hover:underline transition-colors duration-150 cursor-pointer ${FOCUS_RING_CLASS}`}
        >
          Sign in
        </button>
      </div>

      <GoogleOAuthSection />
    </form>
  );
}

// ─── Side Panel Content ─────────────────────────────────────────────────────

const PANEL = {
  signIn: {
    image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900&q=80',
    quote: 'Welcome Back! The journey continues.',
    author: 'Ghost Lead Hunter',
  },
  signUp: {
    image: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=900&q=80',
    quote: 'Create an account. A new chapter awaits.',
    author: 'Ghost Lead Hunter',
  },
};

// ─── Main Auth Page ─────────────────────────────────────────────────────────

function AuthContent() {
  const searchParams = useSearchParams();
  const modeParam = searchParams.get('mode');
  const cleanClaim = sanitizeClaimQuery(searchParams.get('claim'));
  const safeFrom = getSafeRelativePath(searchParams.get('from'));

  const [isSignUp, setIsSignUp] = useState(() => modeParam === 'signup');
  const [prevModeParam, setPrevModeParam] = useState(modeParam);

  if (modeParam !== prevModeParam) {
    setPrevModeParam(modeParam);
    setIsSignUp(modeParam === 'signup');
  }

  const toggle = () => setIsSignUp((prev) => !prev);
  const panel = isSignUp ? PANEL.signUp : PANEL.signIn;

  return (
    <div className="w-full min-h-screen overflow-x-clip bg-[var(--surface-void)] text-[var(--ink-primary)] md:grid md:grid-cols-2">
      {/* ── Left: Form ─────────────────────────────────────────── */}
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface-void)] p-6 md:py-12">
        <div className="w-full max-w-[360px]">
          {isSignUp ? (
            <SignUpForm onToggle={toggle} cleanClaim={cleanClaim} safeFrom={safeFrom} />
          ) : (
            <SignInForm onToggle={toggle} cleanClaim={cleanClaim} safeFrom={safeFrom} />
          )}
        </div>
      </div>

      {/* ── Right: Illustration Panel ─────────────────────────── */}
      <div
        className="hidden md:block relative bg-[var(--surface-carbon)] bg-cover bg-center transition-opacity duration-500 ease-out"
        style={{ backgroundImage: `url(${panel.image})` }}
        key={panel.image}
      >
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[var(--surface-void)] to-transparent" />

        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center pb-8 px-6 text-center">
          <blockquote className="space-y-1">
            <p className="text-lg font-normal text-[var(--ink-primary)]">
              &ldquo;
              <Typewriter key={panel.quote} text={panel.quote} speed={55} />
              &rdquo;
            </p>
            <cite className="block text-sm text-[var(--ink-secondary)] not-italic">{panel.author}</cite>
          </blockquote>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--surface-void)]" />}>
      <AuthContent />
    </Suspense>
  );
}
