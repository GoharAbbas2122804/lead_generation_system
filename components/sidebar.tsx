'use me';
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MapPin,
  Users,
  Kanban,
  Mail,
  FolderKanban,
  Settings,
  Sparkles,
  Zap,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Scraper Hub', href: '/dashboard/scraper', icon: MapPin, badge: 'Live' },
  { label: 'Leads Database', href: '/dashboard/leads', icon: Users },
  { label: 'Pipeline Board', href: '/dashboard/pipeline', icon: Kanban },
  { label: 'Email Engine', href: '/dashboard/email', icon: Mail, badge: 'NVIDIA AI' },
  { label: 'Client Projects', href: '/dashboard/projects', icon: FolderKanban },
  { label: 'Settings', href: '/dashboard/settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white border-r border-slate-200/80 flex flex-col h-screen sticky top-0 z-30 shadow-sm">
      {/* Brand Header */}
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center space-x-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 p-[1px] shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <div className="w-full h-full bg-white rounded-[11px] flex items-center justify-center">
              <Zap className="w-5 h-5 text-blue-600 fill-blue-600/10" />
            </div>
          </div>
          <div>
            <span className="font-bold text-lg text-slate-900 tracking-tight flex items-center gap-1.5 group-hover:text-blue-600 transition-colors">
              LeadFlow <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold border border-blue-200">PRO</span>
            </span>
            <p className="text-[11px] text-slate-500">Zero-API Lead Engine</p>
          </div>
        </Link>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Core Platform
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                isActive
                  ? 'bg-blue-50/80 text-blue-700 border border-blue-100/85 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? 'text-blue-600' : 'text-slate-450 group-hover:text-slate-800'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                    item.badge === 'NVIDIA AI'
                      ? 'bg-purple-100 text-purple-700 border border-purple-200/60'
                      : 'bg-emerald-100 text-emerald-700 border border-emerald-200/60'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer Banner */}
      <div className="p-4 border-t border-slate-100">
        <div className="p-3.5 rounded-xl bg-gradient-to-br from-blue-50/50 to-indigo-50/50 border border-blue-100/60 relative overflow-hidden">
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600 animate-pulse" />
            <span className="text-xs font-semibold text-slate-800">NVIDIA NIM Active</span>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug">
            Free 40 RPM Open-Source AI Email Generator Ready
          </p>
        </div>
      </div>
    </aside>
  );
}
