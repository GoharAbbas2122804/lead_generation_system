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

  let color = '#74716c';
  let derivedTier = tierLabel || 'Tier 4: Cold';

  if (clampedScore >= 75) {
    color = '#059669';
    if (!tierLabel) derivedTier = 'Tier 1: High fit';
  } else if (clampedScore >= 55) {
    color = '#ff7a2f';
    if (!tierLabel) derivedTier = 'Tier 2: Qualified';
  } else if (clampedScore >= 35) {
    color = '#d97706';
    if (!tierLabel) derivedTier = 'Tier 3: Developing';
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
            stroke="rgba(23, 23, 23, 0.09)"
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
            />
          )}
        </svg>

        {/* Center Score Value */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <motion.span
            className="font-mono text-2xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums"
            initial={animate ? { scale: 0.8, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {clampedScore}
          </motion.span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--ink-tertiary)]">
            / 100
          </span>
        </div>
      </div>

      {showTier && (
        <motion.div
          className="mt-2.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium"
          style={{
            color,
            borderColor: `${color}40`,
            backgroundColor: `${color}14`,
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
