# StockBoard — Roadmap MVP (6 Semanas)

> **Objetivo:** Dashboard funcional com 2 marketplaces (Mercado Livre + Shopee), financeiro basico, auth, e UI navegavel. Pronto para subir em producao quando decidirmos, mas sem deploy real.
>
> **Principio:** Os ADRs definem *como* implementar. Este roadmap define *o que* entregar e *em que ordem*. Quem executa consulta os ADRs para decisoes de implementacao.
>
> **Estrategia de demo:** O MVP sera apresentado com dados seed realistas no banco (nao mockados no frontend). O fluxo e 100% real: login → JWT → API protegida → Prisma → dashboard. Os dados nao vem de APIs de marketplace em tempo real, mas fluem pela stack inteira como em producao.

---

## Semana 1 — Fundacao + Auth ✓ COMPLETA

Scaffold do monorepo e autenticacao funcional.

### Bloco 0 (sequencial — prerequisito de tudo)

Nenhum agent de implementacao pode comecar sem isso. Executa uma vez, na raiz, antes dos outros blocos.

| O que precisa existir | Por que desbloqueia |
|---|---|
| Estrutura de diretorios `apps/api/`, `apps/web/`, `packages/shared/` (os dirs `api/` e `web/` existentes sao vazios e precisam ser reorganizados) | 3 agents do Bloco 1 trabalham em paths diferentes sem conflito |
| `package.json` raiz com `workspaces` apontando para `apps/*` e `packages/*`, scripts `dev`, `build`, `lint`, `test` orquestrando todos os pacotes | `npm run dev` na raiz funciona; CI tem ponto de entrada unico |
| `tsconfig.base.json` raiz com paths e aliases do monorepo; cada pacote extende dele | Imports entre pacotes resolvem sem erro |
| ESLint + Prettier configurados na raiz e aplicaveis a todos os pacotes | Agents geram codigo consistente; CI tem o que checar |
| Husky + commitlint configurados aplicando ADR-001 no pre-commit | Commits invalidos sao rejeitados localmente antes de chegar ao CI |
| `.github/workflows/pr-check.yml` com: build de todos os pacotes, lint, typecheck, testes (quando existirem) | Feedback automatico em cada PR desde o primeiro commit de codigo |
| `.gitignore` revisado para cobrir `node_modules`, `dist`, `.env` em todos os pacotes | Nenhum agent vai commitar lixo acidentalmente |

**Artefato produzido:** repo com estrutura de pastas, tooling funcionando, CI configurado. `npm install` na raiz instala tudo. Proximo bloco pode comecar em paralelo.

### Bloco 1 (paralelo — 3 subagents architect)

**Pre-condicao:** Bloco 0 completo.

| Tarefa | Agent | Entregavel |
|---|---|---|
| Setup `apps/api`: NestJS + Fastify + modulos vazios (AppModule, HealthModule, AuthModule, MarketplaceModule) + `GET /health` | `architect` | API respondendo na porta 3000; `/health` retorna status do processo |
| Setup `apps/web`: Vite + React + Router + Tailwind + shadcn/ui inicializado + rota `/` com placeholder | `architect` | SPA rodando na porta 5173 |
| Setup `packages/shared`: schemas zod base para User, Tenant, Auth (tokens, roles), enums de marketplace e status | `architect` | Pacote exportando tipos e schemas; importavel por `apps/api` e `apps/web` |

**Artefato produzido:** `npm run dev` na raiz sobe api + web. Tipos de `packages/shared` disponiveis para o Bloco 2.

**Done:** `npm run dev` na raiz sobe api + web simultaneamente sem erros de build ou typecheck.

### Bloco 2 (paralelo — apos Bloco 1)

**Pre-condicao:** Bloco 1 completo. Agents consomem os tipos de `packages/shared` — nao duplicam schemas.

| Tarefa | Agent | Entregavel |
|---|---|---|
| Prisma schema base: `User`, `Tenant`, `MarketplaceConnection` com `tenant_id`, `created_at`, `updated_at`, soft-delete onde aplicavel + migration inicial | `data-layer` | DB rodando com tabelas base; Prisma Client gerado |
| `.env.example` nos dois apps listando todas as variaveis necessarias (DB, JWT, Redis, Supabase) + validacao zod no startup de cada app | `data-layer` | Apps falham com mensagem clara se env invalido ou ausente; `.env.example` e o contrato de variaveis para o time |
| Auth module: register, login, JWT access (15min) + refresh token em cookie HTTP-only | `security` | Endpoints `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh` |
| Passport strategy + Guards RBAC (`Owner`/`Assistant`) + decorator `@Roles()` | `security` | Qualquer endpoint pode ser protegido com uma linha |
| Telas de login e register com formularios validados via zod + react-hook-form | `ui` | Paginas `/login` e `/register` funcionais, usando tipos de `packages/shared` |
| Layout shell: sidebar, topbar, responsive (desktop/tablet/mobile) | `ui` | Estrutura de navegacao da aplicacao |
| Protected routes + auth context via Zustand (token, usuario, role) | `ui` | Redirect para `/login` se nao autenticado; contexto disponivel globalmente |

**Artefato produzido:** autenticacao funcional de ponta a ponta (backend + frontend). Guards reutilizaveis. Schema DB base com migration aplicavel.

### Adiado

