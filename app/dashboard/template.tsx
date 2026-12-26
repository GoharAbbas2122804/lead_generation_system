'use client';

import type { ReactNode } from 'react';

export default function DashboardTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-page-transition">
      <style>{`
        @keyframes ghost-page-in {
          from { opacity: 0; transform: translate3d(0, 6px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .dashboard-page-transition {
          animation: ghost-page-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .dashboard-page-transition { animation: none; }
        }
      `}</style>
      {children}
    </div>
  );
}
