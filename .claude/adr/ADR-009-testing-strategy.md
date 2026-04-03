# ADR-009 — Testing Strategy

## Status

**Accepted**

## Context

StockBoard processes financial data — margin calculations, payment reconciliation, and KPI computations — where bugs have direct monetary impact on merchants. The system also integrates with four external marketplace APIs that can change without notice. A comprehensive testing strategy is essential to catch regressions before they reach production, validate financial accuracy, and ensure adapters conform to their contracts.

## Decision

Adopt a layered testing strategy with unit tests for business logic, integration tests for adapters and database interactions, contract tests for marketplace API conformance, and end-to-end tests for critical user flows.

### Rules

1. **Unit tests** are mandatory for all Domain-layer services (financial engine, reconciliation, KPI calculations). Each financial calculation function must have tests covering: normal cases, edge cases (zero values, negative values, null inputs), and precision verification (integer arithmetic).
2. **Integration tests** are mandatory for all marketplace adapters. These tests must verify data normalization, error handling for common API failures (429, 500, timeout), and token refresh flows.
3. **Contract tests** must validate that each marketplace adapter produces output conforming to the `MarketplaceAdapter` interface. If an adapter passes contract tests, it is guaranteed to work with the Domain layer.
4. **End-to-end tests** must cover the three most critical user flows: (a) marketplace connection and initial sync, (b) dashboard home panel loading with KPIs, (c) financial report generation and export.
5. Marketplace API calls in tests must be mocked — tests must never hit real marketplace APIs. Mock responses must be based on real API response samples stored in `__fixtures__/` directories.
6. Test files must be co-located with the code they test using the `.spec.ts` (unit) and `.e2e-spec.ts` (e2e) naming conventions.
7. The test runner is Vitest for the frontend and Jest for the NestJS backend (NestJS's native test setup).
8. Code coverage must be measured but no minimum threshold is enforced at the project level. Coverage thresholds are enforced only for the financial engine module (minimum 90% line coverage).
9. Tests must be runnable via a single root-level command: `npm test` (all tests), `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`.

## Consequences

### Positive

- Financial calculation bugs are caught before deployment — protecting merchant trust
- Contract tests guarantee adapter interchangeability (supports ADR-002 Adapter pattern)
- Mocked marketplace APIs make tests fast, deterministic, and CI-friendly
- Co-located test files make it easy to find and maintain tests alongside the code

### Negative

- Maintaining mock fixtures for four marketplace APIs is ongoing effort — fixtures must be updated when API formats change
- Integration tests with Supabase require a test database or Docker setup, adding CI complexity
- No enforced global coverage threshold may lead to under-tested areas outside the financial engine

### Risks

- Mock fixtures may drift from real API responses, giving false confidence
- End-to-end tests may become flaky if they depend on timing or external state
- The financial engine 90% coverage threshold may slow down development if taken too rigidly

## References

- [Testing Trophy — Kent C. Dodds](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- [NestJS Testing Documentation](https://docs.nestjs.com/fundamentals/testing)
- [Vitest Documentation](https://vitest.dev/)
- [Contract Testing — Martin Fowler](https://martinfowler.com/bliki/ContractTest.html)
- StockBoard Requirements: RF-004 (margin accuracy), RF-005 (reconciliation accuracy), RF-007 (KPI accuracy)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
