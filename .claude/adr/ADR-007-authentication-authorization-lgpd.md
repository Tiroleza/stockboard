# ADR-007 — Authentication, Authorization & LGPD Compliance

## Status

**Accepted**

## Context

StockBoard handles sensitive financial data from multiple marketplaces, including revenue figures, profit margins, and payment reconciliation details. The system must support two user roles — Owner and Administrative Assistant (RF-009) — with different access levels. Brazilian data protection law (LGPD) requires explicit consent, data minimization, and the right to deletion. Requirements RNF-004 (encryption), RNF-005 (2FA), RNF-008 (LGPD), and RNF-012 (audit logs) establish the security baseline.

## Decision

Implement JWT-based authentication with refresh tokens, two-factor authentication, Role-Based Access Control (RBAC) with two profiles, and LGPD-compliant data handling practices.

### Rules

1. Authentication must use JWT access tokens (short-lived, 15 minutes) and refresh tokens (long-lived, 7 days, stored in HTTP-only secure cookies). Access tokens are never stored in localStorage.
2. Two-Factor Authentication (2FA) via TOTP (e.g., Google Authenticator) must be available for all users and mandatory for the Owner role (RNF-005).
3. RBAC must enforce exactly two roles: `OWNER` (full access to all data and settings) and `ASSISTANT` (read-only access to dashboard and reports, no access to billing, user management, or marketplace credentials).
4. Role checks must be implemented as NestJS Guards applied at the controller level — never as conditional logic inside services.
5. All data in transit must use TLS 1.2 or higher. All sensitive data at rest (marketplace tokens, financial records) must be encrypted with AES-256 (RNF-004).
6. Audit logs must be recorded for all critical actions: login, logout, failed login attempts, role changes, data exports, marketplace connection/disconnection, and financial data modifications (RNF-012).
7. Audit logs must be immutable (append-only table) and include: user ID, action type, timestamp, IP address, and affected resource.
8. LGPD compliance requires: explicit user consent at registration, data minimization (collect only what is needed), user right to export their data (data portability), and user right to request account and data deletion (RNF-008).
9. Account deletion must cascade to all associated data (orders, financials, marketplace connections) and must be irreversible. A 30-day grace period with soft-delete is recommended before permanent deletion.
10. Password storage must use bcrypt with a minimum cost factor of 12.
11. Password changes and 2FA resets must invalidate all existing refresh tokens for that user — forcing re-authentication on all devices.
12. Authentication endpoints (login, register, password reset, 2FA verify) must be rate-limited: maximum 5 failed attempts per IP per 15-minute window. After exceeding the limit, the IP is temporarily blocked with HTTP 429 and a `Retry-After` header.
13. Refresh token rotation must be enforced: each time a refresh token is used, a new one is issued and the old one is invalidated. Reuse of an already-rotated refresh token must invalidate the entire token family (detecting token theft).

## Consequences

### Positive

- JWT + refresh token pattern enables stateless authentication with secure token rotation
- Mandatory 2FA for Owners protects the most sensitive access level
- NestJS Guards provide declarative, testable authorization at the route level
- Audit logs satisfy RNF-012 and provide forensic capability
- LGPD compliance builds user trust and avoids legal penalties
- Auth rate limiting prevents brute force and credential stuffing attacks
- Refresh token rotation with family detection catches token theft in real time

### Negative

- 2FA adds friction to the Owner login experience
- Audit log volume may grow significantly — requires retention policy and archival strategy
- LGPD deletion cascade is complex and must be thoroughly tested
- Refresh token rotation requires server-side token family tracking (Redis or database), adding state to an otherwise stateless auth flow

### Risks

- JWT secret compromise would invalidate all sessions — requires secret rotation capability
- Refresh token theft (if cookie security is misconfigured) could lead to session hijacking
- LGPD interpretation evolves — legal review may be needed as the law matures

## References

- [OWASP JWT Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [LGPD — Lei Geral de Proteção de Dados (Lei nº 13.709/2018)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [NestJS Guards Documentation](https://docs.nestjs.com/guards)
- StockBoard Requirements: RF-009 (user roles), RNF-004 (encryption), RNF-005 (2FA), RNF-008 (LGPD), RNF-012 (audit logs)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
