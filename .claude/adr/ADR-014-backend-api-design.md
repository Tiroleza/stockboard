# ADR-014 — Backend API Design (front↔back contracts)

## Status

**Accepted**

## Context

The StockBoard frontend (Vite + React SPA) communicates with the backend (NestJS + Fastify) exclusively via HTTP API. Without a standardized API design, each endpoint would evolve independently — different response shapes, inconsistent error formats, ad-hoc pagination, and unpredictable naming conventions. This makes frontend development fragile and makes future clients (React Native mobile app) harder to build. A well-defined API contract also enables better testing (ADR-009) and clearer agent boundaries.

## Decision

Adopt a RESTful API design with standardized response envelopes, consistent naming, pagination, and versioning — all documented via OpenAPI specification.

### Rules

1. All API endpoints must follow RESTful naming conventions: nouns for resources, HTTP verbs for actions. Example: `GET /api/v1/orders`, `POST /api/v1/marketplaces/:id/connect`, `DELETE /api/v1/users/:id`.
2. All successful responses must use a standardized envelope:
   ```json
   {
     "data": { ... },
     "meta": { "timestamp": "...", "requestId": "..." }
   }
   ```
3. All error responses must use a standardized envelope:
   ```json
   {
     "error": {
       "code": "VALIDATION_ERROR",
       "message": "User-friendly message",
       "details": [ ... ]
     },
     "meta": { "timestamp": "...", "requestId": "..." }
   }
   ```
4. All list endpoints must support cursor-based pagination with a consistent format:
   ```json
   {
     "data": [ ... ],
     "pagination": { "cursor": "...", "hasMore": true, "total": 150 },
     "meta": { ... }
   }
   ```
5. API versioning must use URL path prefix: `/api/v1/`. When breaking changes are needed, a new version `/api/v2/` is introduced while maintaining the previous version for a deprecation period.
6. Request validation must use zod schemas from `packages/shared` — the same schemas used by the frontend for form validation. This ensures frontend and backend validation rules are always in sync.
7. All endpoints must return appropriate HTTP status codes: `200` (success), `201` (created), `204` (no content), `400` (validation error), `401` (unauthenticated), `403` (unauthorized), `404` (not found), `429` (rate limited), `500` (internal error).
8. Date/time values must be returned in ISO 8601 format with UTC timezone. Monetary values must be returned as integers (cents) with a `currency` field (e.g., `{ "amount": 15990, "currency": "BRL" }`).
9. The API must be documented via OpenAPI 3.0 specification, auto-generated from NestJS decorators (`@nestjs/swagger`). The spec must be kept up to date with every endpoint change.
10. CORS must be configured to allow only the frontend origin in production. In development, `localhost` origins are allowed.
11. All API endpoints must be rate-limited to prevent abuse. Default limits: 100 requests per minute per authenticated user, 20 requests per minute per IP for unauthenticated endpoints. Rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`) must be included in every response.
12. Every request must be assigned a unique `requestId` (UUID v4) at the Fastify level via a request hook. This ID must be included in all log entries (ADR-011), error responses, and passed through to downstream services for end-to-end traceability.
13. API responses must never include internal implementation details: no stack traces, no database column names, no internal service names. Error `details` arrays may include field-level validation messages but nothing else.

## Consequences

### Positive

- Standardized envelopes make frontend data fetching predictable — TanStack Query hooks can be generic
- Shared zod schemas guarantee frontend and backend validate identically — no "works on frontend, fails on backend" scenarios
- OpenAPI spec enables auto-generated TypeScript client types, reducing manual type maintenance
- Cursor-based pagination handles large datasets efficiently without offset performance degradation
- Integer monetary values with currency field prevent floating-point display errors
- Backend rate limiting protects the system from abuse and ensures fair resource distribution across tenants
- Request ID traceability enables end-to-end debugging from frontend error to backend log entry
- Stripped internal details in error responses prevent information leakage to potential attackers

### Negative

- Standardized envelopes add verbosity to simple responses
- OpenAPI maintenance requires discipline — decorators must be kept in sync with actual behavior
- Cursor-based pagination is more complex to implement than offset-based
- Rate limiting requires Redis for distributed counter tracking, adding infrastructure dependency

### Risks

- API versioning may be premature for MVP — but the `/v1/` prefix costs nothing and prevents future migration pain
- Auto-generated OpenAPI spec may diverge from actual implementation if decorators are not maintained
- Shared zod schemas create a tight coupling between frontend and backend release cycles in the monorepo

## References

- [REST API Design Best Practices — Microsoft](https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design)
- [OpenAPI 3.0 Specification](https://swagger.io/specification/)
- [NestJS Swagger Documentation](https://docs.nestjs.com/openapi/introduction)
- [Cursor-based Pagination — Slack Engineering](https://slack.engineering/evolving-api-pagination-at-slack/)
- StockBoard Decision: Vite + React SPA consuming NestJS REST API, with future React Native expansion

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
