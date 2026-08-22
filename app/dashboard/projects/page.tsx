'use me';
'use client';

import React, { useState, useEffect } from 'react';
import {
  FolderKanban,
  CheckSquare,
  Square,
  DollarSign,
  Calendar,
  Plus,
  Loader,
  CheckCircle,
  Briefcase,
  AlertTriangle,
} from 'lucide-react';

interface Milestone {
  name: string;
  dueDate: string;
  status: 'pending' | 'completed';
}

interface Project {
  id: string;
  leadId?: string;
  name: string;
  status: 'active' | 'on_hold' | 'completed' | 'cancelled';
  value: number;
  startDate?: string;
  dueDate?: string;
  milestones: Milestone[];
  createdAt: string;
}

interface Lead {
  id: string;
  businessName: string;
  stage: string;
}

export default function ClientProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [wonLeads, setWonLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  // New Project Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [projValue, setProjValue] = useState(3500);
  const [dueDate, setDueDate] = useState('');
  
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.projects) {
        setProjects(data.projects);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  };

  const fetchWonLeads = async () => {
    try {
      const res = await fetch('/api/leads');
      const data = await res.json();
      if (data.leads) {
        // Filter leads whose stage is 'won' to allow project onboarding
        const won = data.leads.filter((l: Lead) => l.stage === 'won');
        setWonLeads(won);
        if (won.length > 0) {
          setSelectedLeadId(won[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load won leads:', err);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchProjects(), fetchWonLeads()]);
      setLoading(false);
    };
    init();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;

    setSubmitting(true);
    setStatusMsg('');
    setErrorMsg('');

    const defaultMilestones: Milestone[] = [
      { name: 'Wireframes & Brand Design', dueDate: '', status: 'pending' },
      { name: 'Next.js Frontend Engineering', dueDate: '', status: 'pending' },
      { name: 'Local SEO Schema Integration', dueDate: '', status: 'pending' },
      { name: 'Launch & Metrics Handover', dueDate: '', status: 'pending' },
    ];

    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProjName.trim(),
          leadId: selectedLeadId || undefined,
          value: Number(projValue) || 0,
          startDate: new Date().toISOString(),
          dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
          milestones: defaultMilestones,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg('Project onboarded successfully!');
        setNewProjName('');
        setDueDate('');
        setShowAddForm(false);
        fetchProjects();
      } else {
        setErrorMsg(data.error || 'Failed to onboard project.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Onboarding failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMilestone = async (projectId: string, milestoneIndex: number) => {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    const updatedMilestones = project.milestones.map((m, idx) =>
      idx === milestoneIndex
        ? { ...m, status: m.status === 'completed' ? 'pending' as const : 'completed' as const }
        : m
    );

    // Optimistic UI update
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, milestones: updatedMilestones } : p))
    );

    try {
      await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: projectId,
          milestones: updatedMilestones,
        }),
      });
    } catch (err) {
      console.error('Failed to update project milestones:', err);
      fetchProjects();
    }
  };

  const getTotalContractValue = () => {
    return projects.reduce((acc, p) => acc + p.value, 0);
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-800">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Client Projects CRM
          </h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">
            Track onboarding milestones, contract deliverables, and monthly retainer values of won deals.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-105 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Onboard Won Lead</span>
        </button>
      </div>

      {/* Grid: Value Summary & Form */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Metric Card */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden group shadow-sm">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl -mr-5 -mt-5"></div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Active Retainers Value
            </span>
            <span className="text-3xl font-extrabold bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent mt-2 block">
              ${getTotalContractValue().toLocaleString()}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-4 leading-snug font-medium">
            Calculated across {projects.length} client design and SEO projects.
          </p>
        </div>

        {/* Add Project Form (Dropdown block) */}
        {showAddForm && (
          <div className="lg:col-span-3">
            <form onSubmit={handleCreateProject} className="glass-panel rounded-2xl p-6 space-y-4 animate-slideDown shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-blue-600" /> Onboard New Retainer Contract
                </span>
                {statusMsg && <span className="text-xs text-emerald-600 font-semibold">{statusMsg}</span>}
                {errorMsg && <span className="text-xs text-red-600 font-semibold">{errorMsg}</span>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-550 uppercase tracking-wider block">
                    Project Label / Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Next.js Website & Local SEO"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs outline-none focus:border-blue-500 font-medium"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-550 uppercase tracking-wider block">
                    Choose Won Client Lead
                  </label>
                  <select
                    value={selectedLeadId}
                    onChange={(e) => setSelectedLeadId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-850 text-xs outline-none focus:border-blue-500 font-medium"
                  >
                    {wonLeads.length === 0 ? (
                      <option value="">No won leads available (move stages first)</option>
                    ) : (
                      wonLeads.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.businessName}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-550 uppercase tracking-wider block">
                      Contract Value ($)
                    </label>
                    <input
                      type="number"
                      value={projValue}
                      onChange={(e) => setProjValue(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-850 text-xs outline-none focus:border-blue-500 font-medium"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-550 uppercase tracking-wider block">
                      Contract Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-850 text-xs outline-none focus:border-blue-500 font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || (wonLeads.length === 0 && !newProjName)}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-all flex items-center gap-1.5 shadow-sm"
                >
                  {submitting ? <Loader className="w-3 animate-spin" /> : null}
                  <span>Initialize Contract</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Projects Timeline list */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-405">
          <Loader className="w-8 h-8 animate-spin text-blue-600" />
          <span className="text-sm font-semibold mt-3">Loading contracts...</span>
        </div>
      ) : projects.length === 0 ? (
        <div className="glass-panel rounded-2xl p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2 shadow-sm bg-white">
          <FolderKanban className="w-8 h-8 text-slate-350" />
          <span className="text-sm font-bold text-slate-500">No active projects found.</span>
          <span className="text-xs">Onboard a Closed Won client lead using the top button to start.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((proj) => {
            const completedCount = proj.milestones.filter((m) => m.status === 'completed').length;
            const totalCount = proj.milestones.length;
            const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

            return (
              <div
                key={proj.id}
                className="glass-panel rounded-2xl p-5 border border-slate-200/80 hover:border-slate-300 transition-all flex flex-col justify-between gap-5 bg-white shadow-sm hover:shadow-md"
              >
                <div>
                  {/* Status & Value */}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[9px] px-2 py-0.5 rounded-full font-bold border bg-blue-50 text-blue-700 border-blue-200 uppercase tracking-wider">
                      {proj.status}
                    </span>
                    <span className="text-sm font-extrabold text-slate-800">
                      ${proj.value.toLocaleString()}
                    </span>
                  </div>

                  {/* Name */}
                  <h3 className="text-sm font-bold text-slate-900 mt-3.5 leading-snug">
                    {proj.name}
                  </h3>

                  {/* Dates */}
                  {proj.dueDate && (
                    <p className="text-[10px] text-slate-450 mt-1 flex items-center gap-1 font-semibold">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Due: {new Date(proj.dueDate).toLocaleDateString()}</span>
                    </p>
                  )}

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold mb-1.5">
                      <span>Deliverables Progress</span>
                      <span className="font-bold text-slate-700">{progressPercent}% ({completedCount}/{totalCount})</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Milestones Checklist block */}
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    Contract Milestones
                  </span>
                  
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {proj.milestones.map((milestone, idx) => {
                      const isDone = milestone.status === 'completed';
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleMilestone(proj.id, idx)}
                          className="flex items-center gap-2.5 p-2 rounded-lg bg-slate-50/50 border border-slate-150 cursor-pointer group select-none hover:border-slate-250 transition-all"
                        >
                          {isDone ? (
                            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <div className="w-4 h-4 border border-slate-300 rounded-full flex items-center justify-center shrink-0 group-hover:border-blue-500 transition-all"></div>
                          )}
                          <span className={`text-xs transition-colors font-medium ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-700'
                          }`}>
                            {milestone.name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
