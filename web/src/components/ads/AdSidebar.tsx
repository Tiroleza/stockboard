import { Megaphone, Sparkles } from 'lucide-react';

interface AdSidebarProps {
  side: 'left' | 'right';
}

/** Placeholder only: no advertising script or tracking is loaded. */
export function AdSidebar({ side }: AdSidebarProps) {
  return (
    <aside
      aria-label={`Publicidade ${side === 'left' ? 'à esquerda' : 'à direita'}`}
      data-ad-placement={`sidebar-${side}`}
      className={`w-[176px] shrink-0 px-2 py-6 ${side === 'left' ? 'hidden min-[1600px]:block' : 'hidden xl:block'}`}
    >
      <div className="sticky top-6">
        <p className="mb-2 text-center text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground/70">Publicidade</p>
        <div className="relative flex min-h-[480px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-primary/20 bg-card/40 px-4 text-center">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-primary/5 to-transparent" />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/10 bg-primary/5 text-primary/60">
            <Megaphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="relative mt-5 text-sm font-semibold text-foreground/70">Espaço publicitário</p>
          <p className="relative mt-2 text-xs leading-relaxed text-muted-foreground">Anúncios em breve.</p>
          <span aria-hidden="true" className="absolute bottom-5 h-1 w-8 rounded-full bg-primary/10" />
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
          <Sparkles className="h-3 w-3 text-primary/60" aria-hidden="true" />
          <span>Plano VIP sem anúncios</span>
        </div>
      </div>
    </aside>
  );
}