| Item | Para quando | Razao |
|---|---|---|
| 2FA TOTP para Owner | Backlog pos-MVP | Complexidade alta, sem valor no MVP |
| Audit log table + middleware | Semana 5 (polish) | Nao bloqueia nenhum fluxo ate la |
| Supabase RLS policies | Semana 5 (hardening) | Filtro `WHERE tenant_id` no Prisma e suficiente; RLS mal configurada trava dev |
| Testes unitarios auth | Semana 3 (quando auth estabilizar) | Auth module vai mudar nas proximas semanas |

---

## Semana 2 — Mercado Livre Adapter + APIs REST ✓ COMPLETA

Primeiro marketplace integrado de ponta a ponta, com endpoints para o frontend consumir.

> **Contexto:** A Semana 1 entregou auth funcional (register/login/JWT/guards) e o scaffold de `api/` e `web/`. A Semana 2 conecta o primeiro marketplace real (Mercado Livre) de ponta a ponta: interface de contrato, schema de negocio, infraestrutura de filas/cache e o adapter completo. O objetivo e ter dados reais de pedidos e pagamentos salvos no banco apos o primeiro sync.

**Pre-condicao:** Semana 1 completa. Prisma Client gerado. Guards de auth disponiveis.

**Dependencias a instalar:** `ioredis`, `bullmq`, `@nestjs/bullmq`, `axios`

**Novas env vars:** `REDIS_URL`, `ML_APP_ID`, `ML_CLIENT_SECRET`, `ML_WEBHOOK_SECRET`, `AES_ENCRYPTION_KEY`

---

### Bloco 0 (sequencial — prerequisito obrigatorio antes de qualquer codigo)

O ambiente precisa estar funcional antes dos agents comecarem. Sem isso, nenhum build ou teste e confiavel.

| # | O que configurar | Onde |
|:---:|---|---|
| 1 | Criar projeto no Supabase (ou PostgreSQL local) e copiar connection string | `api/.env` → `DATABASE_URL` |
| 2 | Gerar `JWT_SECRET` e `JWT_REFRESH_SECRET` (>= 32 chars, valores diferentes) | `api/.env` |
| 3 | Criar conta Upstash Redis e copiar a URL | `api/.env` → `REDIS_URL` |
| 4 | Criar `web/.env` com `VITE_API_URL=http://localhost:3000/api/v1` | `web/.env` |
| 5 | Rodar `npx prisma migrate dev --name init` dentro de `api/` | — |
| 6 | Verificar que API sobe sem erros e `GET /health` retorna 200 | — |
| 7 | Verificar que frontend abre sem erro de CORS ou rede | — |

**Artefato produzido:** ambiente local funcional. API respondendo. Frontend conectado. Banco com schema aplicado.

---

### Bloco 1 — Fundacao (paralelo — 4 agents)

> Agents A, B, C e D rodam simultaneamente em arquivos disjuntos.

| Agent | Tipo | Tarefa | Entregavel |
|:---:|---|---|---|
| **A** | `architect` | Interface `MarketplaceAdapter` com 4 metodos (`fetchOrders`, `fetchFinancials`, `refreshToken`, `handleWebhook`) + tipos normalizados (`NormalizedOrder`, `NormalizedPayment`, `NormalizedFee`, `SyncState`) | Contrato tipado que todos os adapters presentes e futuros implementam |
| **B** | `data-layer` | Prisma schema de negocio: models `Order`, `OrderItem`, `Payment`, `Fee` com `tenant_id`, `marketplace`, `external_id` (unique composto para idempotencia), soft-delete + enum `OrderStatus` + migration | Tabelas de negocio criadas; `external_id` unico por marketplace evita duplicatas no sync |
| **C** | `data-layer` | Redis module global com namespaces tipados (tokens OAuth, sync state, KPI cache — todos com TTL explicito) + BullMQ com fila `sync-queue` (retry exponencial 3x, dead-letter queue) | Infra de cache e filas pronta; adapters enfileiram jobs sem conhecer detalhes |
| **D** | `architect` | Endpoints REST protegidos por JWT: `GET /api/v1/orders` (cursor pagination, filtros), `GET /api/v1/payments`, `GET /api/v1/marketplace/connections` — envelope padrao com `data` + `meta` | Frontend tem contratos de API estaveis para consumir antes do adapter estar completo |

**Artefato produzido:** interface `MarketplaceAdapter` publicada. Schema de negocio migrado. Fila e Redis prontos. Contratos REST definidos.

---

### Bloco 2 — ML Adapter (sequencial — apos Bloco 1)

**Pre-condicao:** `MarketplaceAdapter` exportada. Fila BullMQ operacional. Build passando.

> Um unico agent `integrations` implementa todo o adapter Mercado Livre.

| # | Tarefa | Entregavel |
|:---:|---|---|
| 1 | **OAuth 2.0** — endpoint de connect recebe code do redirect, troca por tokens, encrypta com AES-256-GCM antes de salvar, cacheia no Redis; refresh preemptivo (antes de expirar) | Endpoint `/api/v1/marketplace/mercadolivre/connect`; token nunca expira silenciosamente |
| 2 | **fetchOrders** — busca pedidos na API ML com paginacao, normaliza para `NormalizedOrder`, persiste via upsert idempotente por `externalId` | Pedidos ML salvos no banco sem duplicatas |
| 3 | **fetchFinancials** — busca dados do Mercado Pago, normaliza fees e repasses para `NormalizedPayment` + `NormalizedFee` | Pagamentos e taxas normalizados com rastreabilidade ate o ID original ML |
| 4 | **handleWebhook** — valida assinatura HMAC, deduplica por event ID via Redis, enfileira no BullMQ (nunca processa na requisicao) | Webhook idempotente; payload nunca processado duas vezes |
| 5 | **Sync job incremental** — cron a cada 30min busca conexoes ativas e enfileira sync por tenant | Sync automatico sem resync completo desnecessario |
| 6 | **Circuit breaker stub** — interface `CircuitBreaker` definida; implementacao retorna sempre CLOSED | Adapters ja usam a interface; troca real na Semana 5 sem mudanca de contrato |
| 7 | **Crypto service** — AES-256-GCM encrypt/decrypt reutilizavel para tokens OAuth | Tokens nunca armazenados em texto plano |

