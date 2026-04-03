---
name: api scaffold baseline
description: NestJS API scaffold created in api/ — confirmed compiling with nest build
type: project
---

Initial NestJS scaffold created manually inside `api/` (not via `nest new`) with:
- `@nestjs/platform-fastify` adapter, port 3000
- Modules: `HealthModule`, `AuthModule`, `MarketplaceModule`
- Health endpoint at `GET /health` (not yet under `/api/v1/` prefix — stub only)
- `package.json` name: `@stockboard/api`

**Why:** Monorepo structure per ADR-003 places the backend under `api/` (not `apps/api/` as the ADR describes — the actual directory is `api/`). The scaffold was confirmed with `npm run build` exiting 0.

**How to apply:** When extending the API, respect the `src/modules/` directory layout. The health endpoint currently lacks the `/api/v1/` version prefix required by ADR-014 — that prefix should be added when the endpoint is promoted beyond a stub.
