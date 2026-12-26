'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Brain,
  ChevronDown,
  ChevronRight,
  Command,
  CreditCard,
  Database,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useSidebar } from './sidebar-context';
import { GhostLogo } from './ghost-logo';

export interface NavItemData {
  id: string;
  title: string;
  href?: string;
  icon: React.ElementType;
  badge?: number | string;
  shortcut?: string;
  children?: NavItemData[];
}

export interface NavGroupData {
  heading?: string;
  items: NavItemData[];
}

interface SidebarStats {
  totalLeads: number;
  qualifiedLeads: number;
}

function formatPlanLabel(plan?: string): string {
  if (!plan) return 'Free Plan';
  const normalized = plan.toLowerCase();
  if (normalized === 'pro') return 'Pro Plan';
  if (normalized === 'agency') return 'Agency Plan';
  if (normalized === 'enterprise') return 'Enterprise Plan';
  return 'Free Plan';
}

function flattenNavItems(groups: NavGroupData[], extra: NavItemData[]): NavItemData[] {
  const result: NavItemData[] = [];
  const walk = (items: NavItemData[]) => {
    for (const item of items) {
      if (item.href) result.push(item);
      if (item.children) walk(item.children);
    }
  };
  for (const group of groups) walk(group.items);
  walk(extra);
  return result;
}

function WorkspaceSwitcher({
  collapsed,
  workspaceName,
  planLabel,
  isAdmin,
  onNavigate,
}: {
  collapsed: boolean;
  workspaceName: string;
  planLabel: string;
  isAdmin: boolean;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (collapsed) {
    return (
      <div className="mb-3 flex justify-center">
        <Link
          href="/dashboard"
          title={`${workspaceName} · ${planLabel}`}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--signal-emerald)] text-[var(--signal-emerald-ink)] shadow-sm transition-transform hover:scale-[1.03]"
        >
          <span className="sr-only">{workspaceName}</span>
          <GhostLogo />
        </Link>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative mb-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="group flex w-full cursor-pointer items-center justify-between rounded-xl px-2 py-2 text-left transition-colors hover:bg-[var(--ink-primary)]/[0.045]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--signal-emerald)] text-[13px] font-semibold text-[var(--signal-emerald-ink)] shadow-sm">
            {workspaceName.charAt(0).toUpperCase()}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-medium leading-tight text-[var(--ink-primary)]">
              {workspaceName}
            </span>
            <span className="truncate text-[11px] leading-tight text-[var(--ink-tertiary)]">
              {planLabel}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--ink-tertiary)] transition-transform duration-150 group-hover:text-[var(--ink-primary)] ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.6}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 right-0 top-[52px] z-50 flex flex-col gap-0.5 rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-1.5 shadow-[var(--elevation-modal)]"
        >
          <Link
            href="/dashboard"
            onClick={() => {
              setOpen(false);
              onNavigate();
            }}
            className="flex items-center justify-between rounded-lg bg-[var(--signal-emerald)]/10 px-2.5 py-2 text-[13px] font-medium text-[var(--signal-emerald)] transition-colors"
          >
            <span className="truncate">{workspaceName}</span>
            <span className="ml-2 shrink-0 font-mono text-[10px] uppercase opacity-80">
              Active
            </span>
          </Link>

          <Link
            href="/dashboard/settings"
            onClick={() => {
              setOpen(false);
              onNavigate();
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--ink-primary)]/[0.045] hover:text-[var(--ink-primary)]"
          >
            <CreditCard className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span>Billing &amp; Plan</span>
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => {
                setOpen(false);
                onNavigate();
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--ink-primary)]/[0.045] hover:text-[var(--ink-primary)]"
            >
              <Shield className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
              <span>Admin Portal</span>
            </Link>
          )}

          <div className="mx-1.5 my-1 h-px bg-[var(--surface-hairline)]" />

          <Link
            href="/dashboard/projects"
            onClick={() => {
              setOpen(false);
              onNavigate();
            }}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--ink-tertiary)] transition-colors hover:bg-[var(--ink-primary)]/[0.045] hover:text-[var(--ink-primary)]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            <span>New Project</span>
          </Link>
        </div>
      )}
    </div>
  );
}