**Artefato produzido:** adapter ML completo implementando `MarketplaceAdapter`. Dados reais no banco apos primeiro sync.

---

### Bloco 3 — Testes (sequencial — apos Bloco 2)

**Pre-condicao:** Adapter ML com dados reais ou fixtures realistas em `__fixtures__/`.

| Tipo | Escopo | Entregavel |
|---|---|---|
| **Contract tests** | Toda saida do adapter validada contra schemas Zod dos tipos normalizados; HTTP mockado com fixtures de responses reais sanitizados | Qualquer desvio de normalizacao quebra o teste |
| **Integration tests** | Normalizacao de sucesso, erros HTTP (429, 500), token expirado (401 → refresh), webhook com assinatura invalida, event ID duplicado, webhook valido enfileirando no BullMQ | Cobertura dos caminhos felizes e de erro do adapter |

---

### Ordem de execucao

```
Bloco 1 (paralelo):   Agent A (interfaces) ‖ Agent B (schema) ‖ Agent C (redis+bullmq) ‖ Agent D (endpoints)
                                    │
                                    ▼  build passando
Bloco 2 (sequencial):  Agent E (ML adapter completo)
                                    │
                                    ▼  adapter funcional
Bloco 3 (sequencial):  Agent F (testes + fixtures)
                                    │
                                    ▼
Integracao final:       Atualizar app.module.ts → verificar build → commit
```

---

### Criterios de aceite

| # | Criterio |
|:---:|---|
| 1 | `npm run build` em `api/` passa sem erros de TypeScript |
| 2 | `npm test` em `api/` passa todos os testes do Bloco 3 |
| 3 | `GET /api/v1/orders` retorna envelope com array vazio (sem erro) quando autenticado |
| 4 | `GET /health` continua retornando 200 |

---

## Semana 3 — Shopee Adapter + Financial Engine ✓ COMPLETA

Dois tracks independentes em paralelo maximo. Track A e Track B nao compartilham arquivos — rodam simultaneamente.

**Pre-condicao:** `MarketplaceAdapter`, `NormalizedOrder`, `NormalizedPayment`, `NormalizedFee` exportados de `packages/shared`. Fila BullMQ e Redis operacionais.

### Track A: Shopee Adapter (paralelo)

O adapter Shopee segue exatamente o mesmo contrato do ML. A diferenca esta na API Shopee (autenticacao HMAC por request, escrow model diferente do ML).

| Tarefa | Agent | Entregavel |
|---|---|---|
| Shopee OAuth 2.0: connect, disconnect, token refresh; assinatura HMAC por request gerada no adapter | `integrations` | Endpoint `/api/v1/marketplace/shopee/connect` |
| Shopee `fetchOrders` + normalizacao para `NormalizedOrder` | `integrations` | Pedidos Shopee indistinguiveis de pedidos ML para camadas acima |
| Shopee `fetchFinancials`: escrow details → `NormalizedPayment` + `NormalizedFee`; campos sem equivalente Shopee retornam `NOT_AVAILABLE` (nao estimados) | `integrations` | Financeiro Shopee normalizado sem dados fabricados |
| Shopee `handleWebhook`: verificacao HMAC + enqueue BullMQ + deduplicacao por event ID | `integrations` | Webhook Shopee idempotente |
| Sync job incremental Shopee (mesma estrategia do ML: so busca apos `last_sync_at`) | `integrations` | Sync automatico Shopee |
| Stub circuit breaker Shopee reutilizando mesma interface `CircuitBreaker` | `integrations` | Zero mudanca de contrato quando a semana 5 substituir o stub |

### Track B: Financial Engine (paralelo)

Opera sobre dados normalizados ja no banco. Nao conhece Shopee nem ML diretamente — so `Order`, `Payment`, `Fee`.

| Tarefa | Agent | Entregavel |
|---|---|---|
| Servico de margem liquida: `receita - fees - frete - custo_produto` em centavos (integer); margem indisponivel se custo do produto nao informado (nao estima) | `financial-engine` | Calculo preciso e auditavel; todo valor rastreavel ate IDs de origem |
| Reconciliacao automatica: matching `Order` <-> `Payment` produzindo um dos 4 status do ADR-006 por pedido | `financial-engine` | Sem status inventados; pedidos sem pagamento ficam `UNMATCHED_SALE` |
| KPIs base com endpoint `GET /api/v1/kpis`: receita total, margem media, ticket medio, volume, taxa de match; computados server-side | `financial-engine` | Endpoint respondendo com dados reais de ambos os marketplaces |
| Redis cache para resultado dos KPIs com invalidacao disparada ao fim de cada ciclo de sync | `data-layer` | KPIs servidos do cache em < 100ms; nunca desatualizados apos sync |

