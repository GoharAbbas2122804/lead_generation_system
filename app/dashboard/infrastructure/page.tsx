// app/dashboard/infrastructure/page.tsx — Fleet Observability & Cron Guard Dashboard
import { Metadata } from 'next';
import { FleetObservabilityExplorer } from '@/components/infrastructure/fleet-observability-explorer';

export const metadata: Metadata = {
  title: 'Fleet Observability & Cron Guard | Ghost Lead Hunter',
  description: 'Lightweight zero-dependency Rust observability agent, cron heartbeats, and deadman alerts for scraping infrastructure.',
};

export default function InfrastructurePage() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <FleetObservabilityExplorer />
    </div>
  );
}
