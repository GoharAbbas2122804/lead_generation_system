'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, Trash2, X, AlertTriangle } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface LeadVerifyResultItem {
  leadId: string;
  businessName: string;
  isEmailVerified: boolean;
  primaryEmail: string;
  removedEmails: Array<{ email: string; reason: string }>;
  profiled: boolean;
  offeredServicesCount: number;
  error?: string;
}

interface LeadVerifySummary {
  count: number;
  verifiedCount: number;
  unverifiedCount: number;
  emailsRemovedCount: number;
  profiledCount: number;
  failedCount: number;
  results: LeadVerifyResultItem[];
  message: string;
}

export function LeadVerifyDialog({
  leads,
  isOpen,
  onClose,
  onComplete,
}: {
  leads: LeadRecord[];
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [mode, setMode] = useState<'unverified' | 'all'>('unverified');
  const [limit, setLimit] = useState(25);
  const [skipSmtpSocket, setSkipSmtpSocket] = useState(false);
  const [runAiProfile, setRunAiProfile] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<LeadVerifySummary | null>(null);

  if (!isOpen) return null;

  const unverifiedTotal = leads.filter((l) => !l.isEmailVerified).length;
  const targetPreview = Math.min(limit, mode === 'unverified' ? unverifiedTotal : leads.length);

  const handleRun = async () => {
    setRunning(true);
    setError('');
    setSummary(null);
    try {
      const apiKey = typeof window !== 'undefined' ? window.localStorage.getItem('NVIDIA_API_KEY') || undefined : undefined;
      const res = await fetch('/api/leads/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          limit,
          skipSmtpSocket,
          runAiProfile,
          apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Verification failed.');
      }
      setSummary(data as LeadVerifySummary);
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(4px)',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#111113',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '16px',
          padding: '22px',
          color: '#f4f4f5',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck size={18} color="#34d399" />
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>Verify &amp; Profile CRM Leads</h2>
              <p style={{ fontSize: '12px', color: '#a1a1aa', margin: '2px 0 0' }}>
                Strip dummy emails, run DNS MX + SMTP handshake, and optionally build AI profiles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verify dialog"
            style={{ background: 'transparent', border: 'none', color: '#a1a1aa', cursor: 'pointer', padding: '4px' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={{ display: 'grid', gap: '6px', fontSize: '12px', color: '#d4d4d8' }}>
              <span>Target scope</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'unverified' | 'all')}
                disabled={running}
                style={{
                  background: '#18181b',
                  color: '#f4f4f5',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  fontSize: '13px',
                }}
              >
                <option value="unverified">Unverified leads only ({unverifiedTotal})</option>
                <option value="all">All CRM leads ({leads.length})</option>
              </select>
            </label>

            <label style={{ display: 'grid', gap: '6px', fontSize: '12px', color: '#d4d4d8' }}>
              <span>Batch limit</span>
              <input
                type="number"
                min={1}
                max={100}
                value={limit}
                onChange={(e) => setLimit(Math.max(1, Math.min(100, Number(e.target.value) || 25)))}
                disabled={running}
                style={{
                  background: '#18181b',
                  color: '#f4f4f5',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  fontSize: '13px',
                }}
              />
            </label>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#e4e4e7', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={runAiProfile}
              onChange={(e) => setRunAiProfile(e.target.checked)}
              disabled={running}
            />
            <Sparkles size={14} color="#c084fc" />
            <span>Generate AI profile (who they are, business details, location &amp; offered services)</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#a1a1aa', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={skipSmtpSocket}
              onChange={(e) => setSkipSmtpSocket(e.target.checked)}
              disabled={running}
            />
            <span>Skip SMTP port 25 socket handshake (use DNS MX + dummy/disposable checks only)</span>
          </label>
        </div>

        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '8px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', fontSize: '12px', marginBottom: '14px' }}>
            <AlertTriangle size={14} />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div style={{ marginBottom: '16px', padding: '12px', borderRadius: '10px', background: '#18181b', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', marginBottom: '10px' }}>
              <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <CheckCircle2 size={13} /> {summary.verifiedCount} verified
              </span>
              <span style={{ color: '#fbbf24', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Trash2 size={13} /> {summary.emailsRemovedCount} dummy/invalid email(s) stripped
              </span>
              <span style={{ color: '#c084fc', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={13} /> {summary.profiledCount} AI profile(s)
              </span>
            </div>
            <div style={{ display: 'grid', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
              {summary.results.map((r) => (
                <div
                  key={r.leadId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    fontSize: '12px',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    background: 'rgba(255,255,255,0.03)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: '#f4f4f5', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.businessName}
                    </div>
                    <div style={{ color: '#a1a1aa', fontSize: '11px' }}>
                      {r.error ? r.error : r.primaryEmail || 'No valid email remained'}
                      {r.removedEmails.length > 0 ? ` · stripped ${r.removedEmails.length}` : ''}
                      {r.profiled ? ` · ${r.offeredServicesCount} services` : ''}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      color: r.error ? '#fca5a5' : r.isEmailVerified ? '#34d399' : '#fbbf24',
                      border: `1px solid ${r.error ? 'rgba(248,113,113,0.4)' : r.isEmailVerified ? 'rgba(52,211,153,0.4)' : 'rgba(251,191,36,0.4)'}`,
                    }}
                  >
                    {r.error ? 'error' : r.isEmailVerified ? 'verified' : 'unverified'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'transparent',
              color: '#d4d4d8',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={running || targetPreview === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              border: '1px solid rgba(52,211,153,0.45)',
              background: running ? 'rgba(52,211,153,0.1)' : 'rgba(52,211,153,0.18)',
              color: '#34d399',
              fontSize: '13px',
              fontWeight: 600,
              cursor: running || targetPreview === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            {running ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            <span>{running ? 'Verifying...' : `Run on ${targetPreview} lead(s)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
