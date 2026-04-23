# Estudo de Viabilidade — Tela de Pendências

> Data: 2026-04-23
> Status: **Front-end mockado** em `/pendencias`, back-end pendente.
> Relacionado a: ADR-005, ADR-006, ADR-010, ADR-011, ADR-012, ADR-014, ADR-015.

---

## 1. Contexto

A tela antiga de **Reconciliação** foi removida por baixa utilidade (duplicava informação que os marketplaces já mostram). Em seu lugar, introduzimos **Pendências** — uma central de atenção financeira que consolida, em perspectiva do vendedor, tudo que:

- tem **dinheiro em R$** associado,
- tem **prazo/SLA** acionável,
- e **não é encontrado consolidado em nenhum marketplace** (porque cruza os canais).

A tela cobre **5 tipos de caso**:

1. **Repasses** — próximos repasses a receber, por canal, com data prevista.
2. **Contestações** — valores cobrados a mais que podem ser recuperados.
3. **Devoluções** — em curso ou concluídas, com custo total apurado.
4. **Cancelamentos** — pós-envio, sem estorno de fee, com dano financeiro mensurável.
5. **Anomalias** — desvios de comissão/fee acima do histórico do próprio SKU.

**Diferencial:** cada linha do feed tem **valor em R$**, **prazo** e **ação sugerida**. Ordenação por prioridade (urgência de SLA × magnitude do valor).

---

## 2. Estado atual (front-end)

Implementado em `web/src/pages/PendenciasPage.tsx` e `web/src/components/pendencias/*`:

- ✅ Página `/pendencias` na sidebar (ícone `Inbox`)
- ✅ Header + 4 KPI cards: A receber / Em disputa / Perdido / Em risco
- ✅ Chips filtráveis (Todas + 5 tipos) com contagem por chip
- ✅ Feed único com card por caso (barra colorida por tipo, tag, ícone de marketplace, chip de SLA, botão de ação)
- ✅ Ordenação por prioridade (SLA weight × amount)
- ✅ Filtro de período (7/30/90 dias via `?period=` no URL, usando `PeriodSelector` global do Topbar)
- ✅ Export CSV/PDF (registrado via `useTopbarStore.setExportConfig`)
- ✅ 12 casos mock cobrindo os 5 tipos, com `detectedDaysAgo` para o filtro funcionar visualmente

**Ainda é mock:** dados hardcoded em `mockData.ts`. Não há persistência, detecção, ou agregação real.

---

## 3. O que já existe no back-end (reaproveita)

| Asset | Status | Uso em Pendências |
|---|---|---|
| Schema `Order` (status, totalAmount, shippingCost) | ✅ pronto | Fonte primária de cancelamentos, devoluções |
| Schema `Payment` (amount, status, paidAt, externalId) | ✅ pronto | Fonte primária de repasses |
| Schema `Fee` (type + amount + description por pedido) | ✅ pronto | Insumo para contestações e anomalias |
| ML adapter (`fetchOrders`, `fetchFinancials`) | ✅ pronto | Extensão para repasses + claims |
| Shopee adapter (com escrow detail) | ✅ pronto | Extensão para release_time + returns |
| `reconciliation.service.ts` — detecta `AMOUNT_MISMATCH` | ✅ pronto | **Base direta para Contestações** |
| `margin.service.ts` — cálculo de margem | ✅ pronto | Baseline de anomalias |
| Sync via BullMQ + `sync.processor.ts` | ✅ pronto | Trigger do detector de pendências |
| Multi-tenancy + RLS (ADR-015) | ✅ pronto | Necessário em toda query |
| Redis cache (ADR-004) | ✅ pronto | KPIs agregados |

---

## 4. Análise de viabilidade por tipo de caso

### 4.1 🟢 Repasses — esforço **~1 dia**

**Dado necessário:** data prevista de liberação por pagamento.

**Gaps:**
- Schema `Payment` não tem `scheduledReleaseAt`
- Shopee `paidAt` é nulo de propósito (escrow sem timestamp no payload atual capturado)
- ML adapter pode não estar buscando `money_release_date` da API Orders (precisa auditar `mercadolivre.adapter.ts`)

