'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3, FolderKanban, Kanban, Mail,
  MapPin, Settings, Users, Sparkles,
} from 'lucide-react';
import { useSidebar } from './sidebar-context';
import { GhostLogo } from './ghost-logo';

const NAV = [
  { label: 'Overview',        href: '/dashboard',          icon: BarChart3 },
  { label: 'Scraper Hub',     href: '/dashboard/scraper',  icon: MapPin,        badge: 'LIVE' },
  { label: 'Leads',           href: '/dashboard/leads',    icon: Users },
  { label: 'Pipeline',        href: '/dashboard/pipeline', icon: Kanban },
  { label: 'Email Engine',    href: '/dashboard/email',    icon: Mail,          badge: 'AI' },
  { label: 'Projects',        href: '/dashboard/projects', icon: FolderKanban },
  { label: 'Settings',        href: '/dashboard/settings', icon: Settings },
];

export function Sidebar() {
  const pathname  = usePathname();
  const { collapsed } = useSidebar();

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
        {NAV.map(({ label, href, icon: Icon, badge }) => {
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
      <div className="sidebar-footer">
        <div className="system-indicator" title="Enrichment ready">
          <Sparkles size={13} className="system-icon" />
          <span className="system-text">Enrichment ready</span>
        </div>
      </div>
    </aside>
  );
}
