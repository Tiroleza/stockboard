---
name: NestJS module wiring and circular dependency resolution
description: How StockBoard marketplace modules are wired together and how the QueueModule/MercadoLivreModule circular dependency is resolved
type: project
---

## Module dependency graph (as of Semana 2 Bloco 2)

```
AppModule
  ├── QueueModule (forwardRef → MercadoLivreModule)
  │     ├── PrismaModule (global)
  │     ├── RedisModule (global)
  │     ├── MercadoLivreModule (via forwardRef)
  │     ├── QueueService
  │     ├── SyncProcessor
  │     └── SyncSchedulerService
  └── MarketplaceModule
        ├── PrismaModule (global)
        ├── MercadoLivreModule
        │     ├── PrismaModule (global)
        │     ├── RedisModule (global)
        │     ├── CryptoModule (global)
        │     ├── QueueModule (via forwardRef)
        │     ├── MercadoLivreAuthService
        │     ├── MercadoLivreOrdersService
        │     ├── MercadoLivreFinancialsService
        │     ├── MercadoLivreWebhookService
        │     ├── MercadoLivreAdapter (exported)
        │     └── CIRCUIT_BREAKER → CircuitBreakerStub
        ├── MarketplaceController
        └── MarketplaceService
```

## Circular dependency: QueueModule ↔ MercadoLivreModule

**Why it exists:** `SyncProcessor` (in QueueModule) depends on `MercadoLivreAdapter`; `MercadoLivreWebhookService` (in MercadoLivreModule) depends on `QueueService`.

**Resolution:** `forwardRef(() => ...)` on both sides.
- `QueueModule.imports`: `forwardRef(() => MercadoLivreModule)`
- `MercadoLivreModule.imports`: `forwardRef(() => QueueModule)`

**When adding a new marketplace:** The processor currently selects `MercadoLivreAdapter` directly by checking `marketplace === MarketplaceType.MERCADO_LIVRE`. This will need to be replaced with a `Map<MarketplaceType, MarketplaceAdapter>` registry. Each new adapter module will add another `forwardRef` import to `QueueModule`.

## Global modules

`PrismaModule`, `RedisModule`, and `CryptoModule` are all `@Global()`. Sub-services inside `MercadoLivreModule` do NOT need to explicitly import these modules — they are available globally.

## SyncSchedulerService location

`SyncSchedulerService` lives at `api/src/modules/marketplace/sync/sync-scheduler.service.ts` but is **provided by `QueueModule`** (not `MarketplaceModule`), because it depends on `QueueService` to enqueue jobs.