**Trabalho:**
1. Migration: `payments.scheduled_release_at TIMESTAMPTZ NULL`
2. ML adapter: capturar `money_release_date` no `fetchOrders`
3. Shopee adapter: ler `release_time` do escrow (campo existe na API oficial, adapter atual ignora — verificar em conta real)
4. Query: `SELECT SUM(amount_cents) FROM payments WHERE tenant_id=? AND scheduled_release_at BETWEEN now() AND now() + interval '14 days'`
5. Cache Redis com TTL de 5-10min

**Risco:** se marketplace não expõe `release_time`, fallback é estimar por ciclo (ML quinzenal, Shopee 3-7 dias após COMPLETED). **ADR-005 proíbe fabricar dados** — estimativa deve ser exibida como "data estimada" com disclaimer, nunca como dado definitivo.

---

### 4.2 🟢 Contestações — esforço **~1 dia**

**Dado necessário:** pedidos com divergência entre valor esperado e valor pago/fee cobrado.

**Base já existe:** `reconciliation.service.ts` produz `AMOUNT_MISMATCH`. É só transformar em caso acionável.

**Gaps:**
- Para detectores avançados ("fee acima do padrão do SKU", "taxa duplicada") é necessário baseline histórico ou comparação intra-pedido
- Persistência de estado do caso (novo / em contestação / recuperado / perdido)

**Trabalho (MVP):**
1. Job após sync que itera sobre pedidos com `reconciliation_status = 'AMOUNT_MISMATCH'` dos últimos N dias
2. Para cada pedido, criar/atualizar uma `AttentionCase` com:
   - `type = CONTESTACAO`
   - `amountCents = diff absoluto`
   - `slaDeadline = paidAt + 60d (ML) / 30d (Shopee)`
3. Threshold mínimo configurável por tenant (ex.: só gera caso se `diff >= R$ 5`) para evitar ruído

**Extensões futuras:**
- Gerador de "pacote de contestação" (PDF/CSV com IDs + evidências + prints) que o vendedor cola no chamado do marketplace
- Detector de fee duplicada (dois `Fee` do mesmo tipo no mesmo pedido)

**Risco:** hoje precisamos amostrar quantos pedidos caem em `AMOUNT_MISMATCH` em produção. Se muitos, feed polui. Threshold mínimo resolve.

---

### 4.3 🟡 Cancelamentos — esforço **~1 dia**

**Dado necessário:** timestamps de transição (`shippedAt`, `cancelledAt`) + status de refund da fee.

**Gaps:**
- Schema `Order` tem `status` atual mas não timestamps de transição — só `createdAt`/`updatedAt`
- Payment/Fee não têm "refund event" — modelo de refund ainda não está definido (novo Payment negativo? patch no existente?)

**Trabalho:**
1. Decisão: adicionar colunas `shipped_at`/`cancelled_at` em `orders`, **ou** criar `order_status_history (order_id, status, changed_at)`
2. Adapters: capturar esses timestamps ao sincronizar
3. Modelo de refund: consenso entre `data-layer` e `financial-engine`
4. Detector: `SELECT * FROM orders WHERE status='CANCELLED' AND cancelled_at > shipped_at AND NOT EXISTS (refund events)`

**Risco:** mudança no modelo de refund tem efeito em cascata na margem — exige alinhamento com `financial-engine`.

---

### 4.4 🟡 Devoluções — esforço **~3-4 dias** (o mais pesado)

**Dado necessário:** eventos de claim/return do marketplace com motivo, valor reembolsado, frete reverso.

**Gaps grandes:**
- Adapters **não** chamam `/claims` (ML) nem `/returns` (Shopee) hoje — são endpoints separados de orders
- Schema não tem modelo de devolução — só o status `RETURNED` no pedido
- Estados de devolução no marketplace são complexos (em análise, mediação, resolvido, reembolsado parcial, etc.)

