'use client';

import { motion } from 'framer-motion';

interface LeadScoreGaugeProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  showTier?: boolean;
  tierLabel?: string;
  animate?: boolean;
}

export function LeadScoreGauge({
  score,
  size = 110,
  strokeWidth = 9,
  showTier = true,
  tierLabel,
  animate = true,
}: LeadScoreGaugeProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  let color = '#71717a'; // Zinc
  let glowColor = 'rgba(113, 113, 122, 0.25)';
  let derivedTier = tierLabel || 'Tier 4 — Cold';

  if (clampedScore >= 75) {
    color = '#34d399'; // Emerald
    glowColor = 'rgba(52, 211, 153, 0.35)';
    if (!tierLabel) derivedTier = 'Tier 1 — High Fit';
  } else if (clampedScore >= 55) {
    color = '#818cf8'; // Indigo
    glowColor = 'rgba(129, 140, 248, 0.35)';
    if (!tierLabel) derivedTier = 'Tier 2 — Qualified';
  } else if (clampedScore >= 35) {
    color = '#fbbf24'; // Amber
    glowColor = 'rgba(251, 191, 36, 0.35)';
    if (!tierLabel) derivedTier = 'Tier 3 — Developing';
  }

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={strokeWidth}
            fill="none"
          />

          {/* Animated Value Stroke */}
          {animate ? (
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={color}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 6px ${glowColor})` }}
            />
          ) : (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={color}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 6px ${glowColor})` }}
            />
          )}
        </svg>

        {/* Center Score Value */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <motion.span
            className="text-2xl font-bold font-mono tracking-tight text-white"
            initial={animate ? { scale: 0.8, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {clampedScore}
          </motion.span>
          <span className="text-[9px] font-mono uppercase tracking-wider text-[#979799]">
            / 100
          </span>
        </div>
      </div>

      {showTier && (
        <motion.div
          className="mt-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium border"
          style={{
            color,
            borderColor: `${color}40`,
            backgroundColor: `${color}15`,
          }}
          initial={animate ? { y: 6, opacity: 0 } : false}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.35 }}
        >
          {derivedTier}
        </motion.div>
      )}
    </div>
  );
}
