'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileCode,
  RotateCcw,
  X,
  Check,
  Copy,
  Search,
  Table,
  Database,
  Sparkles,
  Layers,
  Settings2,
  Eye,
  CheckCheck,
} from 'lucide-react';
import { PearlButton } from './ui/pearl-button';
import type { LeadRecord } from '@/lib/store';
import {
  LEAD_EXPORT_COLUMNS,
  getDefaultLeadExportKeys,
  getLeadExportColumns,
  buildLeadExportRows,
  buildLeadsCsv,
  buildLeadsTsv,
  buildLeadsJson,
  buildLeadsJsonl,
  downloadLeadsCsv,
  downloadLeadsExcel,
  downloadLeadsJson,
  downloadLeadsJsonl,
  downloadLeadsTsv,
  copyLeadsToClipboard,
  type LeadExportKey,
  type ExportFormat,
} from '@/lib/lead-export';

type Props = {
  leads: LeadRecord[];
  scopeLabel: string;
};

type PresetType = 'recommended' | 'all' | 'contact' | 'none';
type ActiveTab = 'fields' | 'preview' | 'options';

const GROUPS = ['All', 'Identity', 'Contact', 'Location', 'Pipeline', 'Deal', 'Source'] as const;

interface FormatOption {
  id: ExportFormat;
  label: string;
  ext: string;
  badge: string;
  description: string;
  icon: typeof FileSpreadsheet;
  color: string;
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: 'csv',
    label: 'CSV Spreadsheet',
    ext: '.csv',
    badge: 'Universal',
    description: 'Universal standard for Google Sheets, CRM imports, and Excel.',
    icon: FileText,
    color: '#34d399',
  },
  {
    id: 'xlsx',
    label: 'Excel Workbook',
    ext: '.xlsx',
    badge: 'Rich Native',
    description: 'Native Excel workbook with auto-filter, freeze header & metadata sheet.',
    icon: FileSpreadsheet,
    color: '#22c55e',
  },
  {
    id: 'json',
    label: 'Structured JSON',
    ext: '.json',
    badge: 'Developers',
    description: 'Formatted indented JSON array of objects for APIs and custom code.',
    icon: FileCode,
    color: '#60a5fa',
  },
  {
    id: 'jsonl',
    label: 'JSON Lines',
    ext: '.jsonl',
    badge: 'Pipelines',
    description: 'Newline-delimited JSON (1 record/line) for BigQuery & Dataflow.',
    icon: Database,
    color: '#a78bfa',
  },
  {
    id: 'tsv',
    label: 'TSV Delimited',
    ext: '.tsv',
    badge: 'Copy/Paste',
    description: 'Tab-separated values, ideal for instant pasting into spreadsheet cells.',
    icon: Table,
    color: '#facc15',
  },
];