**Trabalho:**
1. Novo modelo `ReturnEvent`:
   ```prisma
   model ReturnEvent {
     id               String   @id @default(cuid())
     tenantId         String
     orderId          String
     externalId       String   // claim_id no ML, return_sn no Shopee
     reason           String?  // motivo declarado pelo comprador
     refundAmountCents Int
     reverseShippingCents Int  @default(0)
     state            ReturnState // OPEN, UNDER_REVIEW, RESOLVED_REFUNDED, RESOLVED_NO_REFUND
     openedAt         DateTime
     resolvedAt       DateTime?
     raw              Json     // payload bruto pro debug
   }
   ```
2. ML adapter: integração com `/claims` API (documentação fraca, vários estados)
3. Shopee adapter: integração com `/returns` API
4. Agregação de custo total da devolução (fee retida + frete ida perdido + frete volta + reembolso)

**Risco:** documentação das APIs de claim/return é significativamente pior que orders. Tempo estimado pode dobrar se encontrar edge cases de estado. **Contract test obrigatório** contra fixture real (ADR-009).

---

### 4.5 🟡 Anomalias — esforço **~1.5 dia**

**Dado necessário:** baseline histórico de fee % por SKU + marketplace.

**Gaps:**
- Não existe agregação histórica
- Lógica nova de detecção (desvio-padrão ou regra simples)

**Trabalho:**
1. Novo modelo `SkuFeeBaseline`:
   ```prisma
   model SkuFeeBaseline {
     id              String   @id @default(cuid())
     tenantId        String
     marketplace     MarketplaceType
     skuExternalId   String
     avgFeePercent   Decimal  // média dos últimos 90d
     stdDevFeePercent Decimal
     sampleSize      Int
     lastComputedAt  DateTime
     @@unique([tenantId, marketplace, skuExternalId])
   }
   ```
2. Job BullMQ agendado (1×/dia) recomputando baselines
3. Detector: para cada pedido novo, comparar `feePercent atual` vs `avgFeePercent ± N*stdDev`. Gera `AttentionCase` se desvio > threshold
4. Threshold configurável por tenant (default: 2 desvios-padrão ou ≥ 2p.p. absoluto)

**Risco:** lojistas com SKUs novos/poucos pedidos não têm baseline estatística confiável (`sampleSize < 10`). Detector precisa ignorar amostra pequena.

---

## 5. Infraestrutura comum a todos os tipos

### 5.1 Novo modelo `AttentionCase`

```prisma
model AttentionCase {
  id              String    @id @default(cuid())
  tenantId        String    @map("tenant_id")
  type            CaseType      // REPASSE | CONTESTACAO | DEVOLUCAO | CANCELAMENTO | ANOMALIA
  state           CaseState     // NEW | IN_DISPUTE | RESOLVED_RECOVERED | RESOLVED_LOST | IGNORED
  marketplace     MarketplaceType

  // Valor financeiro envolvido
  amountCents     Int       @map("amount_cents")

  // SLA
  slaDeadline     DateTime? @map("sla_deadline")

  // Referências opcionais ao objeto-fonte (soft FKs)
  orderId         String?   @map("order_id")
  paymentId       String?   @map("payment_id")
  feeId           String?   @map("fee_id")
  returnEventId   String?   @map("return_event_id")

  // Texto renderizado (gerado pelo detector, permite variação por caso)
  title           String
  context         String
  action          String    // "Abrir contestação", etc.

  // Ciclo de vida
  detectedAt      DateTime  @default(now()) @map("detected_at")
  stateChangedAt  DateTime  @default(now()) @map("state_changed_at")
  resolvedAt      DateTime? @map("resolved_at")

  tenant Tenant @relation(fields: [tenantId], references: [id])

  // Idempotência — 1 caso por (tenant, type, orderId) evita duplicar em re-sync
  @@unique([tenantId, type, orderId])
  // Query por urgência
  @@index([tenantId, state, slaDeadline])
  // Query por tipo (chips do feed)
  @@index([tenantId, type, detectedAt])

  @@map("attention_cases")
}

enum CaseType {
  REPASSE
  CONTESTACAO
  DEVOLUCAO
  CANCELAMENTO
  ANOMALIA
}

enum CaseState {
  NEW
  IN_DISPUTE
  RESOLVED_RECOVERED
  RESOLVED_LOST
  IGNORED
}
```

