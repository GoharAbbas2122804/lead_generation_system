'use client';

import { useState, useEffect } from 'react';
import { X, Check, Loader2 } from 'lucide-react';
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
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'engaged', label: 'Engaged' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Closed won' },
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
      setError('Company name is required.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = {
        id: leadToEdit?.id,
        businessName: businessName.trim(),
        category: category.trim(),
        dealValue,
        stage,
        pipelineType,
        priority,
        probability,
        assignedTo,
        meetingTime: meetingTime ? new Date(meetingTime).toISOString() : null,
        followupDate: followupDate ? new Date(followupDate).toISOString() : null,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
      };

      const res = await fetch('/api/leads', {
        method: leadToEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save deal.');

      onSaved(data.lead);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save deal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--ink-primary)]/30 backdrop-blur-[2px] animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-xl p-6 md:p-8 text-[var(--ink-primary)] space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink-primary)] tracking-tight">
              {leadToEdit ? `Edit ${leadToEdit.businessName}` : 'New deal'}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] font-mono mt-0.5">
              Set deal value, stage, owner, and meeting dates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deal modal"
            className="p-2 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-[16px] bg-[var(--signal-crimson)]/10 border border-[var(--signal-crimson)]/30 text-[var(--signal-crimson)] text-xs font-mono">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-mono">
          {/* Company Name & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">
                Company name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Acme Cloud Corp"
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">
                Industry
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. SaaS / Cloud Dev"
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)]"
              />
            </div>
          </div>

          {/* Deal Value & Win Probability */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">
                Deal value ($)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-2.5 text-[var(--ink-tertiary)]">$</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={dealValue}
                  onChange={(e) => setDealValue(Number(e.target.value))}
                  className="w-full pl-8 pr-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono focus:outline-none focus:border-[var(--ink-primary)]"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[var(--ink-secondary)] text-[11px] font-medium">Win probability: {probability}%</label>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={probability}
                onChange={(e) => setProbability(Number(e.target.value))}
                className="w-full accent-[var(--signal-emerald)] cursor-pointer mt-2"
              />
            </div>
          </div>

          {/* Stage & Pipeline Persona */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as LeadRecord['stage'])}
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
              >
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Pipeline type</label>
              <select
                value={pipelineType}
                onChange={(e) => setPipelineType(e.target.value as typeof pipelineType)}
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
              >
                <option value="sales">B2B sales</option>
                <option value="software">Software engineering</option>
                <option value="consulting">Consulting</option>
                <option value="general">General</option>
              </select>
            </div>
          </div>

          {/* Owner & Priority */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Owner</label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
              >
                {REPS.map((rep) => (
                  <option key={rep} value={rep}>
                    {rep}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--ink-primary)]"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* Meeting Time & Follow-up Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Meeting time</label>
              <input
                type="datetime-local"
                value={meetingTime}
                onChange={(e) => setMeetingTime(e.target.value)}
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono focus:outline-none focus:border-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Follow-up date</label>
              <input
                type="datetime-local"
                value={followupDate}
                onChange={(e) => setFollowupDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono focus:outline-none focus:border-[var(--ink-primary)]"
              />
            </div>
          </div>

          {/* Contact Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@company.com"
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)]"
              />
            </div>
          </div>

          {/* Scope / Notes */}
          <div>
            <label className="block text-[var(--ink-secondary)] text-[11px] font-medium mb-1.5">
              Notes and scope
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Next.js 16 refactor + database architecture."
              className="w-full px-4 py-2.5 rounded-[16px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)]"
            />
          </div>

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--surface-hairline)]">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-[var(--surface-hairline)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-all cursor-pointer font-mono"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>{leadToEdit ? 'Save changes' : 'Create deal'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
