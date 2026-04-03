import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  function closeMobile() {
    setMobileOpen(false);
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar — visible on lg+ */}
      <aside
        className="hidden w-[var(--sidebar-width)] shrink-0 lg:block"
        aria-label="Barra lateral"
      >
        <div className="fixed inset-y-0 w-[var(--sidebar-width)]">
          <Sidebar />
        </div>
      </aside>

      {/* Mobile sidebar — Sheet overlay */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-[var(--sidebar-width)]">
          <Sidebar onNavClick={closeMobile} />
        </SheetContent>
      </Sheet>

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        <Topbar onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
