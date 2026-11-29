'use client';

import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Database, Globe2, KeyRound, Loader2, Save, ShieldCheck, Sparkles, XCircle, ExternalLink } from 'lucide-react';
import { LinkedInAccountCard } from '@/components/integrations/linkedin-account-card';

export default function SettingsPage() {
  const [hfToken, setHfToken] = useState('');
  const [hfSpaceUrl, setHfSpaceUrl] = useState('');
  const [hfModel, setHfModel] = useState('meta-llama/Llama-3.1-8B-Instruct');
  const [resendKey, setResendKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('outreach@resend.dev');
  const [hunterKey, setHunterKey] = useState('');
  const [apolloKey, setApolloKey] = useState('');
  const [apolloTesting, setApolloTesting] = useState(false);
  const [apolloStatus, setApolloStatus] = useState<{ valid: boolean; message: string; latencyMs?: number } | null>(null);
  const [serpKey, setSerpKey] = useState('');
  const [proxyList, setProxyList] = useState('');
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'fallback'>('checking');
  const [apiStatus, setApiStatus] = useState<'checking' | 'active' | 'error'>('checking');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHfToken(localStorage.getItem('HF_TOKEN') || '');
      setHfSpaceUrl(localStorage.getItem('HF_SPACE_URL') || '');
      setHfModel(localStorage.getItem('HF_MODEL') || 'meta-llama/Llama-3.1-8B-Instruct');
      setResendKey(localStorage.getItem('RESEND_API_KEY') || '');
      setSenderEmail(localStorage.getItem('SENDER_EMAIL') || 'outreach@resend.dev');
      setHunterKey(localStorage.getItem('HUNTER_API_KEY') || '');
      setApolloKey(localStorage.getItem('APOLLO_API_KEY') || '');
      setSerpKey(localStorage.getItem('SERPAPI_KEY') || '');
      setProxyList(localStorage.getItem('PROXY_LIST') || '');
    }, 0);
    const health = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/stats', { cache: 'no-store' });
        setApiStatus(response.ok ? 'active' : 'error');
        setDbStatus(response.ok ? 'connected' : 'fallback');
      } catch {
        setApiStatus('error');
        setDbStatus('fallback');
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(health);
    };
  }, []);

  const testApolloKey = async () => {
    if (!apolloKey.trim()) {
      setApolloStatus({ valid: false, message: 'Please enter an Apollo.io API key first.' });
      return;
    }
    setApolloTesting(true);
    setApolloStatus(null);
    try {
      const res = await fetch('/api/integrations/apollo/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apolloKey.trim() }),
      });
      const data = await res.json();
      if (data.valid) {
        setApolloStatus({
          valid: true,
          message: data.message || 'Connected to Apollo.io successfully.',
          latencyMs: data.latencyMs,
        });
      } else {
        setApolloStatus({
          valid: false,
          message: data.error || 'Invalid Apollo API key or unauthorized.',
          latencyMs: data.latencyMs,
        });
      }
    } catch (err: unknown) {
      setApolloStatus({
        valid: false,
        message: err instanceof Error ? err.message : 'Network test failed.',
      });
    } finally {
      setApolloTesting(false);
    }
  };

  const saveSettings = (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      localStorage.setItem('HF_TOKEN', hfToken.trim());
      localStorage.setItem('HF_SPACE_URL', hfSpaceUrl.trim());
      localStorage.setItem('HF_MODEL', hfModel.trim());
      localStorage.setItem('RESEND_API_KEY', resendKey.trim());
      localStorage.setItem('SENDER_EMAIL', senderEmail.trim());
      localStorage.setItem('HUNTER_API_KEY', hunterKey.trim());
      localStorage.setItem('APOLLO_API_KEY', apolloKey.trim());
      localStorage.setItem('SERPAPI_KEY', serpKey.trim());
      localStorage.setItem('PROXY_LIST', proxyList.trim());
      if (proxyList.trim()) {
        fetch('http://localhost:4000/api/proxies/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proxies: proxyList.trim() }),
        }).catch(() => {});
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = (status: string) =>
    status === 'checking'
      ? 'Checking'
      : status === 'connected' || status === 'active'
      ? 'Operational'
      : status === 'fallback'
      ? 'Memory fallback'
      : 'Unavailable';

  return (
    <div className="page-stack">
      <section className="page-heading" data-reveal="title">
        <div>
          <p className="eyebrow" data-reveal="eyebrow">
            Workspace / configuration
          </p>
          <h1>Keep the engine tuned.</h1>
          <p data-reveal="body">
            Manage local overrides, Hugging Face Space endpoints, and inspect the health of the systems behind your lead workflow.
          </p>
        </div>
        <span className="live-badge" data-reveal="actions">
          <span className="status-dot" />
          Private workspace
        </span>
      </section>

      <section className="settings-layout" data-scroll-reveal>
        <div className="space-y-4">
          {/* LinkedIn Executive Account Integration */}
          <LinkedInAccountCard />

          <form className="surface-card settings-form space-y-4" onSubmit={saveSettings}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">Delivery & AI Brain Controls</p>
              <h2>API & Space Overrides</h2>
            </div>
            <KeyRound size={17} className="text-[#9b87ff]" />
          </div>

          <p className="settings-note">
            Values are stored in this browser only. Server-side environment variables remain the secure production source of truth.
          </p>

          {/* Hugging Face Space Group */}
          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-purple-400" />
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                Hugging Face Space & Open-Source AI Engine
              </h3>
            </div>

            <div>
              <label className="field-label text-xs" htmlFor="hfSpaceUrl">
                Hugging Face Space URL (optional if using HF Serverless Router)
              </label>
              <input
                id="hfSpaceUrl"
                type="text"
                value={hfSpaceUrl}
                onChange={(event) => setHfSpaceUrl(event.target.value)}
                placeholder="https://your-username-your-space.hf.space"
                className="w-full text-xs font-mono"
              />
              <span className="text-[10px] text-[var(--color-fog-veil)]">
                Leave blank to use Hugging Face Serverless Router API with your token.
              </span>
            </div>

            <div>
              <label className="field-label text-xs" htmlFor="hfToken">
                Hugging Face Token (HF_TOKEN)
              </label>
              <input
                id="hfToken"
                type="password"
                value={hfToken}
                onChange={(event) => setHfToken(event.target.value)}
                placeholder="hf_…"
                className="w-full text-xs"
              />
            </div>

            <div>
              <label className="field-label text-xs" htmlFor="hfModel">
                Open-Source Model ID
              </label>
              <input
                id="hfModel"
                type="text"
                value={hfModel}
                onChange={(event) => setHfModel(event.target.value)}
                placeholder="meta-llama/Llama-3.1-8B-Instruct"
                className="w-full text-xs font-mono"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {[
                  'meta-llama/Llama-3.1-8B-Instruct',
                  'Qwen/Qwen2.5-7B-Instruct',
                  'mistralai/Mistral-7B-Instruct-v0.3',
                  'meta-llama/Llama-3.3-70B-Instruct',
                ].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setHfModel(m)}
                    className="text-[10px] px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-purple-200 border border-purple-500/20 cursor-pointer"
                  >
                    {m.split('/')[1]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 flex items-start gap-2.5">
            <ShieldCheck size={16} className="text-emerald-400 mt-0.5 shrink-0" />
            <div className="text-xs text-slate-300">
              <strong className="text-white block mb-0.5">Server-Side Environment Security</strong>
              Core AI Keys (Groq, NVIDIA NIM, Gemini, OpenAI) are strictly managed via your secure backend <code>.env</code> file. No keys are exposed to the client or browser storage.
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="resendKey">
              Resend API key
            </label>
            <input
              id="resendKey"
              type="password"
              value={resendKey}
              onChange={(event) => setResendKey(event.target.value)}
              placeholder="re_…"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="senderEmail">
              Sender email
            </label>
            <input
              id="senderEmail"
              type="email"
              value={senderEmail}
              onChange={(event) => setSenderEmail(event.target.value)}
              placeholder="outreach@example.com"
            />
          </div>

          <div className="pt-2 border-t border-white/10 space-y-3">
            <p className="text-xs font-semibold text-neutral-300">Waterfall Enrichment &amp; Stealth Proxy Pool</p>
            <div>
              <label className="field-label" htmlFor="hunterKey">
                Hunter.io API key
              </label>
              <input
                id="hunterKey"
                type="password"
                value={hunterKey}
                onChange={(event) => setHunterKey(event.target.value)}
                placeholder="Hunter domain search key"
              />
            </div>
            <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="field-label text-xs font-semibold text-white flex items-center gap-1.5" htmlFor="apolloKey">
                  <span>Apollo.io API Key</span>
                  <span className="text-[10px] text-purple-300 font-normal">(Verified Contacts & Live Enrichment)</span>
                </label>
                <a
                  href="https://app.apollo.io/#/settings/integrations/api_keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1"
                >
                  <span>Get API Key</span>
                  <ExternalLink size={11} />
                </a>
              </div>
              <div className="flex gap-2">
                <input
                  id="apolloKey"
                  type="password"
                  value={apolloKey}
                  onChange={(event) => {
                    setApolloKey(event.target.value);
                    setApolloStatus(null);
                  }}
                  placeholder="Paste your Apollo API key (api_key)"
                  className="flex-1 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={testApolloKey}
                  disabled={apolloTesting || !apolloKey.trim()}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-600/80 hover:bg-purple-600 text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                >
                  {apolloTesting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Test Connection</span>
                  )}
                </button>
              </div>
              {apolloStatus && (
                <div
                  className={`text-[11px] p-2 rounded-lg flex items-center gap-2 ${
                    apolloStatus.valid
                      ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-950/40 text-red-300 border border-red-500/30'
                  }`}
                >
                  {apolloStatus.valid ? (
                    <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle size={14} className="text-red-400 shrink-0" />
                  )}
                  <span>{apolloStatus.message}</span>
                  {apolloStatus.latencyMs !== undefined && (
                    <span className="ml-auto text-[10px] opacity-70">{apolloStatus.latencyMs}ms</span>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className="field-label" htmlFor="serpKey">
                SerpApi key
              </label>
              <input
                id="serpKey"
                type="password"
                value={serpKey}
                onChange={(event) => setSerpKey(event.target.value)}
                placeholder="SerpApi Google X-Ray key"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="proxyList">
                Residential proxy pool (HTTP / SOCKS5, one per line)
              </label>
              <textarea
                id="proxyList"
                rows={3}
                value={proxyList}
                onChange={(event) => setProxyList(event.target.value)}
                placeholder="http://user:pass@proxy-host:8080"
                className="w-full text-xs font-mono"
              />
            </div>
          </div>

          <div className="settings-actions">
            {saved && (
              <span className="save-status">
                <CheckCircle2 size={14} />
                Saved locally
              </span>
            )}
            <button className="button-primary" type="submit" disabled={saving}>
              {saving ? <Loader2 className="spin" size={15} /> : <Save size={15} />}
              {saving ? 'Saving…' : 'Save overrides'}
            </button>
          </div>
        </form>
        </div>

        <div className="settings-side">
          <section className="surface-card health-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Observability</p>
                <h2>System health</h2>
              </div>
              <ShieldCheck size={17} className="text-[#66e0b1]" />
            </div>
            <div className="health-list">
              <div>
                <span>
                  <Database size={15} />
                  Data layer
                </span>
                <b className={dbStatus === 'connected' ? 'health-good' : 'health-warn'}>{statusLabel(dbStatus)}</b>
              </div>
              <div>
                <span>
                  <Globe2 size={15} />
                  API routes
                </span>
                <b className={apiStatus === 'active' ? 'health-good' : apiStatus === 'error' ? 'health-bad' : 'health-warn'}>
                  {statusLabel(apiStatus)}
                </b>
              </div>
              <div>
                <span>
                  <KeyRound size={15} />
                  Local overrides
                </span>
                <b className="health-good">Available</b>
              </div>
            </div>
          </section>

          <section className="surface-card privacy-card">
            <p className="eyebrow">Trust layer</p>
            <h2>Good data beats more data.</h2>
            <p>
              Ghost never guesses contact addresses when enrichment fails. Empty is safer than invented—and every export keeps that distinction intact.
            </p>
          </section>
        </div>
      </section>
    </div>
  );
}
