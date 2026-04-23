# StockBoard — Visão Geral do Produto

> **Data de referência:** 08 de abril de 2026  
> **Status:** MVP em produção — Semana 6 (Gestão de Usuários & Configurações)

---

## O Produto

**StockBoard** é um dashboard consolidado para e-commerce multicanal no Brasil. Ele unifica dados financeiros e de performance de múltiplos marketplaces em um único painel, permitindo ao lojista tomar decisões baseadas em dados em vez de trabalhar com planilhas fragmentadas por canal.

O foco central é **clareza financeira por canal**: quanto cada marketplace realmente gera de lucro líquido, após descontar comissões, frete e custo do produto — com precisão de centavos e rastreabilidade total até o pedido de origem.

---

## Arquitetura Geral

O projeto é um **monorepo TypeScript** com dois produtos independentes:

```
stockboard/
├── api/          # Backend — NestJS + Fastify (porta 3000)
├── web/          # Frontend — Vite + React (porta 5173)
└── packages/
    └── shared/   # Tipos e schemas Zod compartilhados
```

Cada produto tem seu próprio `package.json`, `tsconfig.json`, `.env` e conjunto de testes. Não há importações diretas entre `api/` e `web/` — a comunicação acontece exclusivamente pela API REST.

A arquitetura segue **Clean Architecture** com padrão **Adapter/Plugin por marketplace**: cada integração é um módulo NestJS isolado, sem contaminação do núcleo de negócio.

---

## Backend — NestJS + Fastify

### Tecnologias

| Camada | Tecnologia |
|--------|-----------|
| Framework | NestJS 10 com adaptador Fastify |
| Banco de dados | PostgreSQL via Supabase (Prisma ORM) |
| Cache & Filas | Upstash Redis + BullMQ |
| Autenticação | JWT (passport-jwt) + bcrypt |
| Validação | Zod (schemas compartilhados) |
| Testes | Jest (119 testes unitários e de integração) |

### Módulos Implementados (12)

1. **AuthModule** — Registro, login, logout, troca de e-mail, exclusão de conta (LGPD)
2. **FinancialModule** — Cálculo de margem, reconciliação, KPIs
3. **MarketplaceModule** — Registro de adaptadores, circuit breaker, conexões
4. **QueueModule** — Processador BullMQ de sync periódico
5. **RedisModule** — Cache de tokens OAuth, estado de sync, KPIs
6. **HealthModule** — Endpoint de saúde com DB, Redis e timestamps de sync
7. **OrdersModule** — Listagem de pedidos com paginação por cursor
8. **PaymentsModule** — Registros de pagamento e rastreamento de status
9. **UsersModule** — Perfil, gestão de organização, convite de membros (Semana 6)
10. **LogsModule** — Acesso aos logs estruturados de sync (Semana 6)
11. **PrismaModule** — ORM com delegates tipados por modelo
12. **Common** — Guards, decorators, filters, interceptors globais

---

### Mecânica 1: Motor Financeiro com Aritmética Inteira

Toda operação monetária usa **inteiros em centavos** — sem floats, sem arredondamentos acumulados.

**Fórmula de margem líquida:**
```
margem = (receita - taxas - frete - custo_produto) / receita × 100
```

Cada componente é rastreável até registros de origem (orderId, paymentId, feeId). Quando o custo do produto não foi informado, o sistema retorna estado `"incompleto"` em vez de calcular com dado ausente.

**Reconciliação** cruza pedidos contra pagamentos e produz 4 status:

| Status | Significado |
|--------|------------|
| `MATCHED` | Pedido e pagamento batem em valor |
| `UNMATCHED_SALE` | Pedido sem pagamento correspondente |
| `UNMATCHED_PAYMENT` | Pagamento sem pedido correspondente |
| `AMOUNT_MISMATCH` | Valores divergem |

**KPIs** (receita bruta/líquida, ticket médio, volume, taxa de cancelamento) são calculados **server-side** com cache Redis de 5 minutos — nunca no frontend.

---

### Mecânica 2: Adaptadores de Marketplace com Padrão Plugin

Cada marketplace é um **módulo NestJS isolado** que implementa a interface `MarketplaceAdapter`:

```typescript
interface MarketplaceAdapter {
  fetchOrders(connection, since?): Promise<NormalizedOrder[]>
  fetchFinancials(): Promise<NormalizedFinancials[]>
  refreshToken(): Promise<void>
  handleWebhook(payload, signature): Promise<void>
}
```

O `BaseAdapter` executa um padrão **guard-and-record** em cada chamada:
1. Verifica o estado do circuit breaker (rejeita se OPEN)
2. Delega para a implementação específica do marketplace
3. Registra sucesso ou falha
4. Produz log JSON estruturado

