# ADR-012 — Error Handling & Resilience

## Status

**Accepted**

## Context

StockBoard depends on four external marketplace APIs that can fail independently at any time — rate limiting (HTTP 429), server errors (500/502/503), network timeouts, token expiration, and breaking API changes. If one marketplace API goes down, the entire dashboard should not break. The viability analysis identified rate limits, breaking changes, and token validity as the top three integration risks. The system must degrade gracefully and recover automatically when external services become available again.

## Decision

Implement a resilience layer with circuit breakers, retry policies, graceful degradation, and standardized error handling across the entire application.

### Rules

1. Every marketplace adapter must implement a circuit breaker pattern with three states: `CLOSED` (normal), `OPEN` (failing — stop calling the API), `HALF-OPEN` (testing recovery). Circuit opens after 5 consecutive failures, attempts recovery after 60 seconds.
2. Transient errors (HTTP 429, 500, 502, 503, ETIMEDOUT, ECONNRESET) must be retried with exponential backoff: 1s, 2s, 4s — maximum 3 retries. Non-transient errors (400, 401, 403, 404) must not be retried.
3. When a marketplace circuit is OPEN, the dashboard must display cached data with a clear "Last updated: X minutes ago" indicator for that marketplace — never show an error page or empty state.
4. All errors must be classified into a standardized error hierarchy: `AppError` (base), `ValidationError`, `AuthenticationError`, `AuthorizationError`, `ExternalServiceError`, `NotFoundError`. Each error class includes: HTTP status code, error code string, user-friendly message, and internal debug message.
5. NestJS Exception Filters must catch all errors globally. Unhandled errors must never return raw stack traces to the client — they are logged at `error` level and return a generic "Internal Server Error" to the frontend.
6. The frontend must handle three response states for every data-fetching component: `loading` (skeleton), `success` (data), `error` (user-friendly message with retry button). TanStack Query's `isLoading`, `isError`, `isSuccess` states must be used consistently.
7. BullMQ sync jobs that fail all retries must be moved to a dead-letter queue and generate an alert (see ADR-011, Rule 9). They must not block subsequent sync cycles.
8. Rate limit budgets must be tracked per marketplace using Redis counters. If a budget is 80% consumed, sync frequency must be automatically reduced (backpressure) until the rate limit window resets.
9. All `ExternalServiceError` occurrences must be logged with: marketplace name, endpoint called, HTTP status, response body (truncated to 1KB), and retry count.

## Consequences

### Positive

- Circuit breakers prevent cascading failures — one marketplace outage does not affect others
- Graceful degradation with cached data means the dashboard is always usable
- Standardized error hierarchy makes error handling consistent and predictable across the codebase
- Rate limit backpressure prevents API bans
- Dead-letter queues ensure no sync job is silently lost

### Negative

- Circuit breaker state management adds complexity to each adapter
- Cached data during outages may be stale — merchants must understand the "last updated" indicator
- Error classification requires upfront design and discipline to use consistently

### Risks

- Circuit breaker thresholds (5 failures, 60s recovery) may need tuning per marketplace based on real-world failure patterns
- Extended marketplace outages (hours) may result in significantly stale cached data
- Retry storms across multiple merchants hitting the same marketplace could compound rate limit issues

## References

- [Circuit Breaker Pattern — Martin Fowler](https://martinfowler.com/bliki/CircuitBreaker.html)
- [Exponential Backoff — AWS Architecture Blog](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [NestJS Exception Filters](https://docs.nestjs.com/exception-filters)
- [TanStack Query — Error Handling](https://tanstack.com/query/latest/docs/framework/react/guides/queries)
- StockBoard Viability Analysis: Section 5 — Risks (rate limits, breaking changes, token validity)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
