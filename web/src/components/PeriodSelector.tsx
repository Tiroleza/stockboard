import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const PERIODS = [
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias' },
  { value: '90', label: '90 dias' },
];

export function PeriodSelector() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activePeriod = searchParams.get('period') ?? '30';
  const activeLabel = PERIODS.find((p) => p.value === activePeriod)?.label ?? '30 dias';

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSelect(value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('period', value);
      return next;
    });
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-primary bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
        aria-label="Selecionar período"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {activeLabel}
        <ChevronDown className={cn('h-3.5 w-3.5 text-primary-foreground/80 transition-transform duration-150', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-3 min-w-[130px] rounded-2xl border border-border/40 bg-background/20 backdrop-blur-sm shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)] py-1 z-50 overflow-hidden"
        >
          {PERIODS.map((p) => (
            <button
              key={p.value}
              role="option"
              aria-selected={activePeriod === p.value}
              onClick={() => handleSelect(p.value)}
              className={cn(
                'w-full text-left px-3 py-2 text-sm font-medium transition-colors',
                activePeriod === p.value
                  ? 'text-primary bg-primary/8 font-semibold'
                  : 'text-foreground hover:bg-muted',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