Marketplaces implementados: **Mercado Livre** (OAuth 2.0, webhooks HMAC, 47 testes de contrato) e **Shopee** (OAuth HMAC, escrow details, sync incremental).

**Regras de sync:**
- Sync incremental via `lastSyncAt` (resync completo apenas na primeira conexão)
- Agendamento a cada 30 minutos via cron
- Token OAuth renovado de forma **preemptiva** (antes da expiração), nunca reativo

---

### Mecânica 3: Circuit Breaker por Marketplace

Implementado por `CircuitBreakerService`, operando em 3 estados:

```
CLOSED ──(5 falhas)──► OPEN ──(60s)──► HALF_OPEN ──(sucesso)──► CLOSED
                                            │
                                       (falha) ──► OPEN
```

- **CLOSED:** operação normal
- **OPEN:** rejeita chamadas; o dashboard exibe dados em cache com indicador "última atualização"
- **HALF_OPEN:** permite uma chamada de teste para verificar recuperação

Política de retry: erros transientes (429, 5xx) fazem retry com backoff exponencial; erros não-transientes (400, 401, 403, 404) falham imediatamente, sem retry.

---

### Mecânica 4: Autenticação JWT com Rotação de Refresh Token

**Dois tokens em circulação:**
- **Access token:** JWT, 15 minutos, enviado no header `Authorization: Bearer`
- **Refresh token:** JWT, 7 dias, armazenado em **cookie HTTP-only** (nunca acessível por JavaScript)

**Anti-roubo de token:**
- O hash bcrypt do refresh token é armazenado no banco — nunca o token bruto
- Na rotação, o hash antigo é invalidado e um novo par é emitido
- Se um token já rotacionado é reutilizado → **toda a família é invalidada** (detecção de roubo)

**Rate limiting** nas rotas de auth: 3 registros/min, 5 logins/min, 10 refresh/min por IP.

---

### Mecânica 5: Fila Assíncrona com BullMQ

O sync de marketplaces nunca bloqueia a requisição HTTP — é 100% assíncrono:

```
Cron (30min) → QueueService.enqueue() → Redis Queue → SyncProcessor (5 workers)
```

Comportamentos garantidos:
- Retry automático 3 vezes com backoff exponencial
- Dead-letter queue para jobs que esgotam tentativas (não bloqueiam ciclos futuros)
- Cada job registra: tenantId, marketplace, tempo na fila, tempo de execução, registros sincronizados
- Falha em um marketplace **não afeta** o sync dos demais

---

### Mecânica 6: Auditoria e Conformidade LGPD

**Audit Log imutável:** interceptor `AuditLogInterceptor` registra automaticamente ações sensíveis:

> LOGIN, LOGOUT, REGISTER, MARKETPLACE_CONNECT, MARKETPLACE_DISCONNECT, DATA_EXPORT, ACCOUNT_DELETE, SETTINGS_CHANGE, PASSWORD_CHANGE, USER_INVITE, USER_REMOVE

Cada entrada contém: `tenantId`, `userId`, `action`, `resource`, `resourceId`, `IP`, `timestamp`. Registros nunca são modificados ou deletados.

**LGPD:**
- Exportação de dados pessoais via `GET /api/v1/auth/me/data`
- Exclusão de conta com soft-delete e **período de carência de 30 dias**
- Registro obrigatório de consentimento LGPD no cadastro

---

### Mecânica 7: Observabilidade e Health Check

**Endpoint `GET /api/v1/health`** retorna sem expor estado interno sensível:

```json
{
  "status": "ok",
  "database": "connected",
  "redis": "connected",
  "lastSync": {
    "mercado_livre": "2026-04-08T10:30:00Z",
    "shopee": "2026-04-08T10:28:00Z"
  },
  "uptime": 3600
}
```

Retorna HTTP 503 com `"status": "degraded"` quando algum componente falha.

Todos os logs do backend são **JSON estruturado** (Pino) com campos obrigatórios: `timestamp`, `level`, `requestId`, `module`, `message`.

---

### Schema do Banco de Dados

| Modelo | Propósito |
|--------|-----------|
| `Tenant` | Raiz multi-tenant (uma loja = um tenant) |
| `User` | Usuários com roles: OWNER / ASSISTANT |
| `MarketplaceConnection` | Tokens OAuth criptografados (AES-256), `lastSyncAt`, `expiresAt` |
| `Order` + `OrderItem` | Pedidos normalizados de todos os marketplaces |
| `Payment` | Pagamentos, status, valor em centavos |
| `Fee` | Taxas detalhadas (COMMISSION, SHIPPING, OTHER) |
| `AuditLog` | Append-only, nunca modificado |
| `EmailChangeRequest` | Fluxo de troca de e-mail em 2 passos |