### Track C: Seed Script (paralelo com A e B — arquivos disjuntos)

Dados realistas para demo. O seed popula o banco com dados que fluem pela stack inteira como em producao. Nenhum dado e mockado no frontend.

| Tarefa | Agent | Entregavel |
|---|---|---|
| `prisma/seed.ts`: 1 Tenant ("Loja TechStore"), 1 User Owner com senha funcional, 2 MarketplaceConnections (ML + Shopee) | `data-layer` | Login funciona, connections aparecem |
| ~200 Orders distribuidos nos ultimos 90 dias, mix de status (PAID, SHIPPED, DELIVERED, CANCELLED), ambos marketplaces, com OrderItems realistas (nomes de produtos brasileiros) | `data-layer` | Tabela de pedidos com volume realista |
| ~180 Payments vinculados a orders, mix de APPROVED/PENDING/REFUNDED, com valores coerentes | `data-layer` | Pagamentos com rastreabilidade |
| ~400 Fees (COMMISSION + SHIPPING) por pedido, valores proporcionais (comissao ~11-16%, frete variavel) | `data-layer` | Fees realistas para calculo de margem |
| Script `seed` no `package.json` do api (`npx prisma db seed`) | `data-layer` | `npm run seed` popula tudo de uma vez |

**Restricoes:**
- Todos os valores monetarios em centavos (integer) — ADR-006
- `externalId` unico por (tenant, marketplace) — idempotencia mantida
- Datas distribuidas com leve sazonalidade (mais pedidos no fim de semana)
- Senha do Owner em bcrypt com cost 12 — ADR-007
- Tokens de MarketplaceConnection podem ser strings dummy (nao serao usados para API real)

### Track D: Testes (sequencial — apos tracks A, B e C)

| Tarefa | Agent | Entregavel |
|---|---|---|
| Contract tests Shopee + integration tests com fixtures `__fixtures__/shopee/` cobrindo normalizacao, erros e campos `NOT_AVAILABLE` | `test-engineer` | Adapter Shopee validado contra contrato `MarketplaceAdapter` |
| Testes unitarios financial engine: casos normais, edge cases de margem indisponivel, todos os 4 status de reconciliacao — meta 90%+ line coverage | `test-engineer` | Modulo financeiro com cobertura critica |
| Testes unitarios auth (modulo estabilizado desde semana 1): register, login, refresh, guards RBAC | `test-engineer` | Cobertura do modulo auth |

---

## Semana 4 — Dashboard UI ✓ COMPLETA

Todas as paginas em paralelo via subagents `ui` independentes. Cada subagent edita apenas seus proprios arquivos de rota/pagina — sem conflito.

**Pre-condicao:** Endpoints `/api/v1/kpis`, `/api/v1/orders`, `/api/v1/payments` e `/api/v1/marketplace/connections` respondendo (dados reais ou seed). TanStack Query configurado globalmente. Auth context (Zustand) operacional.

**Regras transversais — todos os subagents seguem sem excecao:**
- Rotas carregadas via `React.lazy()` + `Suspense` (nunca eager no bundle inicial)
- Cores e tamanhos via CSS custom properties do design token — sem hex hardcoded
- Responsivo em 3 breakpoints: desktop (≥1024px), tablet (768–1023px), mobile (<768px)
- Loading: skeleton components (nunca spinner)
- Error: mensagem amigavel com possibilidade de retry (nunca stack trace ou objeto raw)
- Strings visíveis ao usuario externalizadas em arquivo de constantes/locale

### Subagent ui-home

Pagina principal — primeira coisa que o usuario ve apos login.

| Tarefa | Entregavel |
|---|---|
| KPI cards: receita total, margem media, ticket medio, volume de pedidos — dados de `/api/v1/kpis` | Cards com valores reais; skeleton enquanto carrega |
| Graficos Recharts: receita por periodo (linha), margem por marketplace (barra) | Charts responsivos com dados reais; filtro de periodo funcional |
| Comparativo ML vs Shopee lado a lado | Breakdown por marketplace visivel na home |

**Artefato:** pagina `/dashboard` carregada em < 3s (meta do ADR-008).

### Subagent ui-orders

| Tarefa | Entregavel |
|---|---|
| Tabela de pedidos paginada via cursor (consumindo `GET /api/v1/orders`) + sortavel por coluna | Tabela com dados reais; paginacao funcional |
| Filtros avancados: periodo, marketplace, status de pedido — estado persistido nos query params da URL | Filtros preservados no reload e no compartilhamento de link |
| Drawer ou modal de detalhe do pedido: itens, fees, status de reconciliacao | Visualizacao completa sem navegar para outra pagina |

### Subagent ui-reconciliation

| Tarefa | Entregavel |
|---|---|
| Tabela de reconciliacao consumindo dados do financial engine; status por linha com cor distinta para cada um dos 4 status | Visual claro de saude financeira |
| Filtro por status de reconciliacao persistido na URL | Filtragem funcional |
| Painel de resumo: % matched, total de divergencias, valor total divergente | Metricas agregadas visiveis sem precisar ler linha a linha |

### Subagent ui-connections

| Tarefa | Entregavel |
|---|---|
| Cards ML + Shopee mostrando status da conexao (conectado/desconectado) e ultimo sync (timestamp, records synced, erros) | Estado real de cada marketplace visivel |
| OAuth connect flow completo: botao → redirect para marketplace → callback → confirmacao de sucesso | Conexao de marketplace funcional end-to-end |
| Estado de circuit breaker visivel quando marketplace estiver com problema | Usuario sabe quando um marketplace esta degradado |

