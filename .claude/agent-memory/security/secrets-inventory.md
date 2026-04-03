---
name: Secrets Inventory
description: What environment variables exist, where they are validated, and what is encrypted at rest
type: project
---

## Validated at startup (api/src/config/env.validation.ts via zod)

| Variable | Requirement | Notes |
|---|---|---|
| NODE_ENV | enum: development/test/production | defaults to development |
| PORT | number | defaults to 3000 |
| DATABASE_URL | string, min 1 | required |
| JWT_SECRET | string, min 32 chars (256 bits) | signs access tokens |
| JWT_REFRESH_SECRET | string, min 32 chars (256 bits) | signs refresh tokens (separate secret) |
| REDIS_URL | optional | for Upstash Redis |
| SUPABASE_URL | optional | Supabase project URL |
| SUPABASE_SERVICE_KEY | optional | Supabase service role key |

## Secrets encrypted at rest (ADR-013 Rule 5)

- Marketplace OAuth tokens: must be AES-256 encrypted in DB — implementation pending in integrations module
- AES-256 encryption key: stored as env var (name TBD when integrations module is built, e.g., `ENCRYPTION_KEY`)

## .env.example

- Must exist at `api/.env.example` — not yet confirmed to exist (check before integration review)
