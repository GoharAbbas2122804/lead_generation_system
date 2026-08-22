'use me';
'use client';

import React, { useState, useEffect } from 'react';
import {
  Settings,
  Key,
  Database,
  Globe,
  Save,
  CheckCircle,
  HelpCircle,
  ShieldAlert,
  Loader,
} from 'lucide-react';

export default function SettingsPage() {
  const [nvidiaKey, setNvidiaKey] = useState('');
  const [resendKey, setResendKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  
  // Status check states
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [apiStatus, setApiStatus] = useState<'checking' | 'active' | 'error'>('checking');
  
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    // Load existing settings from localStorage
    setNvidiaKey(localStorage.getItem('NVIDIA_API_KEY') || '');
    setResendKey(localStorage.getItem('RESEND_API_KEY') || '');
    setSenderEmail(localStorage.getItem('SENDER_EMAIL') || 'outreach@resend.dev');

    // Run health checks
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/stats');
        if (res.ok) {
          setApiStatus('active');
          setDbStatus('connected');
        } else {
          setApiStatus('error');
          setDbStatus('error');
        }
      } catch (err) {
        setApiStatus('error');
        setDbStatus('error');
      }
    };
    checkHealth();
  }, []);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);

    try {
      localStorage.setItem('NVIDIA_API_KEY', nvidiaKey.trim());
      localStorage.setItem('RESEND_API_KEY', resendKey.trim());
      localStorage.setItem('SENDER_EMAIL', senderEmail.trim());

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to write settings to storage:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-800">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          System Settings
        </h1>
        <p className="text-slate-500 text-sm mt-1 font-medium">
          Configure API credentials, delivery sender domains, and monitor platform backend status.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left Column: API Form */}
        <div className="lg:col-span-3 space-y-6">
          <form onSubmit={handleSaveSettings} className="glass-panel rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Key className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">API Authentication</h2>
            </div>

            {saveSuccess && (
              <div className="p-3.5 rounded-xl border border-emerald-250 bg-emerald-50 text-emerald-850 text-xs flex items-center gap-2 animate-pulse font-medium">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Configuration successfully saved to local client!</span>
              </div>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
              API keys are saved directly in your secure local browser storage (`localStorage`) and will override any server-side `.env` fallbacks for personalized usage limits.
            </p>

            {/* NVIDIA API Key */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  NVIDIA NIM API Key
                </label>
                <a
                  href="https://build.nvidia.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-blue-600 hover:underline font-semibold"
                >
                  Get key
                </a>
              </div>
              <input
                type="password"
                placeholder={nvidiaKey ? '••••••••••••••••••••••••••••••••' : 'Enter NVIDIA NIM Key (nvapi-...)'}
                value={nvidiaKey}
                onChange={(e) => setNvidiaKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 placeholder-slate-400 text-xs focus:border-blue-500 outline-none font-medium"
              />
            </div>

            {/* Resend API Key */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Resend API Key
                </label>
                <a
                  href="https://resend.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-blue-600 hover:underline font-semibold"
                >
                  Get key
                </a>
              </div>
              <input
                type="password"
                placeholder={resendKey ? '••••••••••••••••••••••••••••••••' : 'Enter Resend API Key (re_...)'}
                value={resendKey}
                onChange={(e) => setResendKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 placeholder-slate-400 text-xs focus:border-blue-500 outline-none font-medium"
              />
            </div>

            {/* Sender Email */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Sender Email Address
              </label>
              <input
                type="email"
                placeholder="outreach@resend.dev"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 placeholder-slate-400 text-xs focus:border-blue-500 outline-none font-medium"
              />
              <span className="text-[10px] text-slate-400 block leading-tight">
                For unverified Resend domains, use `onboarding@resend.dev` or `outreach@resend.dev`.
              </span>
            </div>

            {/* Save Button */}
            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm shadow-md shadow-blue-500/10 hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
            >
              {saving ? <Loader className="w-4.5 h-4.5 animate-spin" /> : <Save className="w-4.5 h-4.5" />}
              <span>Save Settings Override</span>
            </button>
          </form>
        </div>

        {/* Right Column: System Status */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-5 shadow-sm bg-white">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Database className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">System Health</h2>
            </div>

            <div className="space-y-4">
              {/* Database Health */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-150 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <Database className="w-4 h-4 text-slate-450" />
                  <div>
                    <span className="font-bold text-slate-800 block">Supabase PostgreSQL</span>
                    <span className="text-[10px] text-slate-400 font-semibold">Prisma Client binding</span>
                  </div>
                </div>
                {dbStatus === 'checking' ? (
                  <Loader className="w-4 h-4 animate-spin text-slate-400" />
                ) : dbStatus === 'connected' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-250 font-bold uppercase tracking-wider">
                    Connected
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-250 font-bold uppercase tracking-wider">
                    In-Memory Fallback
                  </span>
                )}
              </div>

              {/* API Diagnostics */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-150 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-slate-450" />
                  <div>
                    <span className="font-bold text-slate-800 block">Next.js Server APIs</span>
                    <span className="text-[10px] text-slate-400 font-semibold">Stats diagnostics endpoint</span>
                  </div>
                </div>
                {apiStatus === 'checking' ? (
                  <Loader className="w-4 h-4 animate-spin text-slate-400" />
                ) : apiStatus === 'active' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-250 font-bold uppercase tracking-wider">
                    Responsive
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-red-50 text-red-750 border border-red-250 font-bold uppercase tracking-wider">
                    Unreachable
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Help card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50/50 to-indigo-50/50 border border-blue-100/60 shadow-sm flex gap-3 text-xs leading-relaxed">
            <HelpCircle className="w-5 h-5 text-blue-600 shrink-0" />
            <div>
              <span className="font-bold text-slate-800 block">Need Help?</span>
              <p className="text-slate-650 mt-1 font-medium">
                Verify your database variables inside the root `.env` file if connection errors persist. Ensure local headless Playwright works for automated web crawling.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
