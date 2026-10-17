'use client';

import { useState, useEffect } from 'react';
import {
  X, Sparkles, Calendar, Clock, Copy, Check, Send,
  Brain, FileText, Bell, Loader2, ArrowRight, Save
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
        // format for datetime-local
        try {
          const d = new Date(lead.meetingTime);
          const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          setMeetingTime(localIso);
        } catch {
          setMeetingTime('');
        }
      } else {
        // default to tomorrow 3 PM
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b0c10] border border-[#2a2833] shadow-2xl p-6 text-white space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#2a2833]/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#663af3]/20 border border-[#663af3]/40 text-[#ffe7ff]">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-tight">
                  AI Meeting Intelligence & Follow-up
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#663af3]/20 text-[#d4b8e5] uppercase">
                  {lead.stage}
                </span>
              </div>
              <p className="text-xs text-[#9593a6]">
                {lead.businessName} · ${((lead.dealValue || 15000) / 1000).toFixed(1)}k value · Owner: {lead.assignedTo || 'Unassigned'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9593a6] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Meeting Time Configuration Bar */}
        <div className="p-3.5 rounded-xl bg-[#12131a] border border-[#2a2833] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#d1cbd9]">
            <Calendar size={15} className="text-[#d4b8e5]" />
            <span className="font-medium">Scheduled Meeting:</span>
            <input
              type="datetime-local"
              value={meetingTime}
              onChange={(e) => setMeetingTime(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#08080c] border border-[#2a2833] text-white text-xs font-mono focus:outline-none focus:border-[#663af3]"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveMeetingTime}
            disabled={savingTime}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[#2a2833] text-xs text-[#d1cbd9] hover:text-white transition-all cursor-pointer disabled:opacity-50"
          >
            {savingTime ? (
              <Loader2 size={13} className="animate-spin" />
            ) : saveSuccess ? (
              <>
                <Check size={13} className="text-[#66e0b1]" />
                <span className="text-[#66e0b1]">Saved!</span>
              </>
            ) : (
              <>
                <Save size={13} />
                <span>Save Time to Deal</span>
              </>
            )}
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#d1cbd9]">Select AI Objective:</label>
          <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#12131a] border border-[#2a2833] text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('briefing');
                void handleGenerate('briefing');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-medium transition-all ${
                mode === 'briefing'
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm'
                  : 'text-[#9593a6] hover:text-white hover:bg-white/5'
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
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-medium transition-all ${
                mode === 'reminder'
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm'
                  : 'text-[#9593a6] hover:text-white hover:bg-white/5'
              }`}
            >
              <Bell size={13} />
              <span>Meeting Reminder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('post_meeting');
                void handleGenerate('post_meeting');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-medium transition-all ${
                mode === 'post_meeting'
                  ? 'bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white shadow-sm'
                  : 'text-[#9593a6] hover:text-white hover:bg-white/5'
              }`}
            >
              <FileText size={13} />
              <span>Post-Call Follow-up</span>
            </button>
          </div>
        </div>

        {/* Persona & Tone Fine-tuning */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[#9593a6] mb-1 font-medium">Industry Persona:</label>
            <select
              value={persona}
              onChange={(e) => setPersona(e.target.value as typeof persona)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12131a] border border-[#2a2833] text-white text-xs focus:outline-none focus:border-[#663af3]"
            >
              <option value="sales">Sales & Agency Growth</option>
              <option value="software">Software & Tech Dev</option>
              <option value="consulting">High-Ticket Consulting</option>
            </select>
          </div>
          <div>
            <label className="block text-[#9593a6] mb-1 font-medium">Communication Tone:</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as typeof tone)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12131a] border border-[#2a2833] text-white text-xs focus:outline-none focus:border-[#663af3]"
            >
              <option value="direct">Direct & Punchy (High Conversion)</option>
              <option value="technical">Technical & Precise (Engineers)</option>
              <option value="consultative">Consultative & Strategic</option>
              <option value="friendly">Warm & Relationship-Driven</option>
            </select>
          </div>
        </div>

        {/* Generate Trigger */}
        {!result && !loading && (
          <div className="text-center py-6 border border-dashed border-[#2a2833] rounded-xl bg-white/[0.01]">
            <p className="text-xs text-[#9593a6] mb-3">
              Generate a tailored {mode.replace('_', ' ')} based on {lead.businessName}&apos;s niche, review history, and deal stage.
            </p>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white text-xs font-semibold shadow-lg hover:from-[#7645ff] hover:to-[#9268ff] transition-all cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Generate AI Material Now</span>
            </button>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-10 space-y-3">
            <Loader2 size={24} className="animate-spin text-[#d4b8e5]" />
            <p className="text-xs text-[#9593a6]">
              Synthesizing domain intelligence & generating personalized copy…
            </p>
          </div>
        )}

        {/* Generated Output Area */}
        {result && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#9593a6]">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Check size={13} className="text-[#66e0b1]" />
                {result.title}
              </span>
              <span className="text-[10px] text-[#9593a6] font-mono">{result.modelUsed}</span>
            </div>

            {result.subject && (
              <div className="p-2.5 rounded-lg bg-[#12131a] border border-[#2a2833] text-xs">
                <span className="text-[#9593a6] font-semibold mr-2">Subject:</span>
                <span className="text-white font-medium">{result.subject}</span>
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#08080c] border border-[#2a2833] text-xs leading-relaxed text-[#d1cbd9] whitespace-pre-wrap font-sans max-h-72 overflow-y-auto selection:bg-[#663af3]">
              {result.content}
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2a2833]">
              <button
                type="button"
                onClick={handleSaveToDealNotes}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[#2a2833] text-xs text-[#d1cbd9] hover:text-white transition-all cursor-pointer"
              >
                <Save size={13} />
                <span>Save to Deal Notes</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[#2a2833] text-xs text-white transition-all cursor-pointer"
                >
                  {copied ? <Check size={13} className="text-[#66e0b1]" /> : <Copy size={13} />}
                  <span>{copied ? 'Copied!' : 'Copy to Clipboard'}</span>
                </button>

                <a
                  href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(result.subject || 'Follow-up')}`}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#663af3] to-[#8054ff] hover:from-[#7645ff] hover:to-[#9268ff] text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
                >
                  <Send size={13} />
                  <span>Send via Email Engine</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
