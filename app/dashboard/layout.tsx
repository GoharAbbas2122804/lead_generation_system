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
            </main>
          </div>
        </div>
      </MotionShell>
    </SidebarProvider>
  );
}
