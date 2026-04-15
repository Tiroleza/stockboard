# Pendentes — Backend Review

Documento de acompanhamento dos achados da revisão completa do backend em `api/`.
Data da review: **2026-04-13** · Branch: `feat/orders-phase-1-2`

---

## Score Global: **7.89 / 10**

| Pilar | Peso | Score | Status |
|---|---|---|---|
| Arquitetura & Camadas | 15% | 9.0 | ✅ |
| Conformidade ADR | 15% | 7.0 | ⚠️ |
| Segurança | 15% | 9.0 | ✅ (1 crítico) |
| Observabilidade | 12% | 6.0 | ⚠️ |
| Resiliência | 13% | 8.0 | ✅ |
| Data Layer | 12% | 9.0 | ✅ |
| API Contract | 10% | 9.0 | ✅ |
| Testabilidade | 8% | 5.0 | 🔴 |

---

## Pilares de Avaliação

1. **Arquitetura & Camadas** — Clean Architecture, separação de concerns, DI via NestJS
2. **Conformidade ADR** — Aderência às ADRs 001–017
3. **Segurança** — JWT, bcrypt, AES-256, audit logs, RLS, rate limiting
4. **Observabilidade** — Logs estruturados JSON, /health, sync tracking, requestId
5. **Resiliência** — Circuit breaker, retry/backoff, error hierarchy, DLQ
6. **Data Layer** — Prisma, migrations, RLS, Redis TTLs, soft-delete, tenantId
7. **API Contract** — Envelope `{data, meta}`, /api/v1, cursor pagination, ISO 8601, cents
8. **Testabilidade & QA** — Coverage, unit/integration/contract tests, fixtures

---

## Top Findings

### 🔴 Crítico

- [ ] **#1 — CORS aberto em produção** `api/src/main.ts:33-36` (ADR-014)
  - `origin: true` permite qualquer domínio
  - **Fix:** substituir por `origin: process.env.CORS_ORIGINS?.split(',')` com validação zod em `env.validation.ts`

### 🟠 Alto

- [ ] **#2 — Cobertura de testes ~16%** (ADR-009)
  - 5 spec files para 32 services/controllers
  - Orders, Payments, Financial core sem testes
  - **Fix:** criar `orders.service.spec.ts`, `payments.service.spec.ts`, `reconciliation.service.spec.ts`, `kpi.service.spec.ts`
  - Meta: ≥70% global, ≥90% em `financial/*`

- [ ] **#3 — Logs não estruturados globalmente** `api/src/common/*` (ADR-011)
  - Apenas algumas instâncias com `{message, module}`
  - **Fix:** NestJS custom logger provider garantindo `{timestamp, level, module, requestId, userId, message}` em todo output

- [ ] **#4 — Shopee sem integration test** `api/src/modules/marketplace/adapters/shopee/` (ADR-005/009)
  - Apenas contract test existe
  - **Fix:** espelhar `mercadolivre.integration.spec.ts` com fixtures reais

### 🟡 Médio

- [ ] **#5 — Violação de encapsulamento Redis** `api/src/modules/logs/logs.controller.ts:43-44`
  - Acessa `redis['client']` (private)
  - **Fix:** expor método público `getCached(key)` em `RedisService`

- [ ] **#6 — `productCostCents` como proxy** `api/src/modules/financial/margin.service.ts:56-61` (ADR-004/006)
  - Derivado de `OrderItem.feeCents`; deixa margem "incomplete"
  - **Fix:** adicionar coluna `product_cost_cents` ao schema Prisma (migração backward-compatible); deprecar lógica proxy em 2 sprints

- [ ] **#7 — Retry/backoff não documentado** `api/src/modules/queue/sync.processor.ts:60-64` (ADR-012)
  - Delegado ao default do BullMQ
  - **Fix:** configurar explicitamente `attempts`, `backoff: { type: 'exponential', delay }`; documentar em comentário

- [ ] **#8 — DLQ não configurada** `api/src/modules/queue/sync.processor.ts` (ADR-011)
  - Failed jobs > 3 attempts somem silenciosamente
  - **Fix:** adicionar `onFailed` hook; criar listener DLQ que loga `{jobId, marketplace, error, timestamp}`

### 🟢 Baixo

- [ ] **#9 — Adapters Amazon/Magalu ausentes** (ADR-005)
  - Apenas enum `MarketplaceType` preparado
  - **Fix:** stubs implementando `MarketplaceAdapter` com `NOT_AVAILABLE`

- [ ] **#10 — Swagger não documenta envelopes** `api/src/main.ts:24-31` (ADR-014)
  - **Fix:** decorator `@ApiResponse` reutilizável para `{data, meta}` e `{error, meta}`

---

## Gaps Estruturais

- [ ] Amazon SP-API adapter — não implementado
- [ ] Magalu adapter — não implementado
- [ ] Email via Resend (ADR-016) — pós-MVP
- [ ] 2FA obrigatória para OWNER (ADR-007) — faltam colunas `twoFactorSecret`, `twoFactorEnabled`, TOTP service, backup codes
- [ ] BullMQ DLQ observabilidade — sem listener em failed jobs, sem alertas
- [ ] Middleware de structured logging global
- [ ] E2E tests — fluxo completo (connect → sync → KPI) não coberto
- [ ] Validação de OpenAPI/Swagger completa

---

## Quick Wins (ordenados por ROI)

1. **CORS fix** — ~1h — impacto crítico em segurança
2. **3 spec files críticos** — ~4h — OrdersService, PaymentsService, ReconciliationService (copy de `auth.service.spec.ts`)
3. **NestJS Logger customizado** — ~2h — interceptor global com `{module, requestId}`
4. **DLQ listener** — ~2h — `onFailed` hook em `SyncProcessor` logando em Redis
5. **Shopee integration test** — ~3h — mirror de ML
6. **Deprecar `productCostCents` proxy** — ~3h — migração Prisma + update MarginService
7. **Documentar retry/backoff** — ~1h — comentário em `QueueService` + link para ADR-012

---

## Plano de Ação Recomendado

### 🎯 Fase 1 — Segurança (1 semana)
- [ ] Remover `origin: true` de `main.ts`; usar `CORS_ORIGINS` env var
- [ ] Adicionar `CORS_ORIGINS` a `env.validation.ts` (zod)
- [ ] Auditar `.env.example` vs `.env`
- [ ] Rodar `npm run typecheck` + `npm run lint` em pre-commit hook

**Resultado:** zero CORS bypass risk em produção

### 🎯 Fase 2 — Testabilidade (1–2 semanas)
- [ ] `orders.service.spec.ts`
- [ ] `payments.service.spec.ts`
- [ ] `reconciliation.service.spec.ts`
- [ ] `kpi.service.spec.ts`
- [ ] `shopee.integration.spec.ts`
- [ ] CI falha se coverage `financial/*` < 90% ou global < 70%

**Resultado:** confiança em refactors; ADR-009 compliant

### 🎯 Fase 3 — Observabilidade (2–3 semanas)
- [ ] Custom NestJS Logger provider
- [ ] Interceptor global que injeta `{timestamp, level, module, requestId, userId}` em todos os logs
- [ ] BullMQ DLQ listener + estrutura de alertas (Slack/email)

**Resultado:** operação em produção viável; debug rápido em incidents

---

## Acompanhamento

- Atualize este arquivo marcando `[x]` conforme itens forem concluídos
- Ao fechar um item, referencie o commit hash: `- [x] #1 ... (abc1234)`
- Itens bloqueados: adicionar `🚫 BLOCKED:` com justificativa
