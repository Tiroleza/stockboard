# Orders Page — Plano de Redesign (Fase 1 + 2)

**Branch:** `feat/orders-phase-1-2`
**Status:** Planejado — ainda não implementado
**Estratégia:** Visual primeiro com dados mockados, backend depois da validação

---

## Contexto

A tela atual (`web/src/pages/OrdersPage.tsx`) é muito rasa:
- 2 selects nativos (marketplace, status)
- Tabela plana sem interpretação
- Drawer de detalhe simples
- Nenhum dado é interpretado, apenas listado
- Nenhuma vantagem real em usar a aba — o dashboard já mostra totais

O objetivo do redesign é transformar a aba de Pedidos em uma **ferramenta de análise operacional** — não apenas uma lista.

---

## Estratégia de entrega

1. **Fase A (este plano):** implementar todo o modelo visual com dados mockados locais. Validar com o usuário o que fica e o que sai.
2. **Fase B (depois da validação):** implementar o contrato real no backend, remover os mocks, ligar o fio.

Esta separação evita gastar esforço de backend em decisões visuais ainda não validadas.

---

## Fase 1 — Valor imediato

### 1.1 Barra de KPIs contextual (topo da página)
Strip horizontal de cards KPI que **recalcula conforme os filtros ativos**. Visual idêntico aos cards do `DashboardPage`. Mostra:
- Pedidos no escopo
- GMV (BRL)
- Ticket médio
- Custo de frete total
- Margem líquida estimada (verde/vermelho; "incompleto" quando null)
- Taxa de cancelamento (%)

Responsivo: 2 col mobile, 3 tablet, 6 desktop. Skeleton no loading.

### 1.2 Filtro de data
Dois `<input type="date">` estilizados, labels "De" / "Até". Sem popover de calendário no MVP — simplicidade primeiro.

### 1.3 Busca textual
Shadcn `Input` com ícone de busca, debounce de 300ms. Match por substring no `externalId`, case-insensitive. Persistido em URL.

### 1.4 Substituir selects nativos por shadcn
Criar `web/src/components/ui/select.tsx` (scaffold shadcn, sem adicionar dep nova se possível). Aplicar em marketplace e status.

### 1.5 Faixa de valor
Dois inputs numéricos pequenos "Mín R$" / "Máx R$". Conversão para cents internamente.

### 1.6 URL sync + "Limpar filtros"
Todo estado de filtro vive em query params (ADR-008). Link "Limpar filtros" reseta tudo.

---

## Fase 2 — Diferencial

### 2.1 Chips de atenção (entre KPI bar e filtros)
Linha de chips clicáveis que aplicam filtros compostos. Cada chip mostra badge com contagem vinda de `kpis.attention.*`:
- Divergências de pagamento
- Margem negativa
- Parados em PENDING > 48h
- Cancelados últimos 7 dias
- Devolvidos no mês

Apenas um preset ativo por vez. Segundo clique desativa.

### 2.2 Colunas enriquecidas na tabela
Novas colunas:
- **Margem** — badge colorido (verde/vermelho/muted) com `netMarginPercent` formatado ("23.5%"), "—" se null. Tooltip com valor em BRL.
- **Conciliação** — badge: `MATCHED` / `UNMATCHED_SALE` / `AMOUNT_MISMATCH` / "—".

Colunas existentes mantidas: externalId, marketplace, status, totalAmount, shippingCost, date.

### 2.3 Cards responsivos no mobile
Em < 768px, tabela vira lista de cards. Cada card mostra: externalId + status badge | marketplace + data | total + margem | conciliação. Tap abre o drawer.

### 2.4 Drawer de detalhe rico
Reorganizar em seções:
1. **Identificação** (existente)
2. **Decomposição financeira** — waterfall: Receita bruta → Comissão marketplace → Frete → Outras taxas → Custo do produto → Margem líquida. Quando custo null: "Custo não informado" + CTA "Informar custo" (desabilitado por ora).
3. **Status de conciliação** — badge + explicação. Para `AMOUNT_MISMATCH` mostra diff em BRL.
4. **Timeline de status** — lista vertical simples de eventos (criado, pago, enviado, entregue) com timestamps. Sem lib externa.
5. **Itens** (existente)
6. **Ações** — footer com "Ver no marketplace" e "Marcar como revisado" (ambos desabilitados por ora com TODO).

---

## Contrato de dados (mock nesta fase, real depois)

### `Order` estendido
Campos opcionais novos adicionados a `useOrders.ts`:
```ts
netMarginCents: number | null;
netMarginPercent: number | null;     // integer 2dp (2350 = 23.50%)
reconciliationStatus: 'MATCHED' | 'UNMATCHED_SALE' | 'AMOUNT_MISMATCH' | null;
```

### `UseOrdersParams` estendido
```ts
dateFrom?: string;           // YYYY-MM-DD
dateTo?: string;             // YYYY-MM-DD
search?: string;             // externalId substring ci
minAmountCents?: number;
maxAmountCents?: number;
reconciliation?: 'MATCHED' | 'UNMATCHED_SALE' | 'AMOUNT_MISMATCH';
attentionPreset?:
  | 'divergences'
  | 'negativeMargin'
  | 'stalePending'
  | 'cancelledLast7d'
  | 'returnedThisMonth';
```

