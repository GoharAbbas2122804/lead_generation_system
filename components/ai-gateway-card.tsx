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
  ShieldCheck,
  MessageSquare,
  AlertTriangle,
  Layers,
  Compass,
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import { generateDeterministicLeadProfile, type LeadProfileIntelligence, type OfferedServiceRecommendation, type SourceArchetypeView } from '@/lib/ai/ai-gateway';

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
  const [copiedOutreachIdx, setCopiedOutreachIdx] = useState<number | null>(null);
  const [selectedOutreachTab, setSelectedOutreachTab] = useState<number>(0);
  const [expandedServices, setExpandedServices] = useState<Record<number, boolean>>({});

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
      modelUsed: (lead.summary && !isCorrupt) ? 'AI Gateway Synced' : fallback.modelUsed,
      analyzedAt: lead.updatedAt || new Date().toISOString(),
      sourceArchetype: fallback.sourceArchetype,
    };
  };

  const [intelligence, setIntelligence] = useState<LeadProfileIntelligence>(getInitialIntel);

  useEffect(() => {
    setIntelligence(getInitialIntel());
    setSelectedOutreachTab(0);
  }, [lead.id, lead.summary, lead.offeredServices]);

  const handleProfileLead = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/lead-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'profile_single',
          leadId: lead.id,
          lead,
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

  const copyToClipboard = (text: string, type: 'intro' | 'hook' | 'outreach', index?: number) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      if (type === 'intro') {
        setCopiedIntro(true);
        setTimeout(() => setCopiedIntro(false), 2000);
      } else if (type === 'hook' && index !== undefined) {
        setCopiedHookIdx(index);
        setTimeout(() => setCopiedHookIdx(null), 2000);
      } else if (type === 'outreach' && index !== undefined) {
        setCopiedOutreachIdx(index);
        setTimeout(() => setCopiedOutreachIdx(null), 2000);
      }
    }
  };

  const toggleExpand = (idx: number) => {
    setExpandedServices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const archetype = intelligence?.sourceArchetype;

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
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '13px', color: '#fff', letterSpacing: '-0.01em' }}>
                {archetype?.lensTitle || 'AI Gateway Intelligence'}
              </strong>
              {archetype?.badgeLabel && (
                <span
                  style={{
                    fontSize: '10px',
                    padding: '1px 7px',
                    borderRadius: '999px',
                    background: `${archetype.badgeColor}22`,
                    color: archetype.badgeColor,
                    border: `1px solid ${archetype.badgeColor}44`,
                    fontWeight: 600,
                  }}
                >
                  {archetype.badgeLabel}
                </span>
              )}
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
              {archetype?.lensDescription || 'Profile analysis & service matchmaking'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
          {/* Archetype Signals Matrix */}
          {archetype?.signals && archetype.signals.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '8px',
              }}
            >
              {archetype.signals.map((sig, sIdx) => {
                const dotColor =
                  sig.status === 'positive'
                    ? '#34d399'
                    : sig.status === 'alert'
                    ? '#f87171'
                    : sig.status === 'warning'
                    ? '#facc15'
                    : '#94a3b8';
                return (
                  <div
                    key={sIdx}
                    style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      borderRadius: '8px',
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: dotColor }} />
                      <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {sig.label}
                      </span>
                    </div>
                    <strong style={{ fontSize: '12px', color: '#f1f5f9', fontWeight: 600 }}>{sig.value}</strong>
                  </div>
                );
              })}
            </div>
          )}

          {/* Critical Acquisition Bottleneck */}
          {archetype?.criticalBottleneck && (
            <div
              style={{
                background: 'rgba(234, 179, 8, 0.06)',
                border: '1px solid rgba(234, 179, 8, 0.22)',
                borderRadius: '8px',
                padding: '9px 12px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
              }}
            >
              <AlertTriangle size={14} color="#eab308" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ fontSize: '10px', color: '#fef08a', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '2px' }}>
                  Target Conversion Bottleneck
                </strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#fef9c3', lineHeight: '1.45' }}>
                  {archetype.criticalBottleneck}
                </p>
              </div>
            </div>
          )}

          {/* Source-Tailored Outreach Hooks */}
          {archetype?.outreachHooks && archetype.outreachHooks.length > 0 && (
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '12px 14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MessageSquare size={14} color="#38bdf8" />
                  <span
                    style={{
                      fontSize: '11px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#cbd5e1',
                      fontWeight: 600,
                    }}
                  >
                    Source-Tailored Outreach Channels
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {archetype.outreachHooks.map((h, hIdx) => (
                    <button
                      key={hIdx}
                      type="button"
                      onClick={() => setSelectedOutreachTab(hIdx)}
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '3px 10px',
                        borderRadius: '999px',
                        border: selectedOutreachTab === hIdx ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)',
                        background: selectedOutreachTab === hIdx ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                        color: selectedOutreachTab === hIdx ? '#7dd3fc' : '#94a3b8',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {h.channelLabel}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const activeHook = archetype.outreachHooks[selectedOutreachTab] || archetype.outreachHooks[0];
                if (!activeHook) return null;
                return (
                  <div
                    style={{
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      borderRadius: '8px',
                      padding: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          style={{
                            fontSize: '10px',
                            padding: '1px 7px',
                            borderRadius: '4px',
                            background: 'rgba(56, 189, 248, 0.15)',
                            color: '#7dd3fc',
                            fontWeight: 600,
                          }}
                        >
                          {activeHook.badge}
                        </span>
                        {activeHook.subject && (
                          <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                            Subject: <strong style={{ color: '#f1f5f9' }}>{activeHook.subject}</strong>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(activeHook.hook, 'outreach', selectedOutreachTab)}
                        style={{
                          background: 'none',
                          border: '1px solid rgba(255, 255, 255, 0.15)',
                          color: copiedOutreachIdx === selectedOutreachTab ? '#34d399' : '#cbd5e1',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11px',
                          padding: '3px 8px',
                          borderRadius: '5px',
                        }}
                      >
                        {copiedOutreachIdx === selectedOutreachTab ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedOutreachIdx === selectedOutreachTab ? 'Copied' : 'Copy Hook'}</span>
                      </button>
                    </div>
                    <p style={{ fontSize: '12px', color: '#e2e8f0', lineHeight: '1.5', margin: '0 0 10px 0', fontStyle: 'italic' }}>
                      &ldquo;{activeHook.hook}&rdquo;
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
                      <span>Length: {activeHook.hook.length} characters</span>
                      <a
                        href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(activeHook.subject || '')}&body=${encodeURIComponent(activeHook.hook)}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          color: '#38bdf8',
                          textDecoration: 'none',
                          fontWeight: 500,
                        }}
                      >
                        <Send size={11} />
                        <span>Open in Email Engine</span>
                      </a>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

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
