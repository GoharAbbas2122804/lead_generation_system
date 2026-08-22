'use client';

import React from 'react';
import Link from 'next/link';
import { Play, Database, Bell } from 'lucide-react';

export function Header() {
  return (
    <header className="h-16 border-b border-slate-200/80 bg-white/70 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20 shadow-sm">
      {/* Search & Breadcrumb */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2 text-xs text-slate-500">
          <span>Platform</span>
          <span>/</span>
          <span className="text-slate-800 font-medium">Dashboard Control Hub</span>
        </div>
      </div>

      {/* Action Buttons & Status Indicators */}
      <div className="flex items-center space-x-4">
        {/* Supabase PostgreSQL Badge */}
        <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          <Database className="w-3.5 h-3.5 text-emerald-600" />
          <span className="font-semibold">Supabase DB</span>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
        </div>

        {/* Quick Launch Scrape Modal Trigger */}
        <Link
          href="/dashboard/scraper"
          className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-105 active:scale-95"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Launch Google Scraper</span>
        </Link>

        {/* Notifications Icon */}
        <button className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-600"></span>
        </button>
      </div>
    </header>
  );
}
