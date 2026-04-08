# StockBoard — Roadmap MVP

> **Objetivo:** Dashboard funcional com 2 marketplaces (ML + Shopee), financeiro, auth, UI navegavel.
> **Demo:** Dados seed realistas no banco. Fluxo 100% real: login → JWT → API → Prisma → dashboard.

---

## Semanas 1–5 — ✓ COMPLETAS

### Semana 1 — Fundacao + Auth
Monorepo (apps/api, apps/web, packages/shared), CI, ESLint/Prettier/Husky/commitlint, NestJS+Fastify, Vite+React+Tailwind+shadcn, Prisma schema base (User, Tenant, MarketplaceConnection), auth completa (register, login, JWT access+refresh, Passport, Guards RBAC, Zustand store, telas login/register, layout shell, protected routes).

### Semana 2 — Mercado Livre Adapter + APIs REST
MarketplaceAdapter interface (4 metodos), tipos normalizados, schema de negocio (Order, OrderItem, Payment, Fee), Redis module (namespaces tipados, TTL), BullMQ sync-queue (retry 3x, dead-letter), endpoints REST (orders cursor pagination, payments, connections), ML adapter completo (OAuth, fetchOrders, fetchFinancials, webhook HMAC+dedup, sync cron 30min, AES crypto), 47 testes (contract + integration).

### Semana 3 — Shopee Adapter + Financial Engine
Shopee adapter (OAuth HMAC, escrow, webhook, sync incremental), financial engine (MarginService centavos, ReconciliationService 4 status, KpiService + Redis cache), seed script (~200 orders, ~180 payments, ~400 fees, PRNG deterministico), unit tests auth.

### Semana 4 — Dashboard UI
Design system + TanStack Query + Recharts. 4 paginas paralelas: Dashboard home (KPI cards, charts, comparativo), Orders (cursor pagination, filtros URL, detail drawer), Reconciliation (summary cards, status badges), Connections (marketplace cards, circuit breaker pill, connect sheet). CSV/PDF export, ErrorBoundary, Toast.

### Semana 5 — Hardening + Reports + E2E
PrismaService typed delegates, AuditLog schema, Health endpoint (DB+Redis+sync timestamps), AppError hierarchy + AllExceptionsFilter, rate limiting (@nestjs/throttler), audit log interceptor, LGPD endpoints (export+soft-delete), circuit breaker real (CLOSED→OPEN→HALF_OPEN), BaseAdapter+BaseAuthService, Swagger, Playwright E2E (3 suites, 12 testes), layout redesign (topbar+sidebar flutuante), Supabase RLS migration, failed-login audit logging.

**Decisoes pragmaticas:** RLS implementado | Adapter refactor escopo reduzido (so BaseAdapter+BaseAuthService) | Alertas simplificados (log, sem UI) | OpenAPI minimo (@ApiTags+@ApiOperation) | LGPD soft-delete+export (cron removido no MVP)

### Itens adiados ao backlog
BaseOrdersPersistence+BaseWebhookService | Alertas com UI admin | LGPD cron hard-delete 30d

---

## Semana 6 — User Management + Settings + UI Polish ◐ EM ANDAMENTO

### Fase 1 — Backend: Users Module ✓ COMPLETA

| Tarefa | Status |
|---|---|
| Campo `name` no User, model `EmailChangeRequest`, novas AuditActions (PASSWORD_CHANGE, EMAIL_CHANGE_*, USER_INVITE, USER_REMOVE) | ✓ `662c412` |
| UsersService+Controller: profile, org management (OWNER only), email change 2-step, hardDeleteMe cascade, invite, changeRole | ✓ `f11cfdb` |
| LgpdCleanupService removido — hard-delete on-demand via UsersService | ✓ `cd9c463` |

### Fase 2 — Frontend: Settings + Dashboard Polish ✓ COMPLETA

| Tarefa | Status |
|---|---|
| SettingsLayout (6 tabs lazy) + AccountPage + OrganizationPage funcionais | ✓ `939e97e` |
| 4 settings placeholders: Preferences, Notifications, Security, Billing | ✓ `939e97e` |
| Sparkline area charts nos KPI cards + Revenue trend chart 30d | ✓ `a03021c` `ad3f911` |
| SupportModal + Notification panel na Topbar | ✓ `ad3f911` |
| Tema dark removido (transicao nao definida) | ✓ pendente commit |
| Donut chart expandido: breakdown fees/impostos/lucro por marketplace | ✓ pendente commit |

