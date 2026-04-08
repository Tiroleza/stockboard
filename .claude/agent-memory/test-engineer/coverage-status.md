---
name: Coverage Status
description: Known test coverage state per module as of initial e2e setup
type: project
---

As of 2026-04-06, test infrastructure state:

- **Unit tests (backend, Jest):** Not yet audited — no test files observed in api/ during e2e setup session
- **Integration tests (adapters):** Not yet audited
- **Contract tests:** Not yet audited
- **E2E tests (Playwright):** Three critical-flow specs created (see e2e-setup.md)
- **Financial engine coverage:** Not verified — ADR-009 requires 90% line coverage; needs audit

**How to apply:** Before any feature work, run `cd api && npm test` to check current backend coverage. The financial engine at 90% is a hard ADR-009 requirement — flag immediately if below threshold.
