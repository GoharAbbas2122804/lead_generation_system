'use client';

import React, { useState, useEffect } from 'react';
import {
  Star,
  Users,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Mail,
  Calendar,
  Handshake,
  DollarSign,
  AlertCircle,
  Loader,
} from 'lucide-react';

interface Lead {
  id: string;
  businessName: string;
  category: string;
  rating: number;
  reviewCount: number;
  stage: 'new' | 'contacted' | 'engaged' | 'qualified' | 'meeting' | 'proposal' | 'negotiation' | 'won' | 'lost';
  leadScore: number;
  phone: string;
  website: string;
}

const STAGES: { id: Lead['stage']; label: string; icon: any; color: string }[] = [
  { id: 'new', label: 'New Leads', icon: Users, color: 'text-blue-700 border-blue-200 bg-blue-50/60' },
  { id: 'contacted', label: 'Contacted', icon: Mail, color: 'text-purple-700 border-purple-200 bg-purple-50/60' },
  { id: 'engaged', label: 'Engaged', icon: TrendingUp, color: 'text-sky-700 border-sky-200 bg-sky-50/60' },
  { id: 'qualified', label: 'Qualified', icon: Star, color: 'text-orange-700 border-orange-200 bg-orange-50/60' },
  { id: 'meeting', label: 'Meeting Set', icon: Calendar, color: 'text-pink-700 border-pink-200 bg-pink-50/60' },
  { id: 'proposal', label: 'Proposal', icon: DollarSign, color: 'text-amber-800 border-amber-200 bg-amber-50/60' },
  { id: 'won', label: 'Won', icon: Handshake, color: 'text-emerald-700 border-emerald-200 bg-emerald-50/60' },
  { id: 'lost', label: 'Lost', icon: AlertCircle, color: 'text-rose-700 border-rose-200 bg-rose-50/60' },
];

export default function PipelineBoardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeads = async () => {
    try {
      const res = await fetch('/api/leads');
      const data = await res.json();
      if (data.leads) {
        setLeads(data.leads);
      }
    } catch (err) {
      console.error('Failed to load pipeline leads:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const moveStage = async (leadId: string, currentStage: Lead['stage'], direction: 'left' | 'right') => {
    const currentIndex = STAGES.findIndex((s) => s.id === currentStage);
    if (currentIndex === -1) return;

    let nextIndex = direction === 'right' ? currentIndex + 1 : currentIndex - 1;
    if (nextIndex < 0 || nextIndex >= STAGES.length) return;

    const nextStage = STAGES[nextIndex].id;

    // Optimistic UI update
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, stage: nextStage } : l))
    );

    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId, stage: nextStage }),
      });
      if (!res.ok) {
        // Rollback on failure
        fetchLeads();
      }
    } catch (err) {
      console.error('Failed to update stage:', err);
      fetchLeads();
    }
  };

  // Calculate projected value (assuming $3500 average contract value for won, or weighted by score for qualified/proposal)
  const getStageProjectedValue = (stageLeads: Lead[], stageId: Lead['stage']) => {
    if (stageId === 'lost') return 0;
    
    return stageLeads.reduce((sum, lead) => {
      const baseValue = 3500;
      if (stageId === 'won') return sum + baseValue;
      if (stageId === 'proposal') return sum + baseValue * 0.7;
      if (stageId === 'meeting') return sum + baseValue * 0.5;
      if (stageId === 'qualified') return sum + baseValue * 0.3;
      return sum + baseValue * (lead.leadScore / 100) * 0.1;
    }, 0);
  };

  return (
    <div className="space-y-8 animate-fadeIn h-[calc(100vh-8rem)] flex flex-col min-w-0 text-slate-800">
      {/* Header */}
      <div className="shrink-0">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Pipeline CRM Board
        </h1>
        <p className="text-slate-500 text-sm mt-1 font-medium">
          Monitor your leads throughout the sales funnel and adjust pipeline stages.
        </p>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3">
          <Loader className="w-8 h-8 animate-spin text-blue-600" />
          <span className="text-sm font-semibold">Constructing Kanban board...</span>
        </div>
      ) : (
        /* Kanban Board Grid */
        <div className="flex-1 flex gap-4 overflow-x-auto pb-4 min-h-0 select-none">
          {STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage.id);
            const stageValue = getStageProjectedValue(stageLeads, stage.id);
            const IconComponent = stage.icon;

            return (
              <div
                key={stage.id}
                className="w-80 flex flex-col shrink-0 rounded-2xl bg-slate-50/60 border border-slate-200 p-4 min-h-0 shadow-sm"
              >
                {/* Column Header */}
                <div className={`p-3 rounded-xl border flex items-center justify-between mb-4 shrink-0 ${stage.color}`}>
                  <div className="flex items-center gap-2">
                    <IconComponent className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {stage.label}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 text-slate-700 shadow-sm border border-slate-200/40">
                    {stageLeads.length}
                  </span>
                </div>

                {/* Column projected value indicator */}
                {stageValue > 0 && (
                  <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-150 flex items-center justify-between text-[10px] text-slate-500 mb-3 shrink-0 shadow-sm">
                    <span className="font-medium">Projected Pipeline:</span>
                    <span className="font-bold text-emerald-650">
                      ${Math.round(stageValue).toLocaleString()}
                    </span>
                  </div>
                )}

                {/* Cards Container */}
                <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-0">
                  {stageLeads.length === 0 ? (
                    <div className="py-12 text-center text-[10px] text-slate-400 font-bold border border-dashed border-slate-200 bg-white/40 rounded-xl">
                      Empty Column
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="p-3.5 rounded-xl border border-slate-200/60 bg-white hover:border-slate-350 hover:shadow-md transition-all shadow-sm group relative overflow-hidden"
                      >
                        {/* Rating & Score indicators */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[9px] font-bold text-slate-450 uppercase">
                            {lead.category || 'Niche'}
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            lead.leadScore >= 80
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-50 text-slate-500 border border-slate-200'
                          }`}>
                            Score: {lead.leadScore}
                          </span>
                        </div>

                        {/* Name */}
                        <h4 className="text-xs font-bold text-slate-800 line-clamp-1 group-hover:text-blue-600 transition-colors">
                          {lead.businessName}
                        </h4>

                        {/* Rating */}
                        <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500">
                          <span className="text-amber-500 flex items-center">
                            <Star className="w-2.5 h-2.5 fill-current" />
                          </span>
                          <span className="font-bold">{lead.rating || 0}</span>
                          <span className="text-slate-400">({lead.reviewCount || 0} reviews)</span>
                        </div>

                        {/* Stage transition buttons */}
                        <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                          {/* Move Left */}
                          <button
                            onClick={() => moveStage(lead.id, lead.stage, 'left')}
                            disabled={stage.id === 'new'}
                            className="p-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-650 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-300 disabled:opacity-30 disabled:hover:bg-slate-50 disabled:hover:border-slate-200 transition-all active:scale-90"
                            title="Move to previous stage"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>

                          <span className="text-[9px] text-slate-400 font-bold uppercase">
                            Move Stage
                          </span>

                          {/* Move Right */}
                          <button
                            onClick={() => moveStage(lead.id, lead.stage, 'right')}
                            disabled={stage.id === 'lost'}
                            className="p-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-650 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-300 disabled:opacity-30 disabled:hover:bg-slate-50 disabled:hover:border-slate-200 transition-all active:scale-90"
                            title="Move to next stage"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
