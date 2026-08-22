'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, FolderKanban, Kanban, Mail, MapPin, Settings, Sparkles, Users, Zap } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Overview',       href: '/dashboard',          icon: BarChart3 },
  { label: 'Scraper Hub',    href: '/dashboard/scraper',  icon: MapPin,       badge: 'LIVE' },
  { label: 'Leads database', href: '/dashboard/leads',    icon: Users },
  { label: 'Pipeline board', href: '/dashboard/pipeline', icon: Kanban },
  { label: 'Email engine',   href: '/dashboard/email',    icon: Mail,         badge: 'AI' },
  { label: 'Client projects',href: '/dashboard/projects', icon: FolderKanban },
  { label: 'Settings',       href: '/dashboard/settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      {/* Brand */}
      <Link href="/dashboard" className="brand">
        <span className="brand-mark">
          <Zap size={18} fill="currentColor" />
        </span>
        <span className="brand-copy">
          <span className="brand-name">LeadPilot</span>
          <span className="brand-subtitle">Maps to momentum</span>
        </span>
      </Link>

      {/* Navigation */}
      <nav className="nav">
        <p className="nav-label">Workspace</p>
        {NAV_ITEMS.map(({ label, href, icon: Icon, badge }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`nav-item${active ? ' active' : ''}`}
              title={label}
            >
              <span className="nav-main">
                <Icon className="nav-icon" size={15} />
                <span>{label}</span>
              </span>
              {badge && <span className="nav-badge">{badge}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer system card */}
      <div className="sidebar-footer">
        <div className="system-card">
          <div className="system-row">
            <Sparkles size={14} />
            <span>Enrichment ready</span>
          </div>
          <p>Maps discovery and contact intelligence are standing by.</p>
        </div>
      </div>
    </aside>
  );
}
