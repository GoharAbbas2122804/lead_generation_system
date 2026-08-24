import * as XLSX from 'xlsx';
import type { LeadRecord } from './store';

export type LeadExportKey = keyof LeadRecord;
export type LeadExportValue = string | number | boolean | null | undefined;

export type LeadExportColumn = {
  key: LeadExportKey;
  label: string;
  group: 'Identity' | 'Contact' | 'Location' | 'Pipeline' | 'Source';
  defaultSelected?: boolean;
  getValue: (lead: LeadRecord) => LeadExportValue;
};

const protectSpreadsheetText = (value: LeadExportValue) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
};

const asDate = (value: string | undefined) => value ? new Date(value).toISOString().slice(0, 10) : '';
const asList = (value: string[] | undefined) => value?.join('; ') || '';

export const LEAD_EXPORT_COLUMNS: LeadExportColumn[] = [
  { key: 'businessName', label: 'Business name', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.businessName },
  { key: 'summary', label: 'Business summary', group: 'Identity', getValue: (lead) => lead.summary },
  { key: 'category', label: 'Category', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.category },
  { key: 'rating', label: 'Rating', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.rating },
  { key: 'reviewCount', label: 'Reviews', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.reviewCount },
  { key: 'phone', label: 'Phone', group: 'Contact', defaultSelected: true, getValue: (lead) => lead.phone },
  { key: 'email', label: 'Primary email', group: 'Contact', defaultSelected: true, getValue: (lead) => lead.email },
  { key: 'emails', label: 'All discovered emails', group: 'Contact', getValue: (lead) => asList(lead.emails) },
  { key: 'isEmailVerified', label: 'Email verified', group: 'Contact', getValue: (lead) => lead.isEmailVerified ? 'Yes' : 'No' },
  { key: 'address', label: 'Address', group: 'Location', defaultSelected: true, getValue: (lead) => lead.address },
  { key: 'city', label: 'City', group: 'Location', defaultSelected: true, getValue: (lead) => lead.city },
  { key: 'state', label: 'State', group: 'Location', getValue: (lead) => lead.state },
  { key: 'country', label: 'Country', group: 'Location', getValue: (lead) => lead.country },
  { key: 'mapsUrl', label: 'Google Maps URL', group: 'Location', getValue: (lead) => lead.mapsUrl },
  { key: 'latitude', label: 'Latitude', group: 'Location', getValue: (lead) => lead.latitude },
  { key: 'longitude', label: 'Longitude', group: 'Location', getValue: (lead) => lead.longitude },
  { key: 'website', label: 'Website', group: 'Source', defaultSelected: true, getValue: (lead) => lead.website },
  { key: 'source', label: 'Source', group: 'Source', getValue: (lead) => lead.source },
  { key: 'linkedin', label: 'LinkedIn', group: 'Source', getValue: (lead) => lead.linkedin },
  { key: 'facebook', label: 'Facebook', group: 'Source', getValue: (lead) => lead.facebook },
  { key: 'instagram', label: 'Instagram', group: 'Source', getValue: (lead) => lead.instagram },
  { key: 'twitter', label: 'Twitter / X', group: 'Source', getValue: (lead) => lead.twitter },
  { key: 'stage', label: 'Pipeline stage', group: 'Pipeline', defaultSelected: true, getValue: (lead) => lead.stage },
  { key: 'leadScore', label: 'Lead score', group: 'Pipeline', defaultSelected: true, getValue: (lead) => lead.leadScore },
  { key: 'tags', label: 'Tags', group: 'Pipeline', getValue: (lead) => asList(lead.tags) },
  { key: 'notes', label: 'Notes', group: 'Pipeline', getValue: (lead) => lead.notes },
  { key: 'lastContactedAt', label: 'Last contacted', group: 'Pipeline', getValue: (lead) => asDate(lead.lastContactedAt) },
  { key: 'operatingHours', label: 'Operating hours', group: 'Location', getValue: (lead) => lead.operatingHours },
  { key: 'createdAt', label: 'Created at', group: 'Source', getValue: (lead) => asDate(lead.createdAt) },
];

const columnMap = new Map(LEAD_EXPORT_COLUMNS.map((column) => [column.key, column]));

export function getDefaultLeadExportKeys(): LeadExportKey[] {
  return LEAD_EXPORT_COLUMNS.filter((column) => column.defaultSelected).map((column) => column.key);
}

export function getLeadExportColumns(keys: LeadExportKey[]) {
  return keys.map((key) => columnMap.get(key)).filter((column): column is LeadExportColumn => Boolean(column));
}

export function buildLeadExportRows(leads: LeadRecord[], keys: LeadExportKey[]) {
  const columns = getLeadExportColumns(keys);
  return { headers: columns.map((column) => column.label), rows: leads.map((lead) => columns.map((column) => column.getValue(lead))) };
}

export function escapeCsvValue(value: LeadExportValue) {
  return `"${protectSpreadsheetText(value).replace(/"/g, '""')}"`;
}

export function buildLeadsCsv(leads: LeadRecord[], keys: LeadExportKey[]) {
  const { headers, rows } = buildLeadExportRows(leads, keys);
  return [headers, ...rows].map((row) => row.map(escapeCsvValue).join(',')).join('\r\n');
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadLeadsCsv(leads: LeadRecord[], keys: LeadExportKey[], filename: string) {
  downloadBlob(new Blob([buildLeadsCsv(leads, keys)], { type: 'text/csv;charset=utf-8' }), filename);
}

export function buildLeadsWorkbook(leads: LeadRecord[], keys: LeadExportKey[], scope: string) {
  const { headers, rows } = buildLeadExportRows(leads, keys);
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  sheet['!freeze'] = { xSplit: 0, ySplit: 1 };
  sheet['!autofilter'] = { ref: `A1:${XLSX.utils.encode_col(Math.max(headers.length - 1, 0))}${Math.max(rows.length + 1, 1)}` };
  sheet['!cols'] = headers.map((header, index) => {
    const widest = Math.max(header.length, ...rows.slice(0, 100).map((row) => String(row[index] ?? '').length));
    return { wch: Math.min(Math.max(widest + 2, 12), 36) };
  });

  const info = XLSX.utils.aoa_to_sheet([
    ['LeadPilot export'],
    ['Generated', new Date().toISOString()],
    ['Scope', scope],
    ['Lead count', leads.length],
    ['Selected fields', headers.join(', ')],
  ]);
  info['!cols'] = [{ wch: 18 }, { wch: 90 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, info, 'Export info');
  XLSX.utils.book_append_sheet(workbook, sheet, 'Leads');
  return workbook;
}

export function downloadLeadsExcel(leads: LeadRecord[], keys: LeadExportKey[], filename: string, scope: string) {
  XLSX.writeFile(buildLeadsWorkbook(leads, keys, scope), filename, { compression: true });
}
