'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Send,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  Ban,
  ArrowRight,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import { classifyInboundReply, type ClassificationResult, type ReplyIntent } from '@/lib/email/reply-classifier';

interface PresetReply {
  label: string;
  intent: ReplyIntent;
  from: string;
  subject: string;
  body: string;
}

const PRESET_REPLIES: PresetReply[] = [
  {
    label: 'Meeting Request (Cal.com)',
    intent: 'meeting_request',
    from: 'sarah.connor@cyberdyne.io',
    subject: 'Re: Scaling your outbound sales architecture',
    body: "Hi team, thanks for reaching out. We are actually exploring a revamp for our pipeline this quarter. Let's hop on a call tomorrow at 3pm to discuss how your team can help us. Feel free to book directly on my calendar: https://cal.com/sarah-cyberdyne/20min or send a calendar invite.",
  },
  {
    label: 'Interested (Pricing & Case Studies)',
    intent: 'interested',
    from: 'marcus.vance@apexretail.com',
    subject: 'Re: Partnership query regarding ecommerce infrastructure',
    body: 'Hey Gohar, this sounds interesting. Could you send over more details on your pricing packages and some portfolio case studies for retail stores?',
  },
  {
    label: 'Decline (Existing Vendor)',
    intent: 'not_interested',
    from: 'robert.chen@fintechpulse.co',
    subject: 'Re: Cold outreach follow-up',
    body: 'Thanks for reaching out, but we already have a dedicated in-house team handling this and are not interested at this time. Pass on this.',
  },
  {
    label: 'Out of Office (Auto-Reply)',
    intent: 'out_of_office',
    from: 'elena.rostova@globalventures.org',
    subject: 'Automatic reply: Out of Office',
    body: 'I am currently out of the office on annual leave with limited access to email. I will reply to your message when I return next Tuesday.',
  },
  {
    label: 'Unsubscribe / Opt-Out',
    intent: 'unsubscribe',
    from: 'optout-lead@nomail.com',
    subject: 'Re: Quick inquiry',
    body: 'Please unsubscribe me and remove my email from your database immediately. Do not contact us again.',
  },
];

interface InboundReplySimulatorProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadStageUpdated?: () => void;
}

