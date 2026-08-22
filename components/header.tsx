'use client';

import Link from 'next/link';
import { Bell, Database, Play } from 'lucide-react';

export function Header() {
  return <header className="topbar"><div className="topbar-context"><span className="status-dot" /><span>LeadPilot</span><span>/</span><strong>Signal room</strong></div><div className="topbar-actions"><div className="hidden items-center gap-2 text-[10px] font-bold text-[#8b92a7] md:flex"><Database size={14} className="text-[#66e0b1]" />Data layer ready</div><Link href="/dashboard/scraper" className="button-primary"><Play size={14} fill="currentColor" /><span>Launch Maps scraper</span></Link><button type="button" className="icon-button" aria-label="Notifications"><Bell size={15} /><span className="sr-only">Notifications</span></button><div className="hidden h-8 w-8 place-items-center rounded-full border border-[rgba(155,135,255,.28)] bg-[rgba(155,135,255,.12)] text-xs font-bold text-[#c0b6ff] sm:grid">GA</div></div></header>;
}
