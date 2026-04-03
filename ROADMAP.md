# StockBoard — Roadmap MVP (6 Semanas)

> **Objetivo:** Dashboard funcional com 2 marketplaces (Mercado Livre + Shopee), financeiro basico, auth, e UI navegavel. Pronto para subir em producao quando decidirmos, mas sem deploy real.
>
> **Principio:** Os ADRs definem *como* implementar. Este roadmap define *o que* entregar e *em que ordem*. Quem executa consulta os ADRs para decisoes de implementacao.

---

## Semana 1 — Fundacao + Auth

Scaffold do monorepo e autenticacao funcional.

### Bloco 1 (paralelo — 3 subagents architect)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Setup `apps/api`: NestJS + Fastify + estrutura de modulos + `/health` | `architect` | API respondendo na porta 3000 |
| Setup `apps/web`: Vite + React + Router + Tailwind + shadcn/ui | `architect` | SPA rodando na porta 5173 |
| Setup `packages/shared`: workspace config + zod schemas base (User, Auth, enums) | `architect` | Pacote importavel por api e web |

**Done:** `npm run dev` na raiz sobe api + web simultaneamente.

### Bloco 2 (paralelo — apos scaffold existir)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Prisma schema base: User, Tenant, MarketplaceConnection + migrations | `data-layer` | DB rodando com tabelas base |
| `.env.example` + validacao zod no startup (api e web) | `data-layer` | App falha com mensagem clara se env invalido |
| Auth module: register, login, JWT access + refresh token | `security` | Endpoints `/auth/register`, `/auth/login`, `/auth/refresh` |
| Passport strategy + Guards RBAC (Owner/Assistant) | `security` | Decorator `@Roles()` funcionando |
| Telas de login e register | `ui` | Paginas `/login` e `/register` com formularios validados |
| Layout shell: sidebar, topbar, responsive | `ui` | Navegacao base da aplicacao |
| Protected routes + auth context (Zustand) | `ui` | Redirect para login se nao autenticado |

### Bloco 3 (sequencial — apos bloco 2)

| Tarefa | Agent | Entregavel |
|---|---|---|
| CI: `pr-check.yml` com build + lint + typecheck | `architect` | PR checks funcionando no GitHub |

### Adiado

| Item | Para quando | Razao |
|---|---|---|
| 2FA TOTP para Owner | Backlog pos-MVP | Complexidade alta, sem valor no MVP |
| Audit log table + middleware | Semana 5 (polish) | Nao bloqueia nenhum fluxo ate la |
| Supabase RLS policies | Semana 5 (hardening) | Filtro `WHERE tenant_id` no Prisma e suficiente; RLS mal configurada trava dev |
| Testes unitarios auth | Semana 3 (quando auth estabilizar) | Auth module vai mudar nas proximas semanas |

---

## Semana 2 — Mercado Livre Adapter + APIs REST

Primeiro marketplace integrado de ponta a ponta, com endpoints para o frontend consumir.

### Bloco 1 (paralelo)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Interface `MarketplaceAdapter` em `packages/shared` | `architect` | Contrato tipado com tipos normalizados (NormalizedOrder, NormalizedPayment, NormalizedFee) |
| Prisma schema de negocio: Order, OrderItem, Payment, Fee + migrations | `data-layer` | Tabelas de dados de negocio criadas |
| Redis setup: cache de tokens, last sync state, TTLs explicitos | `data-layer` | Upstash conectado e funcional |
| BullMQ setup: sync queue com retry + dead-letter queue | `data-layer` | Fila de jobs pronta para adapters usarem |
| Endpoints REST de leitura: `GET /orders`, `GET /payments`, `GET /marketplace/connections` | `architect` | Frontend tem de onde puxar dados (envelope padrao, paginacao) |

### Bloco 2 (sequencial — apos Bloco 1)

