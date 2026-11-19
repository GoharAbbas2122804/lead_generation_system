// app/dashboard/database/page.tsx — B2B Global Lead Market Database (Millions Pool)
import { Metadata } from 'next';
import { B2BDatabaseExplorer } from '@/components/b2b/b2b-database-explorer';

export const metadata: Metadata = {
  title: 'B2B Market Database | Ghost Lead Hunter',
  description: 'Search and claim high-intent business leads across multi-million verified directories with sub-10ms faceted filtering.',
};

export default function B2BDatabasePage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <B2BDatabaseExplorer />
    </div>
  );
}
