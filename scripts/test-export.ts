import * as XLSX from 'xlsx';
import { buildLeadExportRows, buildLeadsCsv, buildLeadsWorkbook } from '../lib/lead-export';
import type { LeadRecord } from '../lib/store';

const lead: LeadRecord = {
  id: 'lead-test', businessName: '=Formula Business', category: 'Dentist', address: '1 Main St', city: 'Austin', state: 'TX', country: 'USA', phone: '+1 555 0100', website: 'https://example.test', email: 'hello@example.test', emails: ['hello@example.test', 'info@example.test'], rating: 4.8, reviewCount: 42, mapsUrl: 'https://maps.google.com/?cid=1', operatingHours: 'Mon-Fri', stage: 'qualified', tags: ['Priority'], notes: 'Test note', leadScore: 88, source: 'google_maps', isEmailVerified: false, createdAt: '2026-08-22T00:00:00.000Z', updatedAt: '2026-08-22T00:00:00.000Z', linkedin: '', facebook: '', instagram: '', twitter: '',
};
const keys = ['email', 'businessName', 'leadScore'] as const;
const { headers } = buildLeadExportRows([lead], [...keys]);
if (headers.join('|') !== 'Primary email|Business name|Lead score') throw new Error('Custom column order failed.');
const csv = buildLeadsCsv([lead], [...keys]);
if (!csv.includes("'=Formula Business")) throw new Error('CSV spreadsheet formula protection failed.');
const workbook = buildLeadsWorkbook([lead], [...keys], 'Test scope');
if (!workbook.SheetNames.includes('Export info') || !workbook.SheetNames.includes('Leads')) throw new Error('Workbook sheets missing.');
const sheet = XLSX.utils.sheet_to_json(workbook.Sheets.Leads, { header: 1 }) as unknown[][];
if (sheet[1]?.[0] !== 'hello@example.test') throw new Error('Workbook data failed.');
console.log('Export regression checks passed.');
