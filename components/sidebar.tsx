'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3, FolderKanban, Kanban, Mail,
  MapPin, Settings, Users, Sparkles, Shield, LogOut, Brain, Database, Activity
} from 'lucide-react';
import { useSidebar } from './sidebar-context';
import { GhostLogo } from './ghost-logo';

const NAV = [
  { label: 'Overview',        href: '/dashboard',                icon: BarChart3 },
  { label: 'Fleet Pulse',     href: '/dashboard/infrastructure', icon: Activity,      badge: 'RUST' },
  { label: 'B2B Database',    href: '/dashboard/database',       icon: Database,      badge: '10M+' },
  { label: 'Scraper Hub',     href: '/dashboard/scraper',        icon: MapPin,        badge: 'LIVE' },
  { label: 'Leads CRM',       href: '/dashboard/leads',          icon: Users },
  { label: 'Pipeline',        href: '/dashboard/pipeline',       icon: Kanban },
  { label: 'Email Engine',    href: '/dashboard/email',          icon: Mail,          badge: 'AI' },
  { label: 'Second Brain',    href: '/dashboard/brain',          icon: Brain,         badge: 'CORE' },
  { label: 'Projects',        href: '/dashboard/projects',       icon: FolderKanban },
  { label: 'Admin Portal',    href: '/admin',                    icon: Shield,        badge: 'ROOT' },
  { label: 'Settings',        href: '/dashboard/settings',       icon: Settings },
];

export function Sidebar() {
  const pathname  = usePathname();
  const { collapsed } = useSidebar();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user?.role === 'admin') {
          setIsAdmin(true);
        }
      })
      .catch(() => {});
  }, []);

  const visibleNav = NAV.filter((item) => {
    if (item.href === '/admin') {
      return isAdmin;
    }
    return true;
  });

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`} suppressHydrationWarning>

      {/* ── Brand ── */}
      <Link href="/dashboard" className="brand" title="Ghost">
        <span className="brand-mark">
          <GhostLogo />
        </span>
        <span className="brand-copy">
          <span className="brand-name">Ghost</span>
        </span>
      </Link>

      {/* ── Navigation ── */}
      <nav className="nav" aria-label="Main navigation" suppressHydrationWarning>
        {visibleNav.map(({ label, href, icon: Icon, badge }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`nav-item${active ? ' active' : ''}`}
              title={label}
              aria-current={active ? 'page' : undefined}
            >
              <span className="nav-main">
                <Icon className="nav-icon" size={15} strokeWidth={1.8} />
                <span className="nav-label-text">{label}</span>
              </span>
              {badge && <span className="nav-badge">{badge}</span>}
            </Link>
          );
        })}
      </nav>

      {/* ── Footer ── */}
      <div className="sidebar-footer space-y-1">
        <div className="system-indicator" title="Enrichment ready">
          <Sparkles size={13} className="system-icon" />
          <span className="system-text">Enrichment ready</span>
        </div>

        <button
          type="button"
          onClick={async () => {
            try {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            } catch {
              window.location.href = '/login';
            }
          }}
          className="system-indicator w-full text-left cursor-pointer hover:text-[#eb5757] hover:bg-[#eb5757]/10 transition-colors"
          title="Sign Out"
        >
          <LogOut size={13} className="system-icon text-[#8a8f98] group-hover:text-[#eb5757]" />
          <span className="system-text">Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
