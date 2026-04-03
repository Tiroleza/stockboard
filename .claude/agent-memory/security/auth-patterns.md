---
name: Auth Module Patterns
description: Confirmed auth flow decisions for the NestJS JWT + Passport implementation in api/
type: project
---

## Token Lifecycle

- Access token: 15 min, signed with JWT_SECRET, payload `{ sub, tenantId, role }`
- Refresh token: 7 days, signed with JWT_REFRESH_SECRET (separate secret), stored as bcrypt hash in `user.refresh_token_hash`
- Refresh token delivered via HTTP-only cookie `refresh_token` (secure=true in prod, sameSite=lax, path=/, maxAge=7d)
- Access token returned in JSON response body — never set in cookie, never stored in localStorage

## Token Rotation & Family Theft Detection (ADR-007 Rule 13)

- On each `/auth/refresh`: bcrypt.compare incoming token against stored hash. If match: issue new pair, update hash. If no match (rotated token reuse): clear hash from DB and throw 401. If hash is already null: throw 401.
- `_generateTokens` is `async` (not `private`) so NestJS DI wiring works — it could be named `generateTokens` in future if needed.

## LGPD Consent (ADR-007 Rule 8)

- `RegisterDto` includes `lgpdConsent: z.literal(true)` — registration fails with 400 if not provided.
- **Why:** ADR-007 requires explicit consent capture at registration point.

## Password Hashing

- bcrypt cost factor: 12 (minimum per ADR-007 Rule 10)
- Constant-time comparison preserved: dummy hash used when user not found to prevent timing attacks / user enumeration.

## Guards Pattern (ADR-007 Rule 4)

- `JwtAuthGuard` wraps `AuthGuard('jwt')` — use at controller level, never inside services
- `RolesGuard` reads `@Roles(UserRole.OWNER)` metadata via Reflector — also controller-level only
- Both guards are provided AND exported from `AuthModule` so other modules can import `AuthModule` to use them

## Cookie Registration

- `@fastify/cookie` registered in `main.ts` via `app.register(fastifyCookie)` before `app.listen`
- Without this registration, `response.setCookie()` throws at runtime

## Global Prefix

- `app.setGlobalPrefix('api/v1')` set in `main.ts` — all routes are under `/api/v1/` (ADR-014)
- Auth routes resolve to `/api/v1/auth/register`, `/api/v1/auth/login`, etc.
