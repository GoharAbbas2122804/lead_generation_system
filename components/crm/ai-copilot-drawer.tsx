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
      content: `👋 Hello! I am your **Ghost AI Pipeline Copilot**. I have live context on all **${leads.length} deals** in your pipeline. Ask me about revenue forecasting, at-risk accounts, or winning meeting strategies for sales reps and software developers!`,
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
        { role: 'assistant', content: `⚠️ Error: ${err instanceof Error ? err.message : 'Copilot unavailable'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg h-full bg-[#0a0b0e] border-l border-[#2a2833] shadow-2xl flex flex-col text-white">
        {/* Header */}
        <div className="p-4 border-b border-[#2a2833] flex items-center justify-between bg-[#111218]/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-[#663af3]/30 to-[#ffe7ff]/20 text-[#ffe7ff] border border-[#663af3]/40">
              <Sparkles size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <span>AI Pipeline Copilot</span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#66e0b1]/15 text-[#66e0b1]">
                  Live
                </span>
              </h2>
              <p className="text-[11px] text-[#9593a6]">
                Trained on your active book of business ({leads.length} records)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9593a6] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="p-3 border-b border-[#2a2833]/60 bg-[#0d0e13] flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => void handleSend(prompt)}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[#2a2833] text-[11px] text-[#d1cbd9] hover:text-white transition-all text-left flex items-center gap-1 cursor-pointer"
            >
              <span>{prompt}</span>
              <ArrowUpRight size={10} className="text-[#9593a6]" />
            </button>
          ))}
        </div>

        {/* Chat Stream */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3.5 text-xs">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="p-1.5 rounded-lg bg-[#663af3]/20 border border-[#663af3]/30 text-[#d4b8e5] shrink-0 mt-0.5">
                  <Bot size={13} />
                </div>
              )}
              <div
                className={`p-3.5 rounded-2xl max-w-[85%] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#663af3] to-[#7f52ff] text-white rounded-tr-sm'
                    : 'bg-[#12131a] border border-[#2a2833] text-[#d1cbd9] rounded-tl-sm whitespace-pre-wrap selection:bg-[#663af3]'
                }`}
              >
                {msg.content}
              </div>
              {msg.role === 'user' && (
                <div className="p-1.5 rounded-lg bg-white/10 text-white shrink-0 mt-0.5">
                  <User size={13} />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#9593a6] p-2">
              <Loader2 size={14} className="animate-spin text-[#d4b8e5]" />
              <span>Analyzing pipeline telemetry and generating insights…</span>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 border-t border-[#2a2833] bg-[#0d0e13] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about revenue, stale deals, or software dev pricing…"
            className="flex-1 px-3 py-2.5 rounded-xl bg-[#15161f] border border-[#2a2833] text-white text-xs placeholder-[#9593a6] focus:outline-none focus:border-[#663af3]"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-xl bg-gradient-to-r from-[#663af3] to-[#8054ff] text-white hover:from-[#7645ff] hover:to-[#9268ff] transition-all cursor-pointer disabled:opacity-40"
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </div>
  );
}
