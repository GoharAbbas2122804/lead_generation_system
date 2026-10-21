'use client';

import { useState, useEffect } from 'react';
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  X,
  Play,
  TrendingUp,
  Building2,
  RefreshCw,
  AlertCircle,
  Key,
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import type { LeadProfileIntelligence } from '@/lib/ai/ai-gateway';

interface BatchAiProfilerDialogProps {
  leads: LeadRecord[];
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

export function BatchAiProfilerDialog({
  leads,
  isOpen,
  onClose,
  onComplete,
}: BatchAiProfilerDialogProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'missing_only'>('all');
  const [running, setRunning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completedList, setCompletedList] = useState<
    Array<{ leadId: string; name: string; intro: string; topService: string; fitScore: number }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('AI_GATEWAY_KEY') || localStorage.getItem('NVIDIA_API_KEY') || '';
      setActiveKey(stored);
    }
  }, [isOpen]);

  const detectProviderName = (key: string): string => {
    if (!key) return 'Grounded AI Engine';
    if (key.startsWith('gsk_')) return 'Groq (Llama 3.3 70B)';
    if (key.startsWith('AIzaSy')) return 'Google Gemini (1.5 Flash)';
    if (key.startsWith('sk-or-')) return 'OpenRouter (Llama 3.3)';
    if (key.startsWith('sk-')) return 'OpenAI (GPT-4o-mini)';
    if (key.startsWith('nvapi-')) return 'NVIDIA NIM (Nemotron-70B)';
    return 'Custom AI Gateway';
  };

  if (!isOpen) return null;

  const targetLeads = filterMode === 'missing_only'
    ? leads.filter((l) => !l.summary || l.summary.trim().length < 15)
    : leads;

  const startBatchProfiling = async () => {
    if (targetLeads.length === 0) return;
    setRunning(true);
    setError(null);
    setCompletedList([]);
    setCurrentIndex(0);

    const storedKey =
      typeof window !== 'undefined'
        ? localStorage.getItem('AI_GATEWAY_KEY') || localStorage.getItem('NVIDIA_API_KEY') || undefined
        : undefined;

    try {
      // Process leads sequentially to provide real-time UI updates
      for (let i = 0; i < targetLeads.length; i++) {
        setCurrentIndex(i + 1);
        const lead = targetLeads[i];

        try {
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

          if (res.ok) {
            const data = await res.json();
            const intel: LeadProfileIntelligence = data.intelligence;
            const topService = intel?.recommendedServices?.[0];

            setCompletedList((prev) => [
              {
                leadId: lead.id,
                name: lead.businessName,
                intro: intel.intro,
                topService: topService ? topService.serviceName : 'Growth Optimization',
                fitScore: topService ? topService.fitScore : 90,
              },
              ...prev,
            ]);
          }
        } catch (itemErr) {
          console.error(`Error profiling lead ${lead.businessName}:`, itemErr);
        }
      }

      onComplete();
    } catch (batchErr) {
      setError(batchErr instanceof Error ? batchErr.message : 'Batch profiling encountered an error.');
    } finally {
      setRunning(false);
    }
  };

  const isDone = !running && completedList.length > 0 && completedList.length === targetLeads.length;
  const progressPercent = targetLeads.length > 0 ? Math.round((currentIndex / targetLeads.length) * 100) : 0;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '90vh',
          backgroundColor: '#121316',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '20px',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)',
          overflow: 'hidden',
          color: '#fff',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#17191d',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #9b87ff 0%, #6e56cf 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 14px rgba(155, 135, 255, 0.4)',
              }}
            >
              <Sparkles size={17} color="#fff" />
            </div>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: '#fff' }}>
                AI Gateway Batch Profiler
              </h3>
              <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0 }}>
                Evaluate lead profiles, match service offerings, and generate short intros
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={running}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: running ? 'not-allowed' : 'pointer',
              padding: '6px',
              borderRadius: '50%',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Settings / Scope */}
          {!running && !isDone && (
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {/* Provider Connection Indicator */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: activeKey ? 'rgba(52, 211, 153, 0.08)' : 'rgba(155, 135, 255, 0.08)',
                  border: `1px solid ${activeKey ? 'rgba(52, 211, 153, 0.25)' : 'rgba(155, 135, 255, 0.2)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Key size={13} color={activeKey ? '#34d399' : '#9b87ff'} />
                  <span style={{ fontSize: '12px', color: '#e2e8f0' }}>
                    Engine: <strong style={{ color: activeKey ? '#34d399' : '#c4b5fd' }}>{detectProviderName(activeKey)}</strong>
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '10px',
                    fontFamily: 'monospace',
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: activeKey ? 'rgba(52, 211, 153, 0.15)' : 'rgba(255, 255, 255, 0.06)',
                    color: activeKey ? '#34d399' : '#94a3b8',
                  }}
                >
                  {activeKey ? '● Live LLM' : 'Grounded'}
                </span>
              </div>

              <span style={{ fontSize: '12px', fontWeight: 600, color: '#e2e8f0' }}>Select Leads Scope</span>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    textAlign: 'left',
                    background: filterMode === 'all' ? 'rgba(155, 135, 255, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                    border: `1px solid ${filterMode === 'all' ? '#9b87ff' : 'rgba(255, 255, 255, 0.08)'}`,
                    cursor: 'pointer',
                    color: '#fff',
                  }}
                >
                  <strong style={{ display: 'block', fontSize: '13px', marginBottom: '2px' }}>
                    All Leads in View ({leads.length})
                  </strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Profile or refresh intelligence for every lead in this view.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterMode('missing_only')}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    textAlign: 'left',
                    background: filterMode === 'missing_only' ? 'rgba(155, 135, 255, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                    border: `1px solid ${filterMode === 'missing_only' ? '#9b87ff' : 'rgba(255, 255, 255, 0.08)'}`,
                    cursor: 'pointer',
                    color: '#fff',
                  }}
                >
                  <strong style={{ display: 'block', fontSize: '13px', marginBottom: '2px' }}>
                    Missing Intros Only ({leads.filter((l) => !l.summary || l.summary.trim().length < 15).length})
                  </strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Only profile leads that haven't been summarized yet.
                  </span>
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '11px',
                  color: '#94a3b8',
                  background: 'rgba(0, 0, 0, 0.2)',
                  padding: '8px 12px',
                  borderRadius: '6px',
                }}
              >
                <TrendingUp size={13} color="#34d399" />
                <span>
                  The AI Gateway analyzes business categories, Google ratings, review counts, and web status to
                  generate an intro and recommend 3 high-margin services to offer.
                </span>
              </div>
            </div>
          )}

          {error && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#fca5a5',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          {/* Progress Bar while running */}
          {running && (
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#e2e8f0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Loader2 size={13} className="spin" />
                  Profiling lead {currentIndex} of {targetLeads.length}…
                </span>
                <span style={{ fontSize: '12px', fontFamily: 'monospace', color: '#9b87ff' }}>
                  {progressPercent}%
                </span>
              </div>

              <div
                style={{
                  width: '100%',
                  height: '6px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  borderRadius: '999px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progressPercent}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #9b87ff 0%, #34d399 100%)',
                    borderRadius: '999px',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          )}

          {/* Completed Stream List */}
          {completedList.length > 0 && (
            <div>
              <span
                style={{
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#94a3b8',
                  fontWeight: 600,
                  display: 'block',
                  marginBottom: '8px',
                }}
              >
                Profiled Leads ({completedList.length})
              </span>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                {completedList.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <strong style={{ fontSize: '13px', color: '#fff' }}>{item.name}</strong>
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
                        {item.topService} · {item.fitScore}% Fit
                      </span>
                    </div>
                    <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0, lineHeight: '1.4' }}>
                      {item.intro}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isDone && (
            <div
              style={{
                background: 'rgba(52, 211, 153, 0.08)',
                border: '1px solid rgba(52, 211, 153, 0.25)',
                borderRadius: '12px',
                padding: '14px',
                textAlign: 'center',
                color: '#34d399',
              }}
            >
              <CheckCircle2 size={24} style={{ margin: '0 auto 6px' }} />
              <strong style={{ display: 'block', fontSize: '14px', color: '#fff' }}>
                Batch Profiling Complete!
              </strong>
              <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '4px 0 0' }}>
                Successfully generated short intros and identified service offerings for {completedList.length} leads.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            padding: '16px 20px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            background: '#17191d',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12px', color: '#94a3b8' }}>
            {targetLeads.length} leads queued
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={running}
              style={{
                padding: '8px 16px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 500,
                background: 'transparent',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#cbd5e1',
                cursor: running ? 'not-allowed' : 'pointer',
              }}
            >
              {isDone ? 'Close' : 'Cancel'}
            </button>

            {!isDone && (
              <button
                type="button"
                onClick={startBatchProfiling}
                disabled={running || targetLeads.length === 0}
                style={{
                  padding: '8px 18px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 600,
                  background: running ? 'rgba(255, 255, 255, 0.1)' : '#ffffff',
                  color: running ? '#94a3b8' : '#121316',
                  border: 'none',
                  cursor: running || targetLeads.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
                }}
              >
                {running ? (
                  <>
                    <Loader2 size={13} className="spin" />
                    <span>Profiling Leads…</span>
                  </>
                ) : (
                  <>
                    <Play size={13} fill="currentColor" />
                    <span>Start Batch Profiling ({targetLeads.length})</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
