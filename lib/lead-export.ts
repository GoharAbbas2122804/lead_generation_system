import * as XLSX from 'xlsx';
import type { LeadRecord } from './store';

export type LeadExportKey = keyof LeadRecord;
export type LeadExportValue = string | number | boolean | null | undefined;

export type LeadExportColumn = {
  key: LeadExportKey;
  label: string;
  group: 'Identity' | 'Contact' | 'Location' | 'Pipeline' | 'Source' | 'Deal';
  defaultSelected?: boolean;
  getValue: (lead: LeadRecord) => LeadExportValue;
};

export type ExportFormat = 'csv' | 'xlsx' | 'json' | 'jsonl' | 'tsv';

/**
 * Protects CSV values against spreadsheet formula injection (=cmd|..., @SUM, etc.)
 * while leaving legitimate international phone numbers (+1...) and negative numbers (-122.4) intact.
 */
export const sanitizeCsvCell = (value: LeadExportValue): string => {
  if (value === null || value === undefined) return '';
  const text = String(value);
  // Escapes formula prefixes if they start with = or @, or + / - followed immediately by a non-digit
  if (/^[=@]/.test(text) || /^[+\-]\D/.test(text)) {
    return `'${text}`;
  }
  return text;
};

const asDate = (value: string | undefined) => (value ? new Date(value).toISOString().slice(0, 10) : '');
const asList = (value: string[] | undefined) => value?.join('; ') || '';

export const LEAD_EXPORT_COLUMNS: LeadExportColumn[] = [
  // Identity
  { key: 'businessName', label: 'Business Name', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.businessName },
  { key: 'summary', label: 'Business Summary', group: 'Identity', getValue: (lead) => lead.summary },
  { key: 'category', label: 'Category / Niche', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.category },
  { key: 'rating', label: 'Star Rating', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.rating },
  { key: 'reviewCount', label: 'Review Count', group: 'Identity', defaultSelected: true, getValue: (lead) => lead.reviewCount },

  // Contact
  { key: 'contactPerson', label: 'Contact Person', group: 'Contact', defaultSelected: true, getValue: (lead) => lead.contactPerson },
  { key: 'contactRole', label: 'Job Title / Role', group: 'Contact', getValue: (lead) => lead.contactRole },
  { key: 'phone', label: 'Phone Number', group: 'Contact', defaultSelected: true, getValue: (lead) => lead.phone },
  { key: 'email', label: 'Primary Email', group: 'Contact', defaultSelected: true, getValue: (lead) => lead.email },
  { key: 'emails', label: 'All Discovered Emails', group: 'Contact', getValue: (lead) => asList(lead.emails) },
  { key: 'isEmailVerified', label: 'Email Verified', group: 'Contact', getValue: (lead) => (lead.isEmailVerified ? 'Yes' : 'No') },

  // Location
  { key: 'address', label: 'Full Address', group: 'Location', defaultSelected: true, getValue: (lead) => lead.address },
  { key: 'city', label: 'City', group: 'Location', defaultSelected: true, getValue: (lead) => lead.city },
  { key: 'state', label: 'State / Province', group: 'Location', getValue: (lead) => lead.state },
  { key: 'country', label: 'Country', group: 'Location', getValue: (lead) => lead.country },
  { key: 'mapsUrl', label: 'Google Maps Link', group: 'Location', getValue: (lead) => lead.mapsUrl },
  { key: 'latitude', label: 'Latitude', group: 'Location', getValue: (lead) => lead.latitude },
  { key: 'longitude', label: 'Longitude', group: 'Location', getValue: (lead) => lead.longitude },
  { key: 'operatingHours', label: 'Operating Hours', group: 'Location', getValue: (lead) => lead.operatingHours },

  // Pipeline & CRM
  { key: 'stage', label: 'Pipeline Stage', group: 'Pipeline', defaultSelected: true, getValue: (lead) => lead.stage },
  { key: 'leadScore', label: 'Lead Score (0-100)', group: 'Pipeline', defaultSelected: true, getValue: (lead) => lead.leadScore },
  { key: 'tags', label: 'Tags', group: 'Pipeline', getValue: (lead) => asList(lead.tags) },
  { key: 'notes', label: 'Internal Notes', group: 'Pipeline', getValue: (lead) => lead.notes },
  { key: 'lastContactedAt', label: 'Last Contacted', group: 'Pipeline', getValue: (lead) => asDate(lead.lastContactedAt) },

  // Deal
  { key: 'dealValue', label: 'Estimated Deal Value ($)', group: 'Deal', getValue: (lead) => (lead.dealValue !== undefined ? lead.dealValue : '') },
  { key: 'probability', label: 'Win Probability (%)', group: 'Deal', getValue: (lead) => (lead.probability !== undefined ? `${lead.probability}%` : '') },
  { key: 'priority', label: 'Priority', group: 'Deal', getValue: (lead) => lead.priority || '' },
  { key: 'assignedTo', label: 'Assigned Representative', group: 'Deal', getValue: (lead) => lead.assignedTo || '' },
  { key: 'aiNotes', label: 'AI Intelligence Brief', group: 'Deal', getValue: (lead) => lead.aiNotes || '' },

  // Source & Web
  { key: 'website', label: 'Website URL', group: 'Source', defaultSelected: true, getValue: (lead) => lead.website },
  { key: 'domain', label: 'Domain Name', group: 'Source', getValue: (lead) => lead.domain || '' },
  { key: 'source', label: 'Original Source', group: 'Source', getValue: (lead) => lead.source },
  { key: 'linkedin', label: 'LinkedIn Profile', group: 'Source', getValue: (lead) => lead.linkedin },
  { key: 'facebook', label: 'Facebook Page', group: 'Source', getValue: (lead) => lead.facebook },
  { key: 'instagram', label: 'Instagram Profile', group: 'Source', getValue: (lead) => lead.instagram },
  { key: 'twitter', label: 'Twitter / X', group: 'Source', getValue: (lead) => lead.twitter },
  { key: 'createdAt', label: 'Record Created Date', group: 'Source', getValue: (lead) => asDate(lead.createdAt) },
];