---

## Semana 5 — Hardening + Reports + E2E ✓ COMPLETA

Tudo que foi adiado das semanas anteriores + polish para ficar production-ready. Agents operam em arquivos disjuntos — paralelismo total.

**Pre-condicao:** Semana 4 completa. Todos os endpoints REST funcionando. Auth e guards operacionais.

### Decisoes pragmaticas (MVP)

| Item | Decisao | Razao |
|---|---|---|
| Supabase RLS | **IMPLEMENTADO** | Migration RLS criada com policies em todas as tabelas tenant-scoped. Service role bypassa RLS; policies protegem acesso direto. |
| Adapter refactor | **ESCOPO REDUZIDO** | Extraido apenas `BaseAdapter` (circuit breaker guard) e `BaseAuthService` (getValidToken, isNearExpiry). Orders/webhook/financials services mantidos como estao. |
| Alertas configuraveis | **SIMPLIFICADO** | Sem tabela AlertConfig ou UI admin. Defaults hardcoded com log estruturado — futuro sprint adiciona persistencia. |
| OpenAPI | **MINIMO** | `@ApiTags` + `@ApiOperation` nos controllers. Sem `@ApiProperty` detalhado nos DTOs. |
| LGPD | **COMPLETO** | Soft-delete + export + cron hard-delete 30d com cascade two-pass para tenants orfaos. |

### Fase 1 — Paralelo (5 agents simultaneos) ✓ COMPLETA

| Tarefa | Agent | Status |
|---|---|---|
| Fix PrismaService typing (typed delegates, elimina 102 `as any`), AuditLog schema, Health endpoint (DB+Redis ping), KpiService cache fix | `data-layer` | ✓ `4a8b418` |
| AppError hierarchy (5 subclasses), AllExceptionsFilter (envelope ADR-014), Swagger `/api/docs` em todos controllers | `architect` | ✓ `46f1b76` |
| @nestjs/throttler (5/min login, 3/min register), bcrypt timing fix (TIMING_SAFE_HASH), audit log interceptor, LGPD endpoints (export + soft-delete) | `security` | ✓ `a4aabed` |
| Circuit breaker real (CLOSED→OPEN→HALF_OPEN, 5 failures/60s), BaseAdapter + BaseAuthService, ML+Shopee refatorados | `integrations` | ✓ `eeee845` |
| CSV export (PapaParse), PDF export (jsPDF c/ header ADR-010), ErrorBoundary, Toast (Zustand), ExportButtons em 3 paginas | `ui` | ✓ `ee21efc` |

### Fase 2 — Sequencial (E2E nos 3 fluxos criticos) ✓ COMPLETA

> **CONCLUIDA (2026-04-06):** Playwright configurado, helper de auth criado, 3 suites E2E (12 testes) cobrindo os fluxos criticos do ADR-009. Fix do `testMatch` aplicado — Playwright agora detecta os arquivos `.e2e-spec.ts`. Execucao em CI aguarda seed de dados e credenciais E2E.

| Tarefa | Agent | Status |
|---|---|---|
| E2E: login → dashboard → KPIs → exportar CSV de pedidos | `test-engineer` | ✓ `2692cb3` |
| E2E: connections → filtrar Shopee → comparativo ML vs Shopee | `test-engineer` | ✓ `2692cb3` |
| E2E: reconciliacao → filtrar `UNMATCHED_SALE` → exportar PDF | `test-engineer` | ✓ `2692cb3` |

### Fase 3 — Design Redesign (2026-04-06) ✓ COMPLETA

| Tarefa | Agent | Status |
|---|---|---|
| Topbar redesenhada: logo Noto Serif, busca, icones, dropdown usuario | `ui` | ✓ `a606240` |
| Sidebar flutuante colapsavel (w-16 → w-64 on hover, chevron tab) | `ui` | ✓ `a606240` |
| Padding/layout delegado ao AppLayout, logo removido do Sidebar | `ui` | ✓ `a606240` |

### Itens adiados para Semana 6 ou backlog

| Item | Razao | Status |
|---|---|---|
| Supabase RLS | MVP usa tenant isolation no Prisma; RLS e hardening de producao | ✓ `cbbf3d1` — migration com policies em todas as tabelas |
| BaseOrdersPersistence + BaseWebhookService | Escopo reduzido — extrair quando Amazon/Magalu forem implementados | ⏸ Backlog |
| Alertas com UI admin + AlertConfig table | Simplificado para log estruturado no MVP | ⏸ Backlog |
| LGPD cascade deletion cron (30d grace) | LgpdCleanupService removido — hard-delete agora e on-demand via `UsersService.hardDeleteMe`. Cron de cleanup automatico movido para backlog pos-MVP | ⏸ Backlog (simplificado no MVP) |
| Failed login audit logging | Interceptor so dispara em sucesso; precisa de exception filter separado | ✓ `8ae929a` — AllExceptionsFilter agora loga FAILED_LOGIN |
| `as any` casts restantes nos services que nao foram tocados | PrismaService agora tem typed delegates; services de orders, payments, marketplace precisam remover casts | ✓ `8ae929a` — removidos todos os casts restantes |
| /health com last_sync_at por marketplace | Health checa DB+Redis; sync state agregation ainda nao implementada | ✓ `cbbf3d1` — MGET de last_sync por marketplace |

