'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, RotateCcw, X } from 'lucide-react';
import { PearlButton } from './ui/pearl-button';
import type { LeadRecord } from '@/lib/store';
import { LEAD_EXPORT_COLUMNS, getDefaultLeadExportKeys, downloadLeadsCsv, downloadLeadsExcel, type LeadExportKey } from '@/lib/lead-export';

type Props = { leads: LeadRecord[]; scopeLabel: string };
const groups = ['Identity', 'Contact', 'Location', 'Pipeline', 'Source'] as const;

export function ExportLeadsDialog({ leads, scopeLabel }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<LeadExportKey[]>(getDefaultLeadExportKeys);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const toggle = (key: LeadExportKey) => setSelected((current) => current.includes(key) ? current.filter((value) => value !== key) : [...current, key]);
  const setPreset = (preset: 'recommended' | 'all' | 'none') => setSelected(preset === 'recommended' ? getDefaultLeadExportKeys() : preset === 'all' ? LEAD_EXPORT_COLUMNS.map((column) => column.key) : []);
  const exportFile = (kind: 'csv' | 'xlsx') => {
    if (!leads.length || !selected.length) return;
    const filename = `leadpilot-${kind}-${new Date().toISOString().slice(0, 10)}.${kind}`;
    if (kind === 'csv') downloadLeadsCsv(leads, selected, filename);
    else downloadLeadsExcel(leads, selected, filename, scopeLabel);
    setOpen(false);
  };

  return <>
    <PearlButton type="button" onClick={() => setOpen(true)} variant="secondary" size="sm" disabled={!leads.length} icon={<Download size={14} />}>Export <span className="button-count">{leads.length}</span></PearlButton>
    {open && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section className="export-modal" role="dialog" aria-modal="true" aria-labelledby="export-title"><header className="export-modal-header"><div><span className="eyebrow">{scopeLabel} / file builder</span><h2 id="export-title">Configure export</h2><p>Select the fields your team needs next.</p></div><button type="button" className="icon-button" onClick={() => setOpen(false)} aria-label="Close export dialog"><X size={18} /></button></header><div className="export-toolbar"><span><strong>{selected.length}</strong> of {LEAD_EXPORT_COLUMNS.length} fields selected</span><div className="export-presets"><button type="button" onClick={() => setPreset('recommended')}>Recommended</button><button type="button" onClick={() => setPreset('all')}>All fields</button><button type="button" onClick={() => setPreset('none')} aria-label="Clear fields"><RotateCcw size={13} /></button></div></div><div className="export-fields">{groups.map((group) => <div className="export-group" key={group}><p className="export-group-label">{group}</p>{LEAD_EXPORT_COLUMNS.filter((column) => column.group === group).map((column) => <label className="export-field" key={column.key}><input type="checkbox" checked={selectedSet.has(column.key)} onChange={() => toggle(column.key)} /><span>{column.label}</span></label>)}</div>)}</div><footer className="export-modal-footer"><span className="export-scope"><span className="status-dot" />{leads.length} lead{leads.length === 1 ? '' : 's'} · {scopeLabel}</span><div className="export-actions"><PearlButton type="button" variant="secondary" size="sm" disabled={!selected.length} onClick={() => exportFile('csv')} icon={<FileText size={14} />} label="CSV" /><PearlButton type="button" variant="primary" size="sm" disabled={!selected.length} onClick={() => exportFile('xlsx')} icon={<FileSpreadsheet size={14} />} label="Excel workbook" /></div></footer></section></div>}
  </>;
}
