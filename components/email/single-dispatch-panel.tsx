'use client';

import { useState } from 'react';
import { Brain, Loader2, Send, Sparkles } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import type { SecondBrainProfile } from '@/lib/brain-types';

export interface SingleDispatchPanelProps {
  leads: LeadRecord[];
  brain: SecondBrainProfile | null;
  selectedServiceId: string;
  servicePitch: string;
  gmailConnected: boolean;
  gmailEmail: string;
  aiOverrideConfig: Record<string, unknown>;
  onNotify: (text: string, type?: 'success' | 'error') => void;
  onRefresh: () => void | Promise<void>;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export function SingleDispatchPanel({
  leads,
  brain,
  selectedServiceId,
  servicePitch,
  gmailConnected,
  gmailEmail,
  aiOverrideConfig,
  onNotify,
  onRefresh,
}: SingleDispatchPanelProps) {
  const [leadId, setLeadId] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [personalizing, setPersonalizing] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);

  const handleAutoDraft = async () => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    setPersonalizing(true);
    try {
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead,
          serviceDescription: servicePitch,
          goal: 'Schedule a 15-minute high-value strategy breakdown',
          tone: brain?.personal.toneOfVoice || 'Sharp, consultative, value-first',
          brainProfile: brain,
          serviceId: selectedServiceId,
          ...aiOverrideConfig,
        }),
      });
      const data = await res.json();
      if (data?.draft) {
        setSubject(data.draft.subject);
        setBody(data.draft.body);
        onNotify(`Draft synthesized for ${lead.businessName}.`);
      } else {
        throw new Error(data?.error || 'Failed to generate draft');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error generating draft', 'error');
    } finally {
      setPersonalizing(false);
    }
  };

  const handleSend = async () => {
    if (!leadId) return onNotify('Select a recipient lead first.', 'error');
    if (!subject.trim() || !body.trim()) {
      return onNotify('Subject and body are required.', 'error');
    }

    const lead = leads.find((l) => l.id === leadId);
    const toEmail = lead?.email || lead?.emails?.[0];
    if (!toEmail) return onNotify('Selected lead has no email address.', 'error');

    setSending(true);
    try {
      const res = await fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          toEmail,
          subject,
          body,
          provider: gmailConnected ? 'gmail' : 'resend',
          fromEmail: gmailEmail || 'outreach@ghostscraper.io',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch email');

      onNotify(`Email dispatched to ${toEmail}.`);
      setSubject('');
      setBody('');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Dispatch failed', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-4 rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-[var(--ink-primary)]">Target Lead</h2>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
            Choose a lead from your database to compose a 1-on-1 message.
          </p>
        </div>

        <label htmlFor="single-lead-select" className="sr-only">
          Choose recipient lead
        </label>
        <select
          id="single-lead-select"
          value={leadId}
          onChange={(e) => setLeadId(e.target.value)}
          className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
        >
          <option value="">Select recipient lead...</option>
          {leads.map((lead) => (
            <option key={lead.id} value={lead.id}>
              {lead.businessName} ({lead.email || 'no email'})
            </option>
          ))}
        </select>

        {leadId && (
          <div className="rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
              <Brain size={14} className="text-[var(--signal-emerald)]" aria-hidden="true" />
              <span>AI Second Brain Personalizer</span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Synthesize a tailored 1-on-1 email from this business profile and active Second Brain offer.
            </p>
            <button
              type="button"
              onClick={() => void handleAutoDraft()}
              disabled={personalizing}
              className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              {personalizing ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles size={13} aria-hidden="true" />
              )}
              <span>{personalizing ? 'Drafting...' : 'Auto-Draft with Brain'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="lg:col-span-8 rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-hairline)] pb-3">
          <h2 className="text-sm font-medium text-[var(--ink-primary)]">Direct Message Compose</h2>
          <span className="text-xs font-mono text-[var(--ink-secondary)]">
            Channel: {gmailConnected ? `Gmail (${gmailEmail})` : 'Resend'}
          </span>
        </div>

        <div>
          <label
            htmlFor="single-subject-input"
            className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
          >
            Subject Line
          </label>
          <input
            id="single-subject-input"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject line"
            className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs font-mono text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
          />
        </div>

        <div>
          <label
            htmlFor="single-body-input"
            className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
          >
            Email Body
          </label>
          <textarea
            id="single-body-input"
            rows={10}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your email body..."
            className={`w-full rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
          />
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={sending || !leadId || !subject.trim() || !body.trim()}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[var(--signal-emerald)] px-5 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 disabled:opacity-45 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            {sending ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Send size={14} aria-hidden="true" />
            )}
            <span>{sending ? 'Sending...' : 'Dispatch Email'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
