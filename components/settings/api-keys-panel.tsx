'use client';

import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { LinkedInAccountCard } from '@/components/integrations/linkedin-account-card';

export function ApiKeysPanel() {
  const [hfToken, setHfToken] = useState('');
  const [hfSpaceUrl, setHfSpaceUrl] = useState('');
  const [hfModel, setHfModel] = useState('meta-llama/Llama-3.1-8B-Instruct');
  const [resendKey, setResendKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('outreach@resend.dev');
  const [hunterKey, setHunterKey] = useState('');
  const [apolloKey, setApolloKey] = useState('');
  const [apolloTesting, setApolloTesting] = useState(false);
  const [apolloStatus, setApolloStatus] = useState<{
    valid: boolean;
    message: string;
    latencyMs?: number;
  } | null>(null);
  const [serpKey, setSerpKey] = useState('');
  const [proxyList, setProxyList] = useState('');
  const [proxySyncStatus, setProxySyncStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setHfToken(localStorage.getItem('HF_TOKEN') || '');
    setHfSpaceUrl(localStorage.getItem('HF_SPACE_URL') || '');
    setHfModel(localStorage.getItem('HF_MODEL') || 'meta-llama/Llama-3.1-8B-Instruct');
    setResendKey(localStorage.getItem('RESEND_API_KEY') || '');
    setSenderEmail(localStorage.getItem('SENDER_EMAIL') || 'outreach@resend.dev');
    setHunterKey(localStorage.getItem('HUNTER_API_KEY') || '');
    setApolloKey(localStorage.getItem('APOLLO_API_KEY') || '');
    setSerpKey(localStorage.getItem('SERPAPI_KEY') || '');
    setProxyList(localStorage.getItem('PROXY_LIST') || '');
  }, []);

  const testApolloKey = async () => {
    if (!apolloKey.trim()) {
      setApolloStatus({ valid: false, message: 'Enter an API key first.' });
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
      setApolloStatus({
        valid: Boolean(data.valid),
        message: data.valid ? data.message || 'Connected.' : data.error || 'Invalid key.',
        latencyMs: data.latencyMs,
      });
    } catch (err) {
      setApolloStatus({
        valid: false,
        message: err instanceof Error ? err.message : 'Test failed.',
      });
    } finally {
      setApolloTesting(false);
    }
  };

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setProxySyncStatus(null);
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
        const backendBaseUrl = (process.env.NEXT_PUBLIC_SCRAPER_BACKEND_URL || '').trim().replace(/\/+$/, '');
        if (!backendBaseUrl) {
          setProxySyncStatus({
            ok: false,
            message: 'Saved locally. Set NEXT_PUBLIC_SCRAPER_BACKEND_URL to sync proxies.',
          });
        } else {
          try {
            const res = await fetch(`${backendBaseUrl}/api/proxies/add`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ proxies: proxyList.trim() }),
            });
            setProxySyncStatus(
              res.ok
                ? { ok: true, message: 'Proxies synced.' }
                : { ok: false, message: `Sync failed (HTTP ${res.status}).` }
            );
          } catch {
            setProxySyncStatus({ ok: false, message: 'Proxy sync network error.' });
          }
        }
      }

      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <form className="surface-card settings-form space-y-4" onSubmit={saveSettings}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound size={16} className="text-[var(--signal-emerald)]" />
            <h2 className="font-serif text-lg font-normal text-[var(--ink-primary)]">
              API overrides
            </h2>
          </div>
          <span className="text-[11px] text-[var(--ink-tertiary)]">Browser-only storage</span>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" />
          <span>Production keys stay in server `.env`, never in client storage.</span>
        </div>

        <div className="space-y-3 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-3.5">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-[var(--signal-emerald)]" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              Hugging Face model
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label text-xs" htmlFor="hfSpaceUrl">Space URL</label>
              <input
                id="hfSpaceUrl"
                type="text"
                value={hfSpaceUrl}
                onChange={(e) => setHfSpaceUrl(e.target.value)}
                placeholder="https://user-space.hf.space"
                className="w-full font-mono text-xs"
              />
            </div>
            <div>
              <label className="field-label text-xs" htmlFor="hfToken">Token</label>
              <input
                id="hfToken"
                type="password"
                value={hfToken}
                onChange={(e) => setHfToken(e.target.value)}
                placeholder="hf_..."
                className="w-full text-xs"
              />
            </div>
          </div>
          <div>
            <label className="field-label text-xs" htmlFor="hfModel">Model ID</label>
            <input
              id="hfModel"
              type="text"
              value={hfModel}
              onChange={(e) => setHfModel(e.target.value)}
              className="w-full font-mono text-xs"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                  className="cursor-pointer rounded border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-2 py-0.5 text-[10px] text-[var(--ink-primary)] hover:bg-[var(--surface-void)]"
                >
                  {m.split('/')[1]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="resendKey">Resend API key</label>
            <input
              id="resendKey"
              type="password"
              value={resendKey}
              onChange={(e) => setResendKey(e.target.value)}
              placeholder="re_..."
            />
          </div>
          <div>
            <label className="field-label" htmlFor="senderEmail">Sender email</label>
            <input
              id="senderEmail"
              type="email"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="outreach@example.com"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="hunterKey">Hunter.io key</label>
            <input
              id="hunterKey"
              type="password"
              value={hunterKey}
              onChange={(e) => setHunterKey(e.target.value)}
              placeholder="Domain search key"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="serpKey">SerpApi key</label>
            <input
              id="serpKey"
              type="password"
              value={serpKey}
              onChange={(e) => setSerpKey(e.target.value)}
              placeholder="Google X-Ray key"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] p-3">
          <div className="flex items-center justify-between">
            <label className="field-label text-xs font-semibold text-[var(--ink-primary)]" htmlFor="apolloKey">
              Enrichment API key
            </label>
            <a
              href="https://app.apollo.io/#/settings/integrations/api_keys"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[11px] text-[var(--signal-emerald)] hover:opacity-80"
            >
              <span>Get key</span>
              <ExternalLink size={11} />
            </a>
          </div>
          <div className="flex gap-2">
            <input
              id="apolloKey"
              type="password"
              value={apolloKey}
              onChange={(e) => {
                setApolloKey(e.target.value);
                setApolloStatus(null);
              }}
              placeholder="Paste api_key"
              className="flex-1 font-mono text-xs"
            />
            <button
              type="button"
              onClick={testApolloKey}
              disabled={apolloTesting || !apolloKey.trim()}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--signal-emerald)] px-3 py-1.5 text-xs font-medium text-[var(--signal-emerald-ink)] hover:opacity-90 disabled:opacity-40"
            >
              {apolloTesting ? <Loader2 size={13} className="animate-spin" /> : 'Test'}
            </button>
          </div>
          {apolloStatus && (
            <div
              className={`flex items-center gap-2 rounded-lg border p-2 text-[11px] ${
                apolloStatus.valid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-[var(--signal-crimson)]'
              }`}
            >
              {apolloStatus.valid ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
              <span>{apolloStatus.message}</span>
              {apolloStatus.latencyMs !== undefined && (
                <span className="ml-auto font-mono text-[10px] opacity-75">{apolloStatus.latencyMs}ms</span>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="field-label" htmlFor="proxyList">Proxy pool (one per line)</label>
          <textarea
            id="proxyList"
            rows={3}
            value={proxyList}
            onChange={(e) => {
              setProxyList(e.target.value);
              setProxySyncStatus(null);
            }}
            placeholder="http://user:pass@host:8080"
            className="w-full font-mono text-xs"
          />
          {proxySyncStatus && (
            <p
              className="mt-1 flex items-center gap-1.5 text-[11px]"
              style={{ color: proxySyncStatus.ok ? 'var(--signal-emerald)' : 'var(--signal-amber)' }}
            >
              {proxySyncStatus.ok ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span>{proxySyncStatus.message}</span>
            </p>
          )}
        </div>

        <div className="settings-actions">
          {saved && (
            <span className="save-status">
              <CheckCircle2 size={14} /> Saved
            </span>
          )}
          <button className="button-primary" type="submit" disabled={saving}>
            {saving ? <Loader2 className="spin" size={14} /> : <Save size={14} />}
            {saving ? 'Saving...' : 'Save overrides'}
          </button>
        </div>
      </form>

      <div>
        <LinkedInAccountCard />
      </div>
    </div>
  );
}
