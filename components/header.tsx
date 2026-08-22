'use client';

import Link from 'next/link';
import { Bell, Database, Play } from 'lucide-react';

export function Header() {
  return (
    <header className="topbar">
      {/* Left — context breadcrumb */}
      <div className="topbar-context">
        <span className="status-dot" />
        <span>LeadPilot</span>
        <span style={{ color: 'rgba(186,215,247,0.3)' }}>/</span>
        <strong style={{ color: 'var(--color-frost-glow)', fontWeight: 500 }}>Signal room</strong>
      </div>

      {/* Right — actions */}
      <div className="topbar-actions">
        {/* Data-layer status (hidden on small) */}
        <div className="hidden items-center gap-2 text-[11px] font-mono md:flex" style={{ color: 'var(--color-fog-veil)' }}>
          <Database size={13} style={{ color: 'var(--mint)' }} />
          Data layer ready
        </div>

        {/* Primary CTA — Void Violet pill */}
        <Link href="/dashboard/scraper" className="button-primary">
          <Play size={13} fill="currentColor" />
          <span>Launch Maps scraper</span>
        </Link>

        {/* Notification icon */}
        <button type="button" className="icon-button" aria-label="Notifications">
          <Bell size={14} />
          <span className="sr-only">Notifications</span>
        </button>

        {/* Avatar — glass ring */}
        <div
          className="hidden h-8 w-8 place-items-center rounded-full text-xs font-medium sm:grid"
          style={{
            border: '1px solid var(--color-glass-edge)',
            background: 'rgba(102, 58, 243, 0.12)',
            color: 'var(--color-frost-glow)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          GA
        </div>
      </div>
    </header>
  );
}
