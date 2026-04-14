# StockBoard — Project Instructions

Claude Code reads this file automatically at the start of every conversation. Keep it accurate — it is the single source of truth for project rules, agent ownership, and orchestration behavior.

When a new ADR is accepted, this file **must** be updated with a corresponding detection signatures section before the ADR is considered enforced.

## About the Project

**StockBoard** — Consolidated dashboard for multichannel e-commerce that unifies finances and performance from multiple Brazilian marketplaces into a single panel for data-driven decision making.

- **Language/Stack:** TypeScript (full-stack monorepo) — Node.js, NestJS (Fastify adapter), Vite + React, Prisma, Supabase, Upstash Redis
- **Architecture:** Clean Architecture with Adapter/Plugin pattern per marketplace (isolated NestJS modules per integration)
- **Key Libraries:**
  - **Frontend:** React, React Router, Recharts, TanStack Query, Zustand, react-hook-form, zod, shadcn/ui, Tailwind CSS
  - **Backend:** NestJS, @nestjs/platform-fastify, Prisma Client, BullMQ (sync queues), node-cron, passport + passport-jwt
  - **Shared:** zod (shared schemas front/back), date-fns
  - **Reports:** jsPDF or pdfmake (PDF export), PapaParse (CSV export)
- **APIs/Services:**
  - Mercado Livre API (OAuth 2.0, Orders, Mercado Pago)
  - Shopee Open Platform (OpenAPI 2.0, escrow details)
  - Amazon SP-API (Finances API, Notifications)
  - Magazine Luiza Open API (Orders, payment transfers)
  - Supabase (PostgreSQL, Auth, RLS, Storage)
  - Upstash Redis (token cache, sessions, API data cache)
- **Target:** Web (SPA) — with future expansion path to React Native (mobile)

---

## General

- Always read all `ADR-*.md` files in `.claude/adr/` before reviewing.
- Only flag violations in ADRs with status **Accepted**. Ignore `Proposed`, `Deprecated`, or `Superseded`.
- When an ADR is superseded, follow the replacement ADR, not the original.

---

## Agent → ADR Ownership

<!-- Map each specialized agent to the ADRs it is responsible for enforcing. -->
<!-- Agents are defined in `.claude/agents/`. Each agent focuses on a specific domain. -->

| Agent | Primary ADRs | Focus |
|---|---|---|
| `architect` | ADR-000, ADR-001, ADR-002, ADR-003, ADR-014 | Monorepo structure, Clean Architecture, Adapter pattern, Conventional Commits, backend API design |
| `data-layer` | ADR-004, ADR-011 | Prisma schemas, migrations, Supabase RLS, Redis cache, observability, backups |
| `integrations` | ADR-005, ADR-012 | Marketplace adapters (ML, Shopee, Amazon, Magalu), integration contracts, webhooks, resilience |
| `financial-engine` | ADR-006, ADR-010 | Profit margin calculation, automatic reconciliation, cash flow, KPIs, alerts, reports & export |
| `security` | ADR-007, ADR-013 | Auth (JWT/2FA), RBAC (Owner/Assistant), LGPD, encryption (TLS/AES-256), audit logs, secrets management |
| `ui` | ADR-008 | shadcn/ui components, pages, Recharts charts, filters, responsiveness, design tokens, dashboard UX |
| `test-engineer` | ADR-009 | Unit tests, integration tests, API contract tests, coverage |
| `data-layer` + `security` | ADR-015 | Multi-tenancy isolation: tenant context propagation, RLS, Redis namespacing |
| `integrations` + `ui` | ADR-016 | Email delivery via Resend (pós-MVP), in-app notification persistence and polling |
| `architect` | ADR-017 | Deployment pós-MVP: Vercel (frontend) + Railway (backend) — **Proposed, não implementado no MVP** |

### Recommended Workflows

<!-- Define common task flows as agent chains for recurring scenarios. -->
<!-- Each arrow represents a handoff: the output of one agent becomes the input of the next. -->