const columnMap = new Map(LEAD_EXPORT_COLUMNS.map((column) => [column.key, column]));

export function getDefaultLeadExportKeys(): LeadExportKey[] {
  return LEAD_EXPORT_COLUMNS.filter((column) => column.defaultSelected).map((column) => column.key);
}

export function getLeadExportColumns(keys: LeadExportKey[]): LeadExportColumn[] {
  return keys.map((key) => columnMap.get(key)).filter((column): column is LeadExportColumn => Boolean(column));
}

export function buildLeadExportRows(leads: LeadRecord[], keys: LeadExportKey[]) {
  const columns = getLeadExportColumns(keys);
  return {
    headers: columns.map((column) => column.label),
    rows: leads.map((lead) => columns.map((column) => column.getValue(lead))),
  };
}

export function escapeCsvValue(value: LeadExportValue): string {
  const sanitized = sanitizeCsvCell(value);
  return `"${sanitized.replace(/"/g, '""')}"`;
}

export function buildLeadsCsv(leads: LeadRecord[], keys: LeadExportKey[]): string {
  const { headers, rows } = buildLeadExportRows(leads, keys);
  return [
    headers.map(escapeCsvValue).join(','),
    ...rows.map((row) => row.map(escapeCsvValue).join(',')),
  ].join('\r\n');
}

export function buildLeadsTsv(leads: LeadRecord[], keys: LeadExportKey[]): string {
  const { headers, rows } = buildLeadExportRows(leads, keys);
  const escapeTsv = (val: LeadExportValue) => String(val ?? '').replace(/[\t\r\n]/g, ' ');
  return [
    headers.map(escapeTsv).join('\t'),
    ...rows.map((row) => row.map(escapeTsv).join('\t')),
  ].join('\r\n');
}

export function buildLeadsJson(leads: LeadRecord[], keys: LeadExportKey[], pretty = true): string {
  const columns = getLeadExportColumns(keys);
  const data = leads.map((lead) => {
    const item: Record<string, LeadExportValue> = {};
    for (const col of columns) {
      item[col.key] = col.getValue(lead);
    }
    return item;
  });
  return pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
}

