'use client';

import {
  X, Globe, Mail, Phone, MapPin, User,
  Calendar, Target, Sparkles, Send,
  Clock, Edit3
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';
import { AIGatewayCard } from '@/components/ai-gateway-card';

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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg h-full bg-[#121316] border-l border-white/10 shadow-2xl flex flex-col text-white overflow-y-auto">
        {/* Drawer Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-start justify-between bg-[#17191d]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold text-base shadow-sm">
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
                  title="Click to toggle ICP fit"
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                    lead.icp
                      ? 'bg-white text-[#17191c]'
                      : 'bg-transparent text-[#979799] border border-white/20 hover:text-white'
                  }`}
                >
                  <Target size={10} />
                  <span>ICP: {lead.icp ? 'True' : 'False'}</span>
                </button>
              </div>
              <p className="text-xs font-mono text-[#979799] mt-0.5">{lead.category}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenEditModal(lead)}
              className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-all cursor-pointer"
              title="Edit Deal"
            >
              <Edit3 size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-all cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Drawer Body Content */}
        <div className="p-5 space-y-5 text-xs flex-1">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-3 gap-2.5 p-4 rounded-[20px] bg-[#17191d] border border-white/10 text-center">
            <div>
              <span className="text-[10px] uppercase font-mono text-[#979799]">Deal Value</span>
              <div className="text-base font-bold text-white font-mono mt-0.5">
                ${(lead.dealValue || 15000).toLocaleString()}
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-[#979799]">Win Probability</span>
              <div className="text-base font-bold text-white font-mono mt-0.5">
                {lead.probability ?? 50}%
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-[#979799]">Stage</span>
              <div className="text-xs font-bold text-white font-mono uppercase mt-1">
                {lead.stage}
              </div>
            </div>
          </div>

          {/* AI ICP & Fit Assessment */}
          <div className="p-4 rounded-[20px] bg-[#17191d] border border-white/10 space-y-1.5">
            <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
              <Sparkles size={13} className="text-white" />
              <span>AI Fit Evaluation</span>
            </div>
            <p className="text-[11px] text-[#d4d6db] leading-relaxed">
              {lead.icp
                ? `High ICP alignment: Deal value $${(lead.dealValue || 0).toLocaleString()} meets enterprise tier with verified decision-maker access (${lead.contactPerson || 'Executive'}). High closing velocity recommended.`
                : `Secondary fit: Outside core ICP revenue threshold. AI suggests qualifying technical requirements before committing dedicated sprint time.`}
            </p>
          </div>

          {/* AI Gateway Profile & Services Intelligence */}
          <AIGatewayCard lead={lead} compact />

          {/* Contact & Company Details */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
              Account Overview
            </h4>
            <div className="space-y-2.5 rounded-[20px] bg-[#17191d] border border-white/10 p-4 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-[#979799] flex items-center gap-1.5">
                  <Globe size={13} /> Domain
                </span>
                <a
                  href={`https://${domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-white underline"
                >
                  {domain}
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#979799] flex items-center gap-1.5">
                  <User size={13} /> Account Owner
                </span>
                <span className="text-white font-medium">{lead.assignedTo || 'Henry Wilson'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#979799] flex items-center gap-1.5">
                  <MapPin size={13} /> Location
                </span>
                <span className="text-[#d4d6db] text-right truncate max-w-[200px]">
                  {lead.address || `${lead.city || 'San Francisco'}, ${lead.state || 'CA'}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#979799] flex items-center gap-1.5">
                  <Clock size={13} /> Idle Time
                </span>
                <span className="text-white">{lead.idleDays ?? 2} days</span>
              </div>
            </div>
          </div>

          {/* Key Decision Maker */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
              Key Contact Person
            </h4>
            <div className="space-y-2.5 rounded-[20px] bg-[#17191d] border border-white/10 p-4 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-[#979799]">Full Name</span>
                <span className="text-white font-semibold">
                  {lead.contactPerson || 'Key Decision Maker'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#979799]">Role / Title</span>
                <span className="text-white">
                  {lead.contactRole || 'Founder / CTO'}
                </span>
              </div>
              {lead.email && (
                <div className="flex items-center justify-between">
                  <span className="text-[#979799]">Direct Email</span>
                  <a
                    href={`mailto:${lead.email}`}
                    className="text-white underline truncate max-w-[200px]"
                  >
                    {lead.email}
                  </a>
                </div>
              )}
              {lead.phone && (
                <div className="flex items-center justify-between">
                  <span className="text-[#979799]">Phone</span>
                  <a href={`tel:${lead.phone}`} className="text-white hover:underline">
                    {lead.phone}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Scheduled Meeting Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
                Meeting Schedule
              </h4>
              <button
                type="button"
                onClick={() => onOpenMeetingModal(lead)}
                className="text-[11px] font-mono text-white underline flex items-center gap-1 cursor-pointer"
              >
                <Sparkles size={11} />
                <span>AI Meeting Prep</span>
              </button>
            </div>
            <div className="p-4 rounded-[20px] bg-[#17191d] border border-white/10 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <Calendar size={15} className="text-white" />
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
                  <div className="text-[10px] text-[#979799] font-mono">
                    {lead.meetingTime ? 'Calendar slot confirmed' : 'Click to book call'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenMeetingModal(lead)}
                className="px-4 py-1.5 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm cursor-pointer"
              >
                {lead.meetingTime ? 'Briefing' : 'Schedule'}
              </button>
            </div>
          </div>

          {/* Strategic Scope & AI Notes */}
          <div className="space-y-2">
            <h4 className="text-[11px] uppercase font-bold text-[#979799] tracking-wider font-mono">
              Deal Notes & Strategic Scope
            </h4>
            <div className="p-4 rounded-[20px] bg-[#0d0e10] border border-white/10 text-xs text-[#d4d6db] leading-relaxed whitespace-pre-wrap font-mono">
              {lead.aiNotes || lead.notes || 'No custom notes recorded for this deal.'}
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions (Pills) */}
        <div className="p-4 border-t border-white/[0.08] bg-[#17191d] flex items-center justify-between gap-3">
          <a
            href={`/dashboard/email?to=${encodeURIComponent(lead.email || '')}&subject=${encodeURIComponent(`Partnership discussion — ${lead.businessName}`)}`}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 hover:border-white/50 text-xs font-mono text-white transition-all cursor-pointer"
          >
            <Send size={13} />
            <span>Compose Email</span>
          </a>

          <button
            type="button"
            onClick={() => onOpenMeetingModal(lead)}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm transition-all cursor-pointer"
          >
            <Sparkles size={14} />
            <span>AI Actions</span>
          </button>
        </div>
      </div>
    </div>
  );
}
