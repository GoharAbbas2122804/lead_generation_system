'use client';

import { useState, useEffect } from 'react';
import {
  X, Sparkles, Calendar, Copy, Check, Send,
  Brain, FileText, Bell, Loader2, Save
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import type { MeetingAIResult } from '@/lib/ai/crm-engine';

interface MeetingFollowupModalProps {
  lead: LeadRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onLeadUpdated?: (updated: LeadRecord) => void;
}

export function MeetingFollowupModal({
  lead,
  isOpen,
  onClose,
  onLeadUpdated,
}: MeetingFollowupModalProps) {
  const [mode, setMode] = useState<'briefing' | 'reminder' | 'post_meeting'>('briefing');
  const [meetingTime, setMeetingTime] = useState<string>('');
  const [tone, setTone] = useState<'direct' | 'technical' | 'consultative' | 'friendly'>('direct');
  const [persona, setPersona] = useState<'sales' | 'software' | 'consulting'>('sales');
  const [loading, setLoading] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const [result, setResult] = useState<MeetingAIResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (lead) {
      if (lead.meetingTime) {
        try {
          const d = new Date(lead.meetingTime);
          const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          setMeetingTime(localIso);
        } catch {
          setMeetingTime('');
        }
      } else {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(15, 0, 0, 0);
        const localIso = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        setMeetingTime(localIso);
      }

      if (lead.pipelineType === 'software') setPersona('software');
      else if (lead.pipelineType === 'consulting') setPersona('consulting');
      else setPersona('sales');

      setResult(null);
    }
  }, [lead]);

  if (!isOpen || !lead) return null;

  const handleGenerate = async (selectedMode = mode) => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/ai/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'meeting_followup',
          lead,
          mode: selectedMode,
          meetingTime: meetingTime ? new Date(meetingTime).toISOString() : undefined,
          tone,
          persona,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate meeting draft.');
      setResult(data);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMeetingTime = async () => {
    if (!meetingTime) return;
    setSavingTime(true);
    try {
      const isoTime = new Date(meetingTime).toISOString();
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: lead.id,
          meetingTime: isoTime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update meeting time.');
      if (onLeadUpdated && data.lead) {
        onLeadUpdated(data.lead);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingTime(false);
    }
  };

  const handleCopy = () => {
    if (!result) return;
    const textToCopy = result.subject
      ? `Subject: ${result.subject}\n\n${result.content}`
      : result.content;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToDealNotes = async () => {
    if (!result) return;
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: lead.id,
          aiNotes: result.content.slice(0, 1500),
        }),
      });
      const data = await res.json();
      if (onLeadUpdated && data.lead) onLeadUpdated(data.lead);
      alert('Saved to deal notes.');
    } catch {
      alert('Could not save note.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--ink-primary)]/30 backdrop-blur-[2px] animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-xl p-6 md:p-8 text-[var(--ink-primary)] space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--surface-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] flex items-center justify-center font-bold">
              <Sparkles size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[var(--ink-primary)] tracking-tight">
                  Meeting prep and follow-up
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                  {lead.stage}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] font-mono mt-0.5">
                {lead.businessName} · ${((lead.dealValue || 15000) / 1000).toFixed(1)}k · {lead.assignedTo || 'Unassigned'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close meeting modal"
            className="p-2 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Meeting Time Configuration Bar */}
        <div className="p-3.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
            <Calendar size={15} className="text-[var(--ink-primary)]" />
            <span className="font-medium text-[var(--ink-primary)]">Meeting time:</span>
            <input
              type="datetime-local"
              value={meetingTime}
              onChange={(e) => setMeetingTime(e.target.value)}
              className="px-3 py-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs font-mono focus:outline-none focus:border-[var(--ink-primary)]"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveMeetingTime}
            disabled={savingTime}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 text-xs text-[var(--ink-primary)] transition-all cursor-pointer disabled:opacity-50"
          >
            {savingTime ? (
              <Loader2 size={13} className="animate-spin" />
            ) : saveSuccess ? (
              <>
                <Check size={13} className="text-[var(--signal-emerald)]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save size={13} />
                <span>Save time</span>
              </>
            )}
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="space-y-2">
          <label className="text-[11px] font-mono text-[var(--ink-secondary)] font-medium block">Draft type</label>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                setMode('briefing');
                void handleGenerate('briefing');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full transition-all cursor-pointer ${
                mode === 'briefing'
                  ? 'bg-[var(--surface-carbon)] text-[var(--ink-primary)] font-semibold shadow-sm border border-[var(--surface-hairline)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
              }`}
            >
              <Brain size={13} />
              <span>Pre-call brief</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reminder');
                void handleGenerate('reminder');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full transition-all cursor-pointer ${
                mode === 'reminder'
                  ? 'bg-[var(--surface-carbon)] text-[var(--ink-primary)] font-semibold shadow-sm border border-[var(--surface-hairline)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
              }`}
            >
              <Bell size={13} />
              <span>Reminder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('post_meeting');
                void handleGenerate('post_meeting');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full transition-all cursor-pointer ${
                mode === 'post_meeting'
                  ? 'bg-[var(--surface-carbon)] text-[var(--ink-primary)] font-semibold shadow-sm border border-[var(--surface-hairline)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
              }`}
            >
              <FileText size={13} />
              <span>Post-call follow-up</span>
            </button>
          </div>
        </div>

        {/* Persona & Tone Fine-tuning */}
        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 text-[11px] font-medium">Pipeline voice</label>
            <select
              value={persona}
              onChange={(e) => setPersona(e.target.value as typeof persona)}
              className="w-full px-3.5 py-2 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs focus:outline-none focus:border-[var(--ink-primary)]"
            >
              <option value="sales">Sales</option>
              <option value="software">Software</option>
              <option value="consulting">Consulting</option>
            </select>
          </div>
          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 text-[11px] font-medium">Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as typeof tone)}
              className="w-full px-3.5 py-2 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs focus:outline-none focus:border-[var(--ink-primary)]"
            >
              <option value="direct">Direct</option>
              <option value="technical">Technical</option>
              <option value="consultative">Consultative</option>
              <option value="friendly">Friendly</option>
            </select>
          </div>
        </div>

        {/* Generate Trigger */}
        {!result && !loading && (
          <div className="text-center py-8 border border-dashed border-[var(--surface-hairline)] rounded-[20px] bg-[var(--surface-void)]">
            <p className="text-xs text-[var(--ink-secondary)] mb-4 font-mono">
              Draft a {mode.replace('_', ' ')} for {lead.businessName} using deal data.
            </p>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] text-xs font-mono font-medium shadow-sm hover:opacity-90 transition-all cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Generate draft</span>
            </button>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-10 space-y-3 font-mono">
            <Loader2 size={24} className="animate-spin text-[var(--signal-emerald)]" />
            <p className="text-xs text-[var(--ink-secondary)]">
              Drafting...
            </p>
          </div>
        )}

        {/* Generated Output Area */}
        {result && (
          <div className="space-y-3 font-mono">
            <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
              <span className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                <Check size={13} className="text-[var(--signal-emerald)]" />
                {result.title}
              </span>
              <span className="text-[10px] text-[var(--ink-tertiary)]">{result.modelUsed}</span>
            </div>

            {result.subject && (
              <div className="p-3 rounded-[14px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-xs">
                <span className="text-[var(--ink-secondary)] mr-2">Subject:</span>
                <span className="text-[var(--ink-primary)] font-medium">{result.subject}</span>
              </div>
            )}

            <div className="p-4 rounded-[20px] bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-xs leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap font-sans max-h-72 overflow-y-auto">
              {result.content}
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--surface-hairline)]">
              <button
                type="button"
                onClick={handleSaveToDealNotes}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-all cursor-pointer"
              >
                <Save size={13} />
                <span>Save to notes</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--surface-hairline)] text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-all cursor-pointer"
                >
                  {copied ? <Check size={13} className="text-[var(--signal-emerald)]" /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                <a
                  href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(result.subject || 'Follow-up')}`}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-medium shadow-sm transition-all cursor-pointer"
                >
                  <Send size={13} />
                  <span>Send email</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
