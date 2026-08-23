'use client';

import React from 'react';

export interface PearlButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ReactNode;
  showSparkles?: boolean;
}

export const PearlButton: React.FC<PearlButtonProps> = ({
  label,
  children,
  className = '',
  size = 'md',
  variant = 'primary',
  icon,
  showSparkles = false,
  disabled,
  ...props
}) => {
  const content = children || label || 'Smoky Button';

  return (
    <>
      <style>{`
        .pearl-button {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 9999px;
          background-color: #05060f;
          overflow: hidden;
          outline: none;
          border: 1px solid rgba(186, 215, 247, 0.22);
          cursor: pointer;
          box-shadow:
            0 10px 28px -8px rgba(5, 6, 15, 0.8),
            inset 0 1px 1.5px rgba(216, 236, 248, 0.4),
            inset 0 -1px 2px rgba(0, 0, 0, 0.85);
          transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s ease, border-color 0.25s ease;
          user-select: none;
          vertical-align: middle;
          box-sizing: border-box;
          text-decoration: none;
          max-width: 100%;
        }

        .pearl-button.pearl-secondary {
          background-color: #121520;
          border-color: rgba(199, 211, 234, 0.16);
        }

        .pearl-button.pearl-danger {
          background-color: #1a0a0c;
          border-color: rgba(255, 126, 141, 0.32);
        }

        /* Sizes — Fully Responsive Centered Layouts */
        .pearl-button.pearl-sm {
          height: 36px;
          padding: 0 18px;
          font-size: 13px;
        }
        .pearl-button.pearl-md {
          height: 44px;
          padding: 0 26px;
          font-size: 14px;
        }
        .pearl-button.pearl-lg {
          height: 52px;
          padding: 0 34px;
          font-size: 16px;
        }
        .pearl-button.pearl-xl {
          height: 64px;
          padding: 0 44px;
          font-size: 18px;
        }

        /* Moving Smoke Layer Container — AuthKit Cathedral Midnight Vibe */
        .pearl-button .smoke-layer {
          position: absolute;
          inset: -75%;
          pointer-events: none;
          filter: blur(15px);
          opacity: 0.88;
          mix-blend-mode: screen;
          transition: opacity 0.3s ease, filter 0.3s ease;
        }

        .pearl-button:hover:not(:disabled) .smoke-layer {
          opacity: 0.98;
          filter: blur(12px);
        }

        /* Animated Theme Smoke Blobs (Void Violet #663af3, Ice Highlight #d8ecf8, Blueprint #98c0ef, Steel #2f343e) */
        .pearl-button .smoke-blob-1 {
          position: absolute;
          top: 10%;
          left: 5%;
          width: 70%;
          height: 70%;
          background: radial-gradient(circle, rgba(216, 236, 248, 0.9) 0%, rgba(199, 211, 234, 0.6) 35%, rgba(102, 58, 243, 0.55) 65%, transparent 80%);
          animation: cathedralSmoke1 9s ease-in-out infinite alternate;
        }

        .pearl-button .smoke-blob-2 {
          position: absolute;
          bottom: 5%;
          right: 5%;
          width: 80%;
          height: 80%;
          background: radial-gradient(circle, rgba(102, 58, 243, 0.85) 0%, rgba(47, 52, 62, 0.8) 45%, rgba(5, 6, 15, 0.95) 80%, transparent 95%);
          animation: cathedralSmoke2 12s linear infinite;
        }

        .pearl-button .smoke-blob-3 {
          position: absolute;
          top: 15%;
          right: 20%;
          width: 60%;
          height: 60%;
          background: radial-gradient(circle, rgba(152, 192, 239, 0.75) 0%, rgba(182, 217, 252, 0.5) 45%, rgba(102, 58, 243, 0.4) 70%, transparent 85%);
          animation: cathedralSmoke3 10s ease-in-out infinite alternate;
        }

        @keyframes cathedralSmoke1 {
          0% { transform: translate(0, 0) scale(1) rotate(0deg); }
          50% { transform: translate(32%, -18%) scale(1.22) rotate(85deg); }
          100% { transform: translate(-18%, 22%) scale(0.92) rotate(175deg); }
        }

        @keyframes cathedralSmoke2 {
          0% { transform: translate(0, 0) scale(1) rotate(0deg); }
          50% { transform: translate(-28%, 18%) scale(1.16) rotate(-130deg); }
          100% { transform: translate(22%, -22%) scale(1) rotate(-360deg); }
        }

        @keyframes cathedralSmoke3 {
          0% { transform: translate(0, 0) scale(0.92); }
          50% { transform: translate(-22%, -15%) scale(1.28); }
          100% { transform: translate(26%, 18%) scale(1); }
        }

        /* Glass Specular Top Arch Sheen */
        .pearl-button .glass-shine {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          background: linear-gradient(
            180deg,
            rgba(216, 236, 248, 0.28) 0%,
            rgba(216, 236, 248, 0.05) 38%,
            rgba(0, 0, 0, 0) 65%
          );
        }

        /* Perfectly Centered Content */
        .pearl-button .btn-content {
          position: relative;
          z-index: 10;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          text-align: center;
          color: #ffffff;
          font-weight: 500;
          letter-spacing: -0.01em;
          text-shadow: 0 1px 4px rgba(5, 6, 15, 0.85);
          white-space: nowrap;
        }

        .pearl-button .btn-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .pearl-button:hover:not(:disabled) {
          transform: scale(1.02);
          border-color: rgba(216, 236, 248, 0.4);
          box-shadow:
            0 14px 38px -8px rgba(102, 58, 243, 0.45),
            inset 0 1px 2px rgba(216, 236, 248, 0.6),
            inset 0 -1px 2px rgba(0, 0, 0, 0.9);
        }

        .pearl-button:active:not(:disabled) {
          transform: scale(0.98);
        }

        .pearl-button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
          filter: grayscale(50%);
        }
      `}</style>

      <button
        className={`pearl-button pearl-${size} pearl-${variant} ${className}`}
        disabled={disabled}
        {...props}
      >
        <div className="smoke-layer">
          <div className="smoke-blob-1" />
          <div className="smoke-blob-2" />
          <div className="smoke-blob-3" />
        </div>
        <div className="glass-shine" />
        <span className="btn-content">
          {icon && <span className="btn-icon">{icon}</span>}
          <span>{content}</span>
        </span>
      </button>
    </>
  );
};