| Scenario | Agent Chain |
|---|---|
| Feature Development | `architect` → `data-layer` → `financial-engine` → `ui` → `test-engineer` |
| New Marketplace Integration | `architect` → `integrations` → `financial-engine` → `test-engineer` → `security` |
| Dashboard / UI Feature | `architect` → `ui` → `test-engineer` |
| Financial Logic Change | `data-layer` → `financial-engine` → `test-engineer` → `security` |
| Release Preparation | `test-engineer` → `security` → `architect` |
| Production Incident | `data-layer` → `integrations` → `financial-engine` → `test-engineer` |
| Security Review | `security` → `architect` → `integrations` → `data-layer` |

---

## Agent Parallelism

When implementing fixes or doing exploration that spans multiple independent files or concerns, **spin parallel subagents** instead of doing everything in the main conversation. This keeps the main context window lean and speeds up execution.

### Rules

1. **Identify non-overlapping file sets first.** Two agents must never edit the same file. If there is overlap, merge them into one agent or sequence them.
2. **Launch all independent agents in a single message** using multiple `Task` tool calls. Never launch them one at a time across separate messages — that serializes them unnecessarily.
3. **Run agents in the background** (`run_in_background: true`) when you have other independent work to do in parallel. Otherwise run them in the foreground.
4. **Give each agent complete, self-contained context.** Include: working directory, exact file paths, what to read first, what to change, and the acceptance criteria. The agent starts with no memory of the main conversation.
5. **Scope agents tightly.** Prefer smaller, focused agents over one large agent. A focused agent is less likely to go into plan mode or get confused.
6. **Never enter plan mode inside a subagent prompt** — phrase the prompt as a direct execution task ("read X, then edit Y to do Z"), not as a planning exercise.
7. **Verify outputs before proceeding.** After agents complete, grep or read key lines to confirm their changes are correct before running the next phase or reporting success to the user.

### Suggested Split Strategies

| Situation | Split by |
|---|---|
| ADR violations across many files | ADR category (e.g., Agent A = module structure, Agent B = error handling) |
| New feature implementation | Layer (Agent A = types+services, Agent B = logic/hooks, Agent C = UI+routes) |
| New marketplace adapter | One agent per marketplace module (isolated by design) |
| Cross-cutting refactors | Group files that share the same import graph; keep infrastructure changes in a separate agent that runs first |
| Test authoring | One agent per test suite / module boundary |

---

## Detection Signatures

<!-- For each accepted ADR, add a section below with the violation signals that Claude should check. -->
<!-- This is what powers automated ADR compliance reviews via the /check-adrs skill. -->
<!-- Follow the format: "Violation signals" (must-flag) and "Not a violation" (known exceptions). -->

### ADR-000 — Adoption of ADRs

Violation signals:

- A new `ADR-*.md` is added but this file (`CLAUDE.md`) is not updated with detection signatures
- A new `ADR-*.md` is added but `README.md` in `.claude/adr/` is not updated with the index entry
- Title/status of an ADR does not match the `README.md` index entry
- An ADR is superseded but the original file's status is not updated to "Superseded by ADR-XXX"
- A PR introduces a significant architectural change (new framework, new lib, new external API, new communication pattern, new DI system) without a corresponding ADR

---

### ADR-001 — Conventional Commits

Violation signals:

- Commit message that does not start with a valid type prefix (`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`)
- Type prefix with uppercase letters (e.g., `Feat:` or `FIX:` instead of `feat:` or `fix:`)
- Missing colon and space after type/scope (e.g., `feat add` instead of `feat: add`)
- Description starting with uppercase letter (must be lowercase)
- Description ending with period
- Breaking change without `BREAKING CHANGE:` footer or `!` marker
- Scope containing spaces or special characters (must be alphanumeric + hyphen)

Not a violation:

