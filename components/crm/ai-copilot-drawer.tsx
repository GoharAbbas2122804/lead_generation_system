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
  'Which deals are currently at risk of slipping?',
  'What is our projected weighted forecast for Q4?',
  'How should a software engineer pitch cloud migration?',
  'Draft a 1-sentence re-engagement hook for stale leads',
];

export function AICopilotDrawer({ isOpen, onClose, leads }: AICopilotDrawerProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hello. I am your **Ghost AI Pipeline Copilot**. I have live context on all **${leads.length} deals** in your pipeline. Ask me about revenue forecasting, at-risk accounts, or winning meeting strategies.`,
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
      if (!res.ok) throw new Error(data.error || 'Failed to chat with Copilot.');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply || 'Analysis completed.' },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err instanceof Error ? err.message : 'Copilot unavailable'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg h-full bg-[#121316] border-l border-white/10 shadow-2xl flex flex-col text-white">
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between bg-[#17191d]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
              <Sparkles size={16} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <span>AI Pipeline Copilot</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-white border border-white/20">
                  Live
                </span>
              </h2>
              <p className="text-[11px] font-mono text-[#979799]">
                Live context on {leads.length} pipeline records
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full border border-white/15 text-[#979799] hover:text-white hover:border-white/40 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="p-3.5 border-b border-white/[0.08] bg-[#121316] flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => void handleSend(prompt)}
              className="px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] font-mono text-[#d4d6db] hover:text-white transition-all text-left flex items-center gap-1.5 cursor-pointer"
            >
              <span>{prompt}</span>
              <ArrowUpRight size={10} className="text-[#979799]" />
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
                <div className="w-6 h-6 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={12} />
                </div>
              )}
              <div
                className={`p-4 rounded-[20px] max-w-[85%] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-white text-[#17191c] font-medium font-sans'
                    : 'bg-[#17191d] border border-white/10 text-[#d4d6db] whitespace-pre-wrap font-sans'
                }`}
              >
                {msg.content}
              </div>
              {msg.role === 'user' && (
                <div className="w-6 h-6 rounded-full bg-white text-[#17191c] flex items-center justify-center shrink-0 mt-0.5">
                  <User size={12} />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#979799] p-2 font-mono">
              <Loader2 size={14} className="animate-spin text-white" />
              <span>Analyzing pipeline telemetry and generating insights…</span>
            </div>
          )}
        </div>

        {/* Input Bar (Steep AI Composer: white/dark minimal pill container) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-4 border-t border-white/[0.08] bg-[#17191d] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about pipeline, revenue, or stale accounts…"
            className="flex-1 px-4 py-2.5 rounded-full bg-[#121316] border border-white/15 text-white text-xs placeholder-[#777b86] focus:outline-none focus:border-white font-mono"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-full bg-white text-[#17191c] hover:bg-[#f2f2f3] flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 shrink-0"
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </div>
  );
}
