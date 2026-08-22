'use me';
'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Mail,
  Send,
  Loader,
  CheckCircle,
  AlertTriangle,
  FileText,
  User,
  Sliders,
  History,
  Info,
} from 'lucide-react';

interface Lead {
  id: string;
  businessName: string;
  category: string;
  rating: number;
  reviewCount: number;
  city: string;
  address: string;
  website: string;
  email: string;
  emails: string[];
}

interface Activity {
  id: string;
  leadId: string;
  type: string;
  description: string;
  createdAt: string;
  metadata?: string; // JSON string
}

export default function EmailEnginePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  
  // Form State
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [serviceDesc, setServiceDesc] = useState('high-converting web design & local SEO acceleration');
  const [goal, setGoal] = useState('Book a 15-minute quick strategy call');
  const [tone, setTone] = useState('friendly, direct, professional');
  
  // Generation State
  const [generating, setGenerating] = useState(false);
  const [generatedSubject, setGeneratedSubject] = useState('');
  const [generatedBody, setGeneratedBody] = useState('');
  const [modelUsed, setModelUsed] = useState('');
  
  // Sending State
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [success, setSuccess] = useState(false);
  
  // History State
  const [outreachLogs, setOutreachLogs] = useState<Activity[]>([]);

  const loadLeads = async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch('/api/leads');
      const data = await res.json();
      if (data.leads) {
        // Filter leads that have at least one email address
        const emailLeads = data.leads.filter(
          (l: Lead) => l.email || (l.emails && l.emails.length > 0)
        );
        setLeads(emailLeads);
        if (emailLeads.length > 0) {
          setSelectedLeadId(emailLeads[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load email leads:', err);
    } finally {
      setLoadingLeads(false);
    }
  };

  const loadLogs = async () => {
    try {
      const res = await fetch('/api/stats');
      const data = await res.json();
      if (data.recentActivities) {
        const emailActs = data.recentActivities.filter(
          (a: Activity) => a.type === 'email_sent'
        );
        setOutreachLogs(emailActs);
      }
    } catch (err) {
      console.error('Failed to load outreach logs:', err);
    }
  };

  useEffect(() => {
    loadLeads();
    loadLogs();
  }, []);

  const handleGenerateDraft = async () => {
    const lead = leads.find((l) => l.id === selectedLeadId);
    if (!lead) {
      setStatusMsg('Please select a target lead first.');
      return;
    }

    setGenerating(true);
    setStatusMsg('');
    setSuccess(false);

    // Fetch local NVIDIA API key override
    const apiKey = localStorage.getItem('NVIDIA_API_KEY') || undefined;

    try {
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead,
          serviceDescription: serviceDesc.trim(),
          goal: goal.trim(),
          tone: tone.trim(),
          apiKey,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setGeneratedSubject(data.draft.subject);
        setGeneratedBody(data.draft.body);
        setModelUsed(data.draft.modelUsed);
      } else {
        setStatusMsg(data.error || 'Failed to generate email draft.');
      }
    } catch (err: any) {
      setStatusMsg(err.message || 'Request failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSendEmail = async () => {
    const lead = leads.find((l) => l.id === selectedLeadId);
    if (!lead) return;
    
    if (!generatedSubject.trim() || !generatedBody.trim()) {
      setStatusMsg('Subject and Body must not be empty.');
      return;
    }

    setSending(true);
    setStatusMsg('');
    setSuccess(false);

    // Fetch local Resend API key override
    const apiKey = localStorage.getItem('RESEND_API_KEY') || undefined;
    const sender = localStorage.getItem('SENDER_EMAIL') || undefined;

    try {
      const res = await fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          toEmail: lead.email || lead.emails[0],
          fromEmail: sender,
          subject: generatedSubject.trim(),
          body: generatedBody.trim(),
          apiKey,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccess(true);
        setStatusMsg(
          data.result.isSimulated
            ? 'Success! outreach dispatch simulated. Check server console for mock output.'
            : 'Outreach email successfully sent using Resend Delivery Engine!'
        );
        // Clear draft
        setGeneratedSubject('');
        setGeneratedBody('');
        // Reload history logs
        loadLogs();
      } else {
        setStatusMsg(data.error || 'Failed to dispatch email.');
      }
    } catch (err: any) {
      setStatusMsg(err.message || 'Email request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-800">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          AI Email Engine
        </h1>
        <p className="text-slate-500 text-sm mt-1 font-medium">
          Generate short, high-converting cold outreach templates using NVIDIA NIM Llama-3.1-Nemotron, and send them using Resend.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left Columns: Parameters Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Sliders className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Outreach Parameters</h2>
            </div>

            {loadingLeads ? (
              <div className="flex items-center justify-center py-6 text-slate-400 gap-2">
                <Loader className="w-4 h-4 animate-spin text-blue-600" />
                <span className="text-xs font-semibold">Loading target lead list...</span>
              </div>
            ) : leads.length === 0 ? (
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs flex gap-2 font-medium">
                <Info className="w-4 h-4 shrink-0 text-amber-600" />
                <div>
                  <span className="font-bold block">No Leads with Emails</span>
                  <span>Scrape some local listings first to populate leads with email contacts.</span>
                </div>
              </div>
            ) : (
              /* Lead Selector */
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Select Target Lead
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <select
                    value={selectedLeadId}
                    onChange={(e) => setSelectedLeadId(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs focus:border-blue-500 outline-none font-medium"
                  >
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.businessName} ({l.email || l.emails[0]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Service Offer Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Our Core Offer
              </label>
              <textarea
                placeholder="Core service description or value proposition..."
                value={serviceDesc}
                onChange={(e) => setServiceDesc(e.target.value)}
                rows={2}
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-slate-850 text-xs focus:border-blue-500 outline-none resize-none font-medium"
              />
            </div>

            {/* Goal Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                desired Call-to-action (Goal)
              </label>
              <input
                type="text"
                placeholder="e.g. Book a 15-min call this Thursday"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-850 text-xs focus:border-blue-500 outline-none font-medium"
              />
            </div>

            {/* Tone Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Copywriting Tone
              </label>
              <input
                type="text"
                placeholder="e.g. friendly, professional, casual"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-850 text-xs focus:border-blue-500 outline-none font-medium"
              />
            </div>

            <button
              onClick={handleGenerateDraft}
              disabled={generating || leads.length === 0}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm shadow-md shadow-blue-500/10 hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader className="w-4.5 h-4.5 animate-spin" />
                  <span>Drafting email copy...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4.5 h-4.5 fill-current" />
                  <span>Generate AI Outreach Draft</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Columns: Draft Editor & outreach logs */}
        <div className="lg:col-span-3 space-y-6">
          {/* Draft Preview & Editor */}
          <div className="glass-panel rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Outreach Editor</h2>
              </div>
              {modelUsed && (
                <span className="text-[9px] px-2 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-800 font-mono font-semibold">
                  {modelUsed}
                </span>
              )}
            </div>

            {statusMsg && (
              <div className={`p-3.5 rounded-xl border text-xs flex gap-2 font-medium ${
                success
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}>
                {success ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Editable Subject */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Email Subject Line
              </label>
              <input
                type="text"
                placeholder="No draft generated yet. Click generate on the left."
                value={generatedSubject}
                onChange={(e) => setGeneratedSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs focus:border-blue-500 outline-none font-medium"
              />
            </div>

            {/* Editable Body */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Email Body Text
              </label>
              <textarea
                placeholder="The AI outreach copywriting will populate here. Customize it before clicking send."
                value={generatedBody}
                onChange={(e) => setGeneratedBody(e.target.value)}
                rows={10}
                className="w-full p-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs focus:border-blue-500 outline-none resize-none font-sans font-medium"
              />
            </div>

            <button
              onClick={handleSendEmail}
              disabled={sending || !generatedSubject.trim() || !generatedBody.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-md shadow-blue-500/10 hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
            >
              {sending ? (
                <>
                  <Loader className="w-4.5 h-4.5 animate-spin" />
                  <span>Dispatching outreach...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Send Cold outreach Email</span>
                </>
              )}
            </button>
          </div>

          {/* Outreach logs / History */}
          <div className="glass-panel rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-4">
              <History className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Outreach Sent History</h3>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-2.5 pr-2">
              {outreachLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 font-bold border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  No outreach emails recorded.
                </div>
              ) : (
                outreachLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl bg-white border border-slate-150 flex items-start justify-between text-xs gap-4 shadow-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-700 leading-snug">{log.description}</p>
                      <span className="text-[10px] text-slate-400 block mt-1 font-semibold">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 font-bold uppercase tracking-wider">
                      Delivered
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
