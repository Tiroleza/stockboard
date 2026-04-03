# ADR-004 — Data Layer: Prisma + Supabase + Upstash Redis

## Status

**Accepted**

## Context

StockBoard needs a reliable, type-safe data layer to store orders, financial records, user accounts, marketplace configurations, and historical data for trend analysis (RF-011). The system must support Row Level Security for multi-tenant data isolation, automatic daily backups with 30-day retention (RNF-011), and fast reads for dashboard rendering under 3 seconds (RNF-001). The team evaluated self-managed PostgreSQL, Supabase, and PlanetScale against these requirements.

## Decision

Adopt Supabase as the primary managed PostgreSQL database, Prisma as the ORM, and Upstash Redis as the caching layer. All three services start on their free tiers and scale as needed.

### Rules

1. Prisma is the single ORM for all database interactions. Raw SQL is only permitted for complex analytical queries that cannot be expressed efficiently in Prisma's query API.
2. All Prisma schema changes must go through migrations (`prisma migrate dev`). Direct database schema modifications are forbidden.
3. Supabase Row Level Security (RLS) must be enabled on all tables containing user or tenant data. No table with user data may have RLS disabled.
4. Every table must include `created_at` and `updated_at` timestamp columns, managed automatically via Prisma's `@default(now())` and `@updatedAt` directives.
5. Upstash Redis must be used for: marketplace API token caching, session storage, and frequently-read dashboard data caching. Cache TTL must be explicitly set on every cached key — no indefinite caching.
6. Cache invalidation must follow a write-through pattern: when data is written to the database, the corresponding cache key must be invalidated or updated.
7. Database connection strings, Supabase keys, and Redis credentials must never be committed to version control — they are managed via environment variables (see ADR-013).
8. Seed data scripts must exist for development and testing environments, located in `prisma/seed.ts`.
9. Database migrations must be backward-compatible (zero-downtime). Destructive changes (drop column, rename column, change type) must be split into multiple migrations: (a) add new column, (b) deploy code that writes to both, (c) migrate data, (d) remove old column in a later release.
10. Financial and transactional records (orders, payments, reconciliation entries) must use soft-delete (`deleted_at` timestamp column) — never physical deletion. Hard deletes are only permitted for user-requested LGPD data removal (see ADR-007, Rule 9).
11. Every table representing a domain entity must include a `tenant_id` column referencing the merchant account. All queries must be scoped by `tenant_id` — enforced via Supabase RLS policies and Prisma middleware.

## Consequences

### Positive

- Prisma provides full type safety for all database queries — catches schema mismatches at compile time
- Supabase free tier covers MVP needs (500MB database, auth, RLS, storage)
- Upstash Redis serverless model means zero cost at low usage, pay-per-command at scale
- RLS ensures data isolation without application-level filtering bugs
- Managed backups from Supabase satisfy RNF-011
- Zero-downtime migrations prevent service interruptions during schema changes
- Soft-delete preserves financial audit trail and enables data recovery

### Negative

- Prisma adds a build step (schema generation) and can be slower than raw SQL for complex queries
- Dependence on Supabase as a managed service — requires migration plan if Supabase is discontinued
- Redis cache adds complexity in keeping data consistent between cache and database
- Zero-downtime migration discipline slows down schema changes that would otherwise be a single ALTER TABLE
- Soft-delete increases storage usage over time — requires archival strategy for very old records

### Risks

- Supabase free tier limits (500MB) may be reached with high-volume marketplace data — requires monitoring and upgrade plan
- Upstash free tier (10k commands/day) may be insufficient if caching strategy is too aggressive
- Prisma schema drift if migrations are not run consistently across environments

## References

- [Prisma Documentation](https://www.prisma.io/docs)
- [Supabase RLS Guide](https://supabase.com/docs/guides/auth/row-level-security)
- [Upstash Redis Documentation](https://upstash.com/docs/redis/overall/getstarted)
- StockBoard Requirements: RNF-001 (performance), RNF-011 (backups), RF-011 (historical data)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
