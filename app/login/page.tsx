'use client';

import React, { useState, useId, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';

// ─── Typewriter Effect ──────────────────────────────────────────────────────

function Typewriter({ text, speed = 60, cursor = '|' }: { text: string; speed?: number; cursor?: string }) {
  const [display, setDisplay] = useState('');
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setDisplay('');
    setIdx(0);
  }, [text]);

  useEffect(() => {
    if (idx >= text.length) return;
    const t = setTimeout(() => {
      setDisplay((p) => p + text[idx]);
      setIdx((p) => p + 1);
    }, speed);
    return () => clearTimeout(t);
  }, [idx, text, speed]);

  return (
    <span>
      {display}
      <span className="animate-pulse">{cursor}</span>
    </span>
  );
}

// ─── Password Input ─────────────────────────────────────────────────────────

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
        className="auth-input pe-10"
      />
      <button
        type="button"
        onClick={() => setShow((p) => !p)}
        className="absolute inset-y-0 right-0 flex h-full w-10 items-center justify-center text-[#9593a6] hover:text-[#f3e8f4] transition-colors focus:outline-none"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

// ─── Sign In Form ───────────────────────────────────────────────────────────

function SignInForm({ onToggle }: { onToggle: () => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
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

      const from = searchParams.get('from');
      const targetUrl = from || data.redirectUrl || (data.user?.role === 'admin' ? '/admin' : '/dashboard');
      window.location.href = targetUrl;
    } catch (err: any) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="on" className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-bold text-[#f3e8f4]">Sign in to your account</h1>
        <p className="text-sm text-[#9593a6] text-balance">Enter your email below to sign in</p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-sm text-red-400 text-center">
          {error}
        </div>
      )}

      <div className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="signin-email" className="auth-label">Email</label>
          <input
            id="signin-email"
            name="email"
            type="email"
            placeholder="m@example.com"
            required
            autoComplete="email"
            className="auth-input"
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="signin-password" className="auth-label">Password</label>
          <PasswordInput
            id="signin-password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Password"
          />
        </div>

        <button type="submit" disabled={loading} className="auth-btn-primary mt-2">
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 rounded-full border-2 border-[#060608]/30 border-t-[#060608] animate-spin" />
              Signing in…
            </span>
          ) : 'Sign In'}
        </button>
      </div>

      <div className="text-center text-sm text-[#9593a6]">
        Don't have an account?{' '}
        <button
          type="button"
          onClick={onToggle}
          className="text-[#f3e8f4] underline-offset-4 hover:underline font-medium transition-colors pl-1"
        >
          Sign up
        </button>
      </div>

      <div className="relative text-center text-sm">
        <span className="absolute inset-0 top-1/2 border-t border-[#2a2833]" />
        <span className="relative bg-[#0c0d11] px-2 text-[#9593a6]">Or continue with</span>
      </div>

      <button
        type="button"
        onClick={() => {/* Google OAuth placeholder */}}
        className="auth-btn-outline flex items-center justify-center gap-2"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Continue with Google
      </button>
    </form>
  );
}

// ─── Sign Up Form ───────────────────────────────────────────────────────────

function SignUpForm({ onToggle }: { onToggle: () => void }) {
  const router = useRouter();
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

      const targetUrl = data.redirectUrl || '/dashboard';
      window.location.href = targetUrl;
    } catch (err: any) {
      setError(err.message || 'Could not create account. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="on" className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-bold text-[#f3e8f4]">Create an account</h1>
        <p className="text-sm text-[#9593a6] text-balance">Enter your details below to sign up</p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-sm text-red-400 text-center">
          {error}
        </div>
      )}

      <div className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="signup-name" className="auth-label">Full Name</label>
          <input
            id="signup-name"
            name="name"
            type="text"
            placeholder="John Doe"
            required
            autoComplete="name"
            className="auth-input"
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="signup-email" className="auth-label">Email</label>
          <input
            id="signup-email"
            name="email"
            type="email"
            placeholder="m@example.com"
            required
            autoComplete="email"
            className="auth-input"
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="signup-password" className="auth-label">Password</label>
          <PasswordInput
            id="signup-password"
            name="password"
            required
            autoComplete="new-password"
            placeholder="Password"
          />
          <p className="text-[11px] text-[#9593a6]">At least 8 characters with letters and numbers</p>
        </div>

        <button type="submit" disabled={loading} className="auth-btn-primary mt-2">
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 rounded-full border-2 border-[#060608]/30 border-t-[#060608] animate-spin" />
              Creating account…
            </span>
          ) : 'Sign Up'}
        </button>
      </div>

      <div className="text-center text-sm text-[#9593a6]">
        Already have an account?{' '}
        <button
          type="button"
          onClick={onToggle}
          className="text-[#f3e8f4] underline-offset-4 hover:underline font-medium transition-colors pl-1"
        >
          Sign in
        </button>
      </div>

      <div className="relative text-center text-sm">
        <span className="absolute inset-0 top-1/2 border-t border-[#2a2833]" />
        <span className="relative bg-[#0c0d11] px-2 text-[#9593a6]">Or continue with</span>
      </div>

      <button
        type="button"
        onClick={() => {}}
        className="auth-btn-outline flex items-center justify-center gap-2"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Continue with Google
      </button>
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
  const [isSignIn, setIsSignIn] = useState(true);
  const toggle = () => setIsSignIn((p) => !p);
  const panel = isSignIn ? PANEL.signIn : PANEL.signUp;

  return (
    <div className="w-full min-h-screen md:grid md:grid-cols-2">
      {/* ── Left: Form ─────────────────────────────────────────── */}
      <div className="flex h-screen items-center justify-center p-6 md:h-auto md:min-h-screen md:p-0 md:py-12 bg-[#0c0d11]">
        <div className="w-full max-w-[350px]">
          {isSignIn ? (
            <SignInForm onToggle={toggle} />
          ) : (
            <SignUpForm onToggle={toggle} />
          )}
        </div>
      </div>

      {/* ── Right: Illustration Panel ─────────────────────────── */}
      <div
        className="hidden md:block relative bg-cover bg-center transition-all duration-700 ease-in-out"
        style={{ backgroundImage: `url(${panel.image})` }}
        key={panel.image}
      >
        {/* Gradient vignette at bottom */}
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#0c0d11] to-transparent" />

        {/* Typewriter quote */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center pb-8 px-6 text-center">
          <blockquote className="space-y-1">
            <p className="text-lg font-medium text-[#f3e8f4]">
              &ldquo;
              <Typewriter key={panel.quote} text={panel.quote} speed={55} />
              &rdquo;
            </p>
            <cite className="block text-sm text-[#9593a6] not-italic">
              — {panel.author}
            </cite>
          </blockquote>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0c0d11]" />}>
      <AuthContent />
    </Suspense>
  );
}
