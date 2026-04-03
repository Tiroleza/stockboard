# ADR-013 — Environment & Secrets Management

## Status

**Accepted**

## Context

StockBoard manages OAuth credentials for four marketplaces (each with different token lifetimes), Supabase connection strings, Redis credentials, JWT signing secrets, and encryption keys. These secrets are critical — a leaked marketplace token grants full API access to a merchant's store, and a leaked JWT secret compromises all user sessions. The monorepo structure with multiple packages (api, web, shared) adds complexity to environment variable management. Secrets must be handled securely across development, staging, and production environments.

## Decision

Adopt a layered environment variable strategy with `.env` files for local development, a secrets manager for production, and strict rules to prevent accidental secret exposure.

### Rules

1. Secrets must never be committed to version control. The root `.gitignore` must include `*.env`, `.env.*`, and any secrets directory patterns.
2. Each workspace package must have its own `.env` file (`apps/api/.env`, `apps/web/.env`). Shared environment variables are not hoisted to the root — each package explicitly declares what it needs.
3. An `.env.example` file must exist alongside each `.env`, containing all required variable names with placeholder values (e.g., `SUPABASE_URL=your_supabase_url_here`). This file IS committed to version control.
4. Environment variables must be validated at application startup using zod schemas. If a required variable is missing or malformed, the application must fail fast with a clear error message — never start with undefined secrets.
5. Marketplace OAuth tokens (access tokens and refresh tokens) must be stored encrypted in the database (AES-256) — not in environment variables or plain text. Environment variables hold only the encryption key, not the tokens themselves.
6. JWT signing secrets must be at least 256 bits (32 bytes) and generated using a cryptographically secure random generator.
7. In production, secrets must be injected via the hosting platform's secrets manager (e.g., Railway secrets, Vercel environment variables, or a dedicated vault). Direct `.env` file deployment is forbidden in production.
8. Secrets rotation must be possible without application downtime. The application must support reading secrets from environment variables that can be hot-reloaded or support dual-key periods during rotation.
9. Frontend environment variables must be prefixed with `VITE_` (Vite convention) and must never contain secrets — only public configuration (API base URL, feature flags). Secrets are backend-only.
10. CI/CD pipelines must use encrypted secret storage (e.g., GitHub Actions secrets) and must never echo or log secret values.

## Consequences

### Positive

- Startup validation catches misconfiguration immediately — no silent failures from missing variables
- Encrypted token storage in database protects merchant marketplace access even if database is compromised
- `.env.example` files make onboarding frictionless — new developers know exactly what to configure
- Frontend secret restriction prevents accidental exposure in client bundles

### Negative

- AES-256 encryption/decryption of marketplace tokens adds processing overhead per API call
- Secrets rotation without downtime requires careful implementation (dual-key support)
- Multiple `.env` files across packages can be confusing to maintain

### Risks

- If the AES-256 encryption key (stored as env var) is compromised, all stored marketplace tokens are exposed
- Developer convenience may lead to `.env` files with real secrets being accidentally committed — pre-commit hooks should be configured
- Production secrets manager dependency ties deployment to specific hosting platform

## References

- [12-Factor App — Config](https://12factor.net/config)
- [OWASP Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
- [Vite Environment Variables](https://vitejs.dev/guide/env-and-mode.html)
- StockBoard Requirements: RNF-004 (encryption), StockBoard Viability Analysis: Section 5.4 (token validity)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