| Tarefa | Agent | Entregavel |
|---|---|---|
| ML OAuth 2.0: connect, disconnect, token refresh preemptivo | `integrations` | Endpoint `/marketplace/mercadolivre/connect` |
| ML `fetchOrders`: chamada API + normalizacao para schema interno | `integrations` | Pedidos ML salvos como Order normalizado |
| ML `fetchFinancials`: Mercado Pago + normalizacao de fees | `integrations` | Pagamentos e taxas normalizados |
| ML `handleWebhook`: verificacao de assinatura + enqueue BullMQ | `integrations` | Webhook idempotente funcionando |
| Sync job incremental via BullMQ (node-cron trigger) | `integrations` | Sync automatico rodando |
| Stub de circuit breaker (interface pronta, logica minima) | `integrations` | Preparado para implementacao real na semana 5 |

### Bloco 3 (apos adapter completo)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Contract tests: output ML adapter vs `MarketplaceAdapter` interface | `test-engineer` | Adapter validado contra contrato |
| Integration tests com fixtures mock (responses ML em `__fixtures__/`) | `test-engineer` | Cobertura de normalizacao e erros |

---

## Semana 3 — Shopee Adapter + Financial Engine

Dois tracks independentes em paralelo maximo.

### Track A: Shopee Adapter (paralelo)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Shopee OAuth 2.0: connect, disconnect, token refresh | `integrations` | Endpoint `/marketplace/shopee/connect` |
| Shopee `fetchOrders` + normalizacao para schema interno | `integrations` | Pedidos Shopee como Order normalizado |
| Shopee `fetchFinancials` + escrow details + normalizacao | `integrations` | Financeiro Shopee normalizado |
| Shopee `handleWebhook`: verificacao de assinatura + enqueue BullMQ | `integrations` | Webhook idempotente funcionando |
| Sync job incremental Shopee | `integrations` | Sync automatico rodando |
| Stub de circuit breaker Shopee (mesma interface do ML) | `integrations` | Preparado para semana 5 |

### Track B: Financial Engine (paralelo)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Servico de margem liquida: receita - fees - frete - custo (integer/centavos) | `financial-engine` | Calculo preciso sem floating point |
| Reconciliacao automatica: matching Order <-> Payment com status do ADR-006 | `financial-engine` | Status de reconciliacao por pedido |
| KPIs base: receita total, margem media, ticket medio, volume, taxa de match | `financial-engine` | Endpoint `/kpis` com dados consolidados |
| Redis cache para KPIs computados + invalidacao no sync | `data-layer` | KPIs servidos do cache |

### Track C: Testes (apos tracks A e B)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Contract tests + integration tests Shopee (fixtures em `__fixtures__/`) | `test-engineer` | Adapter Shopee validado contra contrato |
| Testes unitarios financial engine (meta: 90%+ line coverage) | `test-engineer` | Cobertura critica do modulo financeiro |
| Testes unitarios auth (modulo estabilizado desde semana 1) | `test-engineer` | Cobertura do modulo auth |

---

## Semana 4 — Dashboard UI

Todas as paginas em paralelo via subagents `ui` independentes (cada um edita apenas seus arquivos).

### Subagent ui-home

| Tarefa | Entregavel |
|---|---|
| KPI cards: receita, margem, ticket medio, volume | Cards com dados reais do endpoint `/kpis` |
| Graficos Recharts: receita por periodo, margem por marketplace | Charts responsivos com dados reais |
| Comparativo basico ML vs Shopee | Breakdown visual por marketplace |

### Subagent ui-orders

| Tarefa | Entregavel |
|---|---|
| Tabela de pedidos paginada + sortable | Tabela consumindo `GET /orders` |
| Filtros avancados: periodo, marketplace, status | Filtros persistidos na URL (query params) |
| Detalhe do pedido (drawer ou modal) | Visualizacao completa de um pedido |

### Subagent ui-reconciliation

| Tarefa | Entregavel |
|---|---|
| Tabela de reconciliacao com status visual (matched/unmatched/mismatch) | Status colorido por linha |
| Filtro por status de reconciliacao | Filtragem funcional |
| Resumo: % matched, total divergencias | Metricas de reconciliacao visiveis |

### Subagent ui-connections

| Tarefa | Entregavel |
|---|---|
| Cards de conexao ML + Shopee com status atual | Estado de cada marketplace |
| OAuth connect flow: botao → redirect → callback → sucesso | Conexao funcional de marketplace |
| Info de ultimo sync: timestamp, records synced, errors | Visibilidade do estado de sync |

