---
name: Schema decisions and Prisma v7 setup
description: Key schema conventions, Prisma v7 config split, and ADR-004 compliance patterns established at data layer bootstrap
type: project
---

## Prisma v7 Breaking Change — datasource URL split

Prisma CLI v7.6.0 was installed (latest at bootstrap time). In v7, the `url` field in `datasource db {}` inside `schema.prisma` is no longer supported. The connection URL must live in `prisma.config.ts` under `datasource.url`. The generated `prisma.config.ts` reads from `process.env["DATABASE_URL"]` using `dotenv/config`.

- `prisma/schema.prisma`: datasource block has NO `url` field — only `provider = "postgresql"`
- `prisma.config.ts`: holds the `datasource.url` and points schema/migrations paths
- `dotenv` must be installed as devDependency (required by `prisma.config.ts` import)

**Why:** Prisma v7 architectural change separates runtime config from schema definition.
**How to apply:** Any future schema migration or Prisma setup must use this split config pattern. Never add `url = env(...)` to schema.prisma.

## Schema Conventions (ADR-004 compliant)

All domain tables have:
- `id String @id @default(cuid())`
- `tenantId String @map("tenant_id")` — scoped to tenant
- `createdAt DateTime @default(now()) @map("created_at")`
- `updatedAt DateTime @updatedAt @map("updated_at")`
- `deletedAt DateTime? @map("deleted_at")` — soft delete

Enums use PascalCase in Prisma, SCREAMING_SNAKE in DB (Prisma default).

## PrismaService

Located at `src/modules/prisma/prisma.service.ts`. Extends PrismaClient and implements both `OnModuleInit` ($connect) and `OnModuleDestroy` ($disconnect). Wrapped in a `@Global()` PrismaModule — no need to import PrismaModule in individual feature modules.

## Env Validation (ADR-013 compliant)

`src/config/env.validation.ts` uses zod. Required vars: `DATABASE_URL`, `JWT_SECRET` (min 32 chars), `JWT_REFRESH_SECRET` (min 32 chars). Optional: `REDIS_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`. Fails fast with `process.exit(1)` on invalid config.

`ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })` wired in AppModule.

## Seed Script — api/prisma/seed.ts

The seed script uses a mulberry32 seeded PRNG (seed `0xdeadbeef`) for full determinism. Run with `npx prisma db seed` from the `api/` directory.

Key data quantities: 1 tenant, 1 owner user, 2 marketplace connections (ML + Shopee), 200 orders, ~180 payments, ~400 fees.

- `ts-node ^10.9.2` was added as devDependency (not present before); `"prisma": { "seed": "ts-node prisma/seed.ts" }` added to package.json.
- Password hashed with bcrypt cost 12 (ADR-007 compliant).
- All monetary values are integers in centavos (ADR-006 compliant).
- Reconciliation test scenarios seeded deliberately: 10 UNMATCHED_SALE orders (no payment), 5 AMOUNT_MISMATCH payments.
- `externalId` unique per (tenantId, marketplace) — matches `@@unique([tenantId, marketplace, externalId])` constraint. Format: `ML-00001`, `SH-00001`.

**Why:** Demo data must flow through entire stack (login → JWT → API → Prisma → dashboard) with no mocked frontend data.
**How to apply:** Re-running the seed always produces identical data. Do NOT call `Math.random()` in any seed additions — use `rand()` from the PRNG chain.

## MarketplaceConnection — accessToken stored as plain String

The `accessToken` field on `MarketplaceConnection` is currently a plain `String`. ADR-013 Rule 5 requires OAuth tokens to be AES-256 encrypted before storage. This encryption must be implemented at the service layer (not schema level) before the marketplace integration module is built. Track this as a pending compliance item.