export function InboundReplySimulator({
  isOpen,
  onClose,
  onLeadStageUpdated,
}: InboundReplySimulatorProps) {
  const [selectedPreset, setSelectedPreset] = useState<number>(0);
  const [fromEmail, setFromEmail] = useState(PRESET_REPLIES[0].from);
  const [subject, setSubject] = useState(PRESET_REPLIES[0].subject);
  const [bodyText, setBodyText] = useState(PRESET_REPLIES[0].body);

  const [classification, setClassification] = useState<ClassificationResult | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  const [isFiringWebhook, setIsFiringWebhook] = useState(false);
  const [webhookResult, setWebhookResult] = useState<{
    success: boolean;
    leadId?: string;
    businessName?: string;
    actionTaken?: string;
    stageTransition?: { from: string; to: string };
  } | null>(null);

  // Live classification on text change
  useEffect(() => {
    let cancelled = false;
    setIsClassifying(true);
    const timer = setTimeout(async () => {
      try {
        const result = await classifyInboundReply({
          subject,
          body: bodyText,
        });
        if (!cancelled) {
          setClassification(result);
        }
      } finally {
        if (!cancelled) setIsClassifying(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [subject, bodyText]);

  const loadPreset = (idx: number) => {
    setSelectedPreset(idx);
    const preset = PRESET_REPLIES[idx];
    setFromEmail(preset.from);
    setSubject(preset.subject);
    setBodyText(preset.body);
    setWebhookResult(null);
  };

  const handleExecuteWebhook = async () => {
    setIsFiringWebhook(true);
    setWebhookResult(null);
    try {
      const res = await fetch('/api/webhooks/incoming-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: fromEmail,
          to: 'outreach@ghostlead.ai',
          subject,
          body: bodyText,
        }),
      });
      const data = await res.json();
      setWebhookResult(data);
      if (data.success && onLeadStageUpdated) {
        onLeadStageUpdated();
      }
    } catch {
      setWebhookResult({
        success: false,
        actionTaken: 'Network failure calling webhook endpoint.',
      });
    } finally {
      setIsFiringWebhook(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-3xl rounded-[24px] bg-[#121316] border border-white/10 p-6 shadow-2xl text-white space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <span>Autonomous Inbound Reply & Triage Sandbox</span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Live Engine
                </span>
              </h2>
              <p className="text-xs text-[#979799]">
                Simulate inbound prospect replies to test automatic sentiment classification, CRM stage jumping, and suppression enforcement.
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

        {/* Preset Selector Carousel */}
        <div className="space-y-1.5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#979799]">
            Load Sample Reply Template
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_REPLIES.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => loadPreset(idx)}
                className={`px-3 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                  selectedPreset === idx
                    ? 'bg-white text-[#17191c] font-semibold'
                    : 'bg-[#17191d] border border-white/10 text-[#979799] hover:text-white hover:border-white/25'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-mono uppercase text-[#979799] mb-1">
              Prospect Email (From)
            </label>
            <input
              type="text"
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#17191d] border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-white/40"
              placeholder="prospect@company.com"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-[#979799] mb-1">
              Email Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#17191d] border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-white/40"
              placeholder="Re: Partnership discussion"
            />
          </div>
        </div>

        {/* Body Textarea */}
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#979799] mb-1">
            Prospect Message Body
          </label>
          <textarea
            rows={4}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            className="w-full p-3 rounded-xl bg-[#17191d] border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-white/40 resize-none leading-relaxed"
            placeholder="Type or paste incoming email response..."
          />
        </div>

        {/* Live Intent Classification Output */}
        {classification && (
          <div className="p-4 rounded-[20px] bg-[#17191d] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-[#979799] tracking-wider">
                Autonomous AI Triage Result
              </span>
              <span className="text-[10px] font-mono text-white flex items-center gap-1">
                <span className="text-[#979799]">Confidence:</span>
                <strong className="text-emerald-400">{Math.round(classification.confidence * 100)}%</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase border ${
                  classification.intent === 'meeting_request'
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                    : classification.intent === 'interested'
                    ? 'bg-indigo-950/80 text-indigo-300 border-indigo-700/60'
                    : classification.intent === 'not_interested'
                    ? 'bg-rose-950/80 text-rose-300 border-rose-700/60'
                    : classification.intent === 'out_of_office'
                    ? 'bg-amber-950/80 text-amber-300 border-amber-700/60'
                    : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                }`}
              >
                Intent: {classification.intent.replace('_', ' ')}
              </span>

              {classification.extractedDetails?.proposedTimes && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-white border border-white/15 flex items-center gap-1">
                  <Calendar size={10} />
                  <span>Times: {classification.extractedDetails.proposedTimes.join(', ')}</span>
                </span>
              )}

              {classification.extractedDetails?.alternativeContact && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-white border border-white/15">
                  Alt Contact: {classification.extractedDetails.alternativeContact}
                </span>
              )}
            </div>

            <p className="text-xs text-[#d4d6db] font-mono leading-relaxed">
              <strong className="text-white">Action: </strong>
              {classification.recommendedAction}
            </p>
          </div>
        )}

        {/* Webhook Execution Feedback */}
        {webhookResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-mono ${
              webhookResult.success
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold mb-1">
              {webhookResult.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              <span>
                {webhookResult.success
                  ? `Webhook Executed Successfully (${webhookResult.businessName || 'Lead Matched'})`
                  : 'Webhook Error'}
              </span>
            </div>
            <p className="text-[11px] opacity-90">{webhookResult.actionTaken}</p>
            {webhookResult.stageTransition && (
              <p className="text-[10px] mt-1 text-white">
                Stage Transition: <span className="underline">{webhookResult.stageTransition.from}</span> &rarr;{' '}
                <strong className="uppercase">{webhookResult.stageTransition.to}</strong>
              </p>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => loadPreset(selectedPreset)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 text-xs font-mono text-[#979799] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExecuteWebhook()}
            disabled={isFiringWebhook}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isFiringWebhook ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Executing Webhook...</span>
              </>
            ) : (
              <>
                <Send size={13} />
                <span>Execute Inbound Webhook</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