### Regras transversais (todos os subagents seguem)

- Lazy loading via `React.lazy()` + `Suspense` em todas as rotas
- Design tokens (CSS custom properties) — sem hex hardcoded
- Responsivo: desktop, tablet, mobile conforme ADR-008
- Loading com skeleton, error com mensagem amigavel (conforme ADR-008)

---

## Semana 5 — Hardening + Reports + E2E

Tudo que foi adiado das semanas anteriores + polish para ficar production-ready.

### Paralelo (6 agents simultaneos)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Export CSV client-side (PapaParse) para pedidos e KPIs | `financial-engine` | Botao "Exportar CSV" funcional |
| Export PDF client-side (jsPDF) com header padrao do ADR-010 | `financial-engine` | Botao "Exportar PDF" funcional |
| Alertas configuraveis por merchant (thresholds de margem, divergencia) | `financial-engine` | Sistema de alertas funcionando |
| OpenAPI spec via NestJS Swagger | `architect` | `/api/docs` navegavel |
| `AppError` hierarchy padronizada + error boundaries no frontend | `architect` + `ui` | Erros consistentes ponta a ponta |
| Rate limiting nos endpoints auth | `security` | Protecao contra brute force |
| LGPD basico: consent no registro, soft-delete, data export | `security` | Conformidade minima |
| Audit log table + middleware (adiado da semana 1) | `security` | Acoes criticas logadas |
| Supabase RLS policies de tenant isolation (adiado da semana 1) | `data-layer` | Hardening de seguranca de dados |
| Structured logging JSON + `/health` completo (DB + Redis + last sync) | `data-layer` | Observabilidade minima para producao |
| Circuit breaker real nos adapters ML + Shopee (substituir stubs) | `integrations` | Resiliencia completa com thresholds reais |

### Sequencial (apos paralelo)

| Tarefa | Agent | Entregavel |
|---|---|---|
| E2E: login → connect ML → ver dashboard → exportar CSV | `test-engineer` | Fluxo critico principal validado |
| E2E: connect Shopee → filtrar por marketplace → comparar | `test-engineer` | Fluxo multi-marketplace validado |
| E2E: reconciliacao → filtrar divergencias → exportar PDF | `test-engineer` | Fluxo financeiro validado |

---

## Semana 6 — Buffer

Reservada para:
- Bugs encontrados no E2E
- Ajustes de UX baseados em uso real
- Debito tecnico acumulado
- Performance (meta: home panel < 3s)
- Se sobrar tempo: puxar do backlog pos-MVP

---

## Backlog Pos-MVP

| Prioridade | Item | Agent |
|---|---|---|
| P1 | Adapter Amazon SP-API | `integrations` |
| P1 | Adapter Magazine Luiza | `integrations` |
| P2 | 2FA TOTP obrigatorio para Owner | `security` |
| P2 | Server-side PDF para relatorios >1k rows | `financial-engine` |
| P2 | Graficos comparativos avancados entre marketplaces | `ui` + `financial-engine` |
| P2 | Notificacoes in-app (alertas financeiros) | `ui` |
| P3 | Dashboard mobile-optimized | `ui` |
| P3 | i18n (PT-BR default, EN stretch) | `ui` |
| P3 | Deploy pipeline (Vercel + Railway/Fly.io) | `architect` |

---

## Mapa de Paralelismo

```
Semana 1:  architect (×3) ─────────┐
                                   ├─→ data-layer ‖ security ‖ ui ──→ architect (CI)
                                   │
Semana 2:  architect + data-layer ─┤
                                   ├─→ integrations (ML) ──→ test-engineer
                                   │
Semana 3:  integrations (Shopee) ──‖── financial-engine + data-layer
                                   │           │
                                   └─→ test-engineer (adapters + auth + financial)
                                               │
Semana 4:  ui-home ‖ ui-orders ‖ ui-reconciliation ‖ ui-connections
                                               │
Semana 5:  financial ‖ architect ‖ security ‖ data-layer ‖ integrations
                                   └─→ test-engineer (E2E)
                                               │
Semana 6:  ░░░░░░░░░░░░░░ buffer ░░░░░░░░░░░░░░
```
