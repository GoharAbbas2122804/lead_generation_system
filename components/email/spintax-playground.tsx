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
    title: 'B2B intro',
    template:
      '{Hi|Hello|Hey} {{contactPerson|there}},\n\n{I noticed|I came across|I saw} your business in {{city}} and {wanted to share|thought you might like} a quick observation regarding your conversion setup.\n\n{Would you be open to|Are you free for} a 2-minute video overview {this week|tomorrow}?',
  },
  {
    title: 'Agency pitch',
    template:
      '{Quick question|Reaching out|Brief note} for {{businessName}}:\n\n{We recently helped|Our team helped} a similar company improve their outbound replies {with fewer bounces|without extra manual sends}.\n\n{Let me know if you would like|Happy to send over} the case study.',
  },
  {
    title: 'Nested follow-up',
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
    <div className={`rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-5 text-[var(--ink-primary)] space-y-4 shadow-sm ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--surface-hairline)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] flex items-center justify-center font-bold">
            <Shuffle size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
              <span>Spintax studio</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)] font-semibold">
                {variationsCount.toLocaleString()} variations
              </span>
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Test nested Spintax blocks {'{Option A|Option B}'} to send unique copy to each prospect.
            </p>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-[var(--ink-tertiary)] mr-1 hidden sm:inline">Presets:</span>
          {PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setTemplate(preset.template);
                setCurrentVariation(parseSpintax(preset.template));
              }}
              className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-tertiary)] transition-colors cursor-pointer"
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
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[var(--ink-tertiary)]">
            <span>Spintax template editor</span>
            <span className={hasValidSpintax ? 'text-emerald-700 font-semibold' : 'text-[var(--ink-tertiary)]'}>
              {hasValidSpintax ? 'Spintax detected' : 'Plain text'}
            </span>
          </div>
          <textarea
            rows={6}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] font-mono text-xs focus:outline-none focus:border-[var(--signal-emerald)] resize-none leading-relaxed"
            placeholder="Type copy with {Hi|Hello|Hey} syntax..."
          />
        </div>

        {/* Right: Live Variation Preview */}
        <div className="space-y-1.5 flex flex-col">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[var(--ink-tertiary)]">
            <span>Live sample</span>
            <span className="text-[var(--ink-primary)] font-mono">Roll #{rollCount}</span>
          </div>
          <div className="flex-1 p-3 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] font-mono text-xs flex flex-col justify-between min-h-[140px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentVariation || rollCount}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="whitespace-pre-wrap leading-relaxed text-[var(--ink-primary)]"
              >
                {currentVariation || parseSpintax(template)}
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--surface-hairline)] mt-2">
              <button
                type="button"
                onClick={copyToClipboard}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--surface-carbon)] hover:bg-[var(--surface-void)] text-[var(--ink-primary)] text-[10px] font-mono border border-[var(--surface-hairline)] transition-colors cursor-pointer"
              >
                {copied ? <Check size={11} className="text-emerald-700" /> : <Copy size={11} />}
                <span>{copied ? 'Copied' : 'Copy sample'}</span>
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
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] hover:opacity-90 text-xs font-mono font-medium shadow-sm transition-opacity cursor-pointer"
        >
          <Shuffle size={13} />
          <span>Roll new variation</span>
        </button>

        {onInsertTemplate && (
          <button
            type="button"
            onClick={() => onInsertTemplate(template)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] hover:border-[var(--ink-tertiary)] text-xs font-mono text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <span>Insert into campaign</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
