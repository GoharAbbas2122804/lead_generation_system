'use client';

import { useState, useRef, useEffect } from 'react';
import { Bell, Calendar, Clock, AlertTriangle, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface NotificationsPopoverProps {
  leads: LeadRecord[];
  onOpenMeetingModal: (lead: LeadRecord) => void;
}

export function NotificationsPopover({ leads, onOpenMeetingModal }: NotificationsPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const now = new Date();

  // Find leads with upcoming meetings
  const upcomingMeetings = leads
    .filter((l) => l.meetingTime)
    .map((l) => ({
      lead: l,
      time: new Date(l.meetingTime!),
      isPast: new Date(l.meetingTime!) < now,
    }))
    .sort((a, b) => a.time.getTime() - b.time.getTime());

  // Find leads with overdue follow-ups
  const overdueFollowups = leads.filter((l) => {
    if (!l.followupDate) return false;
    return new Date(l.followupDate) < now && l.stage !== 'won' && l.stage !== 'lost';
  });

  const totalAlerts = upcomingMeetings.length + overdueFollowups.length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-xl bg-[#111218] border border-[#2a2833] text-[#9593a6] hover:text-white hover:border-[#663af3]/40 transition-all cursor-pointer"
        aria-label="View meeting reminders and follow-up alerts"
      >
        <Bell size={16} />
        {totalAlerts > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#ff7e8d] text-[9px] font-bold text-white shadow-sm">
            {totalAlerts}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#0c0d12] border border-[#2a2833] shadow-2xl p-4 z-50 text-white space-y-3.5 animate-fadeIn backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-[#2a2833]/80 pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4b8e5] font-mono flex items-center gap-1.5">
              <Calendar size={13} />
              Meetings & Follow-ups
            </h3>
            <span className="text-[11px] text-[#9593a6]">{totalAlerts} active alerts</span>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1 text-xs">
            {/* Upcoming meetings section */}
            {upcomingMeetings.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-[#9593a6] tracking-wider">
                  Upcoming Demos & Meetings
                </span>
                {upcomingMeetings.map(({ lead, time, isPast }) => (
                  <div
                    key={lead.id}
                    className="p-2.5 rounded-xl bg-[#14151e] border border-[#2a2833] hover:border-[#663af3]/40 transition-all flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-white">{lead.businessName}</div>
                      <div className="text-[11px] text-[#d4b8e5] flex items-center gap-1 mt-0.5">
                        <Clock size={11} />
                        <span>
                          {time.toLocaleString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                        {isPast && <span className="text-[#ff7e8d] text-[10px]">(Just Passed)</span>}
                      </div>
                      <div className="text-[10px] text-[#9593a6] mt-0.5">
                        ${(lead.dealValue || 15000).toLocaleString()} · {lead.assignedTo || 'Unassigned'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onOpenMeetingModal(lead);
                      }}
                      className="p-1.5 rounded-lg bg-[#663af3]/20 hover:bg-[#663af3]/40 text-[#ffe7ff] text-[10px] font-medium shrink-0 flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <Sparkles size={11} />
                      <span>AI Prep</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Overdue Follow-ups */}
            {overdueFollowups.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#2a2833]/60">
                <span className="text-[10px] uppercase font-bold text-[#ff7e8d] tracking-wider flex items-center gap-1">
                  <AlertTriangle size={11} />
                  Overdue Follow-up Reminders
                </span>
                {overdueFollowups.map((lead) => (
                  <div
                    key={lead.id}
                    className="p-2.5 rounded-xl bg-[#1d1216] border border-[#ff7e8d]/30 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-white">{lead.businessName}</div>
                      <div className="text-[11px] text-[#ff7e8d]">
                        Follow-up was scheduled for {new Date(lead.followupDate!).toLocaleDateString()}
                      </div>
                      <div className="text-[10px] text-[#9593a6] mt-0.5">
                        Idle {lead.idleDays ?? 7} days · Stage: {lead.stage}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onOpenMeetingModal(lead);
                      }}
                      className="p-1.5 rounded-lg bg-[#ff7e8d]/20 hover:bg-[#ff7e8d]/30 text-[#ff7e8d] text-[10px] font-medium shrink-0 flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <Sparkles size={11} />
                      <span>Nudge</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {totalAlerts === 0 && (
              <div className="text-center py-6 text-xs text-[#9593a6]">
                <CheckCircle2 size={24} className="mx-auto text-[#66e0b1] mb-2 opacity-80" />
                <p>All follow-ups and meetings are up to date!</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
