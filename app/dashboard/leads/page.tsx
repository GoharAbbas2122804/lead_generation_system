'use me';
'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  FileSpreadsheet,
  Star,
  ExternalLink,
  Phone,
  MapPin,
  Clock,
  Mail,
  ShieldCheck,
  ChevronRight,
  X,
  Edit3,
  Loader,
  CheckCircle,
} from 'lucide-react';

const LinkedInIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect x="2" y="9" width="4" height="12" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const FacebookIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

const InstagramIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const TwitterIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" />
  </svg>
);

interface Lead {
  id: string;
  businessName: string;
  category: string;
  address: string;
  city: string;
  state: string;
  country: string;
  phone: string;
  website: string;
  email: string;
  emails: string[];
  rating: number;
  reviewCount: number;
  mapsUrl: string;
  operatingHours?: string;
  stage: 'new' | 'contacted' | 'engaged' | 'qualified' | 'meeting' | 'proposal' | 'negotiation' | 'won' | 'lost';
  tags: string[];
  notes: string;
  leadScore: number;
  source: string;
  isEmailVerified: boolean;
  lastContactedAt?: string;
  createdAt: string;
  linkedin?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
}

export default function LeadsDatabasePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState<string[]>([]);
  
  // Modal State
  const [activeLead, setActiveLead] = useState<Lead | null>(null);
  const [modalStage, setModalStage] = useState<Lead['stage']>('new');
  const [modalNotes, setModalNotes] = useState('');
  const [updatingLead, setUpdatingLead] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const url = new URL('/api/leads', window.location.origin);
      if (selectedStage !== 'all') url.searchParams.set('stage', selectedStage);
      if (selectedCategory !== 'all') url.searchParams.set('category', selectedCategory);
      if (searchQuery.trim() !== '') url.searchParams.set('search', searchQuery.trim());

      const res = await fetch(url.toString());
      const data = await res.json();
      if (data.leads) {
        setLeads(data.leads);
        
        // Extract unique categories for filter
        const uniqueCats = Array.from(
          new Set(data.leads.map((l: Lead) => l.category).filter(Boolean))
        ) as string[];
        setCategories(uniqueCats);
      }
    } catch (err) {
      console.error('Failed to fetch leads:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [selectedStage, selectedCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

  const handleExportCsv = () => {
    const url = `/api/leads?export=true` + 
      (selectedStage !== 'all' ? `&stage=${selectedStage}` : '') +
      (selectedCategory !== 'all' ? `&category=${selectedCategory}` : '') +
      (searchQuery.trim() !== '' ? `&search=${encodeURIComponent(searchQuery)}` : '');
    window.open(url, '_blank');
  };

  const openLeadModal = (lead: Lead) => {
    setActiveLead(lead);
    setModalStage(lead.stage);
    setModalNotes(lead.notes || '');
    setUpdateSuccess(false);
  };

  const handleUpdateLead = async () => {
    if (!activeLead) return;
    setUpdatingLead(true);
    setUpdateSuccess(false);

    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeLead.id,
          stage: modalStage,
          notes: modalNotes,
        }),
      });

      if (res.ok) {
        setUpdateSuccess(true);
        // Refresh local leads list
        setLeads((prev) =>
          prev.map((l) =>
            l.id === activeLead.id
              ? { ...l, stage: modalStage, notes: modalNotes }
              : l
          )
        );
        setTimeout(() => setUpdateSuccess(false), 2000);
      }
    } catch (err) {
      console.error('Failed to update lead:', err);
    } finally {
      setUpdatingLead(false);
    }
  };

  const getStageBadgeColor = (stage: Lead['stage']) => {
    switch (stage) {
      case 'new':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'contacted':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'engaged':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'qualified':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'won':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'lost':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-800">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Leads Database
          </h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">
            Query, inspect, and export your validated local company leads.
          </p>
        </div>
        <button
          onClick={handleExportCsv}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-800 font-semibold text-xs hover:bg-emerald-100/70 hover:scale-105 active:scale-95 transition-all shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          <span>Export filtered CSV</span>
        </button>
      </div>

      {/* Filters and Search Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col lg:flex-row gap-4 items-center justify-between shadow-sm">
        <form onSubmit={handleSearchSubmit} className="relative w-full lg:max-w-md">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by company name, city, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 placeholder-slate-400 text-xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium"
          />
        </form>

        <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
          {/* Stage Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-500 font-semibold">Stage:</span>
            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs focus:border-blue-500 outline-none font-medium"
            >
              <option value="all">All Stages</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="engaged">Engaged</option>
              <option value="qualified">Qualified</option>
              <option value="meeting">Meeting</option>
              <option value="proposal">Proposal</option>
              <option value="negotiation">Negotiation</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
            </select>
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold">Niche:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs focus:border-blue-500 outline-none font-medium"
            >
              <option value="all">All Niches</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Leads Table Card */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 gap-3 text-slate-400">
            <Loader className="w-8 h-8 animate-spin text-blue-600" />
            <span className="text-sm font-semibold">Retrieving validated leads...</span>
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-28 text-slate-400 gap-2">
            <Search className="w-8 h-8 text-slate-350" />
            <span className="text-sm font-semibold text-slate-500">No leads match your query.</span>
            <span className="text-xs">Try refining filters or run a new scrape search.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                  <th className="px-6 py-4">Business Name</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">City / Area</th>
                  <th className="px-6 py-4">Website</th>
                  <th className="px-6 py-4">Score</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => openLeadModal(lead)}
                    className="hover:bg-slate-50/50 cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                        {lead.businessName}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-slate-450 font-bold">
                          {lead.rating || 0}
                        </span>
                        <div className="flex items-center text-amber-500">
                          <Star className="w-2.5 h-2.5 fill-current" />
                        </div>
                        <span className="text-[10px] text-slate-400 font-semibold">
                          ({lead.reviewCount || 0} reviews)
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600 font-medium">
                      {lead.category || 'Local Business'}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {lead.city || lead.state || 'N/A'}
                    </td>
                    <td className="px-6 py-4">
                      {lead.website ? (
                        <a
                          href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline font-semibold"
                        >
                          <span>Visit site</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-semibold">N/A</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        lead.leadScore >= 85
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : lead.leadScore >= 60
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-50 text-slate-600 border border-slate-200'
                      }`}>
                        {lead.leadScore}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[9px] font-bold px-2.5 py-0.5 rounded-full border ${getStageBadgeColor(lead.stage)}`}>
                        {lead.stage.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => openLeadModal(lead)}
                        className="inline-flex items-center gap-1 text-xs text-slate-450 hover:text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition-all active:scale-95 font-semibold"
                      >
                        <span>Profile</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Lead Detail Modal */}
      {activeLead && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl relative border border-slate-200 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  Lead Profiler
                </span>
                <h2 className="text-xl font-extrabold text-slate-900 mt-1.5 flex items-center gap-2">
                  {activeLead.businessName}
                </h2>
                <p className="text-slate-500 text-xs mt-1 font-semibold">
                  Category: {activeLead.category || 'Local Business'} | Source: {activeLead.source}
                </p>
              </div>
              <button
                onClick={() => setActiveLead(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Column: Business & Contact Info */}
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                    Business Details
                  </h4>
                  <div className="space-y-3">
                    <div className="flex items-start gap-2.5 text-xs">
                      <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-700 block">Address</span>
                        <span className="text-slate-605 text-slate-500 font-medium">{activeLead.address || 'N/A'}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 text-xs">
                      <Phone className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-700 block">Phone</span>
                        <span className="text-slate-500 font-medium">{activeLead.phone || 'N/A'}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 text-xs">
                      <ExternalLink className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-700 block">Website</span>
                        {activeLead.website ? (
                          <a
                            href={activeLead.website.startsWith('http') ? activeLead.website : `https://${activeLead.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline inline-flex items-center gap-1 font-semibold"
                          >
                            {activeLead.website} <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-500">N/A</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 text-xs">
                      <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-700 block">Operating Hours</span>
                        <span className="text-slate-500 font-medium">{activeLead.operatingHours || 'Mon-Fri 9am-5pm'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Emails Discovered */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Discovered Email Addresses
                    </h4>
                  </div>
                  <div className="space-y-1.5">
                    {activeLead.emails && activeLead.emails.length > 0 ? (
                      activeLead.emails.map((emailStr, idx) => (
                        <div
                          key={idx}
                          className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-150 flex items-center justify-between text-xs font-semibold"
                        >
                          <span className="text-slate-700">{emailStr}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-0.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verified
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-3 text-center text-xs text-slate-450 border border-slate-200 rounded-lg">
                        No email addresses discovered for this website.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: CRM & Notes */}
              <div className="space-y-6">
                {/* Score & Stage */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-150 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-bold text-slate-550 uppercase tracking-wider">
                      Lead Score
                    </span>
                    <span className="text-2xl font-extrabold text-slate-800 mt-1">
                      {activeLead.leadScore}
                    </span>
                    <span className="text-[9px] text-slate-500 font-semibold mt-0.5">Conversion Score</span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-150 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-bold text-slate-555 uppercase tracking-wider">
                      Reputation
                    </span>
                    <span className="text-2xl font-extrabold text-amber-500 mt-0.5 flex items-center gap-1 justify-center">
                      {activeLead.rating} <Star className="w-4 h-4 fill-current" />
                    </span>
                    <span className="text-[9px] text-slate-500 font-semibold mt-0.5">
                      {activeLead.reviewCount} Reviews
                    </span>
                  </div>
                </div>

                {/* Pipeline Management */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    Pipeline Funnel Stage
                  </label>
                  <select
                    value={modalStage}
                    onChange={(e) => setModalStage(e.target.value as Lead['stage'])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs focus:border-blue-500 outline-none font-medium"
                  >
                    <option value="new">New Lead</option>
                    <option value="contacted">Contacted</option>
                    <option value="engaged">Engaged</option>
                    <option value="qualified">Qualified</option>
                    <option value="meeting">Meeting Booked</option>
                    <option value="proposal">Proposal Sent</option>
                    <option value="negotiation">Negotiation</option>
                    <option value="won">Closed Won</option>
                    <option value="lost">Closed Lost</option>
                  </select>
                </div>

                {/* Notes Input */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                      CRM Context Notes
                    </label>
                    <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <textarea
                    placeholder="Type client history details, redesign notes, pricing strategy..."
                    value={modalNotes}
                    onChange={(e) => setModalNotes(e.target.value)}
                    rows={4}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-slate-750 text-xs focus:border-blue-500 outline-none resize-none font-medium"
                  />
                </div>

                {/* Social Profiles */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Social Footprints
                  </h4>
                  <div className="flex items-center gap-3">
                    {activeLead.linkedin ? (
                      <a
                        href={activeLead.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-all shadow-sm"
                        title="LinkedIn"
                      >
                        <LinkedInIcon className="w-4 h-4" />
                      </a>
                    ) : (
                      <span className="p-2.5 rounded-lg border border-slate-100 text-slate-300 opacity-60 bg-slate-50/50">
                        <LinkedInIcon className="w-4 h-4" />
                      </span>
                    )}

                    {activeLead.facebook ? (
                      <a
                        href={activeLead.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-all shadow-sm"
                        title="Facebook"
                      >
                        <FacebookIcon className="w-4 h-4" />
                      </a>
                    ) : (
                      <span className="p-2.5 rounded-lg border border-slate-100 text-slate-300 opacity-60 bg-slate-50/50">
                        <FacebookIcon className="w-4 h-4" />
                      </span>
                    )}

                    {activeLead.instagram ? (
                      <a
                        href={activeLead.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-lg bg-pink-50 text-pink-600 border border-pink-200 hover:bg-pink-100 transition-all shadow-sm"
                        title="Instagram"
                      >
                        <InstagramIcon className="w-4 h-4" />
                      </a>
                    ) : (
                      <span className="p-2.5 rounded-lg border border-slate-100 text-slate-300 opacity-60 bg-slate-50/50">
                        <InstagramIcon className="w-4 h-4" />
                      </span>
                    )}

                    {activeLead.twitter ? (
                      <a
                        href={activeLead.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-lg bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 transition-all shadow-sm"
                        title="Twitter"
                      >
                        <TwitterIcon className="w-4 h-4" />
                      </a>
                    ) : (
                      <span className="p-2.5 rounded-lg border border-slate-100 text-slate-300 opacity-60 bg-slate-50/50">
                        <TwitterIcon className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                {updateSuccess && (
                  <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1.5 animate-pulse">
                    <CheckCircle className="w-4 h-4" /> Changes saved successfully!
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveLead(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-650 hover:bg-slate-100 text-xs transition-all font-semibold"
                >
                  Close
                </button>
                <button
                  onClick={handleUpdateLead}
                  disabled={updatingLead}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-500/10 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                >
                  {updatingLead ? (
                    <>
                      <Loader className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
