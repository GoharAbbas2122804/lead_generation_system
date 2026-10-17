'use client';

import { useState, useEffect } from 'react';
import { X, DollarSign, Calendar, User, Tag, Layers, Check, Loader2, Sparkles } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface DealModalProps {
  isOpen: boolean;
  onClose: () => void;
  leadToEdit: LeadRecord | null;
  defaultStage?: LeadRecord['stage'];
  onSaved: (lead: LeadRecord) => void;
}

const REPS = ['Henry Wilson', 'Emma Davis', 'Sarah Connor', 'Dario Amodei', 'Alex Mercer'];
const STAGES: { value: LeadRecord['stage']; label: string }[] = [
  { value: 'new', label: 'Discovery / New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'engaged', label: 'Engaged' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'meeting', label: 'Demo / Meeting' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Closed Won' },
];

export function DealModal({
  isOpen,
  onClose,
  leadToEdit,
  defaultStage = 'new',
  onSaved,
}: DealModalProps) {
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('');
  const [dealValue, setDealValue] = useState<number>(25000);
  const [stage, setStage] = useState<LeadRecord['stage']>(defaultStage);
  const [pipelineType, setPipelineType] = useState<'sales' | 'software' | 'consulting' | 'general'>('sales');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [probability, setProbability] = useState<number>(50);
  const [assignedTo, setAssignedTo] = useState('Henry Wilson');
  const [meetingTime, setMeetingTime] = useState('');
  const [followupDate, setFollowupDate] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (leadToEdit) {
      setBusinessName(leadToEdit.businessName);
      setCategory(leadToEdit.category || 'Technology');
      setDealValue(leadToEdit.dealValue || 15000);
      setStage(leadToEdit.stage);
      setPipelineType(leadToEdit.pipelineType || 'sales');
      setPriority(leadToEdit.priority || 'medium');
      setProbability(leadToEdit.probability ?? 50);
      setAssignedTo(leadToEdit.assignedTo || 'Henry Wilson');
      setEmail(leadToEdit.email || '');
      setPhone(leadToEdit.phone || '');
      setNotes(leadToEdit.notes || '');

      if (leadToEdit.meetingTime) {
        try {
          const d = new Date(leadToEdit.meetingTime);
          setMeetingTime(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
        } catch {
          setMeetingTime('');
        }
      } else {
        setMeetingTime('');
      }

      if (leadToEdit.followupDate) {
        try {
          const d = new Date(leadToEdit.followupDate);
          setFollowupDate(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
        } catch {
          setFollowupDate('');
        }
      } else {
        setFollowupDate('');
      }
    } else {
      setBusinessName('');
      setCategory('Software Engineering / SaaS');
      setDealValue(25000);
      setStage(defaultStage);
      setPipelineType('sales');
      setPriority('medium');
      setProbability(50);
      setAssignedTo('Henry Wilson');
      setMeetingTime('');
      setFollowupDate('');
      setEmail('');
      setPhone('');
      setNotes('');
    }
    setError('');
  }, [leadToEdit, defaultStage, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setError('Deal / Business Name is required.');
      return;
    }

    setSaving(true);
    setError('');

    const payload = {
      id: leadToEdit?.id,
      businessName: businessName.trim(),
      category: category.trim(),
      dealValue: Number(dealValue) || 0,
      stage,
      pipelineType,
      priority,
      probability: Number(probability) || 0,
      assignedTo,
      meetingTime: meetingTime ? new Date(meetingTime).toISOString() : undefined,
      followupDate: followupDate ? new Date(followupDate).toISOString() : undefined,
      email: email.trim(),
      phone: phone.trim(),
      notes: notes.trim(),
    };

    try {
      const url = '/api/leads';
      const method = leadToEdit ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save deal.');
      onSaved(data.lead);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0b0c10] border border-[#2a2833] shadow-2xl p-6 text-white space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#2a2833]/80 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              {leadToEdit ? 'Edit Deal & Pipeline Record' : 'Create New Pipeline Opportunity'}
            </h2>
            <p className="text-xs text-[#9593a6]">
              {leadToEdit
                ? `Update terms, probability, or assigned team member for ${leadToEdit.businessName}.`
                : 'Add a new client deal to your revenue pipeline.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9593a6] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#ff7e8d]/10 border border-[#ff7e8d]/30 text-xs text-[#ff7e8d]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Business & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">
                Deal / Company Name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Acme Cloud Corp"
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
              />
            </div>
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">
                Category / Sector
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. SaaS / Software Dev / Healthcare"
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
              />
            </div>
          </div>

          {/* Deal Value & Win Probability */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">
                Deal Financial Value ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-[#9593a6]">$</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={dealValue}
                  onChange={(e) => setDealValue(Number(e.target.value))}
                  className="w-full pl-7 pr-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white font-mono focus:outline-none focus:border-[#663af3]"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[#d1cbd9] font-medium">Win Probability: {probability}%</label>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={probability}
                onChange={(e) => setProbability(Number(e.target.value))}
                className="w-full accent-[#663af3] cursor-pointer mt-2"
              />
            </div>
          </div>

          {/* Stage & Pipeline Persona */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Pipeline Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as LeadRecord['stage'])}
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white focus:outline-none focus:border-[#663af3]"
              >
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Persona & Workflow</label>
              <select
                value={pipelineType}
                onChange={(e) => setPipelineType(e.target.value as typeof pipelineType)}
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white focus:outline-none focus:border-[#663af3]"
              >
                <option value="sales">💼 B2B Sales & Growth Rep</option>
                <option value="software">💻 Software Dev & Engineering</option>
                <option value="consulting">🚀 High-Ticket Consulting</option>
                <option value="general">⚡ General Business</option>
              </select>
            </div>
          </div>

          {/* Owner & Priority */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Assigned Account Owner</label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white focus:outline-none focus:border-[#663af3]"
              >
                {REPS.map((rep) => (
                  <option key={rep} value={rep}>
                    {rep}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Opportunity Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white focus:outline-none focus:border-[#663af3]"
              >
                <option value="urgent">🔴 Urgent (Closing this week)</option>
                <option value="high">🟠 High Priority</option>
                <option value="medium">🔵 Medium Priority</option>
                <option value="low">⚪ Low / Long-term</option>
              </select>
            </div>
          </div>

          {/* Meeting Time & Follow-up Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Scheduled Meeting Time</label>
              <input
                type="datetime-local"
                value={meetingTime}
                onChange={(e) => setMeetingTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white font-mono focus:outline-none focus:border-[#663af3]"
              />
            </div>
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Next Follow-up Reminder</label>
              <input
                type="datetime-local"
                value={followupDate}
                onChange={(e) => setFollowupDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white font-mono focus:outline-none focus:border-[#663af3]"
              />
            </div>
          </div>

          {/* Contact Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Client Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@company.com"
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
              />
            </div>
            <div>
              <label className="block text-[#d1cbd9] font-medium mb-1">Client Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
              />
            </div>
          </div>

          {/* Scope / Notes */}
          <div>
            <label className="block text-[#d1cbd9] font-medium mb-1">
              Deal Notes & Strategic Scope
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Next.js 16 refactor + Supabase database migration. Client interested in 3-month milestone retainer."
              className="w-full px-3 py-2 rounded-xl bg-[#12131a] border border-[#2a2833] text-white placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
            />
          </div>

          {/* Submit Action */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#2a2833]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#9593a6] hover:text-white transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] hover:from-[#7645ff] hover:to-[#9268ff] text-white text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>{leadToEdit ? 'Save Changes' : 'Create Opportunity'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
