'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  RotateCcw,
  Sliders,
  ShieldCheck,
  Globe,
  Phone,
  Mail,
  Star,
  Users,
  Share2,
  Cpu,
} from 'lucide-react';
import { calculateLeadScore, type LeadScoreBreakdown } from '@/lib/scoring';
import { LeadScoreGauge } from './lead-score-gauge';
import type { LeadRecord } from '@/lib/store';

interface SignalToggle {
  id: string;
  label: string;
  points: string;
  icon: typeof Mail;
  category: string;
  active: boolean;
}

interface LeadScoreSimulatorProps {
  initialLead?: Partial<LeadRecord>;
  onApplyScore?: (score: number) => void;
  onClose?: () => void;
}

export function LeadScoreSimulator({
  initialLead,
  onApplyScore,
  onClose,
}: LeadScoreSimulatorProps) {
  // State for interactive signal toggles
  const [hasVerifiedEmail, setHasVerifiedEmail] = useState(initialLead?.isEmailVerified ?? true);
  const [hasMultiEmail, setHasMultiEmail] = useState(
    Array.isArray(initialLead?.emails) && initialLead.emails.length > 1
  );
  const [hasPhone, setHasPhone] = useState(Boolean(initialLead?.phone));
  const [hasHttpsWebsite, setHasHttpsWebsite] = useState(
    Boolean(initialLead?.website?.startsWith('https://') || initialLead?.website)
  );
  const [hasModernCms, setHasModernCms] = useState(true);
  const [hasAdPixels, setHasAdPixels] = useState(true);
  const [ratingTier, setRatingTier] = useState<'high' | 'mid' | 'low'>('high'); // high: 4.8, mid: 4.2, low: 2.5
  const [reviewCountTier, setReviewCountTier] = useState<'high' | 'mid' | 'low'>('high'); // high: 60, mid: 15, low: 0
  const [hasDecisionMaker, setHasDecisionMaker] = useState(Boolean(initialLead?.contactPerson));
  const [hasLinkedin, setHasLinkedin] = useState(Boolean(initialLead?.linkedin));

  // Synthesize simulated lead object
  const simulatedLead = useMemo<Partial<LeadRecord>>(() => {
    return {
      businessName: initialLead?.businessName || 'Sample company',
      email: hasVerifiedEmail ? 'founder@target.co' : 'info@target.co',
      emails: hasMultiEmail ? ['founder@target.co', 'sales@target.co'] : ['founder@target.co'],
      isEmailVerified: hasVerifiedEmail,
      phone: hasPhone ? '+1 415-555-0199' : undefined,
      website: hasHttpsWebsite ? 'https://target.co' : undefined,
      rating: ratingTier === 'high' ? 4.9 : ratingTier === 'mid' ? 4.2 : 2.5,
      reviewCount: reviewCountTier === 'high' ? 65 : reviewCountTier === 'mid' ? 18 : 0,
      contactPerson: hasDecisionMaker ? 'David Vance (Founder)' : undefined,
      linkedin: hasLinkedin ? 'https://linkedin.com/company/target-co' : undefined,
      customFields: {
        techStack: {
          cms: hasModernCms ? 'Shopify' : 'Custom',
          analytics: hasAdPixels ? ['Meta Pixel', 'Google Analytics 4'] : [],
        },
      },
    };
  }, [
    initialLead,
    hasVerifiedEmail,
    hasMultiEmail,
    hasPhone,
    hasHttpsWebsite,
    hasModernCms,
    hasAdPixels,
    ratingTier,
    reviewCountTier,
    hasDecisionMaker,
    hasLinkedin,
  ]);

  const scoreResult: LeadScoreBreakdown = useMemo(() => {
    return calculateLeadScore(simulatedLead);
  }, [simulatedLead]);

  const setPreset = (preset: 'elite' | 'qualified' | 'developing' | 'cold') => {
    if (preset === 'elite') {
      setHasVerifiedEmail(true);
      setHasMultiEmail(true);
      setHasPhone(true);
      setHasHttpsWebsite(true);
      setHasModernCms(true);
      setHasAdPixels(true);
      setRatingTier('high');
      setReviewCountTier('high');
      setHasDecisionMaker(true);
      setHasLinkedin(true);
    } else if (preset === 'qualified') {
      setHasVerifiedEmail(true);
      setHasMultiEmail(false);
      setHasPhone(true);
      setHasHttpsWebsite(true);
      setHasModernCms(true);
      setHasAdPixels(false);
      setRatingTier('mid');
      setReviewCountTier('mid');
      setHasDecisionMaker(true);
      setHasLinkedin(false);
    } else if (preset === 'developing') {
      setHasVerifiedEmail(false);
      setHasMultiEmail(false);
      setHasPhone(true);
      setHasHttpsWebsite(true);
      setHasModernCms(false);
      setHasAdPixels(false);
      setRatingTier('mid');
      setReviewCountTier('low');
      setHasDecisionMaker(false);
      setHasLinkedin(false);
    } else {
      setHasVerifiedEmail(false);
      setHasMultiEmail(false);
      setHasPhone(false);
      setHasHttpsWebsite(false);
      setHasModernCms(false);
      setHasAdPixels(false);
      setRatingTier('low');
      setReviewCountTier('low');
      setHasDecisionMaker(false);
      setHasLinkedin(false);
    }
  };

  return (
    <div className="rounded-[24px] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] p-5 text-[var(--ink-primary)] space-y-5 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--surface-hairline)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--ink-primary)] text-[var(--surface-void)] flex items-center justify-center font-bold">
            <Sliders size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
              <span>Lead score simulator</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-[var(--surface-obsidian)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                0-100 scale
              </span>
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Turn signals on or off to see how the lead score changes.
            </p>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-[var(--ink-tertiary)] mr-1 hidden sm:inline">Presets:</span>
          <button
            type="button"
            onClick={() => setPreset('elite')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-[var(--signal-emerald)]/12 border border-[var(--signal-emerald)]/35 text-[var(--signal-emerald)] hover:bg-[var(--signal-emerald)]/20 transition-colors cursor-pointer"
          >
            Tier 1
          </button>
          <button
            type="button"
            onClick={() => setPreset('qualified')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/40 transition-colors cursor-pointer"
          >
            Tier 2
          </button>
          <button
            type="button"
            onClick={() => setPreset('developing')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-[var(--signal-amber)]/12 border border-[var(--signal-amber)]/35 text-[var(--signal-amber)] hover:bg-[var(--signal-amber)]/20 transition-colors cursor-pointer"
          >
            Tier 3
          </button>
          <button
            type="button"
            onClick={() => setPreset('cold')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            Tier 4
          </button>
        </div>
      </div>

      {/* Main Grid: Signals on Left, Animated Gauge & Breakdown on Right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Left Column: Signal Toggles */}
        <div className="md:col-span-7 space-y-3">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-tertiary)] block mb-1">
            Signals
          </span>

          <div className="space-y-2">
            {/* 1. Verified Email */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Mail size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">Verified email</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+20 pts</span>
                <input
                  type="checkbox"
                  checked={hasVerifiedEmail}
                  onChange={(e) => setHasVerifiedEmail(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 2. Multiple Emails */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Users size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">Multiple email addresses</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+5 pts</span>
                <input
                  type="checkbox"
                  checked={hasMultiEmail}
                  onChange={(e) => setHasMultiEmail(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 3. Direct Phone Line */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Phone size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">Direct phone number</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasPhone}
                  onChange={(e) => setHasPhone(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 4. HTTPS Domain */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Globe size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">HTTPS website</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasHttpsWebsite}
                  onChange={(e) => setHasHttpsWebsite(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 5. Modern CMS */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Cpu size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">CMS detected (Shopify, WordPress, Webflow)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasModernCms}
                  onChange={(e) => setHasModernCms(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 6. Active Ad Pixels */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <ShieldCheck size={13} className="text-[var(--signal-emerald)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">Ad pixels (Meta, GTM)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasAdPixels}
                  onChange={(e) => setHasAdPixels(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 7. Decision Maker Identified */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Users size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">Decision maker named</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+5 pts</span>
                <input
                  type="checkbox"
                  checked={hasDecisionMaker}
                  onChange={(e) => setHasDecisionMaker(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 8. Verified LinkedIn */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-obsidian)]/70 border border-[var(--surface-hairline)] hover:border-[var(--ink-primary)]/30 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Share2 size={13} className="text-[var(--ink-secondary)] shrink-0" />
                <span className="text-xs text-[var(--ink-primary)]">LinkedIn company page</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[var(--signal-emerald)] font-semibold">+5 pts</span>
                <input
                  type="checkbox"
                  checked={hasLinkedin}
                  onChange={(e) => setHasLinkedin(e.target.checked)}
                  className="rounded border-[var(--surface-hairline)] bg-[var(--surface-carbon)] accent-[var(--signal-emerald)] focus:ring-0 cursor-pointer"
                />
              </div>
            </label>
          </div>
        </div>

        {/* Right Column: Dynamic Gauge & Factor Bars */}
        <div className="md:col-span-5 p-4 rounded-[20px] bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] flex flex-col items-center justify-center space-y-4">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-tertiary)]">
            Calculated score
          </span>

          <LeadScoreGauge
            score={scoreResult.score}
            tierLabel={scoreResult.tierLabel}
            size={120}
            strokeWidth={10}
          />

          {/* Factor Breakdown Bars */}
          <div className="w-full space-y-2 pt-2 border-t border-[var(--surface-hairline)]">
            {scoreResult.factors.map((factor, idx) => {
              const pct = Math.round((factor.points / factor.maxPoints) * 100);
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[var(--ink-secondary)] truncate max-w-[140px]">{factor.category}</span>
                    <span className="text-[var(--ink-primary)] font-semibold">
                      {factor.points}/{factor.maxPoints} pts
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[var(--signal-emerald)]"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Apply Score Action */}
          {onApplyScore && (
            <button
              type="button"
              onClick={() => onApplyScore(scoreResult.score)}
              className="w-full mt-2 py-2 px-4 rounded-full bg-[var(--signal-emerald)] hover:opacity-90 text-[var(--signal-emerald-ink)] text-xs font-mono font-medium shadow-sm transition-colors cursor-pointer"
            >
              Apply score ({scoreResult.score})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