Todas as tabelas têm: `tenant_id` (FK), `created_at`, `updated_at`, `deletedAt` (soft-delete). Valores monetários **sempre em centavos** (inteiro).

---

## Frontend — Vite + React

### Tecnologias

| Camada | Tecnologia |
|--------|-----------|
| Framework | React 19 + Vite + TypeScript |
| Roteamento | React Router v7 |
| Estado global | Zustand (auth + toast) |
| Dados assíncronos | TanStack Query v5 (React Query) |
| Formulários | react-hook-form + Zod |
| UI | shadcn/ui + Tailwind CSS |
| Gráficos | Recharts |
| HTTP | Axios com interceptors |
| Testes E2E | Playwright (12 testes, 3 fluxos críticos) |

### Páginas Implementadas (11)

| Página | Funcionalidade |
|--------|---------------|
| **Login** | Formulário com recuperação de sessão via cookie |
| **Register** | Cadastro com consentimento LGPD obrigatório |
| **Dashboard** | KPI cards, gráficos de receita, comparativo por marketplace, donut de taxas, exportação |
| **Orders** | Listagem com paginação por cursor, filtros, drawer de detalhes |
| **Reconciliation** | Resumo de status, filtros por marketplace e período |
| **Connections** | Cards de marketplace, status do circuit breaker, fluxo OAuth |
| **Settings > Account** | Perfil, troca de e-mail em 2 passos, exclusão de conta |
| **Settings > Organization** | Nome da org, convite e gestão de membros (apenas OWNER) |
| **Settings > Preferences** | Planejado (idioma, timezone, moeda) |
| **Settings > Notifications** | Planejado |
| **Settings > Security** | Planejado (2FA, sessões ativas, audit log) |

---

### Mecânica 1: Code Splitting e Carregamento Lazy

Todas as rotas do dashboard são **lazy-loaded** via `React.lazy()` + `Suspense`:

```typescript
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const OrdersPage = lazy(() => import('./pages/OrdersPage'))
// ...
```

O bundle inicial carrega apenas Login e Register. O restante é carregado sob demanda, respeitando o limite de 3 segundos para o painel de KPIs (ADR-008).

---

### Mecânica 2: Interceptor Axios com Refresh Automático

O cliente HTTP possui dois interceptors:

**Request:** injeta o Bearer token do Zustand em cada requisição.

**Response (401):** em vez de redirecionar ao login, tenta renovar o token:
```
Resposta 401
  → POST /auth/refresh (cookie HTTP-only é enviado automaticamente)
  → Armazena novo access token no Zustand
  → Reexecuta a requisição original com o novo token
  → Se o refresh também falhar → logout + redirect /login
```

Isso garante que a sessão do usuário se mantém sem interrupção visível, desde que o cookie de refresh seja válido.

---

### Mecânica 3: Dashboard com Gráficos Recharts

O painel principal exibe:

- **KPI Cards** com sparklines (área, 30 dias de tendência) — receita bruta, líquida, ticket médio, volume, cancelamentos
- **AreaChart** — Evolução de receita nos últimos 30 dias
- **BarChart** — Comparativo de performance por marketplace
- **PieChart** — Distribuição de receita por canal
- **DoughnutChart** — Breakdown de taxas (comissão, frete, outros)

Todos os gráficos usam `ResponsiveContainer` do Recharts, tooltips customizados com formatação BRL e suporte a filtro de período via URL query params.

---

### Mecânica 4: Filtros Persistidos em URL

O estado dos filtros (status, marketplace, intervalo de datas, cursor de paginação) é sincronizado com os **query params da URL**:

```
/orders?status=PAID&marketplace=MERCADO_LIVRE&cursor=abc123
```

Isso permite compartilhar um estado de filtro, voltar para o mesmo contexto após navegar, e manter o estado ao recarregar a página — sem usar estado global.

---

### Mecânica 5: Loading com Skeleton, Erros com Toast

**Loading:** componentes Skeleton (Tailwind `animate-pulse`) no lugar de spinners — a página mantém a estrutura visual enquanto os dados chegam.

**Erros:** o interceptor do Axios captura erros e dispara notificações toast não-intrusivas. Nenhum stack trace ou objeto de erro bruto é exibido ao usuário.

**Circuit breaker no frontend:** quando um marketplace está OPEN, o card correspondente exibe os dados do cache com badge "última atualização: Xmin atrás" em vez de estado de erro.

---

### Mecânica 6: Exportação de Relatórios

| Volume | Estratégia |
|--------|-----------|
| < 1.000 linhas | Client-side: CSV via PapaParse, PDF via jsPDF |
| ≥ 1.000 linhas | Server-side async via BullMQ; link de download com expiração de 24h |

Todo relatório inclui no cabeçalho: nome do merchant, período, timestamp de geração e filtro de marketplace aplicado. Cada exportação gera uma entrada no Audit Log.

