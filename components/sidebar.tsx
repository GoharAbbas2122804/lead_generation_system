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
  { label: 'Email engine',    href: '/dashboard/email',    icon: Mail,         badge: 'AI' },
  { label: 'Projects',        href: '/dashboard/projects', icon: FolderKanban },
  { label: 'Settings',        href: '/dashboard/settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { collapsed } = useSidebar();

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <Link href="/dashboard" className="brand">
        <GhostLogo size={32} />
        <div className="brand-copy">
          <span className="brand-name">LeadPilot</span>
          <span className="brand-subtitle">Maps to momentum</span>
        </div>
      </Link>

      <nav className="nav">
        <p className="nav-label">Workspace</p>
        {NAV.map(({ label, href, icon: Icon, badge }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`nav-item ${active ? 'active' : ''}`}
              title={label}
            >
              <span className="nav-main">
                <Icon className="nav-icon" size={16} />
                <span className="nav-label-text">{label}</span>
              </span>
              {badge && <span className="nav-badge">{badge}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="system-card">
          <div className="system-row">
            <Sparkles size={15} />
            <span className="system-text">Enrichment ready</span>
          </div>
          <p className="system-text">Maps discovery and contact intelligence are standing by.</p>
        </div>
      </div>
    </aside>
  );
}
