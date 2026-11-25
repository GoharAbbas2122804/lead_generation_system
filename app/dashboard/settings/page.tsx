'use client';

import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Database, Globe2, KeyRound, Loader2, Save, ShieldCheck, Sparkles } from 'lucide-react';

export default function SettingsPage() {
  const [nvidiaKey, setNvidiaKey] = useState('');
  const [aiGatewayKey, setAiGatewayKey] = useState('');
  const [hfToken, setHfToken] = useState('');
  const [hfSpaceUrl, setHfSpaceUrl] = useState('');
  const [hfModel, setHfModel] = useState('meta-llama/Llama-3.1-8B-Instruct');
  const [resendKey, setResendKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('outreach@resend.dev');
  const [hunterKey, setHunterKey] = useState('');
  const [apolloKey, setApolloKey] = useState('');
  const [serpKey, setSerpKey] = useState('');
  const [proxyList, setProxyList] = useState('');
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'fallback'>('checking');
  const [apiStatus, setApiStatus] = useState<'checking' | 'active' | 'error'>('checking');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNvidiaKey(localStorage.getItem('NVIDIA_API_KEY') || '');
      setAiGatewayKey(localStorage.getItem('AI_GATEWAY_KEY') || '');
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

  const saveSettings = (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      localStorage.setItem('NVIDIA_API_KEY', nvidiaKey.trim());
      localStorage.setItem('AI_GATEWAY_KEY', aiGatewayKey.trim());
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

          <div>
            <label className="field-label" htmlFor="aiGatewayKey">
              AI Gateway Key
            </label>
            <input
              id="aiGatewayKey"
              type="password"
              value={aiGatewayKey}
              onChange={(event) => setAiGatewayKey(event.target.value)}
              placeholder="vck_… or custom gateway token"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="nvidiaKey">
              NVIDIA NIM key
            </label>
            <input
              id="nvidiaKey"
              type="password"
              value={nvidiaKey}
              onChange={(event) => setNvidiaKey(event.target.value)}
              placeholder="nvapi-…"
            />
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
            <div>
              <label className="field-label" htmlFor="apolloKey">
                Apollo.io API key
              </label>
              <input
                id="apolloKey"
                type="password"
                value={apolloKey}
                onChange={(event) => setApolloKey(event.target.value)}
                placeholder="Apollo people enrichment key"
              />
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