---

## Semana 6 — User Management + Settings + UI Polish ◐ EM ANDAMENTO

Escopo expandido: alem do buffer original, a semana 6 trouxe features novas de gerenciamento de usuarios, configuracoes e polish visual do dashboard.

### Fase 1 — Backend: Users Module (2026-04-08) ✓ COMPLETA

| Tarefa | Status |
|---|---|
| Campo `name` adicionado ao model `User` + migration | ✓ `662c412` |
| Model `EmailChangeRequest` (code hash + TTL 15min) | ✓ `662c412` |
| Novas `AuditAction`: PASSWORD_CHANGE, EMAIL_CHANGE_REQUEST, EMAIL_CHANGE_CONFIRM, USER_INVITE, USER_REMOVE | ✓ `662c412` |
| `UsersService` completo: getMe, updateName, changePassword, email change (2-step code verification), hardDeleteMe (OWNER cascade), inviteUser, changeRole, removeUser | ✓ `f11cfdb` |
| `UsersController` com guards RBAC (org endpoints = OWNER only), zod validation, audit log interceptor | ✓ `f11cfdb` |
| LgpdCleanupService removido — hard-delete agora e on-demand via `UsersService.hardDeleteMe` | ✓ `cd9c463` |

### Fase 2 — Frontend: Settings + Dashboard Polish (2026-04-08) ✓ COMPLETA

| Tarefa | Status |
|---|---|
| `SettingsLayout` com sub-navegacao lateral (6 tabs) + rotas lazy | ✓ `939e97e` |
| `AccountPage` funcional: edicao de nome inline, email change 2-step, change password, delete account com OWNER cascade | ✓ `939e97e` |
| `OrganizationPage` funcional (OWNER only): lista membros, invite, change role, remove | ✓ `939e97e` |
| 4 settings pages placeholder: Preferences, Notifications, Security, Billing | ✓ `939e97e` |
| Sparkline area charts nos KPI cards do dashboard | ✓ `a03021c` |
| Revenue trend chart (area chart 30d) no dashboard | ✓ `ad3f911` |
| SupportModal (mailto flow com assunto + mensagem) | ✓ `ad3f911` |
| Notification panel na Topbar | ✓ `ad3f911` |

### Fase 3 — Proximos passos (freestyle UI + features)

| # | Tarefa | Tipo | Agent |
|---|---|---|---|
| 1 | Settings > Security: 2FA TOTP setup, sessoes ativas, log de auditoria visivel | Feature | `ui` + `security` |
| 2 | Settings > Notifications: preferencias de alerta (email, in-app) por tipo de evento | Feature | `ui` |
| 3 | Settings > Preferences: tema (dark/light), idioma, timezone, formato de moeda | Feature | `ui` |
| 4 | Settings > Billing: plano atual, upgrade flow, historico de faturas (placeholder ou Stripe) | Feature | `ui` |
| 5 | Dashboard: filtros de periodo globais (7d, 30d, 90d, custom) com persistencia URL | Polish | `ui` |
| 6 | Dashboard: tooltips e interatividade nos charts (click-through para detalhe) | Polish | `ui` |
| 7 | Sidebar: badges de contagem (pedidos pendentes, alertas) | Polish | `ui` |
| 8 | Mobile responsiveness audit (todas as settings pages + modals) | Polish | `ui` |
| 9 | Testes unitarios para UsersService (password change, email flow, OWNER cascade) | Testes | `test-engineer` |
| 10 | E2E: settings account flow (change name → change password → delete account) | Testes | `test-engineer` |

### Debito tecnico identificado

| # | Item | Severidade | Status |
|---|---|---|---|
| 1 | `KpiService` faz 3 round-trips ao DB — consolidar em 1 query | Baixa | ✓ Corrigido |
| 2 | `KpiService.invalidateCache()` usa hack `setWithTTL(key, '', 1)` | Baixa | ✓ Corrigido |
| 3 | `AuthService._generateTokens` prefixo `_` desnecessario | Baixa | ✓ Corrigido |
| 4 | LGPD cron de hard-delete automatico (30d grace) removido — apenas on-demand | Media | ⏸ Backlog pos-MVP |
| 5 | Circuit breakers ficam OPEN indefinidamente quando sync jobs continuam falhando (retry reinicia lastFailureTime) | Media | Pendente |
| 6 | `RoleBadge` e helpers `sanitize`/`FieldError` duplicados entre AccountPage e OrganizationPage | Baixa | Pendente |

---

---

## Historico de Commits — Branch `dev`

### Semana 0 — Setup Inicial (2026-04-01)

| Commit | Descricao |
|---|---|
| `2626ba2` | first commit — repositorio criado |
| `93b7f14` | first structuration — estrutura inicial de pastas |

### Semana 1 — Fundacao + Auth (2026-04-03)

| Commit | Tipo | Descricao | Bloco |
|---|---|---|---|
| `c1d1476` | docs | Documentacao inicial e roadmap do MVP | — |
| `ca780a8` | chore(scaffold) | Estrutura do monorepo, CI (pr-check + prod-build), ESLint, Prettier, Husky, commitlint | Bloco 0 |
| `867d74d` | feat(scaffold) | Scaffold NestJS+Fastify (`api/`), Vite+React+Tailwind+shadcn (`web/`), Health endpoint | Bloco 1 |
| `c7117ef` | feat(auth) | Stack de auth completa: register, login, JWT access+refresh, Passport strategy, Guards RBAC, telas login/register, layout shell, protected routes, Zustand auth store | Bloco 2 |
| `492aea5` | chore | Limpeza do .gitignore raiz | Bloco 2 |
| `6f8c345` | docs | README do projeto com setup, arquitetura e fluxo de auth | Bloco 2 |
| `1f6500c` | chore(web) | Remoção de leftovers do template Vite, inline PostCSS no vite config | Bloco 2 |

