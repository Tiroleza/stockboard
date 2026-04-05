---
name: Schema and module patterns
description: Prisma financial models, NestJS global modules, logging format, and KPI formula details used in the financial engine
type: project
---

## Prisma models (api/prisma/schema.prisma)

- Order: id, tenantId, marketplace (MarketplaceType), externalId, status (OrderStatus), totalAmountCents, shippingCostCents, deletedAt. Has relations: items (OrderItem), payments (Payment), fees (Fee).
- OrderItem: id, orderId, externalId, title, quantity, unitPriceCents, feeCents. No deletedAt.
- Payment: id, tenantId, orderId, externalId, marketplace, amountCents, status (PaymentStatus), paidAt, deletedAt.
- Fee: id, tenantId, orderId, type (FeeType: COMMISSION | SHIPPING | OTHER), amountCents, description, deletedAt.
- No dedicated productCostCents column on Order — feeCents on OrderItem is the current proxy.

## Key enums

- OrderStatus: PENDING, PAID, SHIPPED, DELIVERED, CANCELLED, RETURNED
- PaymentStatus: PENDING, APPROVED, REJECTED, REFUNDED
- FeeType: COMMISSION, SHIPPING, OTHER
- MarketplaceType: MERCADO_LIVRE, SHOPEE, AMAZON, MAGAZINE_LUIZA

## Global NestJS modules

- PrismaModule (@Global) — exports PrismaService, no need to import in FinancialModule
- RedisModule (@Global) — exports RedisService, no need to import in FinancialModule

## RedisService methods for KPIs

- getKpiCache(tenantId) → string | null
- setKpiCache(tenantId, data: string) — TTL 300s (5 min)
- setWithTTL(key, value, ttlSeconds) — generic; used for invalidation (1s TTL trick)
- No dedicated del/invalidate method yet; wiring step will add it

## KPI formula details (ADR-006)

- Active orders: status IN (PENDING, PAID, SHIPPED, DELIVERED) — excludes CANCELLED and RETURNED
- totalRevenueCents: sum of totalAmountCents for active orders
- averageTicketCents: Math.round(totalRevenueCents / orderVolume)
- netMarginPercent: stored as integer with 2 implicit decimal places — e.g. 2350 = 23.50%
  Formula: Math.round((netMarginCents / revenueCents) * 10000)
- averageMarginPercent: Math.round(sum / count) of netMarginPercent values where productCostCents is non-null
- matchRate: percentage (0-100) — Math.round((matched / total) * 10000) / 100

## Fee exclusion rule in MarginService

- Fees of type SHIPPING are excluded from totalFeesCents sum because shippingCostCents on the Order is the canonical shipping figure.
- Only COMMISSION and OTHER fee types are summed into totalFeesCents.

## Module location

All financial engine files: api/src/modules/financial/
- financial.module.ts
- types.ts
- margin.service.ts
- reconciliation.service.ts
- kpi.service.ts
- kpi.controller.ts