### Fase 3 — Proximos passos

| # | Tarefa | Tipo | Agent |
|---|---|---|---|
| 1 | **Backend log viewer** — endpoint `/api/v1/logs` que retorna logs recentes estruturados (ultimo sync, erros, circuit breaker state) para o frontend exibir em painel admin | Feature | `data-layer` + `ui` |
| 2 | **Limpar logs ruidosos** — sync processor loga demais quando circuit breaker esta OPEN; reduzir a 1 log por ciclo em vez de N por job. Health endpoint logs excessivos | Fix | `integrations` |
| 3 | **Fix circuit breaker stuck-OPEN** — recordFailure() em OPEN atualiza lastFailureTime impedindo transicao para HALF_OPEN; remover esse refresh | Fix | `integrations` |
| 4 | Settings > Security: sessoes ativas, log de auditoria visivel | Feature | `ui` + `security` |
| 5 | Settings > Preferences: idioma, timezone, formato de moeda | Feature | `ui` |
| 6 | Dashboard: filtros de periodo globais (7d, 30d, 90d, custom) com persistencia URL | Polish | `ui` |
| 7 | Dashboard: tooltips e interatividade nos charts | Polish | `ui` |
| 8 | Sidebar: badges de contagem (pedidos pendentes, alertas) | Polish | `ui` |
| 9 | Mobile responsiveness audit (settings pages + modals) | Polish | `ui` |
| 10 | Testes unitarios UsersService + E2E settings account flow | Testes | `test-engineer` |
| 11 | Extrair componentes duplicados (RoleBadge, sanitize, FieldError) de AccountPage/OrganizationPage | Refactor | `ui` |

### Debito tecnico

| # | Item | Severidade | Status |
|---|---|---|---|
| 1 | Circuit breaker stuck-OPEN (lastFailureTime refresh em OPEN) | Media | Fase 3 #3 |
| 2 | Logs ruidosos do SyncProcessor em circuit breaker OPEN | Media | Fase 3 #2 |
| 3 | RoleBadge/sanitize/FieldError duplicados | Baixa | Fase 3 #11 |
| 4 | LGPD cron hard-delete automatico removido | Media | Backlog |

---

## Historico de Commits (resumo)

| Semana | Commits | Destaques |
|---|---|---|
| 0 | `2626ba2` `93b7f14` | Repo criado, estrutura inicial |
| 1 | `c1d1476`→`1f6500c` (7) | Monorepo, CI, auth stack, layout shell |
| 2 | `5a49dfb`→`1383546` (10) | MarketplaceAdapter, schema negocio, Redis/BullMQ, ML adapter, 47 testes |
| 3 | `b636d91`→`c09411a` (5) | Shopee adapter, financial engine, seed, auth tests |
| 4 | `60d07c9`→`58292c1` (8) | 4 paginas dashboard, design system, reconciliation endpoint |
| 5 | `4a8b418`→`3758bde` (11) | Hardening, circuit breaker real, E2E, layout redesign, RLS |
| 6 | `662c412`→`ad3f911` (6) | UsersModule, settings, sparklines, support modal |

**Metricas:** 50 commits | 119 testes unit/integration | 12 E2E | 11 modulos backend | 11 paginas frontend

---

## Backlog Pos-MVP

| Prioridade | Item | Notas |
|---|---|---|
| P1 | Adapter Amazon SP-API | — |
| P1 | Adapter Magazine Luiza | — |
| P1 | LGPD cron hard-delete 30d | Removido no MVP; so on-demand |
| P2 | 2FA TOTP Owner | Settings > Security placeholder existe |
| P2 | Server-side PDF >1k rows | — |
| P2 | Alertas configuraveis + AlertConfig table | Defaults hardcoded com log |
| P2 | Email service real | Substitui mailto/console.log |
| P3 | Dashboard mobile-optimized | — |
| P3 | i18n (PT-BR, EN) | — |
| P3 | Deploy pipeline (Vercel + Railway) | — |
| P3 | BaseOrdersPersistence + BaseWebhookService | Extrair com Amazon/Magalu |
| P3 | Stripe/billing integration | Placeholder existe |
