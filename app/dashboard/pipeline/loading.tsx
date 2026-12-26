import { Skeleton, TableRowsSkeleton } from '@/components/ui/skeleton';

export default function PipelineLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-14 w-full rounded-2xl" />
      <TableRowsSkeleton rows={5} />
    </div>
  );
}
