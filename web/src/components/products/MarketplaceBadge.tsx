import { cn } from '@/lib/utils';

import { marketplaceName } from '@/lib/marketplaces';

export function MarketplaceBadge({ marketplace, className }: { marketplace: string; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-bold', marketplace === 'SHOPEE' ? 'bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200' : 'bg-yellow-50 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200', className)}><span className="h-1 w-1 rounded-full bg-current" />{marketplaceName(marketplace)}</span>;
}
