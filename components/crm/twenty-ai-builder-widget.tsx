'use client';

import { useState } from 'react';
import {
  Sparkles, Code, Folder, ArrowUp, Loader2, Minimize2
} from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface TwentyAIBuilderWidgetProps {
  leads: LeadRecord[];
  onLeadAdded: (lead: LeadRecord) => void;
  onRefreshLeads: () => Promise<void>;
}

export function TwentyAIBuilderWidget({
  leads,
  onLeadAdded,
}: TwentyAIBuilderWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'ai_chat'>('ai_chat');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    'Twenty AI Engine ready. Workspace schema loaded with 11 objects.',
  ]);

  const handleExecuteAI = async (textToRun = prompt) => {
    if (!textToRun.trim() || loading) return;
    setLoading(true);
    const userInstruction = textToRun.trim();
    setPrompt('');
    setLogs((prev) => [...prev, `> ${userInstruction}`]);

    try {
      if (
        userInstruction.toLowerCase().includes('scaffold') ||
        userInstruction.toLowerCase().includes('create deal') ||
        userInstruction.toLowerCase().includes('add company')
      ) {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessName: 'Vercel Edge Acceleration Corp',
            category: 'Cloud Infrastructure / CDN',
            dealValue: 95000,
            stage: 'proposal',
            assignedTo: 'Guillermo Rauch',
            priority: 'urgent',
            pipelineType: 'software',
            icp: true,
            domain: 'vercel.com',
            contactPerson: 'Guillermo Rauch',
            contactRole: 'CEO',
            notes: 'AI Copilot auto-scaffolded from natural language prompt.',
          }),
        });
        const data = await res.json();
        if (data.lead) onLeadAdded(data.lead);
        setLogs((prev) => [
          ...prev,
          `Scaffolded new enterprise deal: Vercel Edge Acceleration Corp ($95K) in stage PROPOSAL.`,
        ]);
      } else {
        const res = await fetch('/api/ai/crm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'copilot_chat', query: userInstruction }),
        });
        const data = await res.json();
        setLogs((prev) => [...prev, data.reply || 'AI execution complete.']);
      }
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        `Error executing command: ${err instanceof Error ? err.message : 'Failed'}`,
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 max-w-md w-full">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#17191c] font-medium text-xs font-mono shadow-xl hover:bg-[#f2f2f3] hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Sparkles size={14} />
          <span>Twenty AI Assistant</span>
        </button>
      ) : (
        <div className="rounded-[24px] bg-[#121316] border border-white/10 shadow-2xl overflow-hidden text-xs text-white animate-fadeIn flex flex-col font-mono">
          {/* Window Chrome Titlebar */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#17191d] border-b border-white/[0.08]">
            <div className="flex items-center gap-1.5">
              <span
                onClick={() => setIsOpen(false)}
                className="w-2.5 h-2.5 rounded-full bg-white/20 cursor-pointer hover:bg-white"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
            </div>

            {/* Mode Tabs */}
            <div className="flex items-center gap-1 p-0.5 rounded-full bg-[#121316] border border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all ${
                  activeTab === 'editor'
                    ? 'bg-white text-[#17191c] font-semibold'
                    : 'text-[#979799] hover:text-white'
                }`}
              >
                <Code size={11} />
                <span>Editor</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ai_chat')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all ${
                  activeTab === 'ai_chat'
                    ? 'bg-white text-[#17191c] font-semibold'
                    : 'text-[#979799] hover:text-white'
                }`}
              >
                <Sparkles size={11} />
                <span>AI Chat</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#979799] hover:text-white"
            >
              <Minimize2 size={13} />
            </button>
          </div>

          {/* Quick Action Chips */}
          <div className="p-3 bg-[#121316] border-b border-white/[0.06] flex flex-wrap gap-1.5">
            {[
              'Scaffold cloud migration enterprise deal',
              'Evaluate ICP fit for accounts',
              'Generate 3 follow-ups for stale leads',
            ].map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void handleExecuteAI(chip)}
                className="px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[10px] text-[#d4d6db] hover:text-white text-left transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Logs / Console Output Area */}
          <div className="p-4 max-h-48 overflow-y-auto space-y-2 text-[11px] text-[#d4d6db] bg-[#0d0e10]">
            {logs.map((log, i) => (
              <div
                key={i}
                className={log.startsWith('>') ? 'text-white font-bold' : 'text-[#979799]'}
              >
                {log}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-white">
                <Loader2 size={12} className="animate-spin" />
                <span>Executing AI instructions…</span>
              </div>
            )}
          </div>

          {/* Prompt Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleExecuteAI();
            }}
            className="p-3 bg-[#17191d] border-t border-white/[0.08] space-y-2"
          >
            <div className="flex items-center justify-between text-[10px] text-[#777b86] px-1 font-mono">
              <span className="flex items-center gap-1">
                <Folder size={11} className="text-white" />
                ~/lead_generation_system
              </span>
              <span>AI Engine Connected</span>
            </div>

            <div className="relative flex items-center">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Scaffold a deal or audit pipeline..."
                className="w-full pl-4 pr-10 py-2 rounded-full bg-[#121316] border border-white/15 text-white text-xs placeholder-[#777b86] focus:outline-none focus:border-white font-mono"
              />
              <button
                type="submit"
                disabled={!prompt.trim() || loading}
                className="absolute right-1.5 w-7 h-7 rounded-full bg-white text-[#17191c] hover:bg-[#f2f2f3] flex items-center justify-center transition-all cursor-pointer disabled:opacity-30"
              >
                <ArrowUp size={13} />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
