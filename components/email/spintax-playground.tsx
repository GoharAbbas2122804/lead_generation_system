'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shuffle,
  Copy,
  Check,
  Sparkles,
  Layers,
  ArrowRight,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { parseSpintax, countSpintaxVariations, hasSpintax } from '@/lib/email/spintax';

interface SpintaxPreset {
  title: string;
  template: string;
}

const PRESETS: SpintaxPreset[] = [
  {
    title: 'High-Converting B2B Intro',
    template:
      '{Hi|Hello|Hey} {{contactPerson|there}},\n\n{I noticed|I came across|I saw} your business in {{city}} and {wanted to share|thought you might like} a quick observation regarding your conversion setup.\n\n{Would you be open to|Are you free for} a 2-minute video overview {this week|tomorrow}?',
  },
  {
    title: 'Agency Growth Pitch',
    template:
      '{Quick question|Reaching out|Brief note} for {{businessName}}:\n\n{We recently helped|Our team just guided} a similar company scale their outbound pipeline {by 3x|efficiently}.\n\n{Let me know if you would like|Happy to send over} the case study.',
  },
  {
    title: 'Nested Follow-Up',
    template:
      '{Following up on my previous note|Circling back briefly|Checking in}:\n\n{Just wanted to see if|Wondering whether} {this is a priority for {{businessName}}|now is a good time to connect}.\n\n{Best regards|Talk soon|Cheers},\n{{senderName}}',
  },
];

interface SpintaxPlaygroundProps {
  onInsertTemplate?: (template: string) => void;
  className?: string;
}

export function SpintaxPlayground({ onInsertTemplate, className = '' }: SpintaxPlaygroundProps) {
  const [template, setTemplate] = useState<string>(PRESETS[0].template);
  const [currentVariation, setCurrentVariation] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [rollCount, setRollCount] = useState<number>(0);

  const variationsCount = useMemo(() => {
    return countSpintaxVariations(template);
  }, [template]);

  const hasValidSpintax = useMemo(() => {
    return hasSpintax(template);
  }, [template]);

  const rollVariation = () => {
    const parsed = parseSpintax(template);
    setCurrentVariation(parsed);
    setRollCount((prev) => prev + 1);
  };

  const copyToClipboard = async () => {
    const textToCopy = currentVariation || parseSpintax(template);
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`rounded-[24px] bg-[#121316] border border-white/10 p-5 text-white space-y-4 shadow-xl ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
            <Shuffle size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              <span>Interactive Spintax Deliverability Studio</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-semibold">
                {variationsCount.toLocaleString()} Variations
              </span>
            </h3>
            <p className="text-[11px] text-[#979799]">
              Test nested Spintax blocks {'{Option A|Option B}'} to bypass spam filters and deliver unique copy per prospect.
            </p>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-[#979799] mr-1 hidden sm:inline">Presets:</span>
          {PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setTemplate(preset.template);
                setCurrentVariation(parseSpintax(preset.template));
              }}
              className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-[#17191d] border border-white/10 text-[#d4d6db] hover:text-white hover:border-white/25 transition-colors cursor-pointer"
            >
              Preset {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Editor & Previewer Split */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Spintax Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#979799]">
            <span>Spintax Template Editor</span>
            <span className={hasValidSpintax ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}>
              {hasValidSpintax ? 'Spintax Detected' : 'Plain Text'}
            </span>
          </div>
          <textarea
            rows={6}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            className="w-full p-3 rounded-xl bg-[#17191d] border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-white/40 resize-none leading-relaxed"
            placeholder="Type your copy with {Hi|Hello|Hey} syntax..."
          />
        </div>

        {/* Right: Live Variation Preview */}
        <div className="space-y-1.5 flex flex-col">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#979799]">
            <span>Generated Live Sample</span>
            <span className="text-white font-mono">Roll #{rollCount}</span>
          </div>
          <div className="flex-1 p-3 rounded-xl bg-[#17191d] border border-white/10 text-white font-mono text-xs flex flex-col justify-between min-h-[140px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentVariation || rollCount}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="whitespace-pre-wrap leading-relaxed text-[#d4d6db]"
              >
                {currentVariation || parseSpintax(template)}
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06] mt-2">
              <button
                type="button"
                onClick={copyToClipboard}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white text-[10px] font-mono border border-white/15 transition-colors cursor-pointer"
              >
                {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                <span>{copied ? 'Copied!' : 'Copy Sample'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={rollVariation}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#17191c] hover:bg-[#f2f2f3] text-xs font-mono font-medium shadow-sm transition-colors cursor-pointer"
        >
          <Shuffle size={13} />
          <span>Roll New Variation</span>
        </button>

        {onInsertTemplate && (
          <button
            type="button"
            onClick={() => onInsertTemplate(template)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 hover:border-white/50 text-xs font-mono text-white transition-colors cursor-pointer"
          >
            <span>Insert Into Campaign</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
