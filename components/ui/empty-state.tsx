// components/ui/empty-state.tsx — Consistent Warm Paper empty state for lists, search, and tables
import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-carbon)]/70 px-6 py-10 text-center ${className}`}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--ink-tertiary)]">
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <h3 className="text-[15px] font-medium text-[var(--ink-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-[40ch] text-[13px] leading-[1.5] text-[var(--ink-secondary)]">
        {description}
      </p>
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
