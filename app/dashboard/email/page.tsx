'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2, History, Info, Loader2, Mail, Send, Sparkles, Brain, ArrowRight, ExternalLink
} from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';
import type { LeadRecord } from '@/lib/store';
import { getStoredSecondBrain, formatBrainContextForAI } from '@/lib/brain-store';
import type { SecondBrainProfile } from '@/lib/brain-types';

type ActivityRecord = {
  id: string;
  leadId: string;
  type: string;
  description: string;
  createdAt: string;
};

export default function EmailEnginePage() {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [logs, setLogs] = useState<ActivityRecord[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [brain, setBrain] = useState<SecondBrainProfile | null>(null);
  const [useBrain, setUseBrain] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const [service, setService] = useState('high-converting web design and local SEO acceleration');
  const [goal, setGoal] = useState('Book a 15-minute strategy call');
  const [tone, setTone] = useState('friendly, direct, professional');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [model, setModel] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);

  const load = useCallback(async () => {
    try {
      const [leadResponse, statsResponse] = await Promise.all([
        fetch('/api/leads', { cache: 'no-store' }),
        fetch('/api/stats', { cache: 'no-store' }),
      ]);
      const leadData = await leadResponse.json();
      const statsData = await statsResponse.json();

      const emailLeads = (leadData.leads || []).filter(
        (lead: LeadRecord) => lead.email || (lead.emails && lead.emails.length > 0)
      );
      setLeads(emailLeads);
      setSelectedLeadId((current) => current || emailLeads[0]?.id || '');
      setLogs(
        (statsData.recentActivities || []).filter(
          (activity: ActivityRecord) => activity.type === 'email_sent'
        )
      );
    } catch {
      setMessage('Unable to load outreach data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
      const storedBrain = getStoredSecondBrain();
      setBrain(storedBrain);
      if (storedBrain.services.length > 0) {
        setSelectedServiceId(storedBrain.services[0].id);
        setService(storedBrain.services[0].description);
      }
      if (storedBrain.emailTemplates.length > 0) {
        setSelectedTemplateId(storedBrain.emailTemplates[0].id);
      }
      if (storedBrain.personal.toneOfVoice) {
        setTone(storedBrain.personal.toneOfVoice);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    if (!brain) return;
    const found = brain.services.find((s) => s.id === serviceId);
    if (found) {
      setService(found.description);
    }
  };

  const lead = leads.find((item) => item.id === selectedLeadId);

  const generate = async () => {
    if (!lead) return setMessage('Select a lead with a discovered email first.');
    setGenerating(true);
    setSuccess(false);
    setMessage('');

    try {
      let brainContext: string | undefined;
      let senderName: string | undefined;
      let senderRole: string | undefined;
      let portfolioUrl: string | undefined;

      if (useBrain && brain) {
        brainContext = formatBrainContextForAI(brain, {
          serviceId: selectedServiceId,
          templateId: selectedTemplateId,
          leadName: lead.businessName,
        });
        senderName = brain.personal.name;
        senderRole = `${brain.personal.role} at ${brain.personal.company}`;
        portfolioUrl = brain.socials.portfolio;
      }

      const response = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead,
          serviceDescription: service.trim(),
          goal: goal.trim(),
          tone: tone.trim(),
          brainContext,
          senderName,
          senderRole,
          portfolioUrl,
          apiKey: localStorage.getItem('NVIDIA_API_KEY') || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Draft generation failed.');

      setSubject(data.draft.subject || '');
      setBody(data.draft.body || '');
      setModel(data.draft.modelUsed || 'NVIDIA NIM');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Draft generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const send = async () => {
    if (!lead || !subject.trim() || !body.trim()) {
      return setMessage('A recipient, subject, and body are required.');
    }
    setSending(true);
    setSuccess(false);
    setMessage('');

    try {
      const response = await fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          toEmail: lead.email || lead.emails[0],
          fromEmail: localStorage.getItem('SENDER_EMAIL') || undefined,
          subject: subject.trim(),
          body: body.trim(),
          apiKey: localStorage.getItem('RESEND_API_KEY') || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Email dispatch failed.');

      setMessage(data.result?.isSimulated ? 'Dispatch simulated in development.' : 'Email sent through Resend.');
      setSuccess(true);
      setSubject('');
      setBody('');
      void load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Email dispatch failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-stack">
      {/* ── Page Heading ── */}
      <section className="page-heading" data-reveal="title">
        <div>
          <p className="eyebrow" data-reveal="eyebrow">Outreach / compose</p>
          <h1>Write the next yes.</h1>
          <p data-reveal="body">
            Use the signal you already captured plus your AI Second Brain to start a relevant, human conversation.
          </p>
        </div>

        <div className="flex items-center gap-3" data-reveal="actions">
          {brain && (
            <Link
              href="/dashboard/brain"
              className="text-xs px-3 py-1.5 rounded-lg border border-[var(--color-glass-edge)] bg-white/5 hover:bg-white/10 text-purple-200 flex items-center gap-1.5 transition-colors"
            >
              <Brain size={13} className="text-[#ffe7ff]" />
              <span>Second Brain: <b>{brain.personal.name}</b></span>
            </Link>
          )}
          <span className="live-badge">
            <span className="status-dot" />
            {leads.length} contact-ready
          </span>
        </div>
      </section>

      {message && (
        <div className={success ? 'notice-banner' : 'alert-error'}>
          {success && <CheckCircle2 size={14} />}
          {message}
        </div>
      )}

      {/* ── Email Layout ── */}
      <section className="email-layout" data-scroll-reveal>
        {/* Left: Briefing Desk */}
        <div className="surface-card email-brief">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Briefing desk</p>
              <h2>Set the intention</h2>
            </div>
            <Sparkles size={17} className="text-[#ffe7ff]" />
          </div>

          {loading ? (
            <div className="loading-state">
              <Loader2 className="spin" size={18} />
              <span>Loading contact-ready leads…</span>
            </div>
          ) : leads.length === 0 ? (
            <div className="empty-state">
              <Info size={21} />
              <strong>No email-ready leads</strong>
              <span>Run enrichment from the scraper before composing.</span>
            </div>
          ) : (
            <>
              {/* Recipient */}
              <label className="field-label" htmlFor="lead">Recipient</label>
              <select
                id="lead"
                value={selectedLeadId}
                onChange={(event) => setSelectedLeadId(event.target.value)}
              >
                <option value="">Select a lead</option>
                {leads.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.businessName} · {item.email || (item.emails && item.emails[0])}
                  </option>
                ))}
              </select>

              {/* Second Brain Connection Pill */}
              {brain && (
                <div className="p-3 rounded-lg bg-black/40 border border-purple-500/20 my-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-purple-200 flex items-center gap-1.5">
                      <Brain size={13} className="text-purple-400" />
                      AI Second Brain Mesh
                    </span>
                    <label className="flex items-center gap-1 text-[11px] text-[var(--color-moon-mist)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useBrain}
                        onChange={(e) => setUseBrain(e.target.checked)}
                        className="rounded accent-purple-400"
                      />
                      <span>Active</span>
                    </label>
                  </div>

                  {useBrain && (
                    <div className="space-y-2 pt-1">
                      <div>
                        <label className="field-label text-[10px]" htmlFor="brain-srv">
                          Offer to Pitch from Second Brain
                        </label>
                        <select
                          id="brain-srv"
                          className="text-xs"
                          value={selectedServiceId}
                          onChange={(e) => handleServiceChange(e.target.value)}
                        >
                          {brain.services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title} ({s.pricing})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="field-label text-[10px]" htmlFor="brain-tpl">
                          Copywriting Framework
                        </label>
                        <select
                          id="brain-tpl"
                          className="text-xs"
                          value={selectedTemplateId}
                          onChange={(e) => setSelectedTemplateId(e.target.value)}
                        >
                          {brain.emailTemplates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[var(--color-fog-veil)] pt-1">
                        <span>Portfolio: {brain.socials.portfolio ? 'Attached' : 'None'}</span>
                        <Link href="/dashboard/brain" className="text-purple-300 hover:underline flex items-center gap-1">
                          Manage Brain <ArrowRight size={10} />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Offer description */}
              <label className="field-label" htmlFor="service">Offer Description</label>
              <textarea
                id="service"
                rows={3}
                value={service}
                onChange={(event) => setService(event.target.value)}
              />

              {/* Call to action */}
              <label className="field-label" htmlFor="goal">Call to action</label>
              <input
                id="goal"
                value={goal}
                onChange={(event) => setGoal(event.target.value)}
              />

              {/* Tone */}
              <label className="field-label" htmlFor="tone">Tone</label>
              <input
                id="tone"
                value={tone}
                onChange={(event) => setTone(event.target.value)}
              />

              <PearlButton
                type="button"
                variant="primary"
                size="md"
                onClick={() => void generate()}
                disabled={generating || !lead}
                icon={generating ? <Loader2 className="spin" size={15} /> : <Sparkles size={15} />}
                label={generating ? 'Synthesizing with Brain…' : 'Generate draft'}
              />
            </>
          )}
        </div>

        {/* Right: Workbench */}
        <div className="email-workbench">
          {/* Editor */}
          <div className="surface-card email-editor">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Editor</p>
                <h2>Make it yours</h2>
              </div>
              {model && <span className="model-tag">{model}</span>}
            </div>

            <label className="field-label" htmlFor="subject">Subject line</label>
            <input
              id="subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Generated subject appears here"
            />

            <label className="field-label" htmlFor="body">Message</label>
            <textarea
              id="body"
              rows={14}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Generate a draft with your Second Brain, then polish it before sending."
            />

            <PearlButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => void send()}
              disabled={sending || !subject.trim() || !body.trim()}
              icon={sending ? <Loader2 className="spin" size={15} /> : <Send size={15} />}
              label={sending ? 'Sending…' : `Send to ${lead?.businessName || 'recipient'}`}
            />
          </div>

          {/* Delivery Trail */}
          <div className="surface-card email-history">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Delivery trail</p>
                <h2>Recent outreach</h2>
              </div>
              <History size={16} className="text-[#ffe7ff]" />
            </div>

            {logs.length ? (
              <div className="activity-list">
                {logs.slice(0, 5).map((log) => (
                  <div className="activity-row" key={log.id}>
                    <span className="activity-icon violet">
                      <Mail size={14} />
                    </span>
                    <span>
                      <b>{log.description}</b>
                      <small>{new Date(log.createdAt).toLocaleString()}</small>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Mail size={21} />
                <span>No outreach recorded yet.</span>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