### Semana 2 — Mercado Livre Adapter (2026-04-03 ~ 2026-04-04)

| Commit | Tipo | Descricao | Bloco |
|---|---|---|---|
| `5a49dfb` | docs(roadmap) | Adiciona bloco 0 de env setup como prerequisito da semana 2 | — |
| `64c4d2c` | docs(roadmap) | Reescrita completa da semana 2 com plano tecnico detalhado | — |
| `ed33fe1` | fix(api) | Upgrade Prisma v7 driver adapter, fix fastify/cookie compat | Bloco 0 |
| `49cdb78` | feat(api) | Schema Prisma de negocio: Order, OrderItem, Payment, Fee, enums, migration, unique constraints | Bloco 1-B |
| `3f36136` | feat(api) | Interface `MarketplaceAdapter` (4 metodos), tipos normalizados (NormalizedOrder, Payment, Fee, Financials, SyncState) | Bloco 1-A |
| `ce7d615` | feat(api) | Redis module com namespaces tipados (OAuth, sync state, KPI cache, TTL explicito), BullMQ sync-queue (retry 3x exponencial, dead-letter) | Bloco 1-C |
| `1eb6c31` | feat(api) | Endpoints REST protegidos: `GET /api/v1/orders` (cursor pagination), `GET /api/v1/payments`, `GET /api/v1/marketplace/connections` — envelope padrao | Bloco 1-D |
| `970528f` | docs | Agent memory e performance notes, AES crypto service, circuit breaker stub, ML auth + orders services iniciais | Bloco 2 (parcial) |
| `cca99b8` | feat(api) | ML adapter completo: fetchFinancials (Mercado Pago), handleWebhook (HMAC + Redis dedup + BullMQ), sync scheduler (cron 30min), adapter facade com circuit breaker, MercadoLivreModule wiring | Bloco 2 |
| `1383546` | test(api) | 47 testes: contract tests (27 — Zod schema validation, centavos, enums) + integration tests (20 — normalizacao, HTTP errors 429/500/403, webhook HMAC/dedup/malformed) | Bloco 3 |

### Semana 3 — Shopee Adapter + Financial Engine (2026-04-05)

| Commit | Tipo | Descricao | Track |
|---|---|---|---|
| `b636d91` | feat(api) | Shopee adapter: OAuth HMAC, fetchOrders, fetchFinancials (escrow), webhook dedup, sync incremental, adapter registry no SyncProcessor | Track A |
| `83c3555` | feat(api) | Financial engine: MarginService (centavos, auditavel), ReconciliationService (4 status), KpiService + controller com Redis cache | Track B |
| `06bebe1` | feat(api) | Seed script: ~200 orders, ~180 payments, ~400 fees, PRNG deterministico, cenarios UNMATCHED_SALE e AMOUNT_MISMATCH | Track C |
| `3a75f47` | test(api) | Unit tests auth service: register, login, refresh rotation, JWT, RBAC guards | Track D |
| `c09411a` | docs | Agent memory updates: data-layer, financial-engine, integrations | — |

### Semana 4 — Dashboard UI (2026-04-06)

| Commit | Tipo | Descricao |
|---|---|---|
| `60d07c9` | fix(api) | Ajustes auth envelope, CORS, seed credentials, kpi route prefix |
| `e56c7e3` | feat(api) | Endpoint reconciliation com summary e filtro marketplace |
| `828e5e2` | feat(web) | Design system, TanStack Query, Recharts, hooks, strings, rotas lazy |
| `18d7610` | feat(web) | Dashboard home: KPI cards, PerformanceMatrix, ChannelDistribution, ComparisonTable |
| `2dfb5cc` | feat(web) | Orders page: cursor pagination, filtros URL, detail drawer |
| `306a393` | feat(web) | Reconciliation page: summary cards, status badges, filtros URL |
| `2befe4c` | feat(web) | Connections page: marketplace cards, circuit breaker pill, connect sheet |
| `58292c1` | docs | Roadmap atualizado com conclusao semana 4 |

### Semana 5 — Hardening + Reports (2026-04-06, Fase 1)

| Commit | Tipo | Descricao | Agent |
|---|---|---|---|
| `4a8b418` | feat(api) | Fix PrismaService typing, AuditLog schema, Health endpoint DB+Redis, KpiService cache fix | data-layer |
| `46f1b76` | feat(api) | AppError hierarchy, AllExceptionsFilter, Swagger em 5 controllers | architect |
| `a4aabed` | feat(api) | Rate limiting, audit log interceptor, LGPD endpoints, bcrypt timing fix | security |
| `eeee845` | feat(api) | Circuit breaker real (3 estados), BaseAdapter, BaseAuthService, ML+Shopee refatorados | integrations |
| `ee21efc` | feat(web) | CSV/PDF export, ErrorBoundary, Toast system, ExportButtons em 3 paginas | ui |

### Semana 5 — E2E + Design Redesign (2026-04-06, Fase 2 + 3)

