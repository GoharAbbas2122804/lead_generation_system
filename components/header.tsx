'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, PanelLeft, Shield, LogOut, User } from 'lucide-react';
import { useSidebar } from './sidebar-context';
import { NotificationsPopover } from '@/components/crm/notifications-popover';

const PAGE_NAMES: Record<string, string> = {
  '/dashboard':                'Overview',
  '/dashboard/infrastructure': 'Fleet & Observability Pulse',
  '/dashboard/database':       'B2B Market Database',
  '/dashboard/scraper':        'Scraper Hub',
  '/dashboard/leads':          'Leads',
  '/dashboard/pipeline':       'Pipeline',
  '/dashboard/email':          'Email Engine',
  '/dashboard/projects':       'Projects',
  '/dashboard/settings':       'Settings',
  '/admin':                    'Admin Gateway',
};

export function Header() {
  const { toggle } = useSidebar();
  const pathname   = usePathname();
  const router     = useRouter();

  const [currentUser, setCurrentUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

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
  const pageName = segments.find(k => pathname === k || pathname.startsWith(k + '/'))
    ? PAGE_NAMES[segments.find(k => pathname === k || pathname.startsWith(k + '/'))!]
    : 'Dashboard';

  const initials = currentUser?.name
    ? currentUser.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'GA';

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
      <div className="topbar-actions relative flex items-center gap-2">
        <NotificationsPopover iconSize={14} triggerClassName="icon-button relative cursor-pointer" />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="topbar-avatar cursor-pointer flex items-center justify-center font-bold text-xs"
            title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'User Profile'}
          >
            {initials}
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#0f1011] border border-[#23252a] shadow-xl p-2 z-50">
              <div className="px-3 py-2 border-b border-[#23252a]">
                <div className="text-xs font-semibold text-white truncate">
                  {currentUser?.name || 'Gohar Abbas'}
                </div>
                <div className="text-[11px] text-[#8a8f98] truncate font-mono">
                  {currentUser?.email || 'admin@ghostscraper.io'}
                </div>
                <div className="mt-1">
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-white/5 text-[#d0d6e0] border border-[#23252a]">
                    {currentUser?.role === 'admin' ? 'Root Admin' : 'Client User'}
                  </span>
                </div>
              </div>

              <div className="py-1">
                {currentUser?.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#d0d6e0] hover:text-white hover:bg-[#161718] transition-colors"
                  >
                    <Shield size={13} className="text-[#8a8f98]" />
                    <span>Admin Gateway</span>
                  </Link>
                )}

                <Link
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#d0d6e0] hover:text-white hover:bg-[#161718] transition-colors"
                >
                  <User size={13} />
                  <span>Client Workspace</span>
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#eb5757] hover:bg-[#eb5757]/10 transition-colors text-left"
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
