'use client';

import { useState, useEffect } from 'react';
import {
  Sparkles,
  Loader2,
  Check,
  Copy,
  ExternalLink,
  Send,
  Zap,
  TrendingUp,
  ShieldAlert,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Key,
  Sliders,
  ShieldCheck,
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import { generateDeterministicLeadProfile, type LeadProfileIntelligence, type OfferedServiceRecommendation } from '@/lib/ai/ai-gateway';

interface AIGatewayCardProps {
  lead: LeadRecord;
  onUpdateLead?: (updatedLead: LeadRecord) => void;
  compact?: boolean;
}

export function AIGatewayCard({ lead, onUpdateLead, compact = false }: AIGatewayCardProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIntro, setCopiedIntro] = useState(false);
  const [copiedHookIdx, setCopiedHookIdx] = useState<number | null>(null);
  const [expandedServices, setExpandedServices] = useState<Record<number, boolean>>({});
  const [keySettingsOpen, setKeySettingsOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string>('');
  const [keyInput, setKeyInput] = useState<string>('');
  const [keySaveSuccess, setKeySaveSuccess] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('AI_GATEWAY_KEY') || localStorage.getItem('NVIDIA_API_KEY') || '';
      setActiveKey(stored);
      setKeyInput(stored);
    }
  }, []);

  const detectProviderName = (key: string): string => {
    if (!key) return 'Grounded AI Engine';
    if (key.startsWith('gsk_')) return 'Groq (Llama 3.3 70B)';
    if (key.startsWith('AIzaSy')) return 'Gemini (1.5 Flash)';
    if (key.startsWith('sk-or-')) return 'OpenRouter (Llama 3.3)';
    if (key.startsWith('sk-')) return 'OpenAI (GPT-4o-mini)';
    if (key.startsWith('nvapi-')) return 'NVIDIA NIM (Nemotron-70B)';
    return 'Custom AI Gateway';
  };

  // Construct high-quality intelligence profile with instant deterministic matching
  const getInitialIntel = (): LeadProfileIntelligence => {
    const fallback = generateDeterministicLeadProfile(lead);
    const existingServices = lead.offeredServices as OfferedServiceRecommendation[] | undefined;
    const services = (existingServices && existingServices.length > 0)
      ? existingServices
      : fallback.recommendedServices;

    // Filter out any corrupted generic template text
    const isCorrupt = lead.summary && (
      lead.summary.includes('residential and commercial') ||
      lead.summary.includes('dedicated practice') ||
      lead.summary.includes('across the metropolitan area')
    );

    const safeIntro = (lead.summary && !isCorrupt) ? lead.summary : fallback.intro;

    return {
      leadId: lead.id,
      businessName: lead.businessName,
      intro: safeIntro,
      recommendedServices: services,
      strengths: fallback.strengths,
      opportunityGaps: fallback.opportunityGaps,
      primaryOutreachAngle: fallback.primaryOutreachAngle,
      modelUsed: (lead.summary && !isCorrupt) ? 'AI Gateway Synced' : 'AI Gateway Grounded',
      analyzedAt: lead.updatedAt || new Date().toISOString(),
    };
  };

  const [intelligence, setIntelligence] = useState<LeadProfileIntelligence>(getInitialIntel);

  useEffect(() => {
    setIntelligence(getInitialIntel());
  }, [lead.id, lead.summary, lead.offeredServices]);

  const handleSaveApiKey = () => {
    const trimmed = keyInput.trim();
    if (typeof window !== 'undefined') {
      if (trimmed) {
        localStorage.setItem('AI_GATEWAY_KEY', trimmed);
        setActiveKey(trimmed);
      } else {
        localStorage.removeItem('AI_GATEWAY_KEY');
        setActiveKey('');
      }
    }
    setKeySaveSuccess(true);
    setTimeout(() => {
      setKeySaveSuccess(false);
      setKeySettingsOpen(false);
    }, 1500);

    // Immediately trigger real-time AI profiling with this new key
    if (trimmed) {
      setTimeout(() => {
        handleProfileLeadWithKey(trimmed);
      }, 200);
    }
  };

  const handleProfileLeadWithKey = async (overrideKey?: string) => {
    setLoading(true);
    setError(null);

    try {
      const storedKey =
        overrideKey ||
        (typeof window !== 'undefined'
          ? localStorage.getItem('AI_GATEWAY_KEY') || localStorage.getItem('NVIDIA_API_KEY') || undefined
          : undefined);

      const res = await fetch('/api/ai/lead-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'profile_single',
          leadId: lead.id,
          lead,
          apiKey: storedKey,
          saveToLead: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to profile lead');

      setIntelligence(data.intelligence);
      if (data.lead && onUpdateLead) {
        onUpdateLead(data.lead);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profiling failed');
    } finally {
      setLoading(false);
    }
  };

  const handleProfileLead = () => handleProfileLeadWithKey();

  const copyToClipboard = (text: string, type: 'intro' | 'hook', index?: number) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      if (type === 'intro') {
        setCopiedIntro(true);
        setTimeout(() => setCopiedIntro(false), 2000);
      } else if (index !== undefined) {
        setCopiedHookIdx(index);
        setTimeout(() => setCopiedHookIdx(null), 2000);
      }
    }
  };

  const toggleExpand = (idx: number) => {
    setExpandedServices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div
      style={{
        background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0.01) 100%)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '16px',
        padding: compact ? '16px' : '20px',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.36)',
      }}
    >
      {/* Decorative subtle ambient gradient glow */}
      <div
        style={{
          position: 'absolute',
          top: '-40px',
          right: '-40px',
          width: '160px',
          height: '160px',
          background: 'radial-gradient(circle, rgba(155, 135, 255, 0.15) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #9b87ff 0%, #6e56cf 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 12px rgba(155, 135, 255, 0.4)',
            }}
          >
            <Sparkles size={15} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <strong style={{ fontSize: '13px', color: '#fff', letterSpacing: '-0.01em' }}>
                AI Gateway Intelligence
              </strong>
              <span
                style={{
                  fontSize: '10px',
                  fontFamily: 'monospace',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  background: 'rgba(155, 135, 255, 0.15)',
                  color: '#c4b5fd',
                  border: '1px solid rgba(155, 135, 255, 0.3)',
                }}
              >
                {intelligence?.modelUsed || 'AI Gateway'}
              </span>
            </div>
            <p style={{ fontSize: '11px', color: '#94a3b8', margin: 0 }}>
              Profile analysis &amp; service matchmaking
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setKeySettingsOpen(!keySettingsOpen)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 500,
              padding: '6px 12px',
              borderRadius: '999px',
              border: activeKey ? '1px solid rgba(52, 211, 153, 0.4)' : '1px solid rgba(255, 255, 255, 0.15)',
              background: activeKey ? 'rgba(52, 211, 153, 0.1)' : 'rgba(255, 255, 255, 0.05)',
              color: activeKey ? '#34d399' : '#cbd5e1',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Configure Live AI Gateway Provider Key"
          >
            {activeKey ? (
              <>
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#34d399',
                    boxShadow: '0 0 6px #34d399',
                  }}
                />
                <span>Live: {detectProviderName(activeKey).split(' ')[0]}</span>
                <Sliders size={11} style={{ opacity: 0.7 }} />
              </>
            ) : (
              <>
                <Key size={12} color="#c4b5fd" />
                <span>Connect Live AI Key</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleProfileLead}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              padding: '7px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              background: loading ? 'rgba(255, 255, 255, 0.1)' : '#ffffff',
              color: loading ? '#cdd5e0' : '#121316',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
            }}
          >
            {loading ? (
              <>
                <Loader2 size={13} className="spin" />
                <span>Analyzing Profile…</span>
              </>
            ) : (
              <>
                <Zap size={13} fill="currentColor" />
                <span>{intelligence ? 'Re-analyze with AI Gateway' : 'Profile with AI Gateway'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Key Settings Drawer */}
      {keySettingsOpen && (
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.85)',
            border: '1px solid rgba(155, 135, 255, 0.3)',
            borderRadius: '12px',
            padding: '14px',
            marginBottom: '16px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Key size={14} color="#9b87ff" />
              <strong style={{ fontSize: '12px', color: '#fff' }}>Connect Live AI Gateway Provider</strong>
            </div>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>
              Active: <span style={{ color: activeKey ? '#34d399' : '#f59e0b', fontWeight: 600 }}>{detectProviderName(activeKey)}</span>
            </span>
          </div>

          <p style={{ fontSize: '11px', color: '#94a3b8', margin: '0 0 10px', lineHeight: '1.4' }}>
            Paste any API key below. The AI Gateway automatically routes to your provider (Groq <code style={{ color: '#c4b5fd' }}>gsk_</code>, Gemini <code style={{ color: '#c4b5fd' }}>AIzaSy</code>, OpenAI <code style={{ color: '#c4b5fd' }}>sk-</code>, or NVIDIA <code style={{ color: '#c4b5fd' }}>nvapi-</code>) for 100% authentic live LLM profiling.
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Paste gsk_..., AIzaSy..., sk-..., or nvapi-... key"
              style={{
                flex: 1,
                background: 'rgba(0, 0, 0, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '8px',
                padding: '7px 10px',
                fontSize: '12px',
                color: '#fff',
                fontFamily: 'monospace',
                outline: 'none',
              }}
            />
            <button
              type="button"
              onClick={handleSaveApiKey}
              style={{
                background: '#9b87ff',
                color: '#0f172a',
                border: 'none',
                borderRadius: '8px',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              {keySaveSuccess ? <Check size={13} /> : <Zap size={13} fill="currentColor" />}
              <span>{keySaveSuccess ? 'Saved!' : 'Save & Run'}</span>
            </button>
            {activeKey && (
              <button
                type="button"
                onClick={() => {
                  setKeyInput('');
                  if (typeof window !== 'undefined') localStorage.removeItem('AI_GATEWAY_KEY');
                  setActiveKey('');
                }}
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '8px',
                  padding: '7px 10px',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
                title="Disconnect Key"
              >
                Clear
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '12px', fontSize: '10px', color: '#64748b' }}>
            <span>Free keys:</span>
            <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: '#93c5fd', textDecoration: 'underline' }}>
              Groq (Fast Llama 3.3)
            </a>
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{ color: '#93c5fd', textDecoration: 'underline' }}>
              Google Gemini (Free)
            </a>
            <a href="https://build.nvidia.com" target="_blank" rel="noreferrer" style={{ color: '#93c5fd', textDecoration: 'underline' }}>
              NVIDIA NIM
            </a>
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#fca5a5',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            marginBottom: '14px',
          }}
        >
          {error}
        </div>
      )}

      {/* Main Content */}
      {!intelligence && !loading ? (
        <div
          style={{
            padding: '24px 16px',
            textAlign: 'center',
            background: 'rgba(0, 0, 0, 0.2)',
            borderRadius: '12px',
            border: '1px dashed rgba(255, 255, 255, 0.1)',
          }}
        >
          <Sparkles size={24} style={{ color: '#9b87ff', margin: '0 auto 8px', opacity: 0.8 }} />
          <h4 style={{ fontSize: '13px', color: '#fff', marginBottom: '4px' }}>
            No AI Gateway Profile Generated Yet
          </h4>
          <p style={{ fontSize: '12px', color: '#94a3b8', maxWidth: '380px', margin: '0 auto 12px' }}>
            Submit this lead's profile to the AI Gateway to evaluate what services we can offer them and
            generate an executive introduction.
          </p>
          <button
            type="button"
            onClick={handleProfileLead}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 600,
              background: 'rgba(155, 135, 255, 0.15)',
              color: '#d8b4fe',
              border: '1px solid rgba(155, 135, 255, 0.3)',
              cursor: 'pointer',
            }}
          >
            Run Profile Analysis Now
          </button>
        </div>
      ) : null}

      {intelligence ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* 1. Short Business Intro */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '10px',
              padding: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '6px',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#94a3b8',
                  fontWeight: 600,
                }}
              >
                Short Business Intro
              </span>
              {intelligence.intro && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(intelligence.intro, 'intro')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: copiedIntro ? '#34d399' : '#94a3b8',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    padding: '2px 6px',
                    borderRadius: '4px',
                  }}
                  title="Copy intro to clipboard"
                >
                  {copiedIntro ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedIntro ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>
            <p
              style={{
                fontSize: '13px',
                color: '#e2e8f0',
                lineHeight: '1.6',
                margin: 0,
                fontStyle: 'italic',
              }}
            >
              &ldquo;{intelligence.intro || 'Generating intro…'}&rdquo;
            </p>
          </div>

          {/* 2. Recommended Services We Can Offer */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <TrendingUp size={14} color="#60a5fa" />
                <span
                  style={{
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: '#94a3b8',
                    fontWeight: 600,
                  }}
                >
                  Services We Can Offer ({intelligence.recommendedServices.length})
                </span>
              </div>
              <span style={{ fontSize: '11px', color: '#64748b' }}>Ranked by Opportunity Fit</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {intelligence.recommendedServices.map((service, idx) => {
                const isExpanded = Boolean(expandedServices[idx]);
                return (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.07)',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      transition: 'border-color 0.2s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '6px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '13px', color: '#fff' }}>{service.serviceName}</strong>
                          <span
                            style={{
                              fontSize: '10px',
                              padding: '1px 7px',
                              borderRadius: '999px',
                              background: 'rgba(52, 211, 153, 0.15)',
                              color: '#34d399',
                              border: '1px solid rgba(52, 211, 153, 0.3)',
                              fontWeight: 600,
                            }}
                          >
                            {service.fitScore}% Match
                          </span>
                          <span
                            style={{
                              fontSize: '10px',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background: 'rgba(255, 255, 255, 0.06)',
                              color: '#cbd5e1',
                            }}
                          >
                            {service.category}
                          </span>
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: '11px',
                          fontFamily: 'monospace',
                          color: '#facc15',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {service.estimatedValue}
                      </span>
                    </div>

                    {/* Why Needed / Profile Gaps */}
                    <p
                      style={{
                        fontSize: '12px',
                        color: '#94a3b8',
                        lineHeight: '1.45',
                        margin: '0 0 8px 0',
                      }}
                    >
                      <span style={{ color: '#cbd5e1', fontWeight: 500 }}>Why needed: </span>
                      {service.whyNeeded}
                    </p>

                    {/* Tailored Pitch Hook */}
                    <div
                      style={{
                        background: 'rgba(0, 0, 0, 0.25)',
                        border: '1px solid rgba(255, 255, 255, 0.05)',
                        borderRadius: '6px',
                        padding: '8px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: '#d8b4fe', fontStyle: 'italic', lineHeight: '1.4' }}>
                        &ldquo;{service.pitchHook}&rdquo;
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(service.pitchHook, 'hook', idx)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: copiedHookIdx === idx ? '#34d399' : '#94a3b8',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '10px',
                            padding: '2px 5px',
                            borderRadius: '4px',
                          }}
                          title="Copy pitch hook"
                        >
                          {copiedHookIdx === idx ? <Check size={11} /> : <Copy size={11} />}
                          <span>{copiedHookIdx === idx ? 'Copied' : 'Copy'}</span>
                        </button>
                        <a
                          href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&service=${encodeURIComponent(service.serviceName)}&hook=${encodeURIComponent(service.pitchHook)}`}
                          style={{
                            color: '#94a3b8',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '10px',
                            padding: '2px 5px',
                            textDecoration: 'none',
                          }}
                          title="Compose email with this service pitch"
                        >
                          <Send size={11} />
                          <span>Pitch</span>
                        </a>
                      </div>
                    </div>

                    {/* Deliverables toggle */}
                    {service.deliverables && service.deliverables.length > 0 && (
                      <div style={{ marginTop: '6px' }}>
                        <button
                          type="button"
                          onClick={() => toggleExpand(idx)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#64748b',
                            fontSize: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          {isExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                          <span>{isExpanded ? 'Hide Deliverables' : `View Deliverables (${service.deliverables.length})`}</span>
                        </button>
                        {isExpanded && (
                          <ul
                            style={{
                              margin: '6px 0 0 16px',
                              padding: 0,
                              fontSize: '11px',
                              color: '#94a3b8',
                              lineHeight: '1.5',
                            }}
                          >
                            {service.deliverables.map((item, dIdx) => (
                              <li key={dIdx}>{item}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Strengths & Gaps (if present) */}
          {(intelligence.strengths.length > 0 || intelligence.opportunityGaps.length > 0) && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                marginTop: '4px',
              }}
            >
              {intelligence.strengths.length > 0 && (
                <div
                  style={{
                    background: 'rgba(52, 211, 153, 0.04)',
                    border: '1px solid rgba(52, 211, 153, 0.15)',
                    borderRadius: '8px',
                    padding: '10px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '10px',
                      textTransform: 'uppercase',
                      color: '#34d399',
                      fontWeight: 600,
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    Observed Strengths
                  </span>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: '14px',
                      fontSize: '11px',
                      color: '#cbd5e1',
                      lineHeight: '1.4',
                    }}
                  >
                    {intelligence.strengths.map((str, sIdx) => (
                      <li key={sIdx}>{str}</li>
                    ))}
                  </ul>
                </div>
              )}

              {intelligence.opportunityGaps.length > 0 && (
                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.04)',
                    border: '1px solid rgba(239, 68, 68, 0.15)',
                    borderRadius: '8px',
                    padding: '10px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '10px',
                      textTransform: 'uppercase',
                      color: '#f87171',
                      fontWeight: 600,
                      display: 'block',
                      marginBottom: '4px',
                    }}
                  >
                    Identified Gaps
                  </span>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: '14px',
                      fontSize: '11px',
                      color: '#cbd5e1',
                      lineHeight: '1.4',
                    }}
                  >
                    {intelligence.opportunityGaps.map((gap, gIdx) => (
                      <li key={gIdx}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