---

## Testes

| Tipo | Quantidade | Cobertura |
|------|-----------|-----------|
| Unitários (motor financeiro) | ~80 | ≥ 90% de linhas |
| Integração (adapters) | ~39 | Auth, ML, Shopee, reconciliação |
| E2E (Playwright) | 12 | 3 fluxos críticos |

**Fluxos E2E cobertos:**
1. Conexão de marketplace (OAuth completo)
2. Carregamento do dashboard (KPIs + gráficos)
3. Exportação de relatório

---

## Segurança

| Mecanismo | Implementação |
|-----------|--------------|
| Senhas | bcrypt com fator 12 |
| JWT secret | ≥ 256 bits (validado no startup) |
| Tokens OAuth | AES-256 criptografado em banco |
| Refresh token | HTTP-only cookie; hash bcrypt no banco |
| Rate limiting | Por IP, por rota de auth |
| Validação de env | Zod no startup — falha rápida com mensagem clara |
| Secrets | Nunca commitados; `.env.example` com placeholders |
| TLS | Obrigatório em produção |

---

## Estado Atual vs. Roadmap

### Concluído (Semanas 1–6, fases 1–2)

- [x] Monorepo com Clean Architecture e 15 ADRs formalizados
- [x] Auth completo: registro, login, refresh token rotation, logout, troca de e-mail, exclusão LGPD
- [x] Adaptadores: Mercado Livre (OAuth 2.0 + webhooks) e Shopee (OAuth HMAC)
- [x] Motor financeiro: margens, reconciliação, KPIs com cache Redis
- [x] Dashboard: 4 gráficos Recharts, KPI cards com sparklines, exportação CSV/PDF
- [x] Pedidos: paginação por cursor, filtros avançados, drawer de detalhes
- [x] Reconciliação: 4 status, filtros por marketplace
- [x] Circuit breaker por marketplace com degradação graciosa
- [x] Health endpoint, audit log imutável, rate limiting
- [x] Gestão de usuários (perfil, org, convite de membros)
- [x] Layout de Settings com 6 abas lazy-loaded
- [x] 119 testes unitários/integração + 12 E2E

### Em Progresso (Semana 6, fase 3)

- [ ] Visualizador de logs no frontend
- [ ] Correção de estado HALF_OPEN do circuit breaker
- [ ] Limpeza e padronização dos logs de sync
- [ ] Página Security no Settings (2FA TOTP, sessões ativas)
- [ ] Página Preferences (idioma, timezone, formato de moeda)
- [ ] Filtros de período no Dashboard
- [ ] Responsividade mobile completa

### Roadmap Pós-MVP

- [ ] Adaptador Amazon SP-API (Finances API, Notifications)
- [ ] Adaptador Magazine Luiza Open API
- [ ] 2FA TOTP completo com QR code
- [ ] Serviço de e-mail transacional (convites, alertas, confirmações)
- [ ] i18n: PT-BR + EN
- [ ] Pipeline de deploy: Vercel (web) + Railway (api)
- [ ] Alertas configuráveis por merchant (threshold de margem, divergência de KPI)
- [ ] Extração de BaseOrdersPersistence e BaseWebhookService como abstrações reutilizáveis

---

## Diferenciais Técnicos

**1. Precisão financeira garantida por arquitetura**  
Valores em centavos (inteiros) em toda a stack — do banco ao frontend. Impossível ter erro de arredondamento.

**2. Resiliência por design, não por workaround**  
Circuit breaker por marketplace, retry com backoff, dead-letter queue e dados em cache no estado OPEN. Um marketplace fora do ar não derruba o dashboard.

**3. Isolamento total por marketplace**  
Adicionar um novo marketplace é criar um módulo NestJS isolado implementando `MarketplaceAdapter`. Nenhuma linha do núcleo financeiro ou da UI precisa ser tocada.

**4. Rastreabilidade de cada centavo**  
Cada valor calculado (margem, KPI, reconciliação) é auditável até o nível de order ID, payment ID e fee ID. Sem caixas pretas.

**5. Conformidade LGPD nativa**  
Exportação de dados, exclusão com carência, consentimento no cadastro e audit log imutável implementados desde o início — não como retrofit.

---

## Métricas do Projeto

| Métrica | Valor |
|---------|-------|
| Tempo de desenvolvimento | 6 semanas |
| Commits | 50+ |
| Módulos backend | 12 |
| Páginas frontend | 11 |
| Testes unitários/integração | 119 |
| Testes E2E | 12 |
| ADRs formalizados | 15 (todos Accepted) |
| Marketplaces integrados | 2 (ML + Shopee) |
| Marketplaces no roadmap | 2 (Amazon + Magalu) |
