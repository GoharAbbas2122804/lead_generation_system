'use client';

import {
  X, Building2, Globe, Mail, Phone, MapPin, User,
  Calendar, DollarSign, Target, Check, Sparkles, Send,
  Clock, ShieldCheck, ArrowRight, Edit3
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface CompanyInspectorDrawerProps {
  lead: LeadRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenMeetingModal: (lead: LeadRecord) => void;
  onOpenEditModal: (lead: LeadRecord) => void;
  onToggleICP: (lead: LeadRecord) => Promise<void>;
}

export function CompanyInspectorDrawer({
  lead,
  isOpen,
  onClose,
  onOpenMeetingModal,
  onOpenEditModal,
  onToggleICP,
}: CompanyInspectorDrawerProps) {
  if (!isOpen || !lead) return null;

  const domain =
    lead.domain ||
    (lead.website ? lead.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : 'domain.com');

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg h-full bg-[#0a0b10] border-l border-[#2a2833] shadow-2xl flex flex-col text-white overflow-y-auto">
        {/* Drawer Header */}
        <div className="p-5 border-b border-[#2a2833] flex items-start justify-between bg-[#0f1016]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#663af3]/40 to-[#ffe7ff]/20 border border-[#663af3]/50 flex items-center justify-center font-bold text-base text-white shadow-inner">
              {lead.businessName.slice(0, 1)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">
                  {lead.businessName}
                </h2>
                <button
                  type="button"
                  onClick={() => void onToggleICP(lead)}
                  title="Click to toggle ICP"
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer transition-all ${
                    lead.icp
                      ? 'bg-[#66e0b1]/15 text-[#66e0b1] border border-[#66e0b1]/30'
                      : 'bg-white/5 text-[#9593a6] border border-[#2a2833]'
                  }`}
                >
                  <Target size={10} />
                  <span>ICP: {lead.icp ? 'True' : 'False'}</span>
                </button>
              </div>
              <p className="text-xs text-[#9593a6] mt-0.5">{lead.category}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenEditModal(lead)}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white transition-all cursor-pointer"
              title="Edit Deal"
            >
              <Edit3 size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-[#9593a6] hover:text-white transition-all cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Drawer Body Content */}
        <div className="p-5 space-y-5 text-xs flex-1">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#12131c] border border-[#2a2833] text-center">
            <div>
              <span className="text-[10px] uppercase font-mono text-[#9593a6]">Deal Value</span>
              <div className="text-base font-bold text-white font-mono mt-0.5">
                ${(lead.dealValue || 15000).toLocaleString()}
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-[#9593a6]">Win Probability</span>
              <div className="text-base font-bold text-[#66e0b1] font-mono mt-0.5">
                {lead.probability ?? 50}%
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-[#9593a6]">Stage</span>
              <div className="text-xs font-bold text-[#d4b8e5] uppercase mt-1">
                {lead.stage}
              </div>
            </div>
          </div>

          {/* AI ICP & Fit Assessment */}
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#151226] to-[#0f1016] border border-[#663af3]/30 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#d4b8e5] font-semibold text-xs">
              <Sparkles size={13} className="text-[#663af3]" />
              <span>Twenty AI ICP Evaluation</span>
            </div>
            <p className="text-[11px] text-[#d1cbd9] leading-relaxed">
              {lead.icp
                ? `High ICP alignment: Deal value $${(lead.dealValue || 0).toLocaleString()} meets enterprise tier with verified decision-maker access (${lead.contactPerson || 'Executive'}). High closing velocity recommended.`
                : `Secondary fit: Outside core ICP revenue threshold. AI suggests qualifying technical requirements before committing dedicated sprint time.`}
            </p>
          </div>

          {/* Contact & Company Details */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] uppercase font-bold text-[#9593a6] tracking-wider font-mono">
              Account Overview
            </h4>
            <div className="space-y-2 rounded-xl bg-[#12131c] border border-[#2a2833] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9593a6] flex items-center gap-1.5">
                  <Globe size={13} /> Domain
                </span>
                <a
                  href={`https://${domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[#d4b8e5] hover:underline"
                >
                  {domain}
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9593a6] flex items-center gap-1.5">
                  <User size={13} /> Account Owner
                </span>
                <span className="text-white font-medium">{lead.assignedTo || 'Henry Wilson'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9593a6] flex items-center gap-1.5">
                  <MapPin size={13} /> Location
                </span>
                <span className="text-[#d1cbd9] text-right truncate max-w-[200px]">
                  {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9593a6] flex items-center gap-1.5">
                  <Clock size={13} /> Idle Time
                </span>
                <span className="font-mono text-white">{lead.idleDays ?? 2} days</span>
              </div>
            </div>
          </div>

          {/* Key Decision Maker */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] uppercase font-bold text-[#9593a6] tracking-wider font-mono">
              Key Contact Person
            </h4>
            <div className="space-y-2 rounded-xl bg-[#12131c] border border-[#2a2833] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9593a6]">Full Name</span>
                <span className="text-white font-semibold">
                  {lead.contactPerson || 'Key Decision Maker'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9593a6]">Role / Title</span>
                <span className="text-[#d4b8e5] font-mono">
                  {lead.contactRole || 'Founder / CTO'}
                </span>
              </div>
              {lead.email && (
                <div className="flex items-center justify-between">
                  <span className="text-[#9593a6]">Direct Email</span>
                  <a
                    href={`mailto:${lead.email}`}
                    className="text-[#66e0b1] font-mono hover:underline truncate max-w-[200px]"
                  >
                    {lead.email}
                  </a>
                </div>
              )}
              {lead.phone && (
                <div className="flex items-center justify-between">
                  <span className="text-[#9593a6]">Phone</span>
                  <a href={`tel:${lead.phone}`} className="text-white font-mono hover:underline">
                    {lead.phone}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Scheduled Meeting Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] uppercase font-bold text-[#9593a6] tracking-wider font-mono">
                Meeting Schedule
              </h4>
              <button
                type="button"
                onClick={() => onOpenMeetingModal(lead)}
                className="text-[11px] font-semibold text-[#d4b8e5] hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Sparkles size={11} />
                <span>AI Meeting Prep</span>
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#12131c] border border-[#2a2833] flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Calendar size={15} className="text-[#d4b8e5]" />
                <div>
                  <div className="font-semibold text-white">
                    {lead.meetingTime
                      ? new Date(lead.meetingTime).toLocaleString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : 'No meeting currently set'}
                  </div>
                  <div className="text-[10px] text-[#9593a6]">
                    {lead.meetingTime ? 'Calendar slot confirmed' : 'Click to book discovery call'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenMeetingModal(lead)}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                {lead.meetingTime ? 'Briefing & Nudge' : 'Schedule'}
              </button>
            </div>
          </div>

          {/* Strategic Scope & AI Notes */}
          <div className="space-y-2">
            <h4 className="text-[11px] uppercase font-bold text-[#9593a6] tracking-wider font-mono">
              Deal Notes & Strategic Scope
            </h4>
            <div className="p-3 rounded-xl bg-[#08080c] border border-[#2a2833] text-xs text-[#d1cbd9] leading-relaxed whitespace-pre-wrap">
              {lead.aiNotes || lead.notes || 'No custom notes recorded for this deal.'}
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-[#2a2833] bg-[#0f1016] flex items-center justify-between gap-3">
          <a
            href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(`Partnership discussion — ${lead.businessName}`)}`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#2a2833] text-xs text-[#d1cbd9] hover:text-white transition-all cursor-pointer"
          >
            <Send size={13} />
            <span>Compose Email</span>
          </a>

          <button
            type="button"
            onClick={() => onOpenMeetingModal(lead)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] hover:from-[#7645ff] hover:to-[#9268ff] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            <Sparkles size={14} />
            <span>Launch AI Copilot Actions</span>
          </button>
        </div>
      </div>
    </div>
  );
}
