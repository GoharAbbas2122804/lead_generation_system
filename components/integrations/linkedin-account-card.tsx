'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  KeyRound,
  LogOut,
  Lock,
  ExternalLink,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

interface LinkedInStatus {
  connected: boolean;
  email?: string;
  name?: string;
  status: 'connected' | 'disconnected' | 'expired';
  connectedAt?: string;
  maskedCookie?: string;
}

export function LinkedInAccountCard({ onStatusChange }: { onStatusChange?: (status: LinkedInStatus) => void }) {
  const [status, setStatus] = useState<LinkedInStatus>({ connected: false, status: 'disconnected' });
  const [loading, setLoading] = useState(true);
  const [isOpenModal, setIsOpenModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'cookie' | 'login'>('cookie');

  // Login Form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // 2FA Challenge
  const [requires2FA, setRequires2FA] = useState(false);
  const [challengeId, setChallengeId] = useState('');
  const [challengeMsg, setChallengeMsg] = useState('');
  const [pin, setPin] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);

  // Manual Cookie
  const [manualCookie, setManualCookie] = useState('');
  const [cookieEmail, setCookieEmail] = useState('');
  const [cookieSubmitting, setCookieSubmitting] = useState(false);
  const [interactiveSubmitting, setInteractiveSubmitting] = useState(false);
  const [hasCredentialApi, setHasCredentialApi] = useState(false);

  // Live Testing State
  const [testingLive, setTestingLive] = useState(false);
  const [testResult, setTestResult] = useState<{ valid: boolean; message: string; latencyMs?: number } | null>(null);

  // Check for Password Manager / Credential Management API support & mounting
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined' && 'credentials' in navigator && Boolean(navigator.credentials?.get)) {
      setHasCredentialApi(true);
    }
  }, []);

  const handleTestLiveConnection = async () => {
    setTestingLive(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/integrations/linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test' }),
      });
      const data = await res.json();
      if (data.valid) {
        setTestResult({
          valid: true,
          message: `Active & Verified (${data.latencyMs}ms) — Profile: ${data.name || 'LinkedIn Member'}`,
          latencyMs: data.latencyMs,
        });
      } else {
        setTestResult({
          valid: false,
          message: data.error || 'LinkedIn session expired or rejected.',
          latencyMs: data.latencyMs,
        });
      }
    } catch (e: any) {
      setTestResult({
        valid: false,
        message: e.message || 'Validation request failed.',
      });
    } finally {
      setTestingLive(false);
    }
  };

  const handleInteractiveLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('Opening LinkedIn window on your desktop. Please sign in there...');
    setInteractiveSubmitting(true);

    try {
      const res = await fetch('/api/integrations/linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'interactive' }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(`Connected successfully as ${data.name || 'LinkedIn User'}!`);
        await fetchStatus();
        setTimeout(() => setIsOpenModal(false), 2000);
      } else {
        setErrorMsg(data.error || 'Interactive login was cancelled or timed out.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error launching browser window.');
    } finally {
      setInteractiveSubmitting(false);
    }
  };

  // Autofill from Browser Password Manager / Wallet
  const handleAutofillFromWallet = async () => {
    if (typeof window !== 'undefined' && 'credentials' in navigator && navigator.credentials?.get) {
      try {
        const cred = (await navigator.credentials.get({
          password: true,
          mediation: 'optional',
        } as any)) as any;
        if (cred && cred.id) {
          setEmail(cred.id);
          if (cred.password) {
            setPassword(cred.password);
          }
          setSuccessMsg('Loaded credentials from password manager.');
        }
      } catch (err) {
        // User dismissed prompt or not supported
      }
    }
  };

  // Fetch Status
  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/integrations/linkedin', { cache: 'no-store' });
      if (res.ok) {
        const data: LinkedInStatus = await res.json();
        setStatus(data);
        onStatusChange?.(data);
      }
    } catch {
      setStatus({ connected: false, status: 'disconnected' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/integrations/linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          email: email.trim(),
          password: password.trim(),
        }),
      });
      const data = await res.json();

      if (data.requires2FA) {
        setRequires2FA(true);
        setChallengeId(data.challengeId);
        setChallengeMsg(data.challengeMessage || 'LinkedIn has sent a verification code to your email or phone.');
        return;
      }

      if (data.success) {
        setSuccessMsg(data.name ? `Connected successfully as ${data.name}!` : 'Connected successfully!');
        setEmail('');
        setPassword('');
        await fetchStatus();
        setTimeout(() => setIsOpenModal(false), 1500);
      } else {
        setErrorMsg(data.error || 'Login failed. Please verify your credentials.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error connecting to backend.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setPinSubmitting(true);

    try {
      const res = await fetch('/api/integrations/linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify-2fa',
          challengeId,
          pin: pin.trim(),
        }),
      });
      const data = await res.json();

      if (data.success) {
        setSuccessMsg(data.name ? `Verified! Connected as ${data.name}.` : 'Verification successful!');
        setRequires2FA(false);
        setChallengeId('');
        setPin('');
        await fetchStatus();
        setTimeout(() => setIsOpenModal(false), 1500);
      } else {
        setErrorMsg(data.error || 'Invalid PIN code. Please check and try again.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error submitting PIN.');
    } finally {
      setPinSubmitting(false);
    }
  };

  const handleSaveCookie = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setCookieSubmitting(true);

    try {
      const res = await fetch('/api/integrations/linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cookie',
          cookie: manualCookie.trim(),
          email: cookieEmail.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (data.success && data.valid) {
        setSuccessMsg(
          data.name
            ? `✓ Verified Live (${data.latencyMs}ms)! Connected as ${data.name}${data.headline ? ` • ${data.headline}` : ''}`
            : `✓ Verified Live (${data.latencyMs}ms)! LinkedIn connected successfully.`
        );
        setManualCookie('');
        setCookieEmail('');
        await fetchStatus();
        setTimeout(() => setIsOpenModal(false), 2400);
      } else {
        setErrorMsg(data.error || 'LinkedIn rejected this cookie. Please ensure you are logged in and copied the fresh li_at value.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error submitting cookie.');
    } finally {
      setCookieSubmitting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your LinkedIn account?')) return;
    try {
      await fetch('/api/integrations/linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disconnect' }),
      });
      await fetchStatus();
    } catch {}
  };

  return (
    <div className="p-4 rounded-xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#0a66c2]/10 border border-[#0a66c2]/25 flex items-center justify-center text-[#0a66c2] font-bold text-sm">
            in
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2">
              LinkedIn Executive Integration
              {status.connected && (
                <span className="text-[10px] bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30 px-2 py-0.5 rounded-full font-normal">
                  Active
                </span>
              )}
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              In-app authenticated session via Obscura — bypasses Google limits and queries verified profiles
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchStatus}
          disabled={loading}
          className="p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] rounded-lg hover:bg-[var(--surface-obsidian)] transition-colors"
          title="Refresh LinkedIn Status"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Connected State */}
      {status.connected ? (
        <div className="space-y-2">
          <div className="p-3 rounded-lg bg-[var(--signal-emerald)]/10 border border-[var(--signal-emerald)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-[var(--signal-emerald)] shrink-0" />
              <div className="text-xs">
                <span className="font-semibold text-[var(--ink-primary)]">
                  {status.name || status.email || 'Authenticated LinkedIn User'}
                </span>
                <div className="text-[11px] text-[var(--ink-secondary)] flex items-center gap-2 mt-0.5">
                  {status.email && <span>{status.email}</span>}
                  {status.maskedCookie && <span>• Cookie: {status.maskedCookie}</span>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestLiveConnection}
                disabled={testingLive}
                className="px-2.5 py-1 text-xs rounded-md bg-[var(--surface-carbon)] text-[var(--ink-primary)] border border-[var(--surface-hairline)] hover:bg-[var(--surface-obsidian)] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {testingLive ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    <span>Testing...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={12} />
                    <span>Test Connection</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-2.5 py-1 text-xs rounded-md bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)] border border-[var(--signal-crimson)]/30 hover:bg-[var(--signal-crimson)]/15 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut size={12} />
                <span>Disconnect</span>
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`text-[11px] p-2.5 rounded-lg flex items-center gap-2 ${
                testResult.valid
                  ? 'bg-[var(--signal-emerald)]/10 text-[var(--signal-emerald)] border border-[var(--signal-emerald)]/30'
                  : 'bg-[var(--signal-crimson)]/10 text-[var(--signal-crimson)] border border-[var(--signal-crimson)]/30'
              }`}
            >
              {testResult.valid ? (
                <CheckCircle2 size={14} className="text-[var(--signal-emerald)] shrink-0" />
              ) : (
                <XCircle size={14} className="text-[var(--signal-crimson)] shrink-0" />
              )}
              <span>{testResult.message}</span>
              {testResult.latencyMs !== undefined && (
                <span className="ml-auto text-[10px] opacity-70 font-mono">{testResult.latencyMs}ms</span>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Disconnected State */
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)]">
          <div className="text-xs text-[var(--ink-secondary)]">
            <span className="text-[var(--ink-primary)] font-medium block mb-0.5">No LinkedIn session currently attached.</span>
            Sign in in-app with zero downloads or extensions. Obscura securely captures your session cookie.
          </div>
          <button
            type="button"
            onClick={() => {
              setIsOpenModal(true);
              setErrorMsg('');
              setSuccessMsg('');
              handleAutofillFromWallet();
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--signal-emerald)] hover:opacity-95 text-[var(--signal-emerald-ink)] flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-opacity shadow-sm"
          >
            <KeyRound size={13} />
            <span>Connect LinkedIn</span>
          </button>
        </div>
      )}

      {/* Modal Dialog rendered via Portal to prevent any parent form collision */}
      {isOpenModal && mounted && createPortal(
        <div className="fixed inset-0 z-[999999] bg-[var(--ink-primary)]/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] shadow-[var(--elevation-modal)] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[var(--surface-hairline)] flex items-center justify-between bg-[var(--surface-carbon)] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#0a66c2]/10 border border-[#0a66c2]/25 flex items-center justify-center text-[#0a66c2] font-bold text-xs">
                  in
                </div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Connect LinkedIn Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpenModal(false)}
                className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] p-1 rounded-md text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Tabs */}
            {!requires2FA && (
              <div className="flex border-b border-[var(--surface-hairline)] text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('cookie');
                    setErrorMsg('');
                  }}
                  className={`flex-1 py-2.5 font-medium transition-colors cursor-pointer text-center ${
                    activeTab === 'cookie'
                      ? 'text-[var(--signal-emerald)] border-b-2 border-[var(--signal-emerald)] bg-[var(--surface-obsidian)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Option 1: Session Cookie (Instant & Safe)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setErrorMsg('');
                  }}
                  className={`flex-1 py-2.5 font-medium transition-colors cursor-pointer text-center ${
                    activeTab === 'login'
                      ? 'text-[var(--signal-emerald)] border-b-2 border-[var(--signal-emerald)] bg-[var(--surface-obsidian)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Option 2: In-App Password Login
                </button>
              </div>
            )}

            {/* Scrollable Modal Content */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 overscroll-contain">
              {/* Notifications */}
              {errorMsg && (
                <div className="p-3 rounded-lg bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-[var(--signal-crimson)] text-xs flex items-center gap-2">
                  <XCircle size={15} className="shrink-0 text-[var(--signal-crimson)]" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div className="p-3 rounded-lg bg-[var(--signal-emerald)]/10 border border-[var(--signal-emerald)]/30 text-[var(--signal-emerald)] text-xs flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-[var(--signal-emerald)]" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* 2FA PIN Screen */}
              {requires2FA ? (
                <div
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleVerify2FA(e);
                    }
                  }}
                  className="space-y-4"
                >
                  <div className="p-3 rounded-lg bg-[var(--signal-amber)]/10 border border-[var(--signal-amber)]/35 text-[var(--ink-secondary)] text-xs flex items-start gap-2.5">
                    <ShieldCheck size={16} className="text-[var(--signal-amber)] mt-0.5 shrink-0" />
                    <div>
                      <strong className="block text-[var(--ink-primary)] mb-0.5">Two-Factor Authentication Required</strong>
                      {challengeMsg}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-primary)] mb-1">
                      Enter 6-Digit Verification PIN
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      autoFocus
                      required
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="e.g. 849201"
                      className="w-full px-3 py-2 text-center text-lg tracking-widest font-mono rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setRequires2FA(false)}
                      className="px-3 py-2 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleVerify2FA(e);
                      }}
                      disabled={pinSubmitting || !pin.trim()}
                      className="flex-1 py-2 rounded-lg text-xs font-medium bg-[var(--signal-emerald)] hover:opacity-95 text-[var(--signal-emerald-ink)] disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer transition-opacity"
                    >
                      {pinSubmitting ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Verifying PIN with LinkedIn...</span>
                        </>
                      ) : (
                        <span>Submit Verification Code</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : activeTab === 'login' ? (
                /* Tab 1: In-App Login with Wallet / Password Manager Autofill & Real Window Option */
                <div
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleLogin(e);
                    }
                  }}
                  className="space-y-3.5"
                >
                  {/* 1-Click Interactive Login Window Button (Bypasses Cloudflare & Works with All Password Managers) */}
                  <div className="space-y-1.5 p-3 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)]">
                    <button
                      type="button"
                      onClick={handleInteractiveLogin}
                      disabled={interactiveSubmitting}
                      className="w-full py-2.5 px-3 rounded-lg bg-[var(--signal-emerald)] hover:opacity-95 text-[var(--signal-emerald-ink)] font-medium text-xs flex items-center justify-center gap-2 shadow-sm transition-opacity cursor-pointer"
                    >
                      {interactiveSubmitting ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Window Active — Please log in...</span>
                        </>
                      ) : (
                        <>
                          <ExternalLink size={14} />
                          <span>Open Real LinkedIn Window (1-Click & Autofill)</span>
                        </>
                      )}
                    </button>
                    <p className="text-[10px] text-[var(--ink-tertiary)] text-center">
                      Opens real desktop window. Bypasses Cloudflare & autofills saved passwords. Window auto-closes upon login!
                    </p>
                  </div>

                  <div className="flex items-center gap-2 my-1 text-[10px] text-[var(--ink-tertiary)] uppercase tracking-wider">
                    <div className="flex-1 h-px bg-[var(--surface-hairline)]" />
                    <span>Or Sign In Below</span>
                    <div className="flex-1 h-px bg-[var(--surface-hairline)]" />
                  </div>

                  {/* Browser Wallet / Password Manager Quick Fill Button */}
                  {hasCredentialApi && (
                    <button
                      type="button"
                      onClick={handleAutofillFromWallet}
                      className="w-full py-1.5 px-3 rounded-lg bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[11px] text-[var(--ink-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles size={13} className="text-[var(--signal-emerald)]" />
                      <span>Autofill from Browser Password Manager / Wallet</span>
                    </button>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-primary)] mb-1" htmlFor="linkedin-username">
                      LinkedIn Email / Phone
                    </label>
                    <input
                      id="linkedin-username"
                      name="username"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your.email@example.com"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-[var(--ink-primary)]" htmlFor="linkedin-password">
                        LinkedIn Password
                      </label>
                      <span className="text-[10px] text-[var(--ink-tertiary)]">Auto-fills from Google / 1Password / Keychain</span>
                    </div>
                    <input
                      id="linkedin-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleLogin(e);
                    }}
                    disabled={submitting || !email.trim() || !password.trim()}
                    className="w-full py-2.5 rounded-lg text-xs font-medium bg-[var(--signal-emerald)] hover:opacity-95 text-[var(--signal-emerald-ink)] disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer transition-opacity shadow-sm mt-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Logging into LinkedIn via Obscura...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound size={14} />
                        <span>Sign In & Connect Account</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                /* Tab 2: Manual Cookie Insertion */
                <div
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSaveCookie(e);
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div className="p-3 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs text-[var(--ink-secondary)] space-y-2">
                    <div className="flex items-center gap-1.5 text-[var(--ink-primary)] font-semibold text-xs">
                      <CheckCircle2 size={14} className="text-[var(--signal-emerald)]" />
                      <span>How to get your session cookie in 10 seconds:</span>
                    </div>
                    <ol className="space-y-1.5 text-[11px] text-[var(--ink-secondary)] pl-1">
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">1</span>
                        <span>Open <a href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" className="text-[var(--signal-emerald)] underline">linkedin.com</a> in your browser where you are already logged in.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">2</span>
                        <span>Press <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono text-[10px]">F12</kbd> (or right-click anywhere &gt; <b>Inspect</b>).</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">3</span>
                        <span>Go to <b>Application</b> tab &gt; <b>Cookies</b> &gt; <code>https://www.linkedin.com</code>.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">4</span>
                        <span>Find <b><code>li_at</code></b>, double-click its <b>Value</b>, copy, and paste below.</span>
                      </li>
                    </ol>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-primary)] mb-1">Account Email (Optional)</label>
                    <input
                      type="email"
                      value={cookieEmail}
                      onChange={(e) => setCookieEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-primary)] mb-1">
                      LinkedIn <code>li_at</code> Session Cookie
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={manualCookie}
                      onChange={(e) => setManualCookie(e.target.value)}
                      placeholder="AQEDA..."
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--signal-emerald)]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSaveCookie(e);
                    }}
                    disabled={cookieSubmitting || !manualCookie.trim()}
                    className="w-full py-2.5 rounded-lg text-xs font-medium bg-[var(--signal-emerald)] hover:opacity-95 text-[var(--signal-emerald-ink)] disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer transition-opacity shadow-sm mt-2"
                  >
                    {cookieSubmitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Saving Cookie...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={14} />
                        <span>Save LinkedIn Cookie</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