export function buildLeadsJsonl(leads: LeadRecord[], keys: LeadExportKey[]): string {
  const columns = getLeadExportColumns(keys);
  return leads
    .map((lead) => {
      const item: Record<string, LeadExportValue> = {};
      for (const col of columns) {
        item[col.key] = col.getValue(lead);
      }
      return JSON.stringify(item);
    })
    .join('\n');
}

export function buildLeadsWorkbook(leads: LeadRecord[], keys: LeadExportKey[], scope: string): XLSX.WorkBook {
  const { headers, rows } = buildLeadExportRows(leads, keys);

  // Raw values (without spreadsheet sanitization prefixes) are passed to XLSX
  const sheetData = [headers, ...rows.map((row) => row.map((val) => (val === undefined || val === null ? '' : val)))];
  const sheet = XLSX.utils.aoa_to_sheet(sheetData);

  sheet['!freeze'] = { xSplit: 0, ySplit: 1 };
  sheet['!autofilter'] = {
    ref: `A1:${XLSX.utils.encode_col(Math.max(headers.length - 1, 0))}${Math.max(rows.length + 1, 1)}`,
  };
  sheet['!cols'] = headers.map((header, index) => {
    const widest = Math.max(header.length, ...rows.slice(0, 100).map((row) => String(row[index] ?? '').length));
    return { wch: Math.min(Math.max(widest + 3, 14), 48) };
  });

  const infoSheet = XLSX.utils.aoa_to_sheet([
    ['Ghost Lead Engine Export'],
    ['Generated At', new Date().toISOString()],
    ['Scope / Filter', scope],
    ['Lead Count', leads.length],
    ['Selected Fields Count', headers.length],
    ['Selected Fields', headers.join(', ')],
  ]);
  infoSheet['!cols'] = [{ wch: 22 }, { wch: 100 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Leads');
  XLSX.utils.book_append_sheet(workbook, infoSheet, 'Export Metadata');
  return workbook;
}

export function downloadBlob(blob: Blob, filename: string) {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadLeadsCsv(leads: LeadRecord[], keys: LeadExportKey[], filename: string) {
  // UTF-8 BOM (\uFEFF) ensures Excel opens special characters correctly
  const csvContent = '\uFEFF' + buildLeadsCsv(leads, keys);
  downloadBlob(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), filename);
}

export function downloadLeadsTsv(leads: LeadRecord[], keys: LeadExportKey[], filename: string) {
  const tsvContent = '\uFEFF' + buildLeadsTsv(leads, keys);
  downloadBlob(new Blob([tsvContent], { type: 'text/tab-separated-values;charset=utf-8;' }), filename);
}

export function downloadLeadsJson(leads: LeadRecord[], keys: LeadExportKey[], filename: string) {
  const jsonContent = buildLeadsJson(leads, keys, true);
  downloadBlob(new Blob([jsonContent], { type: 'application/json;charset=utf-8;' }), filename);
}

export function downloadLeadsJsonl(leads: LeadRecord[], keys: LeadExportKey[], filename: string) {
  const jsonlContent = buildLeadsJsonl(leads, keys);
  downloadBlob(new Blob([jsonlContent], { type: 'application/x-ndjson;charset=utf-8;' }), filename);
}

export function downloadLeadsExcel(leads: LeadRecord[], keys: LeadExportKey[], filename: string, scope: string) {
  const workbook = buildLeadsWorkbook(leads, keys, scope);
  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, filename);
}

export async function copyLeadsToClipboard(
  leads: LeadRecord[],
  keys: LeadExportKey[],
  format: 'tsv' | 'json' | 'csv'
): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
  let text = '';
  if (format === 'json') {
    text = buildLeadsJson(leads, keys, true);
  } else if (format === 'csv') {
    text = buildLeadsCsv(leads, keys);
  } else {
    // Default TSV is best for pasting directly into Excel or Google Sheets
    text = buildLeadsTsv(leads, keys);
  }

  await navigator.clipboard.writeText(text);
  return true;
}