export function ExportLeadsDialog({ leads, scopeLabel }: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('csv');
  const [activeTab, setActiveTab] = useState<ActiveTab>('fields');
  const [selectedKeys, setSelectedKeys] = useState<LeadExportKey[]>(getDefaultLeadExportKeys);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('All');
  const [customFilename, setCustomFilename] = useState('');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportedSuccess, setExportedSuccess] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Update default custom filename when format changes or dialog opens
  useEffect(() => {
    if (open) {
      const dateStr = new Date().toISOString().slice(0, 10);
      setCustomFilename(`ghost-leads-${dateStr}`);
      setCopied(false);
      setExportedSuccess(false);
    }
  }, [open, selectedFormat]);

  // Handle escape key
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Body scroll lock
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  const toggleKey = (key: LeadExportKey) => {
    setSelectedKeys((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
    );
  };

  const setPreset = (preset: PresetType) => {
    if (preset === 'recommended') {
      setSelectedKeys(getDefaultLeadExportKeys());
    } else if (preset === 'all') {
      setSelectedKeys(LEAD_EXPORT_COLUMNS.map((col) => col.key));
    } else if (preset === 'contact') {
      setSelectedKeys(
        LEAD_EXPORT_COLUMNS.filter((col) => col.group === 'Contact' || col.key === 'businessName').map(
          (col) => col.key
        )
      );
    } else {
      setSelectedKeys([]);
    }
  };

  // Filter columns by group and search query
  const filteredColumns = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return LEAD_EXPORT_COLUMNS.filter((col) => {
      const matchesGroup = activeGroup === 'All' || col.group === activeGroup;
      const matchesQuery =
        !q || col.label.toLowerCase().includes(q) || String(col.key).toLowerCase().includes(q);
      return matchesGroup && matchesQuery;
    });
  }, [activeGroup, searchQuery]);

  // Preview data generator
  const previewData = useMemo(() => {
    if (!open || !leads.length || !selectedKeys.length) return null;
    const sampleLeads = leads.slice(0, 3);
    const { headers, rows } = buildLeadExportRows(sampleLeads, selectedKeys);

    let rawPreview = '';
    if (selectedFormat === 'json') {
      rawPreview = buildLeadsJson(sampleLeads, selectedKeys, true);
    } else if (selectedFormat === 'jsonl') {
      rawPreview = buildLeadsJsonl(sampleLeads, selectedKeys);
    } else if (selectedFormat === 'tsv') {
      rawPreview = buildLeadsTsv(sampleLeads, selectedKeys);
    } else {
      rawPreview = buildLeadsCsv(sampleLeads, selectedKeys);
    }

    return { headers, rows, rawPreview };
  }, [open, leads, selectedKeys, selectedFormat]);

  const resolvedFilename = useMemo(() => {
    const base = customFilename.trim() || `ghost-leads-${new Date().toISOString().slice(0, 10)}`;
    const ext = `.${selectedFormat}`;
    return base.endsWith(ext) ? base : `${base}${ext}`;
  }, [customFilename, selectedFormat]);

  const handleExport = async () => {
    if (!leads.length || !selectedKeys.length || exporting) return;
    setExporting(true);

    try {
      await new Promise((r) => setTimeout(r, 150)); // smooth micro-delay for UX feedback

      switch (selectedFormat) {
        case 'csv':
          downloadLeadsCsv(leads, selectedKeys, resolvedFilename);
          break;
        case 'xlsx':
          downloadLeadsExcel(leads, selectedKeys, resolvedFilename, scopeLabel);
          break;
        case 'json':
          downloadLeadsJson(leads, selectedKeys, resolvedFilename);
          break;
        case 'jsonl':
          downloadLeadsJsonl(leads, selectedKeys, resolvedFilename);
          break;
        case 'tsv':
          downloadLeadsTsv(leads, selectedKeys, resolvedFilename);
          break;
      }

      setExportedSuccess(true);
      setTimeout(() => {
        setExportedSuccess(false);
        setOpen(false);
      }, 900);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  const handleCopyClipboard = async () => {
    if (!leads.length || !selectedKeys.length) return;
    // For clipboard, JSON is used if JSON format is active, otherwise TSV is best for pasting
    const copyFmt = selectedFormat === 'json' || selectedFormat === 'jsonl' ? 'json' : 'tsv';
    const ok = await copyLeadsToClipboard(leads, selectedKeys, copyFmt);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const modalOverlay = (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        backgroundColor: 'rgba(5, 7, 18, 0.86)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      <section
        className="export-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        style={{
          width: 'min(96vw, 840px)',
          maxHeight: 'min(92vh, 820px)',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#090a14',
          borderRadius: '16px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 25px 65px -12px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.06)',
          overflow: 'hidden',
          animation: 'fadeInScale 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* ── Modal Header ── */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '20px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'linear-gradient(180deg, rgba(102, 58, 243, 0.1) 0%, rgba(102, 58, 243, 0.02) 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(102, 58, 243, 0.15)',
                border: '1px solid rgba(102, 58, 243, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#a78bfa',
              }}
            >
              <Download size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2
                  id="export-title"
                  style={{
                    margin: 0,
                    fontSize: '18px',
                    fontWeight: 600,
                    color: '#f8fafc',
                    fontFamily: 'var(--font-display)',
                    letterSpacing: '-0.02em',
                  }}
                >
                  Export Leads
                </h2>
                <span
                  style={{
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'rgba(52, 211, 153, 0.12)',
                    color: '#34d399',
                    border: '1px solid rgba(52, 211, 153, 0.25)',
                  }}
                >
                  {leads.length} record{leads.length === 1 ? '' : 's'}
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Choose export format, configure included fields, and dispatch your prospect dataset.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setOpen(false)}
            aria-label="Close export dialog"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '8px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
            }}
          >
            <X size={18} />
          </button>
        </header>

        {/* ── Format Selector Cards ── */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(0, 0, 0, 0.25)',
          }}
        >
          <div style={{ marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#64748b',
                fontWeight: 600,
              }}
            >
              Export Format
            </span>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>
              Active target: <strong style={{ color: '#38bdf8' }}>.{selectedFormat.toUpperCase()}</strong>
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '10px',
            }}
          >
            {FORMAT_OPTIONS.map((fmt) => {
              const isSelected = selectedFormat === fmt.id;
              const Icon = fmt.icon;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setSelectedFormat(fmt.id)}
                  style={{
                    position: 'relative',
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: isSelected
                      ? `1px solid ${fmt.color}`
                      : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isSelected
                      ? `linear-gradient(135deg, ${fmt.color}15 0%, rgba(255, 255, 255, 0.03) 100%)`
                      : 'rgba(255, 255, 255, 0.02)',
                    boxShadow: isSelected ? `0 0 16px ${fmt.color}25` : 'none',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isSelected ? `${fmt.color}25` : 'rgba(255, 255, 255, 0.05)',
                        color: isSelected ? fmt.color : '#94a3b8',
                      }}
                    >
                      <Icon size={15} />
                    </div>
                    {isSelected && (
                      <span
                        style={{
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          background: fmt.color,
                          color: '#000',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: isSelected ? '#f8fafc' : '#cbd5e1' }}>
                    {fmt.ext.toUpperCase()}
                  </div>
                  <div
                    style={{
                      fontSize: '10px',
                      color: isSelected ? '#cbd5e1' : '#64748b',
                      marginTop: '2px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {fmt.badge}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Sub-navigation Tabs ── */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(255, 255, 255, 0.01)',
          }}
        >
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('fields')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 14px',
                border: 'none',
                background: 'transparent',
                borderBottom: activeTab === 'fields' ? '2px solid #663af3' : '2px solid transparent',
                color: activeTab === 'fields' ? '#f8fafc' : '#94a3b8',
                fontWeight: activeTab === 'fields' ? 600 : 400,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              <Layers size={14} />
              Fields & Columns
              <span
                style={{
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono)',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  background: selectedKeys.length ? 'rgba(102, 58, 243, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                  color: selectedKeys.length ? '#c4b5fd' : '#94a3b8',
                }}
              >
                {selectedKeys.length} / {LEAD_EXPORT_COLUMNS.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 14px',
                border: 'none',
                background: 'transparent',
                borderBottom: activeTab === 'preview' ? '2px solid #663af3' : '2px solid transparent',
                color: activeTab === 'preview' ? '#f8fafc' : '#94a3b8',
                fontWeight: activeTab === 'preview' ? 600 : 400,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              <Eye size={14} />
              Live Preview
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('options')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 14px',
                border: 'none',
                background: 'transparent',
                borderBottom: activeTab === 'options' ? '2px solid #663af3' : '2px solid transparent',
                color: activeTab === 'options' ? '#f8fafc' : '#94a3b8',
                fontWeight: activeTab === 'options' ? 600 : 400,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              <Settings2 size={14} />
              Output Options
            </button>
          </div>

          {activeTab === 'fields' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setPreset('recommended')}
                style={{
                  fontSize: '11px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                Recommended
              </button>
              <button
                type="button"
                onClick={() => setPreset('contact')}
                style={{
                  fontSize: '11px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                Contact Only
              </button>
              <button
                type="button"
                onClick={() => setPreset('all')}
                style={{
                  fontSize: '11px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setPreset('none')}
                title="Clear all fields"
                style={{
                  fontSize: '11px',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#94a3b8',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={12} />
              </button>
            </div>
          )}
        </div>

        {/* ── Tab Body Content ── */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 24px' }}>
          {/* TAB 1: FIELDS & COLUMNS */}
          {activeTab === 'fields' && (
            <div>
              {/* Category selector pills & search */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  marginBottom: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {GROUPS.map((group) => {
                    const isCurrent = activeGroup === group;
                    const count =
                      group === 'All'
                        ? LEAD_EXPORT_COLUMNS.length
                        : LEAD_EXPORT_COLUMNS.filter((c) => c.group === group).length;
                    return (
                      <button
                        key={group}
                        type="button"
                        onClick={() => setActiveGroup(group)}
                        style={{
                          fontSize: '11px',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: isCurrent
                            ? '1px solid rgba(102, 58, 243, 0.4)'
                            : '1px solid rgba(255, 255, 255, 0.06)',
                          background: isCurrent ? 'rgba(102, 58, 243, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                          color: isCurrent ? '#c4b5fd' : '#94a3b8',
                          cursor: 'pointer',
                        }}
                      >
                        {group} ({count})
                      </button>
                    );
                  })}
                </div>

                <div
                  style={{
                    position: 'relative',
                    minWidth: '200px',
                    maxWidth: '280px',
                    flex: 1,
                  }}
                >
                  <Search
                    size={13}
                    style={{
                      position: 'absolute',
                      left: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#64748b',
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Search columns..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px 10px 6px 30px',
                      fontSize: '12px',
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Grid of columns */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: '8px',
                }}
              >
                {filteredColumns.map((col) => {
                  const isChecked = selectedSet.has(col.key);
                  return (
                    <label
                      key={col.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        border: isChecked
                          ? '1px solid rgba(102, 58, 243, 0.35)'
                          : '1px solid rgba(255, 255, 255, 0.05)',
                        background: isChecked ? 'rgba(102, 58, 243, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleKey(col.key)}
                          style={{
                            accentColor: '#663af3',
                            width: '15px',
                            height: '15px',
                            cursor: 'pointer',
                          }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '12px',
                              fontWeight: 500,
                              color: isChecked ? '#f8fafc' : '#94a3b8',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {col.label}
                          </span>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '9px',
                          fontFamily: 'var(--font-mono)',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          background: 'rgba(255, 255, 255, 0.05)',
                          color: '#64748b',
                        }}
                      >
                        {col.group}
                      </span>
                    </label>
                  );
                })}
              </div>

              {filteredColumns.length === 0 && (
                <div style={{ textAlign: 'center', padding: '36px 12px', color: '#64748b', fontSize: '13px' }}>
                  No columns match your filter criteria.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LIVE PREVIEW */}
          {activeTab === 'preview' && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                }}
              >
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Previewing first 3 records formatted for{' '}
                  <strong style={{ color: '#38bdf8' }}>.{selectedFormat.toUpperCase()}</strong>:
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  Total export will include <strong>{leads.length}</strong> records
                </span>
              </div>

              {selectedFormat === 'json' || selectedFormat === 'jsonl' ? (
                <pre
                  style={{
                    padding: '14px',
                    borderRadius: '8px',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#a78bfa',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    lineHeight: '1.5',
                    maxHeight: '340px',
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {previewData?.rawPreview}
                </pre>
              ) : (
                <div
                  style={{
                    maxHeight: '340px',
                    overflow: 'auto',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255, 255, 255, 0.05)', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                        {previewData?.headers.map((h, i) => (
                          <th
                            key={i}
                            style={{
                              padding: '8px 12px',
                              color: '#cbd5e1',
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData?.rows.map((row, rIndex) => (
                        <tr
                          key={rIndex}
                          style={{
                            borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                            background: rIndex % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.015)',
                          }}
                        >
                          {row.map((cell, cIndex) => (
                            <td
                              key={cIndex}
                              style={{
                                padding: '8px 12px',
                                color: '#94a3b8',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {String(cell ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: OUTPUT SETTINGS */}
          {activeTab === 'options' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: 500,
                    color: '#f8fafc',
                    marginBottom: '6px',
                  }}
                >
                  Custom File Name
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="text"
                    value={customFilename}
                    onChange={(e) => setCustomFilename(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      fontSize: '13px',
                      fontFamily: 'var(--font-mono)',
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      outline: 'none',
                    }}
                  />
                  <span
                    style={{
                      fontSize: '12px',
                      fontFamily: 'var(--font-mono)',
                      color: '#64748b',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.05)',
                    }}
                  >
                    .{selectedFormat}
                  </span>
                </div>
                <small style={{ color: '#64748b', fontSize: '11px', marginTop: '4px', display: 'block' }}>
                  Will be saved as: <code style={{ color: '#a78bfa' }}>{resolvedFilename}</code>
                </small>
              </div>

              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  background: 'rgba(255, 255, 255, 0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#f8fafc' }}>Compatibility Details</div>
                <div style={{ fontSize: '11px', color: '#94a3b8', lineHeight: 1.5 }}>
                  • <strong>Excel CSV Compatibility:</strong> Includes UTF-8 Byte Order Mark (\uFEFF) to guarantee accents and special symbols display correctly in Microsoft Excel.
                  <br />
                  • <strong>Formula Sanitization:</strong> Automatically neutralizes formula injection triggers (=, @) without modifying international phone numbers (+1...) or negative coordinates.
                  <br />
                  • <strong>Multi-tab Excel:</strong> Includes an &quot;Export Metadata&quot; sheet capturing scope, date, and column mappings for audit compliance.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Modal Footer ── */}
        <footer
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 24px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(0, 0, 0, 0.35)',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: selectedKeys.length ? '#34d399' : '#f87171',
                boxShadow: selectedKeys.length ? '0 0 8px #34d399' : 'none',
              }}
            />
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              <strong>{leads.length}</strong> lead{leads.length === 1 ? '' : 's'} ·{' '}
              <strong>{selectedKeys.length}</strong> column{selectedKeys.length === 1 ? '' : 's'} selected · {scopeLabel}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PearlButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={!leads.length || !selectedKeys.length}
              onClick={handleCopyClipboard}
              icon={copied ? <CheckCheck size={14} color="#34d399" /> : <Copy size={14} />}
              label={copied ? 'Copied to Clipboard!' : 'Copy to Clipboard'}
            />

            <PearlButton
              type="button"
              variant="primary"
              size="sm"
              disabled={!leads.length || !selectedKeys.length || exporting}
              onClick={handleExport}
              icon={
                exportedSuccess ? (
                  <Check size={14} />
                ) : (
                  <Download size={14} className={exporting ? 'spin' : ''} />
                )
              }
              label={
                exportedSuccess
                  ? 'Downloaded!'
                  : exporting
                  ? 'Preparing...'
                  : `Download .${selectedFormat.toUpperCase()}`
              }
            />
          </div>
        </footer>
      </section>
    </div>
  );

  return (
    <>
      <PearlButton
        type="button"
        onClick={() => setOpen(true)}
        variant="secondary"
        size="sm"
        disabled={!leads.length}
        icon={<Download size={14} />}
      >
        Export <span className="button-count">{leads.length}</span>
      </PearlButton>

      {open && mounted && createPortal(modalOverlay, document.body)}
    </>
  );
}
