'use client';

import { useState } from 'react';
import { X, Sparkles, Send, Bot, User, Loader2, ArrowUpRight } from 'lucide-react';
import type { LeadRecord } from '@/lib/store';

interface AICopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  leads: LeadRecord[];
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_PROMPTS = [
  'Which deals are at risk of slipping?',
  'What is the weighted forecast for Q4?',
  'How should I pitch cloud migration?',
  'Draft a one-line follow-up for stale leads',
];

export function AICopilotDrawer({ isOpen, onClose, leads }: AICopilotDrawerProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Pipeline assistant ready. I can see ${leads.length} deals in your pipeline. Ask about forecasts, at-risk accounts, or next steps.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (textToSend = input) => {
    if (!textToSend.trim() || loading) return;

    const userMsg: Message = { role: 'user', content: textToSend.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'copilot_chat',
          query: userMsg.content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reach the assistant.');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply || 'Done.' },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err instanceof Error ? err.message : 'Assistant unavailable'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[var(--ink-primary)]/30 backdrop-blur-[2px] animate-fadeIn">
      <div className="relative w-full max-w-lg h-full bg-[var(--surface-void)] border-l border-[var(--surface-hairline)] shadow-xl flex flex-col text-[var(--ink-primary)]">
        {/* Header */}
        <div className="p-5 border-b border-[var(--surface-hairline)] flex items-center justify-between bg-[var(--surface-carbon)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] flex items-center justify-center font-bold">
              <Sparkles size={16} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                <span>Pipeline assistant</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                  Live
                </span>
              </h2>
              <p className="text-[11px] font-mono text-[var(--ink-secondary)]">
                {leads.length} deals in context
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant drawer"
            className="p-2 rounded-full border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-obsidian)] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="p-3.5 border-b border-[var(--surface-hairline)] bg-[var(--surface-carbon)] flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => void handleSend(prompt)}
              className="px-3 py-1 rounded-full bg-[var(--surface-obsidian)] hover:bg-[var(--surface-void)] border border-[var(--surface-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-all text-left flex items-center gap-1.5 cursor-pointer"
            >
              <span>{prompt}</span>
              <ArrowUpRight size={10} className="text-[var(--ink-tertiary)]" />
            </button>
          ))}
        </div>

        {/* Chat Stream */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs font-mono">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-6 h-6 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={12} />
                </div>
              )}
              <div
                className={`p-4 rounded-[20px] max-w-[85%] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[var(--ink-primary)] text-white font-medium font-sans'
                    : 'bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] whitespace-pre-wrap font-sans'
                }`}
              >
                {msg.content}
              </div>
              {msg.role === 'user' && (
                <div className="w-6 h-6 rounded-full bg-[var(--ink-primary)] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <User size={12} />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] p-2 font-mono">
              <Loader2 size={14} className="animate-spin text-[var(--signal-emerald)]" />
              <span>Checking pipeline data...</span>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-4 border-t border-[var(--surface-hairline)] bg-[var(--surface-carbon)] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about deals, forecast, or stale leads..."
            className="flex-1 px-4 py-2.5 rounded-full bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] text-xs placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--ink-primary)] font-mono"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="w-10 h-10 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 shrink-0"
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </div>
  );
}
