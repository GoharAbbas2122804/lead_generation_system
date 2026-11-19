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
      businessName: initialLead?.businessName || 'Simulated Enterprise',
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
    <div className="rounded-[24px] bg-[#121316] border border-white/10 p-5 text-white space-y-5 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-white text-[#17191c] flex items-center justify-center font-bold">
            <Sliders size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              <span>Interactive ICP Lead Scoring Simulator</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-white/10 text-white border border-white/15">
                0–100 Scale
              </span>
            </h3>
            <p className="text-[11px] text-[#979799]">
              Toggle digital footprint signals to observe automated ICP score transitions.
            </p>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-[#979799] mr-1 hidden sm:inline">Presets:</span>
          <button
            type="button"
            onClick={() => setPreset('elite')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 transition-colors cursor-pointer"
          >
            Tier 1
          </button>
          <button
            type="button"
            onClick={() => setPreset('qualified')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 transition-colors cursor-pointer"
          >
            Tier 2
          </button>
          <button
            type="button"
            onClick={() => setPreset('developing')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
          >
            Tier 3
          </button>
          <button
            type="button"
            onClick={() => setPreset('cold')}
            className="px-2 py-1 rounded-full text-[10px] font-mono bg-zinc-800 border border-zinc-700 text-zinc-300 hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            Tier 4
          </button>
        </div>
      </div>

      {/* Main Grid: Signals on Left, Animated Gauge & Breakdown on Right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Left Column: Interactive Signal Toggles */}
        <div className="md:col-span-7 space-y-3">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#979799] block mb-1">
            Toggle Verifiable Signals
          </span>

          <div className="space-y-2">
            {/* 1. Verified Email */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Mail size={13} className="text-white shrink-0" />
                <span className="text-xs text-white">Verified Deliverable Email</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+20 pts</span>
                <input
                  type="checkbox"
                  checked={hasVerifiedEmail}
                  onChange={(e) => setHasVerifiedEmail(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 2. Multiple Emails */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Users size={13} className="text-[#979799] shrink-0" />
                <span className="text-xs text-white">Multiple Discovered Inboxes</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+5 pts</span>
                <input
                  type="checkbox"
                  checked={hasMultiEmail}
                  onChange={(e) => setHasMultiEmail(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 3. Direct Phone Line */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Phone size={13} className="text-white shrink-0" />
                <span className="text-xs text-white">Direct Telephone Line</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasPhone}
                  onChange={(e) => setHasPhone(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 4. HTTPS Domain */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Globe size={13} className="text-indigo-400 shrink-0" />
                <span className="text-xs text-white">Active HTTPS Domain</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasHttpsWebsite}
                  onChange={(e) => setHasHttpsWebsite(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 5. Modern CMS */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Cpu size={13} className="text-indigo-400 shrink-0" />
                <span className="text-xs text-white">Modern CMS (Shopify/WP/Webflow)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasModernCms}
                  onChange={(e) => setHasModernCms(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 6. Active Ad Pixels */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
                <span className="text-xs text-white">Retargeting Pixels (Meta/GTM)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+10 pts</span>
                <input
                  type="checkbox"
                  checked={hasAdPixels}
                  onChange={(e) => setHasAdPixels(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 7. Decision Maker Identified */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Users size={13} className="text-white shrink-0" />
                <span className="text-xs text-white">Executive Decision Maker Identified</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+5 pts</span>
                <input
                  type="checkbox"
                  checked={hasDecisionMaker}
                  onChange={(e) => setHasDecisionMaker(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>

            {/* 8. Verified LinkedIn */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#17191d] border border-white/5 hover:border-white/20 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Share2 size={13} className="text-blue-400 shrink-0" />
                <span className="text-xs text-white">Verified LinkedIn Company Profile</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">+5 pts</span>
                <input
                  type="checkbox"
                  checked={hasLinkedin}
                  onChange={(e) => setHasLinkedin(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-0 cursor-pointer"
                />
              </div>
            </label>
          </div>
        </div>

        {/* Right Column: Dynamic Gauge & Factor Bars */}
        <div className="md:col-span-5 p-4 rounded-[20px] bg-[#17191d] border border-white/10 flex flex-col items-center justify-center space-y-4">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#979799]">
            Live Evaluated ICP Score
          </span>

          <LeadScoreGauge
            score={scoreResult.score}
            tierLabel={scoreResult.tierLabel}
            size={120}
            strokeWidth={10}
          />

          {/* Factor Breakdown Bars */}
          <div className="w-full space-y-2 pt-2 border-t border-white/[0.08]">
            {scoreResult.factors.map((factor, idx) => {
              const pct = Math.round((factor.points / factor.maxPoints) * 100);
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#d4d6db] truncate max-w-[140px]">{factor.category}</span>
                    <span className="text-white font-semibold">
                      {factor.points}/{factor.maxPoints} pts
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-white"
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
              className="w-full mt-2 py-2 px-4 rounded-full bg-white hover:bg-[#f2f2f3] text-[#17191c] text-xs font-mono font-medium shadow-sm transition-colors cursor-pointer"
            >
              Apply Score ({scoreResult.score})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
