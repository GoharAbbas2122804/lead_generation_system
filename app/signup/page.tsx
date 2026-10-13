'use client';

import React, { useState, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Shield,
  User,
  Lock,
  Mail,
  Building,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';

function SignupFormContent() {
  const router = useRouter();

  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminSecretCode, setAdminSecretCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Password strength calculation
  const hasMinLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);
  const strengthScore = [hasMinLength, hasLetter, hasNumber, hasSpecial].filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify your password entry.');
      return;
    }

    if (!hasMinLength || !hasLetter || !hasNumber) {
      setError('Password must be at least 8 characters long and contain both letters and numbers.');
      return;
    }

    if (role === 'admin' && !adminSecretCode) {
      setError('Admin Secret Key is required to register an administrator account.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          company,
          password,
          role,
          adminSecretCode: role === 'admin' ? adminSecretCode : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete registration.');
      }

      setSuccess(`Account provisioned successfully as ${data.user.name}. Redirecting to your workspace...`);

      setTimeout(() => {
        if (data.user.role === 'admin') {
          router.push('/admin');
        } else {
          router.push('/dashboard');
        }
        router.refresh();
      }, 800);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during signup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#060608] text-[#f3e8f4] flex flex-col justify-between overflow-hidden selection:bg-[#d4b8e5]/30 selection:text-[#ffe7ff]">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-[#d4b8e5]/10 via-[#36a495]/5 to-transparent blur-[120px] rounded-full" />
      <div className="pointer-events-none absolute bottom-0 left-0 w-[500px] h-[500px] bg-[#9593a6]/5 blur-[100px] rounded-full" />

      {/* Grid Pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(#ffe7ff 1px, transparent 1px), linear-gradient(to right, #ffe7ff 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-[#1d1e24] border border-[#ffe7ff]/15 flex items-center justify-center p-1.5 shadow-[0_0_20px_rgba(255,231,255,0.06)] group-hover:border-[#ffe7ff]/40 transition-colors">
            <GhostLogo />
          </div>
          <span className="font-semibold text-lg tracking-tight text-[#ffe7ff] flex items-center gap-1.5">
            Ghost <span className="text-xs px-2 py-0.5 rounded-full bg-[#ffe7ff]/10 text-[#d4b8e5] border border-[#ffe7ff]/15 font-mono">v2.4</span>
          </span>
        </Link>

        <div className="flex items-center gap-3 text-sm">
          <span className="text-[#9593a6] hidden sm:inline">Already registered?</span>
          <Link
            href="/login"
            className="px-4 py-1.5 rounded-lg border border-[#ffe7ff]/15 bg-[#1d1e24]/60 hover:bg-[#1d1e24] hover:border-[#ffe7ff]/30 text-sm font-medium transition-all text-[#ffe7ff]"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Registration Card */}
      <main className="relative z-10 w-full max-w-lg mx-auto px-6 py-6">
        <div className="rounded-2xl border border-[#ffe7ff]/12 bg-[#0c0d12]/85 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_40px_rgba(212,184,229,0.04)] p-8">
          
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#ffe7ff]">
              Create System Account
            </h1>
            <p className="text-sm text-[#9593a6] mt-1.5">
              Provision your client workspace or register as platform administrator.
            </p>
          </div>

          {/* Role selector */}
          <div className="grid grid-cols-2 p-1 bg-[#16171e] rounded-xl border border-[#ffe7ff]/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setRole('user');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                role === 'user'
                  ? 'bg-gradient-to-r from-[#2a2833] to-[#1e1e28] text-[#ffe7ff] shadow-[0_2px_10px_rgba(0,0,0,0.5)] border border-[#ffe7ff]/20'
                  : 'text-[#9593a6] hover:text-[#d1cbd9]'
              }`}
            >
              <User size={14} className={role === 'user' ? 'text-[#36a495]' : ''} />
              <span>CLIENT ACCOUNT</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRole('admin');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                role === 'admin'
                  ? 'bg-gradient-to-r from-[#3b1d3d] to-[#25152a] text-[#ffe7ff] shadow-[0_2px_10px_rgba(0,0,0,0.5)] border border-[#ffe7ff]/30'
                  : 'text-[#9593a6] hover:text-[#d1cbd9]'
              }`}
            >
              <Shield size={14} className={role === 'admin' ? 'text-[#d4b8e5]' : ''} />
              <span>ADMINISTRATOR</span>
            </button>
          </div>

          {/* Feedback messages */}
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-[#ff7e8d]/10 border border-[#ff7e8d]/30 text-[#ff7e8d] text-xs flex items-start gap-2.5">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 p-3 rounded-xl bg-[#66e0b1]/10 border border-[#66e0b1]/30 text-[#66e0b1] text-xs flex items-start gap-2.5">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#d1cbd9] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#ffe7ff]/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#d1cbd9] mb-1.5">
                  Company / Organization
                </label>
                <div className="relative">
                  <Building size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Acme Growth"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#ffe7ff]/50"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#d1cbd9] mb-1.5">
                Work Email Address
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@acmegrowth.com"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#ffe7ff]/50 font-mono"
                />
              </div>
            </div>

            {/* Admin Key Input if Admin chosen */}
            {role === 'admin' && (
              <div className="p-3 rounded-xl bg-[#231525] border border-[#d4b8e5]/25">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#ffe7ff]">
                    Admin Security Access Key
                  </label>
                  <span className="text-[10px] text-[#d4b8e5] font-mono">
                    Required for Root Admin
                  </span>
                </div>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#d4b8e5]" />
                  <input
                    type="password"
                    required
                    value={adminSecretCode}
                    onChange={(e) => setAdminSecretCode(e.target.value)}
                    placeholder="Enter system admin secret key..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#14151c] border border-[#d4b8e5]/40 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none font-mono"
                  />
                </div>
                <p className="text-[11px] text-[#9593a6] mt-1.5">
                  Development secret: <code className="text-[#ffe7ff] font-mono">ghost-admin-secret-2026</code>
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#d1cbd9] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9593a6] hover:text-[#ffe7ff]"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#d1cbd9] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Password Strength Indicator */}
            {password && (
              <div className="space-y-1.5 pt-1">
                <div className="flex gap-1 h-1.5 w-full">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-full flex-1 rounded-full transition-all ${
                        step <= strengthScore
                          ? strengthScore >= 3
                            ? 'bg-[#66e0b1]'
                            : strengthScore === 2
                            ? 'bg-[#f5bb65]'
                            : 'bg-[#ff7e8d]'
                          : 'bg-[#2a2833]'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#9593a6]">
                  <span>8+ characters with letters & numbers</span>
                  <span className="font-medium text-[#ffe7ff]">
                    {strengthScore >= 3 ? 'Strong' : strengthScore === 2 ? 'Medium' : 'Weak'}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-lg mt-2 ${
                role === 'admin'
                  ? 'bg-gradient-to-r from-[#d4b8e5] to-[#ffe7ff] text-[#060608] hover:opacity-95 shadow-[0_0_25px_rgba(212,184,229,0.25)]'
                  : 'bg-gradient-to-r from-[#36a495] to-[#66e0b1] text-[#060608] hover:opacity-95 shadow-[0_0_25px_rgba(54,164,149,0.25)]'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>Provisioning Account...</span>
                </>
              ) : (
                <>
                  <span>Create {role === 'admin' ? 'Administrator' : 'Client'} Account</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 py-6 text-center text-xs text-[#9593a6]">
        Enterprise Role-Based Access Control • BCrypt Hashing • Ghost Scraper Production Suite
      </footer>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#060608] text-[#f3e8f4] flex items-center justify-center">Loading...</div>}>
      <SignupFormContent />
    </Suspense>
  );
}
