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
      if (!res.ok) throw new Error(data.error || 'Failed to generate meeting intelligence.');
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
      if (!res.ok) throw new Error(data.error || 'Failed to update meeting time.');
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
      alert('AI briefing saved to deal notes!');
    } catch {
      alert('Could not save note to deal.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-[#121316] border border-white/10 shadow-2xl p-6 md:p-8 text-white space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
              <Sparkles size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  AI Meeting Intelligence & Follow-up
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-white/10 text-white border border-white/20 uppercase">
                  {lead.stage}
                </span>
              </div>
              <p className="text-xs text-[#979799] font-mono mt-0.5">
                {lead.businessName} · ${((lead.dealValue || 15000) / 1000).toFixed(1)}k value · {lead.assignedTo || 'Unassigned'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Meeting Time Configuration Bar */}
        <div className="p-3.5 rounded-[16px] bg-[#17191d] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2 text-[#d4d6db]">
            <Calendar size={15} className="text-white" />
            <span className="font-medium">Scheduled Time:</span>
            <input
              type="datetime-local"
              value={meetingTime}
              onChange={(e) => setMeetingTime(e.target.value)}
              className="px-3 py-1.5 rounded-full bg-[#121316] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-white"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveMeetingTime}
            disabled={savingTime}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/20 hover:border-white/40 text-xs text-white transition-all cursor-pointer disabled:opacity-50"
          >
            {savingTime ? (
              <Loader2 size={13} className="animate-spin" />
            ) : saveSuccess ? (
              <>
                <Check size={13} className="text-white" />
                <span className="text-white">Saved</span>
              </>
            ) : (
              <>
                <Save size={13} />
                <span>Save to Deal</span>
              </>
            )}
          </button>
        </div>

        {/* Mode Selector Tabs (Achromatic Pills) */}
        <div className="space-y-2">
          <label className="text-xs font-mono uppercase text-[#979799] tracking-wider block">AI Objective</label>
          <div className="grid grid-cols-3 gap-2 p-1 rounded-full bg-[#17191d] border border-white/10 text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                setMode('briefing');
                void handleGenerate('briefing');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full transition-all ${
                mode === 'briefing'
                  ? 'bg-white text-[#17191c] font-semibold shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
            >
              <Brain size={13} />
              <span>Pre-Call Briefing</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reminder');
                void handleGenerate('reminder');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full transition-all ${
                mode === 'reminder'
                  ? 'bg-white text-[#17191c] font-semibold shadow-sm'
                  : 'text-[#979799] hover:text-white'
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
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full transition-all ${
                mode === 'post_meeting'
                  ? 'bg-white text-[#17191c] font-semibold shadow-sm'
                  : 'text-[#979799] hover:text-white'
              }`}
            >
              <FileText size={13} />
              <span>Post-Call Follow-up</span>
            </button>
          </div>
        </div>

        {/* Persona & Tone Fine-tuning */}
        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
          <div>
            <label className="block text-[#979799] mb-1.5 uppercase text-[10px] font-bold">Industry Persona</label>
            <select
              value={persona}
              onChange={(e) => setPersona(e.target.value as typeof persona)}
              className="w-full px-3.5 py-2 rounded-full bg-[#17191d] border border-white/15 text-white text-xs focus:outline-none focus:border-white"
            >
              <option value="sales">Sales & Agency Growth</option>
              <option value="software">Software & Tech Dev</option>
              <option value="consulting">High-Ticket Consulting</option>
            </select>
          </div>
          <div>
            <label className="block text-[#979799] mb-1.5 uppercase text-[10px] font-bold">Communication Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as typeof tone)}
              className="w-full px-3.5 py-2 rounded-full bg-[#17191d] border border-white/15 text-white text-xs focus:outline-none focus:border-white"
            >
              <option value="direct">Direct & Punchy</option>
              <option value="technical">Technical & Precise</option>
              <option value="consultative">Consultative & Strategic</option>
              <option value="friendly">Warm & Relationship-Driven</option>
            </select>
          </div>
        </div>

        {/* Generate Trigger */}
        {!result && !loading && (
          <div className="text-center py-8 border border-dashed border-white/15 rounded-[20px] bg-white/[0.02]">
            <p className="text-xs text-[#979799] mb-4 font-mono">
              Synthesize live data into a targeted {mode.replace('_', ' ')} for {lead.businessName}.
            </p>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-[#17191c] text-xs font-mono font-medium shadow-sm hover:bg-[#f2f2f3] transition-all cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Generate AI Material Now</span>
            </button>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-10 space-y-3 font-mono">
            <Loader2 size={24} className="animate-spin text-white" />
            <p className="text-xs text-[#979799]">
              Synthesizing domain intelligence & generating personalized copy…
            </p>
          </div>
        )}

        {/* Generated Output Area */}
        {result && (
          <div className="space-y-3 font-mono">
            <div className="flex items-center justify-between text-xs text-[#979799]">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Check size={13} className="text-white" />
                {result.title}
              </span>
              <span className="text-[10px] text-[#777b86]">{result.modelUsed}</span>
            </div>

            {result.subject && (
              <div className="p-3 rounded-[14px] bg-[#17191d] border border-white/10 text-xs">
                <span className="text-[#979799] mr-2">Subject:</span>
                <span className="text-white font-medium">{result.subject}</span>
              </div>
            )}

            <div className="p-4 rounded-[20px] bg-[#0d0e10] border border-white/10 text-xs leading-relaxed text-[#d4d6db] whitespace-pre-wrap font-sans max-h-72 overflow-y-auto">
              {result.content}
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={handleSaveToDealNotes}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 text-xs text-white hover:border-white/50 transition-all cursor-pointer"
              >
                <Save size={13} />
                <span>Save to Notes</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 text-xs text-white hover:border-white/50 transition-all cursor-pointer"
                >
                  {copied ? <Check size={13} className="text-white" /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                <a
                  href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(result.subject || 'Follow-up')}`}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-medium shadow-sm transition-all cursor-pointer"
                >
                  <Send size={13} />
                  <span>Send via Outbound</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
