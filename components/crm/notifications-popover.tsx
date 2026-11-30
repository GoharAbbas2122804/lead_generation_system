'use client';

import { useState, useRef, useEffect } from 'react';
import { Bell, Calendar, Clock, AlertTriangle, Sparkles, CheckCircle2 } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface NotificationsPopoverProps {
  leads?: LeadRecord[];
  onOpenMeetingModal?: (lead: LeadRecord) => void;
  triggerClassName?: string;
  iconSize?: number;
}

export function NotificationsPopover({
  leads,
  onOpenMeetingModal,
  triggerClassName,
  iconSize = 14,
}: NotificationsPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [internalLeads, setInternalLeads] = useState<LeadRecord[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!leads) {
      const fetchAlerts = () => {
        fetch('/api/leads')
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.leads) setInternalLeads(data.leads);
          })
          .catch(() => {});
      };
      fetchAlerts();
      const interval = setInterval(fetchAlerts, 30000); // refresh every 30s
      return () => clearInterval(interval);
    }
  }, [leads]);

  const activeLeads = leads || internalLeads;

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
  const upcomingMeetings = activeLeads
    .filter((l) => l.meetingTime)
    .map((l) => ({
      lead: l,
      time: new Date(l.meetingTime!),
      isPast: new Date(l.meetingTime!) < now,
    }))
    .sort((a, b) => a.time.getTime() - b.time.getTime());

  // Find leads with overdue follow-ups
  const overdueFollowups = activeLeads.filter((l) => {
    if (!l.followupDate) return false;
    return new Date(l.followupDate) < now && l.stage !== 'won' && l.stage !== 'lost';
  });

  const totalAlerts = upcomingMeetings.length + overdueFollowups.length;

  const handleAction = (lead: LeadRecord) => {
    setIsOpen(false);
    if (onOpenMeetingModal) {
      onOpenMeetingModal(lead);
    } else {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open-meeting-modal', { detail: lead }));
        if (window.location.pathname !== '/dashboard/pipeline') {
          window.location.href = `/dashboard/pipeline?openMeeting=${encodeURIComponent(lead.id)}`;
        }
      }
    }
  };

  return (
    <div className="relative inline-flex items-center" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={
          triggerClassName ||
          'icon-button relative cursor-pointer'
        }
        aria-label="Notifications"
        title="View meeting reminders and follow-up alerts"
      >
        <Bell size={iconSize} strokeWidth={1.8} />
        {totalAlerts > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#17191c] shadow-sm pointer-events-none">
            {totalAlerts}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[20px] bg-[#121316] border border-white/10 shadow-2xl p-4 z-50 text-white space-y-3.5 animate-fadeIn backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
              <Calendar size={13} />
              Meetings & Follow-ups
            </h3>
            <span className="text-[11px] font-mono text-[#979799]">{totalAlerts} alerts</span>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1 text-xs">
            {/* Upcoming meetings section */}
            {upcomingMeetings.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-[#979799] font-mono tracking-wider">
                  Upcoming Demos & Meetings
                </span>
                {upcomingMeetings.map(({ lead, time, isPast }) => (
                  <div
                    key={lead.id}
                    className="p-3 rounded-[16px] bg-[#17191d] border border-white/10 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-white">{lead.businessName}</div>
                      <div className="text-[11px] text-[#d4d6db] font-mono flex items-center gap-1 mt-0.5">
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
                        {isPast && <span className="text-white underline text-[10px]">(Passed)</span>}
                      </div>
                      <div className="text-[10px] text-[#979799] font-mono mt-0.5">
                        ${(lead.dealValue || 15000).toLocaleString()} · {lead.assignedTo || 'Unassigned'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAction(lead)}
                      className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10px] font-mono font-medium shrink-0 flex items-center gap-1 cursor-pointer transition-all border border-white/20"
                    >
                      <Sparkles size={11} />
                      <span>Prep</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Overdue Follow-ups */}
            {overdueFollowups.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                <span className="text-[10px] uppercase font-bold text-white font-mono tracking-wider flex items-center gap-1">
                  <AlertTriangle size={11} />
                  Overdue Follow-up Reminders
                </span>
                {overdueFollowups.map((lead) => (
                  <div
                    key={lead.id}
                    className="p-3 rounded-[16px] bg-[#17191d] border border-white/20 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-white">{lead.businessName}</div>
                      <div className="text-[11px] text-white font-mono">
                        Follow-up due: {new Date(lead.followupDate!).toLocaleDateString()}
                      </div>
                      <div className="text-[10px] text-[#979799] font-mono mt-0.5">
                        Idle {lead.idleDays ?? 7} days · Stage: {lead.stage}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAction(lead)}
                      className="px-3 py-1 rounded-full bg-white text-[#17191c] text-[10px] font-mono font-semibold shrink-0 flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <Sparkles size={11} />
                      <span>Nudge</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {totalAlerts === 0 && (
              <div className="text-center py-6 text-xs text-[#979799]">
                <CheckCircle2 size={24} className="mx-auto text-white mb-2 opacity-80" />
                <p>All follow-ups and meetings are up to date.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
