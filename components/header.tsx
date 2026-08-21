'use client';

import React from 'react';
import Link from 'next/link';
import { Play, Sparkles, Database, Bell } from 'lucide-react';

export function Header() {
  return (
    <header className="h-16 border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Search & Breadcrumb */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2 text-xs text-slate-400">
          <span>Platform</span>
          <span>/</span>
          <span className="text-white font-medium">Dashboard Control Hub</span>
        </div>
      </div>

      {/* Action Buttons & Status Indicators */}
      <div className="flex items-center space-x-4">
        {/* Supabase PostgreSQL Badge */}
        <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-800/60 text-xs text-emerald-300">
          <Database className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-medium">Supabase DB</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
        </div>

        {/* Quick Launch Scrape Modal Trigger */}
        <Link
          href="/dashboard/scraper"
          className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-xs shadow-lg shadow-indigo-500/20 transition-all hover:scale-105 active:scale-95"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Launch Google Scraper</span>
        </Link>

        {/* Notifications Icon */}
        <button className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-500"></span>
        </button>
      </div>
    </header>
  );
}