### Novo hook `useOrdersKpis(params)`
Retorna o agregado dos pedidos filtrados:
```ts
{
  data: {
    orderCount: number;
    grossRevenueCents: number;
    averageTicketCents: number;
    totalShippingCostCents: number;
    netProfitCents: number | null;
    averageMarginPercent: number | null;  // int 2dp
    cancellationRate: number;              // int 2dp
    reconciliation: {
      matched: number;
      unmatchedSale: number;
      amountMismatch: number;
      divergentAmountCents: number;
    };
    attention: {
      negativeMargin: number;
      stalePending: number;
      cancelledLast7d: number;
      returnedThisMonth: number;
      divergences: number;
    };
  };
  meta: { requestId: string; computedAt: string };
}
```

---

## Organização de arquivos (Fase A — visual)

### Novos
```
web/src/components/orders/
  OrdersKpiBar.tsx
  AttentionChips.tsx
  OrdersFiltersBar.tsx
  OrderMarginBadge.tsx
  ReconciliationBadge.tsx
  OrderDetailDrawer.tsx          # extraído de OrdersPage e enriquecido
  OrderCardMobile.tsx
  OrderFinancialDecomposition.tsx
  OrderStatusTimeline.tsx

web/src/components/ui/
  select.tsx                     # novo shadcn primitive (ou wrapper)
  badge.tsx                      # se não existir

web/src/lib/mocks/
  orders.ts                      # generateMockOrders, mockOrdersResponse,
                                 # mockOrdersKpis, filterMockOrders
```

### Modificados
```
web/src/pages/OrdersPage.tsx     # refatorado em composição slim
web/src/hooks/useOrders.ts       # tipos estendidos + short-circuit para mock
web/src/lib/constants/strings.ts # novas seções: kpiBar, attention,
                                 # filtersBar, decomposition, timeline,
                                 # reconciliation
```

### Não tocar
- `api/**` — backend intocado nesta fase
- `web/src/pages/DashboardPage.tsx` — fora do escopo

---

## Marcadores para a Fase B

Todo short-circuit de mock deve carregar um comentário `// TODO(phase-3):` para localização rápida quando o backend chegar. Locais previstos:
- `useOrders` — short-circuit que resolve de `mockOrdersResponse`
- `useOrdersKpis` — idem
- CTA "Informar custo" no drawer
- CTA "Ver no marketplace" no drawer
- CTA "Marcar como revisado" no drawer

---

## Fase B — Backend (depois da validação visual)

Quando o modelo visual estiver aprovado, o agente `financial-engine` executa:

### Extensão do `GET /api/v1/orders`
Novos query params (todos opcionais, aditivos):
- `dateFrom`, `dateTo` — filtro em `createdAt` UTC
- `search` — Prisma `contains` + `mode: 'insensitive'` em `externalId`
- `minAmountCents`, `maxAmountCents` — filtro em `totalAmountCents`
- `reconciliation` — pós-filtro em status computado

Cada item da resposta ganha `netMarginCents`, `netMarginPercent`, `reconciliationStatus`.
- Margem via `MarginService.calculateMarginBatch(ids)` (já existe).
- Reconciliação computada inline na mesma query (include `payments` APPROVED, derivar status com a mesma lógica de `ReconciliationService.reconcile`).
- `OrdersModule` precisa importar `FinancialModule`.

### Novo `GET /api/v1/orders/kpis`
Mesmos filtros (sem cursor/limit). Retorna o shape do `useOrdersKpis` descrito acima.
- Uma query Prisma única sobre o conjunto filtrado, walk em memória para margens + reconciliação + attention counts.
- Cache Redis chave `orders_kpis:{tenantId}:{hash-filtros}`, TTL 60s.
- Envelope padrão `{ data, meta: { requestId, computedAt } }` (ADR-014).
- Respeitar ADR-015 (tenant scope) e ADR-006 (aritmética em cents).

### Testes
- Unit tests co-localizados em `orders.service.spec.ts` cobrindo novos filtros e `computeKpisForFilter`.
- Mock de PrismaService, RedisService, MarginService. Sem DB real.

---

## Fora do escopo (Fase 3 ou além)

- Sorting na tabela
- Bulk actions (checkbox + ações em massa)
- Views salvas / filter presets customizados pelo usuário
- Toggle de visibilidade de colunas
- Export server-side com fila (ADR-010) para datasets > 1000 linhas
- Fluxo real de "Informar custo" / "Ver no marketplace" / "Marcar revisado"

---

## ADRs relevantes

- **ADR-006** — Financial engine: aritmética em cents, decomposição completa de margem
- **ADR-008** — UI: shadcn, Tailwind, skeletons, responsividade, strings centralizadas, URL state
- **ADR-014** — Envelope padrão de resposta, paginação por cursor
- **ADR-015** — Multi-tenancy: queries scoped por `tenantId`, cache Redis namespaced
- **ADR-004** — Redis TTL explícito, invalidação

---

## Critérios de aceite — Fase A

- `cd web && npm run build` passa
- `cd web && npm run lint` passa (se existir)
- Typecheck passa
- Página renderiza completa sem o backend rodando — tudo vem de `web/src/lib/mocks/orders.ts`
- Todos os filtros interativos e refletem em URL
- Chips de atenção atualizam contagens
- Drawer abre e mostra todas as seções
- Desktop / tablet / mobile todos intencionais
- Nenhuma string pt-BR hardcoded fora de `strings.ts`
- Nenhum arquivo em `api/**` modificado
- Todo short-circuit de mock tem `// TODO(phase-3):`
