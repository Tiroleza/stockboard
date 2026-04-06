import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col bg-background">
      {/* Topbar spans full width at the top */}
      <Topbar onMenuClick={() => setMobileOpen(true)} />

      <div className="flex flex-1">
        {/* Desktop sidebar — visible on lg+ */}
        <aside
          className="hidden w-20 shrink-0 lg:block group/sidebar z-40 relative"
          aria-label="Barra lateral"
        >
          {/* Outer wrapper manages width transition and allows button to float outside content */}
          <div className="fixed top-[88px] bottom-4 left-4 w-16 group-hover/sidebar:w-64 transition-[width] duration-300 ease-in-out pointer-events-none flex">
            
            {/* The actual internal background and text masking boundaries */}
            <div className="w-full h-full pointer-events-auto bg-background/20 backdrop-blur border border-border/40 rounded-2xl overflow-x-hidden shadow-lg">
              <Sidebar />
            </div>

            {/* Floating arrow tab extruded from the right edge */}
            <div className="absolute top-1/2 left-[calc(100%-1px)] -translate-y-1/2 pointer-events-none opacity-60 group-hover/sidebar:opacity-100 transition-opacity duration-300">
              <div className="flex items-center justify-start w-[22px] h-11 bg-background/20 backdrop-blur border border-l-0 border-border/40 rounded-r-xl shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]">
                <ChevronRight className="w-5 h-5 ml-[-1px] text-muted-foreground transition-transform duration-300 group-hover/sidebar:-rotate-180" />
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile sidebar — Sheet overlay */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="p-0 w-64">
            <Sidebar onNavClick={closeMobile} />
          </SheetContent>
        </Sheet>

        {/* Main content area */}
        <main className="flex-1 min-w-0 p-4 lg:p-6 lg:pt-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
