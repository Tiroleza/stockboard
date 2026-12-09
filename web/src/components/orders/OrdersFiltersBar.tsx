import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X, SlidersHorizontal } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { MarketplaceToggle } from '@/components/orders/MarketplaceToggle';
import { STRINGS } from '@/lib/constants/strings';
import { cn } from '@/lib/utils';
import type { OrderStatus } from '@/hooks/useOrders';

const ORDER_STATUSES: OrderStatus[] = [
  'PENDING',
  'PAID',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
];

const STATUS_DOT_CLASSES: Record<OrderStatus, string> = {
  PENDING: 'bg-yellow-500',
  PAID: 'bg-emerald-500',
  SHIPPED: 'bg-blue-500',
  DELIVERED: 'bg-teal-500',
  CANCELLED: 'bg-red-500',
  RETURNED: 'bg-slate-500',
};

const CONTROLLED_PARAMS = [
  'marketplace',
  'status',
  'search',
  'dateFrom',
  'dateTo',
  'minAmount',
  'maxAmount',
  'cursor',
] as const;

export default function OrdersFiltersBar() {
  const [searchParams, setSearchParams] = useSearchParams();

  const marketplace = searchParams.get('marketplace') ?? '';
  const status = searchParams.get('status') ?? '';
  const dateFrom = searchParams.get('dateFrom') ?? '';
  const dateTo = searchParams.get('dateTo') ?? '';
  const minAmountCents = searchParams.get('minAmount') ?? '';
  const maxAmountCents = searchParams.get('maxAmount') ?? '';

  // Search — always-visible input
  const [searchInput, setSearchInput] = useState<string>(
    searchParams.get('search') ?? ''
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Advanced filters — floating popover
  const hasAdvancedFilters = !!(
    marketplace || status || dateFrom || dateTo || minAmountCents || maxAmountCents
  );
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const advancedRef = useRef<HTMLDivElement>(null);

  // Close advanced panel on outside click + Escape
  useEffect(() => {
    if (!advancedOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        advancedRef.current &&
        !advancedRef.current.contains(e.target as Node)
      ) {
        // Ignore clicks inside portalled Radix content (Select dropdown, etc.)
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-radix-popper-content-wrapper]')) return;
        setAdvancedOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setAdvancedOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [advancedOpen]);

  // Write only actual search edits; no-op navigation could restore an old status filter.
  useEffect(() => {
    if ((searchParams.get('search') ?? '') === searchInput) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (searchInput) {
          next.set('search', searchInput);
        } else {
          next.delete('search');
        }
        next.delete('cursor');
        return next;
      });
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchInput, searchParams, setSearchParams]);

  function updateParam(key: string, value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      next.delete('cursor');
      return next;
    });
  }

  function handleMinAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    if (raw === '') { updateParam('minAmount', ''); return; }
    updateParam('minAmount', String(Math.round(parseFloat(raw) * 100)));
  }

  function handleMaxAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    if (raw === '') { updateParam('maxAmount', ''); return; }
    updateParam('maxAmount', String(Math.round(parseFloat(raw) * 100)));
  }

  function handleClearFilters() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      CONTROLLED_PARAMS.forEach((key) => next.delete(key));
      return next;
    });
    setSearchInput('');
    setAdvancedOpen(false);
  }

  const hasActiveFilters = CONTROLLED_PARAMS.filter((k) => k !== 'cursor').some(
    (key) => searchParams.has(key)
  );

  const minAmountDisplay = minAmountCents ? String(parseInt(minAmountCents, 10) / 100) : '';
  const maxAmountDisplay = maxAmountCents ? String(parseInt(maxAmountCents, 10) / 100) : '';

  const dateInputClass =
    'h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

  const selectedStatusLabel = status
    ? STRINGS.orders.status[status as OrderStatus]
    : STRINGS.orders.filters.allStatuses;

  const selectedStatusDotClass = status
    ? STATUS_DOT_CLASSES[status as OrderStatus]
    : 'bg-slate-400';

  return (
    <div className="space-y-0">
      {/* Primary filters row */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        {/* Search — always expanded */}
        <div className="shrink-0">
          <div className="relative w-56">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              size={14}
              aria-hidden="true"
            />
            <Input
              ref={searchRef}
              type="search"
              className="h-9 pl-8 pr-8 text-sm"
              placeholder={STRINGS.orders.filters.searchPlaceholder}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label={STRINGS.orders.filters.searchPlaceholder}
            />
            {searchInput && (
              <button
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => { setSearchInput(''); searchRef.current?.focus(); }}
                aria-label="Limpar busca"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
          {/* Advanced toggle — anchors the floating popover */}
          <div className="relative" ref={advancedRef}>
            <Button
              variant={hasAdvancedFilters ? 'default' : 'outline'}
              size="sm"
              className="h-9 gap-1.5"
              onClick={() => setAdvancedOpen((v) => !v)}
              aria-expanded={advancedOpen}
              aria-haspopup="dialog"
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              {STRINGS.orders.filters.advanced}
              {hasAdvancedFilters && (
                <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary-foreground text-[10px] font-bold text-primary">
                  {[marketplace, status, dateFrom, dateTo, minAmountCents, maxAmountCents].filter(Boolean).length}
                </span>
              )}
            </Button>

            {advancedOpen && (
              <div
                role="dialog"
                aria-label={STRINGS.orders.filters.advanced}
                className="absolute right-0 mt-3 w-[min(calc(100vw-2rem),420px)] bg-background/20 backdrop-blur-sm border border-border/40 rounded-2xl shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)] z-50 overflow-hidden"
              >
                <div className="flex flex-col gap-3 p-4">
                  {/* Marketplace toggle */}
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      {STRINGS.orders.filters.marketplace}
                    </label>
                    <MarketplaceToggle
                      value={marketplace}
                      onChange={(v) => updateParam('marketplace', v)}
                    />
                  </div>

                  {/* Status */}
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      {STRINGS.orders.filters.status}
                    </label>
                    <Select
                      value={status || '__all__'}
                      onValueChange={(value) =>
                        updateParam('status', value === '__all__' ? '' : value)
                      }
                    >
                      <SelectTrigger className="h-9 w-full" aria-label={STRINGS.orders.filters.status}>
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn('h-2.5 w-2.5 shrink-0 rounded-full', selectedStatusDotClass)}
                            aria-hidden="true"
                          />
                          <span className="truncate">{selectedStatusLabel}</span>
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem
                          value="__all__"
                          hideIndicator
                          className="data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:font-medium"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400"
                              aria-hidden="true"
                            />
                            <span>{STRINGS.orders.filters.allStatuses}</span>
                          </span>
                        </SelectItem>
                        {ORDER_STATUSES.map((s) => (
                          <SelectItem
                            key={s}
                            value={s}
                            hideIndicator
                            className="data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:font-medium"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className={cn('h-2.5 w-2.5 shrink-0 rounded-full', STATUS_DOT_CLASSES[s])}
                                aria-hidden="true"
                              />
                              <span>{STRINGS.orders.status[s]}</span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Date range */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        {STRINGS.orders.filters.dateFrom}
                      </label>
                      <input
                        type="date"
                        className={dateInputClass}
                        value={dateFrom}
                        onChange={(e) => updateParam('dateFrom', e.target.value)}
                        aria-label={STRINGS.orders.filters.dateFrom}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        {STRINGS.orders.filters.dateTo}
                      </label>
                      <input
                        type="date"
                        className={dateInputClass}
                        value={dateTo}
                        onChange={(e) => updateParam('dateTo', e.target.value)}
                        aria-label={STRINGS.orders.filters.dateTo}
                      />
                    </div>
                  </div>

                  {/* Amount range */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        {STRINGS.orders.filters.minAmount}
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-9 w-full"
                        value={minAmountDisplay}
                        onChange={handleMinAmountChange}
                        aria-label={STRINGS.orders.filters.minAmount}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        {STRINGS.orders.filters.maxAmount}
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-9 w-full"
                        value={maxAmountDisplay}
                        onChange={handleMaxAmountChange}
                        aria-label={STRINGS.orders.filters.maxAmount}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Second row — compact reserved space for "clear filters" (no layout shift) */}
      <div className="flex h-6 items-center justify-start lg:justify-end">
        <div className={cn(
          'transition-opacity duration-150',
          hasActiveFilters ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}>
          <button
            onClick={handleClearFilters}
            aria-label={STRINGS.orders.filters.clearFilters}
            className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={10} aria-hidden="true" />
            {STRINGS.orders.filters.clearFilters}
          </button>
        </div>
      </div>
    </div>
  );
}
