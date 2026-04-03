# ADR-002 — Clean Architecture & Adapter Pattern

## Status

**Accepted**

## Context

StockBoard integrates with four different Brazilian marketplaces (Mercado Livre, Shopee, Amazon, Magazine Luiza), each with its own API format, authentication flow, and data structures. Without a clear architectural boundary, marketplace-specific logic would leak into business rules and UI code, making the system fragile — a change in Shopee's API could break the financial engine or dashboard. Additionally, requirement RNF-010 explicitly demands that new marketplaces can be added without significant refactoring.

## Decision

The project adopts Clean Architecture with the Adapter/Plugin pattern, implemented via isolated NestJS modules per marketplace. Each layer has strict dependency rules, and all marketplace communication goes through a common interface.

### Rules

1. The codebase must be organized into three layers: **Presentation** (controllers, resolvers), **Domain** (services, entities, use cases), and **Infrastructure** (repositories, API clients, adapters).
2. Dependencies must flow inward only: Presentation → Domain ← Infrastructure. Domain must never import from Presentation or Infrastructure directly.
3. Every marketplace integration must be encapsulated in its own NestJS module (e.g., `MercadoLivreModule`, `ShopeeModule`, `AmazonModule`, `MagaluModule`).
4. All marketplace adapters must implement a common `MarketplaceAdapter` interface that defines the contract for: orders, finances, auth, and webhooks.
5. Business logic (financial calculations, KPIs, reconciliation) must reside in the Domain layer and must never import marketplace-specific code directly — it receives normalized data through the adapter interface.
6. Adding a new marketplace must require only: creating a new module, implementing the `MarketplaceAdapter` interface, and registering the module — no changes to Domain or Presentation layers.
7. Shared types and interfaces must live in a dedicated `shared` or `common` package within the monorepo.

## Consequences

### Positive

- New marketplaces can be added without touching core business logic (RNF-010)
- Marketplace API changes are isolated to a single module
- Business rules are testable in isolation without mocking external APIs
- Clear separation makes code review and agent ownership straightforward

### Negative

- More boilerplate code (interfaces, adapters, module registration)
- Requires discipline to avoid "shortcut" imports that break layer boundaries
- Initial setup is more complex than a flat architecture

### Risks

- Over-abstraction could slow down MVP development if taken too far
- Adapter interface may need redesign if a new marketplace has fundamentally different capabilities

## References

- [Robert C. Martin — Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [NestJS Modules Documentation](https://docs.nestjs.com/modules)
- [Adapter Pattern — Refactoring Guru](https://refactoring.guru/design-patterns/adapter)
- StockBoard Requirements: RNF-009 (clean architecture), RNF-010 (extensibility)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