function NavRow({
  item,
  pathname,
  collapsed,
  level = 0,
  onAction,
  onNavigate,
}: {
  item: NavItemData;
  pathname: string;
  collapsed: boolean;
  level?: number;
  onAction?: (id: string) => void;
  onNavigate: () => void;
}) {
  const matchesRoute = (href?: string) => {
    if (!href) return false;
    if (pathname === href) return true;
    if (
      href === '/dashboard' ||
      href === '/dashboard/pipeline' ||
      href === '/dashboard/settings' ||
      href === '/dashboard/brain' ||
      href === '/dashboard/leads'
    ) {
      return false;
    }
    return pathname.startsWith(href);
  };
  const hasChildren = Boolean(item.children?.length);
  const childMatches = hasChildren
    ? item.children!.some((child) => matchesRoute(child.href))
    : false;
  const isActive = matchesRoute(item.href);

  const [isOpen, setIsOpen] = useState(childMatches);

  useEffect(() => {
    if (childMatches) setIsOpen(true);
  }, [childMatches]);

  const Icon = item.icon;

  // Collapsed icon-only mode: flatten children into tooltips/direct links
  if (collapsed && hasChildren) {
    return (
      <div className="flex flex-col gap-0.5">
        {item.children!.map((child) => (
          <NavRow
            key={child.id}
            item={child}
            pathname={pathname}
            collapsed
            level={0}
            onAction={onAction}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    );
  }

  const rowClasses = `group flex w-full cursor-pointer items-center justify-between rounded-[8px] py-[7px] text-left transition-all duration-150 select-none ${
    collapsed ? 'justify-center px-0' : 'px-2.5'
  } ${
    isActive
      ? 'bg-[var(--ink-primary)]/[0.06] font-medium text-[var(--ink-primary)]'
      : 'text-[var(--ink-secondary)] hover:bg-[var(--ink-primary)]/[0.04] hover:text-[var(--ink-primary)]'
  }`;

  const innerContent = (
    <>
      <span className={`flex min-w-0 items-center ${collapsed ? 'gap-0' : 'gap-2.5'}`}>
        <Icon
          className={`h-[16px] w-[16px] shrink-0 transition-colors ${
            isActive
              ? 'text-[var(--signal-emerald)]'
              : 'text-[var(--ink-tertiary)] group-hover:text-[var(--ink-primary)]'
          }`}
          strokeWidth={1.65}
        />
        {!collapsed && (
          <span className="truncate text-[13px] tracking-[-0.005em]">{item.title}</span>
        )}
      </span>

      {!collapsed && (
        <span className="ml-2 flex shrink-0 items-center gap-1.5">
          {item.shortcut && (
            <kbd className="hidden items-center justify-center rounded-[4px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-1.5 h-5 font-mono text-[10px] font-medium text-[var(--ink-tertiary)] group-hover:inline-flex">
              {item.shortcut}
            </kbd>
          )}
          {item.badge !== undefined && item.badge !== 0 && item.badge !== '' && (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--signal-emerald)]/12 px-1.5 font-mono text-[10px] font-medium tabular-nums text-[var(--signal-emerald)]">
              {item.badge}
            </span>
          )}
          {hasChildren && (
            <ChevronRight
              className={`h-3.5 w-3.5 text-[var(--ink-tertiary)] transition-transform duration-200 ${
                isOpen ? 'rotate-90' : ''
              }`}
              strokeWidth={1.9}
            />
          )}
        </span>
      )}
    </>
  );

  const rowStyle = collapsed ? undefined : { paddingLeft: `${level * 12 + 10}px` };

  if (hasChildren) {
    return (
      <div className="flex w-full flex-col">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className={rowClasses}
          style={rowStyle}
          title={item.title}
        >
          {innerContent}
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="relative mt-0.5 flex min-h-0 flex-col gap-0.5 overflow-hidden">
            <div
              className="pointer-events-none absolute bottom-1 top-1 border-l border-[var(--surface-hairline)]"
              style={{ left: `${level * 12 + 17.5}px` }}
            />
            {item.children!.map((child) => (
              <NavRow
                key={child.id}
                item={child}
                pathname={pathname}
                collapsed={false}
                level={level + 1}
                onAction={onAction}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (item.href) {
    return (
      <Link
        href={item.href}
        prefetch={true}
        onClick={onNavigate}
        title={item.title}
        aria-current={isActive ? 'page' : undefined}
        className={rowClasses}
        style={rowStyle}
      >
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onAction?.(item.id)}
      title={item.title}
      className={rowClasses}
      style={rowStyle}
    >
      {innerContent}
    </button>
  );
}

function CommandSearchModal({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: NavItemData[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.href?.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const selectItem = (item?: NavItemData) => {
    if (!item?.href) return;
    onClose();
    router.push(item.href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--ink-primary)]/25 px-4 pt-[14vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] shadow-[var(--elevation-modal)]">
        <div className="flex items-center border-b border-[var(--surface-hairline)] px-4">
          <Search
            className="mr-3 h-[18px] w-[18px] shrink-0 text-[var(--ink-tertiary)]"
            strokeWidth={1.6}
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length ? (prev + 1) % filtered.length : 0
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter') {
                e.preventDefault();
                selectItem(filtered[selectedIndex]);
              }
            }}
            className="flex-1 bg-transparent py-3.5 text-[14px] text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-tertiary)]"
            placeholder="Jump to a page or tool..."
          />
          <button
            type="button"
            onClick={onClose}
            className="ml-2 inline-flex h-5 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-1.5 font-mono text-[10px] font-medium text-[var(--ink-tertiary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            ESC
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="ml-2 cursor-pointer rounded-md p-1 text-[var(--ink-tertiary)] transition-colors hover:bg-[var(--surface-obsidian)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-[16px] w-[16px]" strokeWidth={1.7} />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Command
                className="mb-2 h-6 w-6 text-[var(--ink-tertiary)]/50"
                strokeWidth={1.5}
              />
              <p className="text-[13px] font-medium text-[var(--ink-secondary)]">
                No matching pages found
              </p>
            </div>
          ) : (
            filtered.map((item, index) => {
              const Icon = item.icon;
              const active = index === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => selectItem(item)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--surface-obsidian)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-obsidian)]/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? 'text-[var(--signal-emerald)]' : 'text-[var(--ink-tertiary)]'
                      }`}
                      strokeWidth={1.65}
                    />
                    <span className="text-[13px] font-medium">{item.title}</span>
                  </span>
                  {item.href && (
                    <span className="font-mono text-[11px] text-[var(--ink-tertiary)]">
                      {item.href}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const {
    collapsed,
    mobileOpen,
    setMobileOpen,
    searchOpen,
    setSearchOpen,
    currentUser,
  } = useSidebar();
  const [stats, setStats] = useState<SidebarStats | null>(null);

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.metrics) {
          setStats({
            totalLeads: Number(data.metrics.totalLeads || 0),
            qualifiedLeads: Number(data.metrics.qualifiedLeads || 0),
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  const isAdmin = currentUser?.role === 'admin';
  const workspaceName =
    currentUser?.company?.trim() || currentUser?.name?.trim() || 'Ghost Workspace';
  const planLabel = formatPlanLabel(currentUser?.plan);

  const navGroups: NavGroupData[] = useMemo(() => {
    const groups: NavGroupData[] = [
      {
        items: [
          { id: 'search', title: 'Search', icon: Search, shortcut: '⌘K' },
          { id: 'overview', title: 'Overview', href: '/dashboard', icon: LayoutDashboard },
          {
            id: 'leads',
            title: 'Leads CRM',
            icon: Users,
            badge: stats?.totalLeads ? stats.totalLeads : undefined,
            children: [
              { id: 'leads-all', title: 'All leads', href: '/dashboard/leads', icon: Users },
              { id: 'leads-verify', title: 'Verify & profile', href: '/dashboard/leads/verify', icon: Shield },
            ],
          },
          {
            id: 'pulse',
            title: 'Fleet Pulse',
            href: '/dashboard/infrastructure',
            icon: Activity,
          },
        ],
      },
      {
        heading: 'Workspace',
        items: [
          {
            id: 'prospecting',
            title: 'Prospecting',
            icon: MapPin,
            children: [
              { id: 'scraper', title: 'Scraper Hub', href: '/dashboard/scraper', icon: MapPin },
              { id: 'database', title: 'B2B Database', href: '/dashboard/database', icon: Database },
            ],
          },
          {
            id: 'pipeline',
            title: 'Pipeline',
            icon: Kanban,
            badge: stats?.qualifiedLeads ? stats.qualifiedLeads : undefined,
            children: [
              { id: 'pipeline-board', title: 'Board', href: '/dashboard/pipeline', icon: Kanban },
              { id: 'pipeline-companies', title: 'Companies', href: '/dashboard/pipeline/companies', icon: Users },
              { id: 'pipeline-table', title: 'Table', href: '/dashboard/pipeline/table', icon: Database },
              { id: 'pipeline-tools', title: 'Tools', href: '/dashboard/pipeline/tools', icon: Sparkles },
            ],
          },
          { id: 'email', title: 'Email Engine', href: '/dashboard/email', icon: Mail },
          {
            id: 'brain',
            title: 'Second Brain',
            icon: Brain,
            children: [
              { id: 'brain-overview', title: 'Overview', href: '/dashboard/brain', icon: Brain },
              { id: 'brain-profile', title: 'Profile & proof', href: '/dashboard/brain/profile', icon: Users },
              { id: 'brain-offers', title: 'Offers & templates', href: '/dashboard/brain/offers', icon: Mail },
              { id: 'brain-docs', title: 'Documents', href: '/dashboard/brain/documents', icon: FolderKanban },
            ],
          },
          { id: 'projects', title: 'Projects', href: '/dashboard/projects', icon: FolderKanban },
        ],
      },
    ];

    if (isAdmin) {
      groups.push({
        heading: 'System',
        items: [{ id: 'admin', title: 'Admin Portal', href: '/admin', icon: Shield }],
      });
    }

    return groups;
  }, [isAdmin, stats]);

  const bottomItems: NavItemData[] = useMemo(
    () => [
      {
        id: 'settings',
        title: 'Settings',
        icon: Settings,
        shortcut: '⌘,',
        children: [
          { id: 'settings-billing', title: 'Billing & usage', href: '/dashboard/settings', icon: CreditCard },
          { id: 'settings-keys', title: 'API keys', href: '/dashboard/settings/keys', icon: Command },
          { id: 'settings-health', title: 'System health', href: '/dashboard/settings/health', icon: Activity },
        ],
      },
    ],
    []
  );

  const searchableItems = useMemo(
    () => flattenNavItems(navGroups, bottomItems),
    [navGroups, bottomItems]
  );

  const handleAction = (id: string) => {
    if (id === 'search') {
      setSearchOpen(true);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  const renderInner = (isCollapsed: boolean) => (
    <>
      <WorkspaceSwitcher
        collapsed={isCollapsed}
        workspaceName={workspaceName}
        planLabel={planLabel}
        isAdmin={isAdmin}
        onNavigate={() => setMobileOpen(false)}
      />

      <nav
        aria-label="Main navigation"
        className="mt-1 flex flex-1 flex-col gap-4 overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {navGroups.map((group, idx) => (
          <div key={idx} className="flex flex-col gap-0.5">
            {group.heading && !isCollapsed && (
              <span className="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-tertiary)]/80">
                {group.heading}
              </span>
            )}
            {group.items.map((item) => (
              <NavRow
                key={item.id}
                item={item}
                pathname={pathname}
                collapsed={isCollapsed}
                onAction={handleAction}
                onNavigate={() => setMobileOpen(false)}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-[var(--surface-hairline)] pt-3">
        {!isCollapsed && (
          <div className="mb-1.5 flex items-center gap-2 rounded-[8px] bg-[var(--surface-obsidian)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--signal-emerald)]" strokeWidth={1.7} />
            <span className="truncate">Enrichment ready</span>
          </div>
        )}

        {bottomItems.map((item) => (
          <NavRow
            key={item.id}
            item={item}
            pathname={pathname}
            collapsed={isCollapsed}
            onAction={handleAction}
            onNavigate={() => setMobileOpen(false)}
          />
        ))}

        <button
          type="button"
          onClick={handleLogout}
          title="Log out"
          className={`group flex w-full cursor-pointer items-center rounded-[8px] py-[7px] text-left text-[var(--ink-secondary)] transition-colors hover:bg-[var(--signal-crimson)]/10 hover:text-[var(--signal-crimson)] ${
            isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
          }`}
        >
          <LogOut
            className="h-[16px] w-[16px] shrink-0 text-[var(--ink-tertiary)] transition-colors group-hover:text-[var(--signal-crimson)]"
            strokeWidth={1.65}
          />
          {!isCollapsed && <span className="truncate text-[13px]">Log out</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-3 transition-[width] duration-200 ease-in-out lg:flex ${
          collapsed ? 'w-[64px] px-2' : 'w-[256px]'
        }`}
        suppressHydrationWarning
      >
        {renderInner(collapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[var(--ink-primary)]/30 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[264px] flex-col border-r border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-3 shadow-[var(--elevation-modal)]">
            <div className="mb-1 flex items-center justify-between px-2">
              <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-tertiary)]">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="cursor-pointer rounded-md p-1 text-[var(--ink-tertiary)] transition-colors hover:bg-[var(--surface-obsidian)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderInner(false)}
          </aside>
        </div>
      )}

      {/* Command Palette / Quick Search */}
      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={searchableItems}
      />
    </>
  );
}
