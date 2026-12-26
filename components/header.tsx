'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { PanelLeftClose, PanelLeftOpen, Search, Shield, LogOut, User } from 'lucide-react';
import { useSidebar } from './sidebar-context';
import { NotificationsPopover } from '@/components/crm/notifications-popover';

const PAGE_NAMES: Record<string, string> = {
  '/dashboard':                    'Overview',
  '/dashboard/infrastructure':     'Fleet Pulse',
  '/dashboard/database':           'B2B Database',
  '/dashboard/scraper':            'Scraper Hub',
  '/dashboard/leads':              'All Leads',
  '/dashboard/leads/verify':       'Verify & Profile',
  '/dashboard/pipeline':           'Pipeline Board',
  '/dashboard/pipeline/companies': 'Companies',
  '/dashboard/pipeline/table':     'Deals Table',
  '/dashboard/pipeline/tools':     'Pipeline Tools',
  '/dashboard/email':              'Email Engine',
  '/dashboard/brain':              'Second Brain',
  '/dashboard/brain/profile':      'Profile & Proof',
  '/dashboard/brain/offers':       'Offers & Templates',
  '/dashboard/brain/documents':    'Documents',
  '/dashboard/projects':           'Projects',
  '/dashboard/settings':           'Billing & Usage',
  '/dashboard/settings/keys':      'API Keys',
  '/dashboard/settings/health':    'System Health',
  '/admin':                        'Admin Portal',
};

export function Header() {
  const { collapsed, toggle, setSearchOpen, currentUser } = useSidebar();
  const pathname   = usePathname();
  const router     = useRouter();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [menuOpen]);

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch {
      router.push('/login');
    }
  };

  // Match the most specific segment first
  const segments = Object.keys(PAGE_NAMES)
    .sort((a, b) => b.length - a.length);
  const matchedSegment = segments.find(k => pathname === k || pathname.startsWith(k + '/'));
  const pageName = matchedSegment ? PAGE_NAMES[matchedSegment] : 'Dashboard';

  const initials = currentUser?.name
    ? currentUser.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '—';

  return (
    <header className="topbar">

      {/* Left — toggle + workspace breadcrumb */}
      <div className="topbar-left">
        <button
          className="sidebar-toggle-btn"
          onClick={toggle}
          aria-label="Toggle sidebar"
          type="button"
        >
          {collapsed ? (
            <PanelLeftOpen size={16} strokeWidth={1.6} />
          ) : (
            <PanelLeftClose size={16} strokeWidth={1.6} />
          )}
        </button>

        <div className="flex items-center gap-2 text-[13px] min-w-0">
          <span className="hidden truncate text-[var(--ink-tertiary)] sm:inline">
            {currentUser?.company?.trim() || currentUser?.name?.trim() || 'Ghost Workspace'}
          </span>
          <span className="hidden text-[var(--ink-tertiary)]/50 sm:inline">/</span>
          <span className="truncate font-medium text-[var(--ink-primary)]">{pageName}</span>
        </div>
      </div>

      {/* Right — quick search + notifications + avatar */}
      <div className="topbar-actions relative flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="hidden h-8 w-52 cursor-pointer items-center justify-between rounded-lg border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)]/65 px-2.5 text-[12px] text-[var(--ink-tertiary)] transition-colors hover:border-[var(--ink-primary)]/20 hover:text-[var(--ink-primary)] md:flex"
        >
          <span className="flex items-center gap-2">
            <Search size={13} strokeWidth={1.6} />
            <span>Quick search...</span>
          </span>
          <kbd className="rounded-[4px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-1 font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>

        <NotificationsPopover iconSize={14} triggerClassName="icon-button relative cursor-pointer" />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="topbar-avatar cursor-pointer flex items-center justify-center font-bold text-xs"
            title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Account'}
          >
            {initials}
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-xl bg-[var(--surface-obsidian)] border border-[var(--surface-hairline)] shadow-xl p-2 z-50"
            >
              <div className="px-3 py-2 border-b border-[var(--surface-hairline)]">
                <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                  {currentUser?.name || 'Account'}
                </div>
                {currentUser?.email ? (
                  <div className="text-[11px] text-[var(--ink-tertiary)] truncate font-mono">
                    {currentUser.email}
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--ink-tertiary)] truncate font-mono">{''}</div>
                )}
                {currentUser && (
                  <div className="mt-1">
                    <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-[var(--surface-carbon)] text-[var(--ink-secondary)] border border-[var(--surface-hairline)]">
                      {currentUser.role === 'admin' ? 'Root Admin' : 'Client User'}
                    </span>
                  </div>
                )}
              </div>

              <div className="py-1">
                {currentUser?.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-carbon)] transition-colors"
                  >
                    <Shield size={13} className="text-[var(--ink-tertiary)]" />
                    <span>Admin Portal</span>
                  </Link>
                )}

                <Link
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-carbon)] transition-colors"
                >
                  <User size={13} />
                  <span>Client Workspace</span>
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[var(--signal-crimson)] hover:bg-[var(--signal-crimson)]/10 transition-colors text-left"
                >
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