- Commit without scope (scope is optional): `fix: resolve null pointer`
- Multi-line body explaining the "why" of a change
- `Co-Authored-By` footer (expected when Claude Code writes the commit)
- Merge commits generated by git/GitHub (these follow git's default format)

---

### ADR-002 — Clean Architecture & Adapter Pattern

Violation signals:

- A Presentation-layer file (controller, route) imports directly from Infrastructure (repository, API client, adapter internals)
- A Domain-layer file (service, entity, use case) imports from Presentation or Infrastructure
- Marketplace-specific logic (API calls, response parsing, token handling) found outside its dedicated NestJS module
- A marketplace adapter that does not implement the `MarketplaceAdapter` interface
- Business logic (financial calculations, KPIs, reconciliation) importing marketplace-specific code directly instead of receiving normalized data
- Adding a new marketplace requires changes to Domain or Presentation layer files
- Shared types or interfaces placed inside `apps/api` or `apps/web` instead of `packages/shared`

Not a violation:

- Infrastructure importing from Domain (dependency inversion — expected)
- Adapter modules registering themselves in the NestJS app module

---

### ADR-003 — TypeScript Monorepo with Workspaces

Violation signals:

- `apps/web` importing directly from `apps/api` or vice versa
- `packages/shared` importing from `apps/api` or `apps/web`
- Shared types or zod schemas duplicated between `apps/api` and `apps/web` instead of living in `packages/shared`
- A package missing its own `tsconfig.json` or `package.json`
- Environment `.env` files placed at root level instead of inside their respective package (`apps/api/.env`, `apps/web/.env`)
- Root-level scripts (`dev`, `build`, `lint`, `test`) missing or not orchestrating all packages

Not a violation:

- Root `tsconfig.base.json` extended by package-level configs
- Development tooling configs (ESLint, Prettier) at root level

---

### ADR-004 — Data Layer: Prisma + Supabase + Upstash Redis

Violation signals:

- Raw SQL used when the query is expressible via Prisma's query API
- Direct database schema modification without a Prisma migration (`prisma migrate dev`)
- A table containing user or tenant data without RLS enabled
- A table missing `created_at` or `updated_at` columns
- Redis cache key set without an explicit TTL
- Database write without corresponding cache invalidation for affected keys
- Database credentials or Supabase keys committed to version control
- A destructive migration (drop column, rename, change type) done in a single step instead of the backward-compatible multi-step approach
- Physical deletion (`DELETE`) of financial or transactional records instead of soft-delete (`deleted_at`)
- A domain entity table missing `tenant_id` column

Not a violation:

- Raw SQL for complex analytical queries with a code comment justifying why Prisma cannot express it
- Physical deletion for LGPD-mandated account removal (after grace period)

---

### ADR-005 — Marketplace Integration Contracts

Violation signals:

- A marketplace adapter that does not implement all methods of the `MarketplaceAdapter` interface (`fetchOrders`, `fetchFinancials`, `refreshToken`, `handleWebhook`)
- Raw marketplace API response objects leaking beyond the adapter module into Domain or Presentation layers
- Marketplace sync performed in-request (synchronous) instead of via BullMQ scheduled job
- Full resync triggered automatically instead of incremental sync
- Missing retry logic with exponential backoff for transient HTTP errors (429, 500, 502, 503)
- Token refresh triggered reactively (after failure) instead of preemptively (before expiration)
- Marketplace commission rates hardcoded inside adapter code instead of the configurable registry
- Adapter silently fabricating or estimating data when the marketplace API returns `NOT_AVAILABLE`
- Webhook endpoint processing payload synchronously instead of enqueuing to BullMQ
- Webhook processed without signature verification
- Missing idempotency check (event ID deduplication) in webhook processing

Not a violation:

- Full resync triggered manually by the user or on initial marketplace connection
- Adapter returning `NOT_AVAILABLE` for unsupported data fields (this is correct behavior)

---

### ADR-006 — Financial Engine: Calculations & Reconciliation

Violation signals:

- Monetary values stored or calculated using floating-point types instead of integers (cents/centavos)
- Net profit margin calculation missing any component: revenue, marketplace fees, shipping costs, or product cost
- Reconciliation producing a status other than the defined set: `MATCHED`, `UNMATCHED_SALE`, `UNMATCHED_PAYMENT`, `AMOUNT_MISMATCH`
- KPIs computed on-the-fly in the frontend instead of server-side with Redis caching
- Alert thresholds hardcoded globally instead of configurable per merchant
- Alert dispatched without a preceding sync cycle completion
- A computed financial value that cannot be traced back to its source data (order IDs, payment IDs, fee records)

Not a violation:

- Monetary values formatted to decimal for display purposes in the frontend (conversion from integer)
- Merchant-provided cost data being `null` when not yet entered (margin calculation shows "incomplete" state)

---

### ADR-007 — Authentication, Authorization & LGPD Compliance

Violation signals:

- JWT access token with lifetime exceeding 15 minutes
- Refresh token stored in localStorage instead of HTTP-only secure cookie
- Owner account without mandatory 2FA enforcement
- Role check implemented as conditional logic inside a service instead of a NestJS Guard
- Sensitive data transmitted without TLS 1.2+ or stored at rest without AES-256 encryption
- Critical action (login, logout, role change, data export, marketplace connect/disconnect) missing audit log entry
- Audit log entry missing any required field: user ID, action type, timestamp, IP address, affected resource
- Audit log record modified or deleted (must be append-only)
- User registration without explicit LGPD consent capture
- Password change or 2FA reset that does not invalidate all existing refresh tokens
- Auth endpoints (login, register, password reset) without rate limiting
- Reuse of a rotated refresh token that does not invalidate the entire token family
- Password stored with bcrypt cost factor below 12

Not a violation:

- Access token expiring before 15 minutes (shorter is acceptable)
- Assistant role having read-only access to dashboard and reports

---

### ADR-008 — UI & Dashboard Standards

Violation signals:

- UI component not using shadcn/ui when shadcn/ui provides equivalent functionality
- Inline styles, CSS modules, or styled-components used instead of Tailwind CSS utility classes
- Charts or data visualizations using a library other than Recharts
- Dashboard page not responsive across desktop (≥1024px), tablet (768px–1023px), and mobile (<768px)
- Home panel (KPIs) exceeding 3-second load time
- Advanced filter state not preserved in URL query parameters
- Loading state using a spinner instead of skeleton components
- Error state displaying raw error objects or stack traces
- Hardcoded color hex values or pixel sizes instead of CSS custom properties (design tokens)
- Dashboard route modules loaded eagerly in the initial bundle instead of lazy-loaded via `React.lazy()` + `Suspense`
- User-facing text strings hardcoded inline in components instead of externalized to a centralized locale/constants file

Not a violation:

- Custom component created when shadcn/ui genuinely does not provide the needed functionality
- Global CSS limited to Tailwind `@layer` directives and CSS variable definitions
- D3 used for edge-case chart types that Recharts cannot handle (must be documented)

---

### ADR-009 — Testing Strategy

Violation signals:

- Domain-layer service (financial engine, reconciliation, KPI) without unit tests
- Marketplace adapter without integration tests covering data normalization and error handling
- Missing contract test verifying adapter output conforms to `MarketplaceAdapter` interface
- Test hitting a real marketplace API instead of using mocked responses
- Mock fixtures not stored in `__fixtures__/` directories
- Test file not co-located with the code it tests
- Financial engine module with less than 90% line coverage
- No root-level `npm test` command that runs all test suites

Not a violation:

- No global coverage threshold enforced outside the financial engine module
- End-to-end tests limited to the three critical flows (marketplace connection, dashboard load, report export)

---

### ADR-010 — Reports & Data Export

Violation signals:

- Report generated server-side when data has fewer than 1,000 rows (should be client-side)
- Client-side report generation attempted for 1,000+ rows (should be server-side async)
- Report missing header: merchant name, report period, generation timestamp, marketplace filter
- Financial values in report not matching dashboard values (different calculation paths)
- Report file stored without RLS policy (accessible by other tenants)
- Export action not recorded in audit log
- Server-generated report download link without expiration

Not a violation:

- Client-side generation for datasets near the 1,000-row boundary (threshold is a guideline, not a hard rule)

---

### ADR-011 — Observability & Backups

Violation signals:

- Backend log entry not in structured JSON format
- Log entry missing required fields: timestamp, log level, request ID, module name, message
- Missing `/health` endpoint or health endpoint not checking database, Redis, and last sync timestamps
- Sync failure not tracked per marketplace (last sync time, records synced, errors)
- Three consecutive sync failures for the same marketplace without triggering an alert
- Missing dead-letter queue configuration on BullMQ job queues
- Failed BullMQ job not retried 3 times before moving to dead-letter queue
- Health endpoint exposing sensitive internal state to unauthenticated callers

Not a violation:

- `debug` log level disabled in production
- Manual backup/export limited to Owner role

---

### ADR-012 — Error Handling & Resilience

Violation signals:

- Marketplace adapter without circuit breaker implementation
- Non-transient error (400, 401, 403, 404) being retried
- Dashboard showing error page or empty state when a single marketplace circuit is OPEN (should show cached data with "last updated" indicator)
- Error response returning raw stack trace to the client
- Custom error class not extending the standardized error hierarchy (`AppError`)
- Frontend data-fetching component missing any of the three states: loading, success, error
- Failed BullMQ sync job blocking subsequent sync cycles
- `ExternalServiceError` logged without marketplace name, endpoint, HTTP status, and retry count

Not a violation:

- Circuit breaker thresholds tuned differently per marketplace (5 failures / 60s are defaults)
- Cached data displayed during outage with clear staleness indicator

---

### ADR-013 — Environment & Secrets Management

Violation signals:

- `.env` file, secrets, or credentials committed to version control
- Missing `.env.example` alongside a `.env` file
- Environment variables not validated at application startup via zod schema
- Application starting successfully with missing or malformed required environment variables
- Marketplace OAuth tokens stored in plain text (must be AES-256 encrypted in database)
- JWT signing secret shorter than 256 bits (32 bytes)
- Frontend environment variable not prefixed with `VITE_`
- Frontend environment variable containing a secret (API keys, database credentials, JWT secrets)
- CI/CD pipeline logging or echoing secret values
- `.env` file deployed directly to production (must use platform secrets manager)

Not a violation:

- `.env.example` with placeholder values committed to version control (this is expected)
- Public configuration (API base URL, feature flags) in frontend env vars

---

### ADR-014 — Backend API Design (front↔back contracts)

Violation signals:

- API endpoint not following RESTful naming (nouns for resources, HTTP verbs for actions)
- Successful response not wrapped in standardized envelope (`{ "data": ..., "meta": ... }`)
- Error response not wrapped in standardized envelope (`{ "error": { "code": ..., "message": ..., "details": ... }, "meta": ... }`)
- List endpoint without cursor-based pagination
- API endpoint outside the `/api/v1/` version prefix
- Request validation using a schema not from `packages/shared`
- Date/time value not in ISO 8601 UTC format
- Monetary value returned as float instead of integer (cents) with `currency` field
- API endpoint missing from OpenAPI spec
- CORS allowing wildcard origins in production
- API endpoint without rate limiting
- Response missing `requestId` in meta
- Error response exposing internal details: stack traces, database column names, internal service names

Not a violation:

- Different rate limits per endpoint (stricter for auth, looser for reads)
- `204 No Content` responses without envelope (no body expected)

---

### ADR-015 — Multi-tenancy Isolation

Violation signals:

- A Prisma query on a tenant-scoped table without `tenantId` in the `where` clause
- A service method that reads `tenantId` from a DTO or request body parameter instead of from the authenticated user context (`req.user.tenantId`)
- A Redis key set without a `tenantId` segment for data that belongs to a specific tenant
- A new Prisma model for tenant-scoped data that lacks a `tenantId` column
- A new Prisma model for tenant-scoped data without a corresponding Supabase RLS policy
- A cross-tenant query introduced without a dedicated ADR covering that access pattern

Not a violation:

- Infrastructure Redis keys (circuit breaker state, BullMQ job metadata) without `tenantId` — these are global by design
- Admin endpoints gated by `role: OWNER` that still filter by the authenticated user's own `tenantId`

---

### ADR-016 — Email & In-App Notifications

Violation signals:

- Email sent inline inside an HTTP request handler (without BullMQ enqueueing), except when `EMAIL_DRY_RUN=true` in development
- A provider-specific email SDK imported directly in application code instead of using `nodemailer`
- An email template containing business logic (calculations, data conditionals) instead of receiving pre-formatted data
- `sendMail` call without a `text` (plain-text) field alongside the HTML body
- A `Notification` record created without `tenantId` (violates ADR-015)
- An email sent from a provider domain (e.g., `@smtp-brevo.com`) in production instead of the owned domain
- Notification polling interval set below 15 seconds without documented justification

Not a violation:

- `EMAIL_DRY_RUN=true` logging email content to console in development instead of sending
- Notifications without a corresponding email (in-app only) — this is the default for operational alerts in the MVP
- Polling interval adjusted by feature flag during an active incident

---