**Constraints:**
- `tenant_id` em toda query — RLS ADR-015
- Idempotência via `@@unique` — upsert no detector
- Índices otimizados para os 2 padrões de query (SLA e tipo)

---

### 5.2 API layer (ADR-014)

| Endpoint | Método | Retorno |
|---|---|---|
| `/api/v1/pendencias/kpis?periodDays=30` | GET | `{ toReceive, inDispute, lost, atRisk }` com contagens e aggregated amounts |
| `/api/v1/pendencias/cases?type=&state=&periodDays=&cursor=` | GET | Paginado (cursor-based ADR-014) |
| `/api/v1/pendencias/cases/:id/state` | PATCH | Atualiza state (`NEW → IN_DISPUTE`, etc.) |
| `/api/v1/pendencias/cases/:id/export-package` | GET | (opcional) pacote PDF/CSV pra contestação |

**Envelope padrão** `{ data, meta: { requestId, ... } }` (ADR-014).
**Todas as queries** scoped por `tenant_id` extraído do JWT.
**Monetário** como integer cents (ADR-006).
**KPIs** com cache Redis TTL 5-10min (ADR-004), invalidado após sync.

---

### 5.3 Detector / Scheduler

**Gatilho:** após cada sync de marketplace (`sync.processor.ts` completa).

**Fluxo (pseudocódigo):**
```ts
@Processor('sync-completed')
async handleSyncCompleted(job) {
  const { tenantId, marketplace } = job.data;
  await Promise.all([
    detectRepasses(tenantId, marketplace),
    detectContestacoes(tenantId, marketplace),
    detectCancelamentos(tenantId, marketplace),
    detectDevolucoes(tenantId, marketplace),
    detectAnomalias(tenantId, marketplace),  // depende de SkuFeeBaseline
  ]);
  await invalidatePendenciasKpiCache(tenantId);
}
```

**Cada detector:**
1. Query no banco para encontrar novos casos
2. `upsert` em `AttentionCase` (idempotente via `@@unique`)
3. Não modifica casos já resolvidos manualmente

**Circuit breaker (ADR-012):** um detector com falha não bloqueia os outros.

**Log estruturado (ADR-011):** cada execução loga `{tenant_id, marketplace, cases_detected, cases_updated, duration_ms}`.

---

### 5.4 Frontend wire-up

Trocar nos arquivos atuais:

| Arquivo | De | Para |
|---|---|---|
| `PendenciasPage.tsx` | `MOCK_CASES` | `usePendenciasCases({ periodDays, type })` |
| `PendenciasPage.tsx` | `KPI_DATA` | `usePendenciasKpis({ periodDays })` |
| `CaseCard.tsx` | `<button>{action}</button>` estático | `<button onClick={mutateState(id, 'IN_DISPUTE')}>` |

Hooks novos em `web/src/hooks/usePendencias.ts` usando TanStack Query.

**Esforço:** **~0.5 dia**.

---

## 6. Plano faseado

### Fase 1 — MVP funcional (~1 semana, 4 dias de dev)

Objetivo: entregar valor visível com o mínimo de escopo novo.

1. Schema `AttentionCase` + migration + seed (**2h**)
2. API REST `/pendencias/kpis` + `/pendencias/cases` + PATCH state (**1 dia**)
3. Detector + scheduler (**1 dia**)
4. **Repasses** — adapter extension + detector (**1 dia**)
5. **Contestações** — aproveitando `AMOUNT_MISMATCH` existente (**1 dia**)
6. Frontend wire-up (**0.5 dia**)

Ao fim da Fase 1, KPIs **A receber** e **Em disputa** passam a refletir dados reais. Abas **Devoluções / Cancelamentos / Anomalias** exibem empty state apropriado.

### Fase 2 — Operacional (~2-3 dias)

7. **Cancelamentos** — timestamps de transição + modelo de refund (**1 dia**)
8. Detector de fee duplicada (intra-pedido, sem baseline) (**0.5 dia**)
9. Gerador de pacote de contestação (PDF/CSV) (**1 dia**)

