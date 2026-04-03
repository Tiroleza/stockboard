# ADR-003 — TypeScript Monorepo with Workspaces

## Status

**Accepted**

## Context

StockBoard has a backend (NestJS + Fastify), a frontend (Vite + React), and shared code (types, validators, utilities). Maintaining these in separate repositories would lead to duplicated types, version drift between shared schemas, and a painful development experience when a backend change requires a corresponding frontend update. The team needs a single repository structure that allows code sharing while keeping clear boundaries.

## Decision

The project is organized as a TypeScript monorepo using npm/pnpm workspaces with clearly defined packages.

### Rules

1. The monorepo must contain at minimum three workspace packages: `apps/api` (NestJS backend), `apps/web` (Vite + React frontend), and `packages/shared` (shared types, zod schemas, utilities).
2. Shared types and zod validation schemas used by both frontend and backend must live exclusively in `packages/shared` — never duplicated.
3. The `apps/web` package must never import directly from `apps/api` and vice versa. Cross-app communication is only through the HTTP API.
4. `packages/shared` must not import from either `apps/api` or `apps/web`. It is a leaf dependency.
5. Each package must have its own `tsconfig.json` extending a root `tsconfig.base.json` for consistent compiler settings.
6. Each package must have its own `package.json` with explicitly declared dependencies — no hoisting assumptions.
7. Root-level scripts must exist for common workflows: `dev` (run all apps), `build` (build all packages), `lint` (lint all packages), `test` (test all packages).
8. Environment-specific configuration (`.env` files) must live at the package level (`apps/api/.env`, `apps/web/.env`), not at the root.

## Consequences

### Positive

- Single source of truth for shared types — a zod schema change propagates to both frontend and backend instantly
- Atomic commits that span frontend + backend + shared code
- Simplified CI/CD — one pipeline builds and tests everything
- Consistent TypeScript configuration across all packages
- Natural path to future React Native app as another `apps/mobile` workspace

### Negative

- Larger repository size and longer initial clone times
- CI must be configured to detect which packages changed to avoid unnecessary builds
- Tooling complexity (workspace resolution, hoisting issues)

### Risks

- Circular dependencies between packages if boundaries are not enforced
- Build times may grow as the project scales — may require incremental build tools (e.g., Turborepo) later

## References

- [npm Workspaces Documentation](https://docs.npmjs.com/cli/using-npm/workspaces)
- [pnpm Workspaces](https://pnpm.io/workspaces)
- [Turborepo — Monorepo Build System](https://turbo.build/repo)
- StockBoard Decision: Full-stack TypeScript monorepo for type sharing and future React Native expansion

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
