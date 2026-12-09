import { useDemo } from '@/hooks/useDemo';
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { SupportModal } from '@/components/SupportModal';
import { AdSidebar } from '@/components/ads/AdSidebar';
import { useAuthStore } from '@/stores/auth.store';
import { AssistantWidget } from '@/components/assistant/AssistantWidget';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';

export function AppLayout() {
  const demo = useDemo();
  const showAds = useAuthStore((state) => state.user?.plan !== 'VIP');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  function closeMobile() {
    setMobileOpen(false);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background app-canvas [--app-topbar-height:72px]">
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
            <div className="w-full h-full pointer-events-auto bg-background/20 backdrop-blur-sm border border-border/40 rounded-2xl overflow-x-hidden shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)]">
              <Sidebar onSupportClick={() => setSupportOpen(true)} />
            </div>

            {/* Floating arrow tab extruded from the right edge */}
            <div className="absolute top-1/2 left-[calc(100%-1px)] -translate-y-1/2 pointer-events-none opacity-60 group-hover/sidebar:opacity-100 transition-opacity duration-300">
              <div className="flex items-center justify-start w-[22px] h-11 bg-background/20 backdrop-blur-sm border border-l-0 border-border/40 rounded-r-xl shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]">
                <ChevronRight className="w-5 h-5 -ml-px text-muted-foreground transition-transform duration-300 group-hover/sidebar:-rotate-180" />
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile sidebar — Sheet overlay */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="p-0 w-64">
            <Sidebar onNavClick={closeMobile} onSupportClick={() => { closeMobile(); setSupportOpen(true); }} />
          </SheetContent>
        </Sheet>

        {/* Main content area */}
        {showAds && <AdSidebar side="left" />}
        <main className="flex-1 min-w-0 p-4 lg:p-6 lg:pt-5 overflow-y-auto">
          {demo.data?.isDemo && <div role="note" className="mb-4 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-sm text-muted-foreground">Demonstração • Loja preenchida com dados simulados de Mercado Livre e Shopee.</div>}
          <Outlet />
        </main>
        {showAds && <AdSidebar side="right" />}
      </div>

      <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} />
      <AssistantWidget />
    </div>
  );
}