### Fase 3 — Analítica (~5 dias)

10. **Devoluções** — `ReturnEvent` + adapters ML e Shopee (**3-4 dias**)
11. **Anomalias** — `SkuFeeBaseline` + detector (**1.5 dia**)

### Total

| Fase | Dias | Valor entregue |
|---|---:|---|
| 1 | 4 | 2 dos 5 tipos (os mais comuns em $$$) + infra |
| 2 | 3 | +1 tipo + contestação robusta |
| 3 | 5 | +2 tipos restantes (completude) |
| **Total** | **12 dias** | Feature completa |

---

## 7. Riscos técnicos

| # | Risco | Mitigação |
|---|---|---|
| R1 | ML `money_release_date` pode não estar no payload que o adapter captura | Auditar `mercadolivre.orders.service.ts` antes da Fase 1; fallback via estimativa com disclaimer |
| R2 | Shopee `release_time` ausente no payload atual do adapter | Testar em conta real com pedidos COMPLETED; se ausente, usar estimativa declarada |
| R3 | `AMOUNT_MISMATCH` em produção gera ruído (muitos casos de R$ 0,01–R$ 5) | Threshold mínimo por tenant; default R$ 5 |
| R4 | Adapters de claims/returns (Fase 3) têm documentação fraca | Alocar buffer de 50% no tempo; contract tests obrigatórios contra fixture real |
| R5 | `AttentionCase` pode crescer muito (ordem de 10k+ por tenant/mês) | Particionamento por `tenant_id` + retenção de `RESOLVED_*` por 90d |
| R6 | Mudança no modelo de refund afeta margin calculation | Alinhamento prévio com `financial-engine` antes da Fase 2 |
| R7 | SkuBaseline com amostra pequena gera falsos positivos de anomalia | Detector ignora se `sampleSize < 10` |
| R8 | Detectores podem quebrar sync se um falhar | Isolamento por tipo + circuit breaker (ADR-012) |

---

## 8. ADRs que regem a implementação

- **ADR-005** — proíbe fabricar dados; campos de data ausentes devem voltar como `NOT_AVAILABLE`, nunca estimativa silenciosa
- **ADR-006** — monetário sempre em integer cents; cálculo financeiro server-side
- **ADR-010** — export de PDF/CSV; retention de download
- **ADR-011** — log estruturado de todo detector, `/health` inclui última execução
- **ADR-012** — circuit breaker por marketplace; um detector com falha não bloqueia outros
- **ADR-014** — API com envelope `{data, meta}`, cursor-based pagination, `requestId` em meta, monetário como integer + currency
- **ADR-015** — tenant context em toda query; RLS enforced

---

## 9. Alternativas consideradas (descartadas)

| Alternativa | Por que descartada |
|---|---|
| Reutilizar tela de Reconciliação com mudança só de cosmetic | Reconciliação mostra 4 status abstratos (MATCHED/UNMATCHED/...) — perspectiva de contador. Pendências é perspectiva de vendedor: ação, não status. |
| Colocar tudo como sub-aba do Dashboard | Dashboard é overview; Pendências é inbox operacional — comportamentos e frequência de uso diferentes. |
| Criar tela separada por tipo (5 páginas na sidebar) | Fragmenta atenção do usuário; prioridade cross-type (SLA × valor) fica impossível. |
| Notificações push em vez de tela | Não substitui — vendedor precisa *voltar* e ver estado consolidado. Push serve como gatilho para abrir a tela. |

---

## 10. Próximos passos

1. **Aprovação** do escopo e do faseamento
2. **Validação** do modelo `AttentionCase` com `data-layer` e `financial-engine`
3. **Auditoria** dos campos disponíveis nos adapters atuais (ML `money_release_date`, Shopee `release_time`)
4. **Decisão** sobre modelo de refund (novo `PaymentRefund`? flag em `Payment`?)
5. **Kick-off da Fase 1** — uma semana de dev concentrado

---

*Documento vivo — atualizar ao concluir cada fase.*
