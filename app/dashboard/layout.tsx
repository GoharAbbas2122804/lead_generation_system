import { Sidebar } from '@/components/sidebar';
import { Header } from '@/components/header';
import { MotionShell } from '@/components/motion-shell';
import { SidebarProvider } from '@/components/sidebar-context';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <MotionShell>
        <div className="app-shell flex min-h-screen">
          <Sidebar />
          <div className="shell-main min-w-0 flex-1">
            <Header />
            <main className="page-canvas">
              <div className="page-content">{children}</div>
              <div data-parallax="-28" aria-hidden="true" className="pointer-events-none absolute -right-24 top-36 h-80 w-80 rounded-full blur-3xl" style={{ background: 'rgba(102,58,243,0.08)' }} />
              <div data-parallax="22" aria-hidden="true" className="pointer-events-none absolute -left-32 top-[65%] h-72 w-72 rounded-full blur-3xl" style={{ background: 'rgba(182,217,252,0.04)' }} />
            </main>
          </div>
        </div>
      </MotionShell>
    </SidebarProvider>
  );
}
