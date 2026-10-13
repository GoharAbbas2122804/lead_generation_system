'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Shield,
  User,
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Database,
  Cpu,
  Terminal,
} from 'lucide-react';
import { GhostLogo } from '@/components/ghost-logo';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialGateway = searchParams.get('gateway') === 'admin' ? 'admin' : 'client';
  const fromPath = searchParams.get('from') || '';
  const initialError = searchParams.get('error') === 'forbidden'
    ? 'Access denied. Administrator privileges are required to enter the Admin Gateway.'
    : '';

  const [gateway, setGateway] = useState<'client' | 'admin'>(initialGateway);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (searchParams.get('gateway') === 'admin') {
      setGateway('admin');
    }
  }, [searchParams]);

  const handleQuickFill = (role: 'client' | 'admin') => {
    setError('');
    if (role === 'admin') {
      setGateway('admin');
      setEmail('admin@ghostscraper.io');
      setPassword('Admin@12345');
    } else {
      setGateway('client');
      setEmail('client@example.com');
      setPassword('Client@12345');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          gateway,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed. Please verify credentials.');
      }

      setSuccess(`Authenticated as ${data.user.name}. Redirecting to ${data.user.role === 'admin' ? 'Admin Gateway' : 'Client Hub'}...`);

      setTimeout(() => {
        if (fromPath) {
          router.push(fromPath);
        } else if (gateway === 'admin' || data.user.role === 'admin') {
          router.push('/admin');
        } else {
          router.push('/dashboard');
        }
        router.refresh();
      }, 700);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#060608] text-[#f3e8f4] flex flex-col justify-between overflow-hidden selection:bg-[#d4b8e5]/30 selection:text-[#ffe7ff]">
      {/* Ambient background glow orbs */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-[#d4b8e5]/10 via-[#36a495]/5 to-transparent blur-[120px] rounded-full" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-[500px] h-[500px] bg-[#9593a6]/5 blur-[100px] rounded-full" />

      {/* Subtle architectural grid pattern */}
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
          <span className="text-[#9593a6] hidden sm:inline">Need an enterprise account?</span>
          <Link
            href="/signup"
            className="px-4 py-1.5 rounded-lg border border-[#ffe7ff]/15 bg-[#1d1e24]/60 hover:bg-[#1d1e24] hover:border-[#ffe7ff]/30 text-sm font-medium transition-all text-[#ffe7ff]"
          >
            Sign Up
          </Link>
        </div>
      </header>

      {/* Main Authentication Card */}
      <main className="relative z-10 w-full max-w-md mx-auto px-6 py-8">
        <div className="rounded-2xl border border-[#ffe7ff]/12 bg-[#0c0d12]/85 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_40px_rgba(212,184,229,0.04)] p-8">
          
          {/* Header Title */}
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#ffe7ff]">
              Secure Access Gateway
            </h1>
            <p className="text-sm text-[#9593a6] mt-1.5">
              Select your authorization tier to access leads and scraper infrastructure.
            </p>
          </div>

          {/* Gateway Switcher Tabs */}
          <div className="grid grid-cols-2 p-1 bg-[#16171e] rounded-xl border border-[#ffe7ff]/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setGateway('client');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                gateway === 'client'
                  ? 'bg-gradient-to-r from-[#2a2833] to-[#1e1e28] text-[#ffe7ff] shadow-[0_2px_10px_rgba(0,0,0,0.5)] border border-[#ffe7ff]/20'
                  : 'text-[#9593a6] hover:text-[#d1cbd9]'
              }`}
            >
              <User size={14} className={gateway === 'client' ? 'text-[#36a495]' : ''} />
              <span>CLIENT PORTAL</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setGateway('admin');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                gateway === 'admin'
                  ? 'bg-gradient-to-r from-[#3b1d3d] to-[#25152a] text-[#ffe7ff] shadow-[0_2px_10px_rgba(0,0,0,0.5)] border border-[#ffe7ff]/30'
                  : 'text-[#9593a6] hover:text-[#d1cbd9]'
              }`}
            >
              <Shield size={14} className={gateway === 'admin' ? 'text-[#d4b8e5]' : ''} />
              <span>ADMIN GATEWAY</span>
            </button>
          </div>

          {/* Gateway Information Badge */}
          <div
            className={`mb-5 px-3.5 py-2.5 rounded-lg border text-xs flex items-center gap-2.5 transition-all ${
              gateway === 'admin'
                ? 'bg-[#ffe7ff]/5 border-[#d4b8e5]/25 text-[#d4b8e5]'
                : 'bg-[#36a495]/10 border-[#36a495]/20 text-[#66e0b1]'
            }`}
          >
            {gateway === 'admin' ? (
              <>
                <Terminal size={14} className="shrink-0 text-[#d4b8e5]" />
                <span>
                  <strong>Admin Gateway:</strong> Batch task dispatch, user directory, Obscura engine control & analytics.
                </span>
              </>
            ) : (
              <>
                <Database size={14} className="shrink-0 text-[#36a495]" />
                <span>
                  <strong>Client Portal:</strong> Real-time verified lead search, CRM pipeline, and email outreach.
                </span>
              </>
            )}
          </div>

          {/* Feedback Banners */}
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-[#ff7e8d]/10 border border-[#ff7e8d]/30 text-[#ff7e8d] text-xs flex items-start gap-2.5 animate-fadeIn">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 p-3 rounded-xl bg-[#66e0b1]/10 border border-[#66e0b1]/30 text-[#66e0b1] text-xs flex items-start gap-2.5 animate-fadeIn">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#d1cbd9] mb-1.5">
                Work Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={gateway === 'admin' ? 'admin@ghostscraper.io' : 'alex@company.com'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#ffe7ff]/50 focus:ring-1 focus:ring-[#ffe7ff]/30 transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#d1cbd9]">
                  Password
                </label>
                <span className="text-[11px] text-[#9593a6]">
                  Encrypted via bcrypt
                </span>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9593a6]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#14151c] border border-[#ffe7ff]/15 text-sm text-[#ffe7ff] placeholder:text-[#9593a6]/50 focus:outline-none focus:border-[#ffe7ff]/50 focus:ring-1 focus:ring-[#ffe7ff]/30 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9593a6] hover:text-[#ffe7ff] transition-colors"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-lg ${
                gateway === 'admin'
                  ? 'bg-gradient-to-r from-[#d4b8e5] to-[#ffe7ff] text-[#060608] hover:opacity-95 shadow-[0_0_25px_rgba(212,184,229,0.25)]'
                  : 'bg-gradient-to-r from-[#36a495] to-[#66e0b1] text-[#060608] hover:opacity-95 shadow-[0_0_25px_rgba(54,164,149,0.25)]'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Authenticate to {gateway === 'admin' ? 'Admin Suite' : 'Workspace'}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Fill Buttons */}
          <div className="mt-6 pt-5 border-t border-[#ffe7ff]/10">
            <div className="text-[11px] uppercase tracking-wider text-[#9593a6] font-semibold text-center mb-2.5">
              1-Click Demo Environments
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill('admin')}
                className="px-2.5 py-2 rounded-lg bg-[#181520] hover:bg-[#231e30] border border-[#d4b8e5]/20 text-left transition-all"
              >
                <div className="text-[11px] font-semibold text-[#ffe7ff] flex items-center gap-1.5">
                  <Shield size={11} className="text-[#d4b8e5]" /> Admin Role
                </div>
                <div className="text-[10px] text-[#9593a6] font-mono truncate">admin@ghostscraper.io</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFill('client')}
                className="px-2.5 py-2 rounded-lg bg-[#141c19] hover:bg-[#1b2723] border border-[#36a495]/20 text-left transition-all"
              >
                <div className="text-[11px] font-semibold text-[#ffe7ff] flex items-center gap-1.5">
                  <User size={11} className="text-[#36a495]" /> Client User
                </div>
                <div className="text-[10px] text-[#9593a6] font-mono truncate">client@example.com</div>
              </button>
            </div>
          </div>
        </div>

        {/* Security Assurance footer */}
        <div className="mt-5 text-center text-xs text-[#9593a6] flex items-center justify-center gap-4">
          <span className="flex items-center gap-1">
            <Cpu size={12} className="text-[#36a495]" /> Obscura Stealth Engine
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Lock size={12} className="text-[#d4b8e5]" /> HTTP-Only JWT Session
          </span>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 py-6 text-center text-xs text-[#9593a6]">
        Ghost Scraper Enterprise • Obscura CDP Headless System • 2026 Production Security Architecture
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#060608] text-[#f3e8f4] flex items-center justify-center">Loading gateway...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