| Commit | Tipo | Descricao | Agent |
|---|---|---|---|
| `2692cb3` | test(web) | Setup Playwright, helper loginAs, 3 suites E2E (dashboard, connections, reconciliation) | test-engineer |
| `a606240` | feat(web) | Redesign layout: topbar com logo/busca/dropdown, sidebar flutuante colapsavel | ui |
| `9df367e` | build(api) | Adicao de @fastify/static | — |

### Semana 5 — Itens finais + fixes (2026-04-06, Fase 4)

| Commit | Tipo | Descricao |
|---|---|---|
| `8ae929a` | refactor(api) | Remove `as any` casts restantes e adiciona failed-login audit logging |
| `cbbf3d1` | feat(api) | /health com last_sync_at por marketplace, KpiService 3→1 query, LGPD hard-delete cron (30d grace two-pass), Supabase RLS migration |
| `3758bde` | fix(web) | Adiciona `testMatch` no Playwright config para detectar arquivos `.e2e-spec.ts` |

### Semana 6 — User Management + Settings + UI Polish (2026-04-08)

| Commit | Tipo | Descricao |
|---|---|---|
| `662c412` | feat(api) | Campo `name` no User, model EmailChangeRequest, novas AuditActions |
| `f11cfdb` | feat(api) | UsersModule completo: profile, org management, email change 2-step, hard delete |
| `a03021c` | feat(web) | Sparkline area charts nos KPI cards |
| `939e97e` | feat(web) | Settings section: SettingsLayout, AccountPage, OrganizationPage, 4 placeholders |
| `cd9c463` | chore | Remove DESIGN_BRIEF.md, adiciona imagens de referencia UI, remove LgpdModule |
| `ad3f911` | feat(web) | SupportModal, notification panel na Topbar, revenue trend chart |

### Metricas

- **Total de commits:** 50 (inclui merge)
- **Testes unitarios/integracao:** 119 (5 suites)
- **Testes E2E:** 12 testes em 3 suites Playwright
- **Build:** `tsc --noEmit` sem erros em api/ e web/
- **Modulos backend:** 11 (Auth, Health, Marketplace, Orders, Payments, Financial, Redis, Queue, Prisma, Users, + AllExceptionsFilter global)
- **Paginas frontend:** 11 (Dashboard, Orders, Connections, Reconciliation, Login, Register, + 6 Settings sub-paginas)

---

## Backlog Pos-MVP

| Prioridade | Item | Agent | Notas |
|---|---|---|---|
| P1 | Adapter Amazon SP-API | `integrations` | — |
| P1 | Adapter Magazine Luiza | `integrations` | — |
| P1 | LGPD cron de hard-delete automatico (30d grace period) | `security` | Removido no MVP; apenas hard-delete on-demand existe |
| P2 | 2FA TOTP obrigatorio para Owner | `security` | Settings > Security ja tem placeholder |
| P2 | Server-side PDF para relatorios >1k rows | `financial-engine` | — |
| P2 | Graficos comparativos avancados entre marketplaces | `ui` + `financial-engine` | Sparklines e revenue trend ja implementados |
| P2 | Alertas configuraveis com UI admin + AlertConfig table | `financial-engine` + `ui` | Defaults hardcoded com log; falta persistencia |
| P2 | Email service real (substituir mailto/console.log no email change) | `security` | Atualmente usa mailto no front e console.log no back |
| P3 | Dashboard mobile-optimized | `ui` | — |
| P3 | i18n (PT-BR default, EN stretch) | `ui` | — |
| P3 | Deploy pipeline (Vercel + Railway/Fly.io) | `architect` | — |
| P3 | BaseOrdersPersistence + BaseWebhookService | `integrations` | Extrair quando Amazon/Magalu forem implementados |
| P3 | Stripe/billing integration para Settings > Billing | `security` + `ui` | Placeholder page existe |

---

## Mapa de Paralelismo

```
Semana 1:  architect (Bloco 0: monorepo base + CI + tooling)          ✓ COMPLETA
                        │
                        ▼
           architect (×3 paralelo: api ‖ web ‖ shared)                ✓
                        │
                        ▼
           data-layer ‖ security ‖ ui  (Bloco 2, paralelo)           ✓
                        │
Semana 2:  architect + data-layer ─┐                                  ✓ COMPLETA
                                   ├─→ integrations (ML adapter)      ✓
                                   │
                                   └─→ test-engineer (47 tests)       ✓
                        │
Semana 3:  integrations (Shopee) ──‖── financial-engine + data-layer ──‖── data-layer (seed)  ✓ COMPLETA
                                               │
                                               └─→ test-engineer (Shopee + financial + auth)  ✓
                        │
Semana 4:  ui-home ‖ ui-orders ‖ ui-reconciliation ‖ ui-connections  ✓ COMPLETA
                        │
Semana 5:  data-layer ‖ architect ‖ security ‖ integrations ‖ ui  ✓ Fase 1 COMPLETA
                                   │
                                   └─→ test-engineer (E2E x3)  ✓ Fase 2 COMPLETA
                                   │
                                   └─→ ui (redesign layout)    ✓ Fase 3 COMPLETA
                        │
Semana 6:  data-layer (User schema) → security (UsersModule) → ui (Settings + Dashboard polish)  ◐ EM ANDAMENTO
                                   │
                                   └─→ ui (freestyle: settings placeholders, sparklines, support modal, notifications)
```
