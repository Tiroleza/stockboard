# ADR-005 — Marketplace Integration Contracts

## Status

**Accepted**

## Context

StockBoard must integrate with four Brazilian marketplaces (Mercado Livre, Shopee, Amazon SP-API, Magazine Luiza), each exposing different API formats, authentication mechanisms, rate limits, and data granularity. The technical viability analysis confirmed all four provide public APIs for orders, but financial data availability varies significantly — Amazon and Mercado Livre offer dedicated financial APIs, Shopee uses escrow details, and Magalu has limited financial data via API. Without a standardized integration contract, each marketplace would be implemented differently, making the system brittle and hard to extend.

## Decision

Define a common `MarketplaceAdapter` interface that all marketplace integrations must implement, with standardized data normalization, sync intervals, and error handling.

### Rules

1. Every marketplace adapter must implement the `MarketplaceAdapter` interface, exposing at minimum: `fetchOrders()`, `fetchFinancials()`, `refreshToken()`, and `handleWebhook()`.
2. All marketplace data must be normalized into a unified internal model before reaching the Domain layer. Raw API responses must never leak beyond the adapter module.
3. Data synchronization must occur at maximum 30-minute intervals (RNF-013), implemented via BullMQ scheduled jobs — not in-request processing.
4. Synchronization must be incremental (only fetch data changed since last sync) to respect API rate limits. Full resync is only triggered manually or on initial connection.
5. Each adapter must implement retry with exponential backoff for transient failures (HTTP 429, 500, 502, 503, timeout). Maximum 3 retries per request.
6. OAuth token refresh must be automatic and preemptive — tokens should be refreshed before expiration, not after failure. Token expiry schedule: Shopee (4h), Mercado Livre (6h), Amazon (1h), Magalu (configurable).
7. API rate limit budgets must be configured per marketplace and enforced via a shared rate limiter utility (e.g., using Redis-based sliding window).
8. When a marketplace API does not provide certain data natively (e.g., Magalu financial details), the adapter must clearly return a `NOT_AVAILABLE` status for those fields — never fabricate or estimate data silently.
9. Marketplace commission rates and fee structures must be stored in a configurable registry (RF-015), not hardcoded in adapters.
10. Incoming webhooks from marketplaces must be processed asynchronously: the webhook endpoint must validate the signature, enqueue the payload into a BullMQ job, and return HTTP 200 immediately. Processing happens in the background worker — never in the HTTP request cycle.
11. Webhook processing must be idempotent. Every webhook payload must include or derive a unique event ID. Duplicate events (same ID) must be detected and skipped using a Redis-based deduplication window (minimum 24 hours).
12. Each adapter must verify webhook signatures using the marketplace's documented method (e.g., Shopee SHA256, Amazon SQS signature) before enqueuing. Unsigned or invalid webhooks must be rejected with HTTP 401.
13. Adapter implementations must be versioned internally. When a marketplace releases a breaking API change, a new adapter version is created alongside the existing one, allowing gradual migration without disrupting active merchants.

## Consequences

### Positive

- Uniform data model regardless of source marketplace — simplifies all downstream logic (financial engine, dashboard, reports)
- New marketplace integration is reduced to implementing a well-defined interface
- Incremental sync + rate limiting prevents API bans and reduces unnecessary load
- Preemptive token refresh eliminates auth-related sync failures
- Async webhook processing prevents slow marketplace callbacks from blocking the HTTP server
- Idempotent webhook handling prevents duplicate data from corrupting financial records
- Adapter versioning enables zero-downtime migration when marketplace APIs change

### Negative

- The common interface may be a "lowest common denominator" — marketplace-specific features may be lost in normalization
- Maintaining four adapters with different API versions and behaviors is ongoing work
- Rate limiter adds Redis dependency for every API call
- Webhook deduplication window consumes Redis memory proportional to webhook volume
- Maintaining multiple adapter versions during migration periods increases code surface

### Risks

- Marketplace API breaking changes (e.g., Shopee migrated from OpenAPI 1.0 to 2.0) can break adapters without warning
- Magalu's limited financial API may require CSV import as a complement, adding a secondary data path
- Token storage security is critical — compromised tokens give full marketplace access

## References

- [Mercado Livre Developers](https://developers.mercadolivre.com.br/)
- [Shopee Open Platform](https://open.shopee.com/)
- [Amazon SP-API Developer Docs](https://developer-docs.amazon.com/sp-api/)
- [Magalu Developers](https://developers.magalu.com/)
- StockBoard Requirements: RF-001 (integration), RF-015 (fees registry), RNF-013 (sync interval)
- StockBoard Viability Analysis: Section 5 — Risks and Mitigations

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
