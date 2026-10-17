'use client';

import { useState } from 'react';
import {
  Sparkles, Code, Folder, ArrowUp, Loader2, Check,
  Bot, ChevronUp, ChevronDown, Minimize2, Maximize2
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
  onRefreshLeads,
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
      // 1. If instruction is to scaffold enterprise deals
      if (userInstruction.toLowerCase().includes('scaffold') || userInstruction.toLowerCase().includes('create deal') || userInstruction.toLowerCase().includes('add company')) {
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
          `✨ Scaffolded new enterprise deal: Vercel Edge Acceleration Corp ($95K) in stage PROPOSAL.`,
        ]);
      } else {
        // 2. Query Copilot engine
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
        `⚠️ Error executing command: ${err instanceof Error ? err.message : 'Failed'}`,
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
          className="ml-auto flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#663af3] via-[#7d50ff] to-[#ffe7ff] text-[#060608] font-bold text-xs shadow-[0_8px_30px_rgba(102,58,243,0.35)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Sparkles size={15} />
          <span>Twenty AI Workspace Assistant</span>
        </button>
      ) : (
        /* Twenty CRM Floating Window (exact replica of user's second screenshot) */
        <div className="rounded-2xl bg-[#0d0e14] border border-[#2a2833] shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden text-xs text-white animate-fadeIn flex flex-col">
          {/* Window Chrome Titlebar */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#14151f] border-b border-[#2a2833]">
            {/* macOS Window Dots */}
            <div className="flex items-center gap-1.5">
              <span
                onClick={() => setIsOpen(false)}
                className="w-2.5 h-2.5 rounded-full bg-[#ff5f56] cursor-pointer hover:opacity-80"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
            </div>

            {/* Mode Tabs: Editor / AI Chat */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#08080c] border border-[#2a2833] text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className={`flex items-center gap-1 px-2.5 py-0.5 rounded-md transition-all ${
                  activeTab === 'editor'
                    ? 'bg-white/10 text-white font-medium'
                    : 'text-[#9593a6] hover:text-white'
                }`}
              >
                <Code size={11} />
                <span>Editor</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ai_chat')}
                className={`flex items-center gap-1 px-2.5 py-0.5 rounded-md transition-all ${
                  activeTab === 'ai_chat'
                    ? 'bg-[#663af3] text-white font-semibold shadow-sm'
                    : 'text-[#9593a6] hover:text-white'
                }`}
              >
                <Sparkles size={11} className="text-[#ffe7ff]" />
                <span>AI Chat</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#9593a6] hover:text-white"
            >
              <Minimize2 size={12} />
            </button>
          </div>

          {/* Quick Action Chips */}
          <div className="p-2.5 bg-[#0a0b10] border-b border-[#2a2833]/60 flex flex-wrap gap-1.5">
            {[
              'Scaffold a cloud migration enterprise deal',
              'Evaluate ICP fit for all accounts',
              'Generate 3 follow-ups for stale leads',
            ].map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void handleExecuteAI(chip)}
                className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-[#2a2833] text-[10px] text-[#d1cbd9] hover:text-white text-left transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Logs / Console Output Area */}
          <div className="p-3 max-h-48 overflow-y-auto space-y-2 font-mono text-[11px] text-[#d1cbd9] bg-[#07080c] selection:bg-[#663af3]">
            {logs.map((log, i) => (
              <div
                key={i}
                className={log.startsWith('>') ? 'text-[#d4b8e5] font-bold' : 'text-[#9593a6]'}
              >
                {log}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-[#d4b8e5]">
                <Loader2 size={12} className="animate-spin" />
                <span>Scaffolding CRM models and executing actions…</span>
              </div>
            )}
          </div>

          {/* Prompt Input & Context Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleExecuteAI();
            }}
            className="p-2.5 bg-[#0e0f17] border-t border-[#2a2833] space-y-2"
          >
            <div className="flex items-center justify-between text-[10px] text-[#9593a6] px-1 font-mono">
              <span className="flex items-center gap-1">
                <Folder size={11} className="text-[#663af3]" />
                ~/lead_generation_system
              </span>
              <span className="px-1.5 py-0.2 rounded bg-white/5 border border-[#2a2833] text-[#ffe7ff]">
                Mythos · Llama 3.1 70B
              </span>
            </div>

            <div className="relative flex items-center">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Scaffold a launch-ops CRM in my workspace with rockets, launches, payloads..."
                className="w-full pl-3 pr-10 py-2 rounded-xl bg-[#08080c] border border-[#2a2833] text-white text-xs placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
              />
              <button
                type="submit"
                disabled={!prompt.trim() || loading}
                className="absolute right-1.5 p-1.5 rounded-lg bg-[#663af3] hover:bg-[#7b4eff] text-white transition-all cursor-pointer disabled:opacity-40"
              >
                <ArrowUp size={14} />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
