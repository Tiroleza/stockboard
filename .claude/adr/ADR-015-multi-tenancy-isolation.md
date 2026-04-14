# ADR-015 — Multi-tenancy Isolation

## Status

**Accepted**

## Context

StockBoard is a multi-tenant SaaS where each merchant (Tenant) owns their data in full isolation. Today the isolation relies on three mechanisms that have grown organically without a unified rule:

1. **JWT payload** — `tenantId` is embedded at login and carried on every request.
2. **Application-layer filtering** — services receive `tenantId` as an explicit parameter and include it in every Prisma query (`where: { tenantId }`).
3. **Supabase RLS** — row-level security policies block cross-tenant reads/writes at the database level.

No ADR formally defines which mechanism is the *authority*, how `tenantId` flows through each architectural layer, or what the rules are for Redis namespacing and admin access. As new marketplace adapters (Amazon, Magalu) and new modules (email, notifications, alerts) are added, this gap becomes a cross-cutting risk.

## Decision

### 1. Tenant context propagation

The canonical source of `tenantId` is the **JWT payload**, validated by `JwtStrategy` (passport). After authentication, the resolved user object `{ id, tenantId, role }` is available on `req.user` throughout the NestJS request lifecycle.

Rules:
- `tenantId` must be extracted from `req.user.tenantId` in the controller and passed explicitly as a parameter to every service method that touches tenant-scoped data.
- Services must **never** accept `tenantId` from the request body or query string — it must come from the authenticated context only.
- `tenantId` must be present in every Prisma query that touches a tenant-scoped table (`where: { tenantId }` or through a relation that implies tenant ownership).

### 2. Defense-in-depth: two independent layers

| Layer | Role | Failure mode if missing |
|---|---|---|
| Application (service-level `tenantId` filter) | First line: fast-fail, visible in code review | Cross-tenant leak if RLS misconfigured |
| Supabase RLS | Last line: database enforces isolation regardless of app bugs | App errors bypass without protection |

Neither layer alone is sufficient. RLS is never the *only* mechanism; application-level filtering is never assumed sufficient without RLS.

### 3. Redis key namespacing

All Redis keys for tenant-scoped data must follow the pattern:

```
{namespace}:{tenantId}:{...discriminators}
```

Examples:
```
oauth_token:{tenantId}:{marketplace}
kpi:{tenantId}:{period}
sync_state:{tenantId}:{marketplace}
notification:{tenantId}:{notificationId}
```

Keys without `tenantId` are only permitted for infrastructure-level data (health state, global circuit breaker state, job metadata) and must be documented with a comment.

### 4. Admin / cross-tenant access

There is no global admin role in the current model. If cross-tenant access is introduced in the future (e.g., a platform-owner role):
- It requires a dedicated ADR.
- It must use a separate code path, not bypass the `tenantId` filter in existing services.
- Every cross-tenant action must produce an audit log entry.

### 5. New modules checklist

When adding a new module (e.g., email, notifications, alerts), the author must verify:

- [ ] All Prisma models include `tenantId` and a corresponding RLS policy.
- [ ] Redis keys follow the `{namespace}:{tenantId}:...` pattern.
- [ ] No route accepts `tenantId` from the client (body, query, or headers).
- [ ] Service methods receive `tenantId` from `req.user`, not from DTO.

## Consequences

### Positive
- Consistent, auditable isolation pattern across all layers.
- New engineers and AI agents have a single document to reference before touching tenant-scoped code.
- RLS failures degrade gracefully — application layer still blocks leaks.

### Negative
- Slightly verbose service signatures (always carrying `tenantId` explicitly), but this is preferable to magic context objects that obscure data flow.

### Risks
- Existing code that does not yet pass `tenantId` to every query must be audited. This is low-risk today (the pattern is already consistent) but must be enforced via code review and the detection signatures below.

## Detection Signatures

Violation signals:

- A Prisma query on a tenant-scoped table without `tenantId` in the `where` clause.
- A service method that reads `tenantId` from a DTO or request body parameter instead of from the authenticated user context.
- A Redis key set without `tenantId` segment for data that belongs to a specific tenant.
- A new Prisma model for tenant-scoped data that lacks a `tenantId` column.
- A new Prisma model for tenant-scoped data without a corresponding Supabase RLS policy.
- A cross-tenant query introduced without a dedicated ADR covering that access pattern.

Not a violation:

- Infrastructure Redis keys (circuit breaker state, BullMQ job metadata) without `tenantId` — these are global by design.
- Admin endpoints gated by a `role: OWNER` guard that still filter by the authenticated user's own `tenantId`.

## References

- ADR-004 — Data Layer (tenant_id requirement on all domain entity tables)
- ADR-007 — Authentication & Authorization (JWT payload, RBAC)
- ADR-013 — Environment & Secrets Management

---

**Date:** 2026-04-09
**Author(s):** Tiroleza
