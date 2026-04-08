---
name: StockBoard UI conventions
description: Key patterns, token names, and component conventions observed in the StockBoard web codebase
type: project
---

## Design tokens (CSS custom properties used in Tailwind/Recharts)

All colors are CSS custom properties consumed as `hsl(var(--TOKEN))`:

- `--primary` / `--primary-foreground`
- `--secondary` / `--secondary-foreground`
- `--muted` / `--muted-foreground`
- `--background` / `--foreground`
- `--card` / `--card-foreground`
- `--popover` / `--popover-foreground`
- `--border`
- `--accent` / `--accent-foreground`
- `--destructive` / `--destructive-foreground`
- `--ring`

In Recharts props (which don't accept Tailwind classes) use the string `"hsl(var(--primary))"` directly.

## Sidebar width token

Layout uses `var(--sidebar-width)` CSS custom property. Desktop sidebar is `hidden lg:block`.

## shadcn/ui components confirmed present

`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Button`, `Input`, `Label`, `Form`, `Checkbox`, `Sheet` (SheetContent).

## String externalization pattern

All user-facing text lives in `src/lib/constants/strings.ts` exported as `const STRINGS`. Top-level keys by domain: `app`, `nav`, `auth`, `dashboard`, `errors`, `orders`. Never hardcode text inline.

## Skeleton loading pattern (ADR-008)

Use `div` with `animate-pulse rounded bg-muted` — never a spinner component. Per-section skeleton components are preferred (KpiCardSkeleton, ChartSkeleton, TableSkeleton) so each section independently shows its skeleton.

## Data fetching pattern

`useQuery` from TanStack Query. Query key arrays by resource name: `['kpis']`, `['orders']`, etc. API responses follow ADR-014 envelope: `{ data: ..., meta: { requestId, timestamp } }`. Hook returns `{ data, isLoading, isError, refetch }`.

## KPI monetary formatting

Monetary values come from the API as integers in centavos. Display with:
```ts
(cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
```

`averageMarginPercent` is integer with 2 implicit decimal places (e.g., 2350 = 23.50%):
```ts
(val / 100).toFixed(2) + '%'
```

## Responsive grid pattern

KPI cards: `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4`
Charts side-by-side: `grid grid-cols-1 gap-4 lg:grid-cols-2`
Page padding: `p-4 sm:p-6`

## Error state pattern

Never display raw error objects. Error state = friendly title + description + `<Button variant="outline">` calling `refetch`. Use `AlertCircle` from lucide-react as icon. Wrap in `rounded-lg border border-destructive/30 bg-destructive/5`.

## Marketplace label map

Located in `STRINGS.dashboard.marketplaceLabels`: `MERCADO_LIVRE` → 'Mercado Livre', `SHOPEE` → 'Shopee'. Same map duplicated in `STRINGS.orders.marketplace`, `STRINGS.connections.marketplace`.

## Connections page patterns (confirmed)

- All marketplaces iterated from a constant (`ALL_MARKETPLACES`) so cards always render even without a connection — connection found via `data?.find(c => c.marketplace === mp)`.
- Circuit breaker hardcoded as "Operacional" (CLOSED stub) — Week 5 will add real state from API.
- `ConnectSheet` is a controlled Sheet opened by marketplace key state (`MarketplaceType | null`). One instance at the root page level, re-used for all marketplaces.
- Disconnect uses `window.confirm` for MVP simplicity — no dedicated modal needed yet.
- `lastSyncAt` formatted with `new Date(str).toLocaleString('pt-BR', { ... })` — no date-fns dependency needed.
- Route query key: `['marketplace-connections']`. API path: `/marketplace/connections`.

## STRINGS.ts top-level domains

`app`, `nav`, `auth`, `dashboard`, `errors`, `connections`, `reconciliation`, `orders`

## Reconciliation page patterns (confirmed)

- Status badge classes are defined as a `Record<ReconciliationStatus, string>` constant — avoids switch/if chains.
- Status badge colors: `MATCHED=green-100/800`, `UNMATCHED_SALE=yellow-100/800`, `UNMATCHED_PAYMENT=orange-100/800`, `AMOUNT_MISMATCH=red-100/800`.
- Filters use native `<select>` styled with Tailwind (`rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-ring`) — no shadcn Select needed.
- Filter sync to URL via `useSearchParams` + `setSearchParams(next, { replace: true })`.
- Query key: `['reconciliation', { marketplace, status }]`. API path: `/reconciliation`.
- Table IDs truncated to 8 chars with `…` suffix; `null` values shown as `—`.
- `diffCents` only present for `AMOUNT_MISMATCH`; other rows show `—` in muted text.
- Summary cards grid: `grid-cols-1 sm:grid-cols-2 xl:grid-cols-5` for 5 cards on wide screens.
- Skeleton uses per-row `SkeletonBlock` inside `SummaryCardSkeleton` and repeating row blocks for `TableSkeleton`.
