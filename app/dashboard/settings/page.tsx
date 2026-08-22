'use client';

import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Database, Globe2, KeyRound, Loader2, Save, ShieldCheck } from 'lucide-react';

export default function SettingsPage() {
  const [nvidiaKey, setNvidiaKey] = useState('');
  const [resendKey, setResendKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('outreach@resend.dev');
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'fallback'>('checking');
  const [apiStatus, setApiStatus] = useState<'checking' | 'active' | 'error'>('checking');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNvidiaKey(localStorage.getItem('NVIDIA_API_KEY') || '');
      setResendKey(localStorage.getItem('RESEND_API_KEY') || '');
      setSenderEmail(localStorage.getItem('SENDER_EMAIL') || 'outreach@resend.dev');
    }, 0);
    const health = window.setTimeout(async () => {
      try { const response = await fetch('/api/stats', { cache: 'no-store' }); setApiStatus(response.ok ? 'active' : 'error'); setDbStatus(response.ok ? 'connected' : 'fallback'); }
      catch { setApiStatus('error'); setDbStatus('fallback'); }
    }, 0);
    return () => { window.clearTimeout(timer); window.clearTimeout(health); };
  }, []);

  const saveSettings = (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setSaved(false);
    try { localStorage.setItem('NVIDIA_API_KEY', nvidiaKey.trim()); localStorage.setItem('RESEND_API_KEY', resendKey.trim()); localStorage.setItem('SENDER_EMAIL', senderEmail.trim()); setSaved(true); window.setTimeout(() => setSaved(false), 2400); }
    finally { setSaving(false); }
  };

  const statusLabel = (status: string) => status === 'checking' ? 'Checking' : status === 'connected' || status === 'active' ? 'Operational' : status === 'fallback' ? 'Memory fallback' : 'Unavailable';
  return <div className="page-stack"><section className="page-heading" data-reveal="title"><div><p className="eyebrow" data-reveal="eyebrow">Workspace / configuration</p><h1>Keep the engine tuned.</h1><p data-reveal="body">Manage local overrides and inspect the health of the systems behind your lead workflow.</p></div><span className="live-badge" data-reveal="actions"><span className="status-dot" />Private workspace</span></section><section className="settings-layout" data-scroll-reveal><form className="surface-card settings-form" onSubmit={saveSettings}><div className="card-heading"><div><p className="eyebrow">Delivery controls</p><h2>API overrides</h2></div><KeyRound size={17} className="text-[#9b87ff]" /></div><p className="settings-note">Values are stored in this browser only. Server-side environment variables remain the secure production source of truth.</p><label className="field-label" htmlFor="nvidiaKey">NVIDIA NIM key</label><input id="nvidiaKey" type="password" value={nvidiaKey} onChange={(event) => setNvidiaKey(event.target.value)} placeholder="nvapi-…" /><label className="field-label" htmlFor="resendKey">Resend API key</label><input id="resendKey" type="password" value={resendKey} onChange={(event) => setResendKey(event.target.value)} placeholder="re_…" /><label className="field-label" htmlFor="senderEmail">Sender email</label><input id="senderEmail" type="email" value={senderEmail} onChange={(event) => setSenderEmail(event.target.value)} placeholder="outreach@example.com" /><div className="settings-actions">{saved && <span className="save-status"><CheckCircle2 size={14} />Saved locally</span>}<button className="button-primary" type="submit" disabled={saving}>{saving ? <Loader2 className="spin" size={15} /> : <Save size={15} />}{saving ? 'Saving…' : 'Save overrides'}</button></div></form><div className="settings-side"><section className="surface-card health-card"><div className="card-heading"><div><p className="eyebrow">Observability</p><h2>System health</h2></div><ShieldCheck size={17} className="text-[#66e0b1]" /></div><div className="health-list"><div><span><Database size={15} />Data layer</span><b className={dbStatus === 'connected' ? 'health-good' : 'health-warn'}>{statusLabel(dbStatus)}</b></div><div><span><Globe2 size={15} />API routes</span><b className={apiStatus === 'active' ? 'health-good' : apiStatus === 'error' ? 'health-bad' : 'health-warn'}>{statusLabel(apiStatus)}</b></div><div><span><KeyRound size={15} />Local overrides</span><b className="health-good">Available</b></div></div></section><section className="surface-card privacy-card"><p className="eyebrow">Trust layer</p><h2>Good data beats more data.</h2><p>LeadPilot never guesses contact addresses when enrichment fails. Empty is safer than invented—and every export keeps that distinction intact.</p></section></div></section></div>;
}
