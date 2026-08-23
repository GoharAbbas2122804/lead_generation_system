'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, PanelLeft, Play } from 'lucide-react';
import { useSidebar } from './sidebar-context';

const PAGE_NAMES: Record<string, string> = {
  '/dashboard':          'Overview',
  '/dashboard/scraper':  'Scraper Hub',
  '/dashboard/leads':    'Leads',
  '/dashboard/pipeline': 'Pipeline',
  '/dashboard/email':    'Email Engine',
  '/dashboard/projects': 'Projects',
  '/dashboard/settings': 'Settings',
};

export function Header() {
  const { toggle } = useSidebar();
  const pathname   = usePathname();

  // Match the most specific segment first
  const segments = Object.keys(PAGE_NAMES)
    .sort((a, b) => b.length - a.length);
  const pageName = segments.find(k => pathname === k || pathname.startsWith(k + '/'))
    ? PAGE_NAMES[segments.find(k => pathname === k || pathname.startsWith(k + '/'))!]
    : 'Dashboard';

  return (
    <header className="topbar">

      {/* Left — toggle + page title */}
      <div className="topbar-left">
        <button
          className="sidebar-toggle-btn"
          onClick={toggle}
          aria-label="Toggle sidebar"
          type="button"
        >
          <PanelLeft size={16} strokeWidth={1.8} />
        </button>

        <span className="topbar-page-title">{pageName}</span>
      </div>

      {/* Right — actions */}
      <div className="topbar-actions">
        <Link href="/dashboard/scraper" className="button-primary">
          <Play size={12} fill="currentColor" />
          <span>New Scrape</span>
        </Link>

        <button type="button" className="icon-button" aria-label="Notifications">
          <Bell size={14} strokeWidth={1.8} />
          <span className="sr-only">Notifications</span>
        </button>

        <div className="topbar-avatar" title="Gohar Abbas">GA</div>
      </div>
    </header>
  );
}
