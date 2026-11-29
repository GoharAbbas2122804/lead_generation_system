// app/dashboard/database/page.tsx — B2B Global Lead Market Database (Millions Pool)
import { Suspense } from 'react';
import { Metadata } from 'next';
import { B2BDatabaseExplorer } from '@/components/b2b/b2b-database-explorer';

export const metadata: Metadata = {
  title: 'B2B Market Database | Ghost Lead Hunter',
  description:
    'Search and claim high-intent business leads across multi-million verified directories with sub-10ms faceted filtering.',
};

function DatabaseExplorerFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading B2B Market Database"
      className="space-y-6"
    >
      <div className="p-6 rounded-[var(--radius-cards)] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] space-y-4">
        <div className="h-6 w-72 rounded-lg bg-[var(--surface-obsidian)]" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-[var(--surface-obsidian)]" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[var(--surface-hairline)]">
          <div className="h-16 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]" />
          <div className="h-16 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]" />
          <div className="h-16 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]" />
          <div className="h-16 rounded-2xl bg-[var(--surface-void)] border border-[var(--surface-hairline)]" />
        </div>
      </div>
      <div className="p-6 rounded-[var(--radius-cards)] bg-[var(--surface-carbon)] border border-[var(--surface-hairline)] h-72 flex items-center justify-center">
        <span className="text-xs font-mono text-[var(--ink-secondary)]">
          Initializing directory index
        </span>
      </div>
    </div>
  );
}

export default function B2BDatabasePage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <Suspense fallback={<DatabaseExplorerFallback />}>
        <B2BDatabaseExplorer />
      </Suspense>
    </div>
  );
}
