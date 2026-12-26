'use client';

import React, { useState, useEffect } from 'react';
import {
  FolderKanban,
  Calendar,
  Plus,
  Loader,
  CheckCircle,
  Briefcase,
} from 'lucide-react';
import { PearlButton } from '@/components/ui/pearl-button';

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
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Onboarding failed.');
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
      const res = await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: projectId,
          milestones: updatedMilestones,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update milestones (${res.status})`);
      }
    } catch (err) {
      console.error('Failed to update project milestones:', err);
      fetchProjects();
    }
  };

  const getTotalContractValue = () => {
    return projects.reduce((acc, p) => acc + p.value, 0);
  };

  return (
    <div className="space-y-8 animate-fadeIn text-[var(--ink-primary)]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            Client Projects CRM
          </h1>
          <p className="text-[var(--ink-secondary)] text-sm mt-1 font-medium">
            Track onboarding milestones, contract deliverables, and monthly retainer values of won deals.
          </p>
        </div>
        <PearlButton
          onClick={() => setShowAddForm(!showAddForm)}
          size="sm"
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          label="Onboard Won Lead"
        />
      </div>

      {/* Grid: Value Summary & Form */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Metric Card */}
        <div className="surface-card rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden group shadow-sm">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--signal-emerald)]/8 rounded-full blur-3xl -mr-5 -mt-5"></div>
          <div>
            <span className="text-[10px] font-bold text-[var(--ink-tertiary)] uppercase tracking-wider block">
              Active Retainers Value
            </span>
            <span className="text-3xl font-extrabold text-[var(--ink-primary)] mt-2 block">
              ${getTotalContractValue().toLocaleString()}
            </span>
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)] mt-4 leading-snug font-medium">
            Calculated across {projects.length} client design and SEO projects.
          </p>
        </div>

        {/* Add Project Form (Dropdown block) */}
        {showAddForm && (
          <div className="lg:col-span-3">
            <form onSubmit={handleCreateProject} className="surface-card rounded-2xl p-6 space-y-4 animate-slideDown shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--surface-hairline)]">
                <span className="text-xs font-bold text-[var(--ink-primary)] uppercase tracking-wider flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-[var(--signal-emerald)]" /> Onboard New Retainer Contract
                </span>
                {statusMsg && <span className="text-xs text-[var(--signal-emerald)] font-semibold">{statusMsg}</span>}
                {errorMsg && <span className="text-xs text-[var(--signal-crimson)] font-semibold">{errorMsg}</span>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[var(--ink-secondary)] uppercase tracking-wider block">
                    Project Label / Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Next.js Website & Local SEO"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] text-xs outline-none focus:border-[var(--signal-emerald)] font-medium"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[var(--ink-secondary)] uppercase tracking-wider block">
                    Choose Won Client Lead
                  </label>
                  <select
                    value={selectedLeadId}
                    onChange={(e) => setSelectedLeadId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] text-xs outline-none focus:border-[var(--signal-emerald)] font-medium"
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
                    <label className="text-[10px] font-bold text-[var(--ink-secondary)] uppercase tracking-wider block">
                      Contract Value ($)
                    </label>
                    <input
                      type="number"
                      value={projValue}
                      onChange={(e) => setProjValue(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] text-xs outline-none focus:border-[var(--signal-emerald)] font-medium"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[var(--ink-secondary)] uppercase tracking-wider block">
                      Contract Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-primary)] text-xs outline-none focus:border-[var(--signal-emerald)] font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <PearlButton
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  size="sm"
                  variant="secondary"
                  label="Cancel"
                />
                <PearlButton
                  type="submit"
                  disabled={submitting || !newProjName.trim()}
                  size="sm"
                  variant="primary"
                  icon={submitting ? <Loader className="w-3 animate-spin" /> : undefined}
                  label="Initialize Contract"
                />
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Projects Timeline list */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-[var(--ink-secondary)]">
          <Loader className="w-8 h-8 animate-spin text-[var(--signal-emerald)]" />
          <span className="text-sm font-semibold mt-3">Loading contracts...</span>
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl p-16 text-center text-[var(--ink-secondary)] border border-[var(--surface-hairline)] flex flex-col items-center justify-center gap-2 bg-[var(--surface-carbon)]">
          <FolderKanban className="w-8 h-8 text-[var(--ink-tertiary)]" />
          <span className="text-sm font-bold text-[var(--ink-primary)]">No active projects found.</span>
          <span className="text-xs text-[var(--ink-secondary)]">Onboard a Closed Won client lead using the top button to start.</span>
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
                className="rounded-2xl p-5 border border-[var(--surface-hairline)] hover:border-[var(--ink-tertiary)] transition-colors flex flex-col justify-between gap-5 bg-[var(--surface-carbon)]"
              >
                <div>
                  {/* Status & Value */}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full font-semibold border bg-[var(--surface-obsidian)] text-[var(--signal-emerald)] border-[var(--surface-hairline)]">
                      {proj.status}
                    </span>
                    <span className="text-sm font-extrabold text-[var(--ink-primary)]">
                      ${proj.value.toLocaleString()}
                    </span>
                  </div>

                  {/* Name */}
                  <h3 className="text-sm font-bold text-[var(--ink-primary)] mt-3.5 leading-snug">
                    {proj.name}
                  </h3>

                  {/* Dates */}
                  {proj.dueDate && (
                    <p className="text-[10px] text-[var(--ink-secondary)] mt-1 flex items-center gap-1 font-semibold">
                      <Calendar className="w-3.5 h-3.5 text-[var(--ink-tertiary)]" />
                      <span>Due: {new Date(proj.dueDate).toLocaleDateString()}</span>
                    </p>
                  )}

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex justify-between items-center text-[10px] text-[var(--ink-secondary)] font-semibold mb-1.5">
                      <span>Deliverables Progress</span>
                      <span className="font-bold text-[var(--ink-primary)]">{progressPercent}% ({completedCount}/{totalCount})</span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--surface-obsidian)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--signal-emerald)] transition-[width] duration-500"
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Milestones Checklist block */}
                <div className="pt-4 border-t border-[var(--surface-hairline)] space-y-2">
                  <span className="text-[10px] font-semibold text-[var(--ink-secondary)] block mb-2">
                    Contract Milestones
                  </span>
                  
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {proj.milestones.map((milestone, idx) => {
                      const isDone = milestone.status === 'completed';
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleMilestone(proj.id, idx)}
                          className="flex items-center gap-2.5 p-2 rounded-lg bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] cursor-pointer group select-none hover:border-[var(--ink-tertiary)] transition-colors"
                        >
                          {isDone ? (
                            <CheckCircle className="w-4 h-4 text-[var(--signal-emerald)] shrink-0" />
                          ) : (
                            <div className="w-4 h-4 border border-[var(--ink-tertiary)] rounded-full flex items-center justify-center shrink-0 group-hover:border-[var(--signal-emerald)] transition-colors"></div>
                          )}
                          <span className={`text-xs transition-colors font-medium ${
                            isDone ? 'line-through text-[var(--ink-tertiary)]' : 'text-[var(--ink-primary)]'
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
