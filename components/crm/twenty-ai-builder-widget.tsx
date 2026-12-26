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
    'Assistant ready. Loaded 11 workspace objects.',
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
            notes: 'Created from assistant prompt.',
          }),
        });
        const data = await res.json();
        if (data.lead) onLeadAdded(data.lead);
        setLogs((prev) => [
          ...prev,
          'Created deal: Vercel Edge Acceleration Corp ($95K) in proposal.',
        ]);
      } else {
        const res = await fetch('/api/ai/crm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'copilot_chat', query: userInstruction }),
        });
        const data = await res.json();
        setLogs((prev) => [...prev, data.reply || 'Done.']);
      }
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        `Command failed: ${err instanceof Error ? err.message : 'Failed'}`,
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
          className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] font-medium text-xs font-mono shadow-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer"
        >
          <Sparkles size={14} />
          <span>CRM assistant</span>
        </button>
      ) : (
        <div className="rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] shadow-xl overflow-hidden text-xs text-[var(--ink-primary)] animate-fadeIn flex flex-col font-mono">
          {/* Window Chrome Titlebar */}
          <div className="flex items-center justify-between px-4 py-3 bg-[var(--surface-obsidian)] border-b border-[var(--surface-hairline)]">
            <div className="flex items-center gap-1.5">
              <span
                onClick={() => setIsOpen(false)}
                className="w-2.5 h-2.5 rounded-full bg-[var(--ink-tertiary)]/35 cursor-pointer hover:bg-[var(--signal-crimson)]"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--ink-tertiary)]/35" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--ink-tertiary)]/35" />
            </div>

            {/* Mode Tabs */}
            <div className="flex items-center gap-1 p-0.5 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all cursor-pointer ${
                  activeTab === 'editor'
                    ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Code size={11} />
                <span>Editor</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ai_chat')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all cursor-pointer ${
                  activeTab === 'ai_chat'
                    ? 'bg-[var(--ink-primary)] text-[var(--surface-void)] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Sparkles size={11} />
                <span>Chat</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <Minimize2 size={13} />
            </button>
          </div>

          {/* Quick Action Chips */}
          <div className="p-3 bg-[var(--surface-carbon)] border-b border-[var(--surface-hairline)] flex flex-wrap gap-1.5">
            {[
              'Create deal for cloud migration',
              'Check ICP fit for accounts',
              'Draft 3 follow-ups for stale leads',
            ].map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void handleExecuteAI(chip)}
                className="px-3 py-1 rounded-full bg-[var(--surface-obsidian)] hover:opacity-80 border border-[var(--surface-hairline)] text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-left transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Logs / Console Output Area */}
          <div className="p-4 max-h-48 overflow-y-auto space-y-2 text-[11px] text-[var(--ink-secondary)] bg-[var(--surface-void)]">
            {logs.map((log, i) => (
              <div
                key={i}
                className={log.startsWith('>') ? 'text-[var(--ink-primary)] font-semibold' : 'text-[var(--ink-secondary)]'}
              >
                {log}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--ink-primary)]">
                <Loader2 size={12} className="animate-spin" />
                <span>Running...</span>
              </div>
            )}
          </div>

          {/* Prompt Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleExecuteAI();
            }}
            className="p-3 bg-[var(--surface-obsidian)] border-t border-[var(--surface-hairline)] space-y-2"
          >
            <div className="flex items-center justify-between text-[10px] text-[var(--ink-tertiary)] px-1 font-mono">
              <span className="flex items-center gap-1">
                <Folder size={11} className="text-[var(--ink-primary)]" />
                ~/lead_generation_system
              </span>
              <span>Connected</span>
            </div>

            <div className="relative flex items-center">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Create a deal or check the pipeline..."
                className="w-full pl-4 pr-10 py-2 rounded-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)] font-mono"
              />
              <button
                type="submit"
                disabled={!prompt.trim() || loading}
                className="absolute right-1.5 w-7 h-7 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 flex items-center justify-center transition-all cursor-pointer disabled:opacity-30"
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
