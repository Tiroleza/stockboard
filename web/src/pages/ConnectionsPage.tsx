import { useState } from 'react';
import { AlertCircle, ShoppingBag, CheckCircle2, XCircle, Activity } from 'lucide-react';

import { useConnections, type MarketplaceType, type MarketplaceConnection } from '@/hooks/useConnections';
import { STRINGS } from '@/lib/constants/strings';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';

// ─── Types ────────────────────────────────────────────────────────────────────

const ALL_MARKETPLACES: MarketplaceType[] = ['MERCADO_LIVRE', 'SHOPEE'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatLastSync(lastSyncAt: string | null): string {
  if (!lastSyncAt) return STRINGS.connections.sync.never;
  return new Date(lastSyncAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function ConnectionCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-md bg-muted" />
          <div className="space-y-1.5">
            <div className="h-5 w-36 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="h-9 w-28 animate-pulse rounded-md bg-muted" />
      </CardContent>
    </Card>
  );
}

// ─── Connect Sheet ────────────────────────────────────────────────────────────

interface ConnectSheetProps {
  marketplace: MarketplaceType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ConnectSheet({ marketplace, open, onOpenChange }: ConnectSheetProps) {
  const label = STRINGS.connections.marketplace[marketplace];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>{STRINGS.connections.connectSheet.title(label)}</SheetTitle>
          <SheetDescription>
            {STRINGS.connections.connectSheet.description(label)}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 rounded-lg bg-muted/60 p-4">
          <p className="text-sm text-muted-foreground">
            {STRINGS.connections.connectSheet.note}
          </p>
        </div>

        <SheetFooter className="mt-6">
          <SheetClose asChild>
            <Button variant="outline">{STRINGS.connections.connectSheet.close}</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ─── Marketplace Card ─────────────────────────────────────────────────────────

interface MarketplaceCardProps {
  marketplace: MarketplaceType;
  connection: MarketplaceConnection | undefined;
  onConnectClick: (marketplace: MarketplaceType) => void;
}

function MarketplaceCard({ marketplace, connection, onConnectClick }: MarketplaceCardProps) {
  const label = STRINGS.connections.marketplace[marketplace];
  const isConnected = connection !== undefined;

  function handleDisconnect() {
    const confirmed = window.confirm(
      STRINGS.connections.actions.disconnectConfirm(label),
    );
    if (confirmed) {
      // Disconnect action placeholder — to be implemented when API endpoint is available
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
              <ShoppingBag className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-base">{label}</CardTitle>
              <CardDescription className="flex items-center gap-1.5 mt-0.5">
                {isConnected ? (
                  <>
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-emerald-500"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {STRINGS.connections.status.connected}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{STRINGS.connections.status.disconnected}</span>
                  </>
                )}
              </CardDescription>
            </div>
          </div>

          {/* Circuit breaker pill — hardcoded CLOSED state (ADR-012 stub, Week 5 TODO) */}
          <span
            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-400"
            aria-label={`${STRINGS.connections.circuitBreaker.label}: ${STRINGS.connections.circuitBreaker.operational}`}
          >
            <Activity className="h-3 w-3" aria-hidden="true" />
            {STRINGS.connections.circuitBreaker.operational}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {isConnected && (
          <dl className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{STRINGS.connections.sync.lastSync}</dt>
              <dd className="font-medium tabular-nums">
                {formatLastSync(connection.lastSyncAt)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{STRINGS.connections.sync.orders}</dt>
              <dd className="font-medium">{STRINGS.connections.sync.ordersUnavailable}</dd>
            </div>
          </dl>
        )}

        <div className="pt-1">
          {isConnected ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDisconnect}
              aria-label={`${STRINGS.connections.actions.disconnect} ${label}`}
            >
              {STRINGS.connections.actions.disconnect}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => onConnectClick(marketplace)}
              aria-label={`${STRINGS.connections.actions.connect} ${label}`}
            >
              {STRINGS.connections.actions.connect}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ConnectionsPage() {
  const { data, isLoading, isError, refetch } = useConnections();
  const [sheetMarketplace, setSheetMarketplace] = useState<MarketplaceType | null>(null);

  function handleConnectClick(marketplace: MarketplaceType) {
    setSheetMarketplace(marketplace);
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="font-manrope text-3xl font-bold tracking-tight">
          {STRINGS.connections.pageTitle}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {STRINGS.connections.pageSubtitle}
        </p>
      </div>

      {/* Loading state — skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true" aria-label={STRINGS.app.loading}>
          {ALL_MARKETPLACES.map((mp) => (
            <ConnectionCardSkeleton key={mp} />
          ))}
        </div>
      )}

      {/* Error state */}
      {isError && !isLoading && (
        <div
          role="alert"
          className="flex flex-col items-center gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
        >
          <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-destructive">
              {STRINGS.connections.error.title}
            </p>
            <p className="text-sm text-muted-foreground">
              {STRINGS.connections.error.description}
            </p>
          </div>
          <Button variant="outline" onClick={() => refetch()}>
            {STRINGS.errors.retry}
          </Button>
        </div>
      )}

      {/* Success state — marketplace cards */}
      {!isLoading && !isError && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ALL_MARKETPLACES.map((marketplace) => {
            const connection = data?.find((c) => c.marketplace === marketplace);
            return (
              <MarketplaceCard
                key={marketplace}
                marketplace={marketplace}
                connection={connection}
                onConnectClick={handleConnectClick}
              />
            );
          })}
        </div>
      )}

      {/* Connect Sheet — one instance, controlled by state */}
      {sheetMarketplace && (
        <ConnectSheet
          marketplace={sheetMarketplace}
          open={sheetMarketplace !== null}
          onOpenChange={(open) => {
            if (!open) setSheetMarketplace(null);
          }}
        />
      )}
    </div>
  );
}
