# Orders Page — Plano de Implementação (Estado Atual + Próximos Passos)

**Branch:** `feat/orders-phase-1-2`
**Data da análise:** 2026-04-10
**Documento relacionado:** `ORDERS_REDESIGN_PLAN.md` (plano original de redesign)
**Escopo:** Detalhamento operacional da task com base no estado *já implementado* do front end.

---

## 1. Resumo executivo

A Fase 1 do redesign está majoritariamente implementada no front end (KPI bar, filtros avançados, mocks, contrato de dados estendido). A Fase 2 (diferencial analítico) ainda está **parcialmente zerada** — faltam chips de atenção, colunas enriquecidas, cards mobile e drawer rico. Este documento:

1. Mapeia o que **já existe** linha a linha.
2. Lista o que **falta** para fechar a Fase A (visual com mocks).
3. Reorganiza a execução em lotes que podem ser paralelizados por subagentes.
4. Mantém a Fase B (backend) intocada e referenciada ao plano original.

---

## 2. Estado atual do front end

### 2.1 Já implementado ✅

#### Contrato de dados (`web/src/hooks/useOrders.ts`)
- `Order` estendido com `netMarginCents`, `netMarginPercent`, `reconciliationStatus` — linhas 21–34.
- `UseOrdersParams` estendido com `dateFrom`, `dateTo`, `search`, `minAmountCents`, `maxAmountCents` — linhas 47–57.
- `OrdersKpis` + `OrdersKpisResponse` definidos (incluindo blocos `reconciliation` e `attention`) — linhas 59–85.
- `useOrders` curto-circuita via `mockOrdersResponse` — linhas 87–99. Tem `// TODO(phase-3):`.
- `useOrdersKpis` curto-circuita via `mockOrdersKpis` — linhas 101–113. Tem `// TODO(phase-3):`.

#### Mocks (`web/src/lib/mocks/orders.ts`, 742 linhas)
- Dataset mockado populado com variedade (status, reconciliação, margens positivas/negativas/null).
- `mockOrdersResponse(params)` filtra in-memory.
- `mockOrdersKpis(params)` calcula agregados para a KPI bar.

#### Página (`web/src/pages/OrdersPage.tsx`)
- Estado de filtros em URL já completo (`marketplace`, `status`, `search`, `dateFrom`, `dateTo`, `minAmount`, `maxAmount`, `cursor`) — linhas 191–216.
- Integração com `OrdersKpiBar` (linha 301) e `OrdersFiltersBar` (linha 305).
- Tabela + pagination + drawer de detalhe **ainda no formato antigo** (plana, sem margem nem reconciliação).
- `ExportMenu` + `PeriodSelector` já integrados no header.

#### KPI bar (`web/src/components/orders/OrdersKpiBar.tsx`)
- 5 cards: pedidos, ticket médio, receita bruta (hero center), margem líquida, cancelamentos — linhas 162–199.
- Skeletons com altura fixa evitam layout shift.
- Cores condicionais para margem (verde/vermelho/muted) e cancelamento (verde/laranja/amarelo).
- Strings em `STRINGS.ordersKpiBar`.

#### Filtros (`web/src/components/orders/OrdersFiltersBar.tsx`)
- `MarketplaceToggle` custom com ícones e cores da marca (ML amarelo, Shopee laranja).
- `Select` shadcn para status com dots coloridos.
- Search expansível com debounce 300ms.
- Collapsible "Filtros avançados" com date range + min/max amount.
- "Limpar filtros" reservando espaço (sem layout shift).
- Reset de `cursor` em cada mudança de filtro.

#### Primitivos shadcn novos
- `web/src/components/ui/select.tsx` ✅
- `web/src/components/ui/collapsible.tsx` ✅
- `web/src/components/ui/dropdown-menu.tsx` ✅ (usado em `ExportMenu`)

#### Strings (`web/src/lib/constants/strings.ts`)
- Blocos `orders.*` e `ordersKpiBar.*` prontos — linhas 218–301.

---

### 2.2 Parcial / ainda no padrão antigo ⚠️

- **Tabela de pedidos** (`OrdersPage.tsx` linhas 312–389): ainda tem apenas 6 colunas planas (externalId, marketplace, status, totalAmount, shippingCost, date). Sem coluna de margem, sem coluna de conciliação.
- **Drawer de detalhe** (`OrderDetailDrawer` linhas 114–182): ainda no formato "grid de DetailRow". Sem decomposição financeira, sem timeline, sem seção de conciliação, sem footer de ações. Está inline em `OrdersPage.tsx` — precisa ser extraído.
- **ExportMenu** exporta só as 6 colunas antigas. Precisa acrescentar margem e conciliação quando a tabela for atualizada.

---

### 2.3 Ainda não implementado ❌

- `AttentionChips.tsx` — chips de atenção clicáveis (Fase 2.1).
- `OrderMarginBadge.tsx` — badge colorido reutilizável para coluna e drawer.
- `ReconciliationBadge.tsx` — badge de status de conciliação.
- `OrderDetailDrawer.tsx` (extraído + rico) — Fase 2.4.
- `OrderCardMobile.tsx` — cards responsivos para < 768px (Fase 2.3).
- `OrderFinancialDecomposition.tsx` — waterfall de margem dentro do drawer.
- `OrderStatusTimeline.tsx` — timeline vertical de eventos dentro do drawer.
- `AttentionPreset` no `UseOrdersParams` — ainda não existe o tipo nem a chave URL `preset`.
- Strings novas em `strings.ts`: `ordersAttention`, `ordersDecomposition`, `ordersTimeline`, `ordersReconciliation`, `ordersMargin`.
- Campo `statusHistory?: { status, at }[]` opcional no tipo `Order` para alimentar a timeline (mock-only nesta fase).
- Mocks: adicionar `statusHistory` + suporte a filtro `preset` em `mockOrdersResponse` e contagens de `attention` já existem no `mockOrdersKpis` (verificar).

---

## 3. Próximos passos — organização operacional

### Lote 1 — Fundações reutilizáveis (sem dependências) 🟩
**Pode rodar em paralelo por 1 subagente `ui` ou inline.**

1. **Estender strings** (`web/src/lib/constants/strings.ts`)
   - Adicionar seções:
     - `ordersAttention`: { divergences, negativeMargin, stalePending, cancelledLast7d, returnedThisMonth }
     - `ordersMargin`: { negative, incomplete, tooltipLabel }
     - `ordersReconciliation`: { MATCHED, UNMATCHED_SALE, UNMATCHED_PAYMENT, AMOUNT_MISMATCH, none }
     - `ordersDecomposition`: { grossRevenue, marketplaceFee, shipping, otherFees, productCost, netMargin, costMissing, informCost }
     - `ordersTimeline`: { created, paid, shipped, delivered, cancelled, returned }
     - `orders.detail.*` novos: seções "Financeiro", "Conciliação", "Histórico", "Ações"; CTAs "Ver no marketplace", "Marcar como revisado".

2. **Estender tipos** (`web/src/hooks/useOrders.ts`)
   - Adicionar ao `Order`:
     ```ts
     statusHistory?: { status: OrderStatus; at: string }[];
     financialBreakdown?: {
       grossRevenueCents: number;
       marketplaceFeeCents: number;
       shippingCents: number;
       otherFeesCents: number;
       productCostCents: number | null;
     };
     ```
   - Adicionar ao `UseOrdersParams`:
     ```ts
     reconciliation?: 'MATCHED' | 'UNMATCHED_SALE' | 'AMOUNT_MISMATCH';
     attentionPreset?:
       | 'divergences'
       | 'negativeMargin'
       | 'stalePending'
       | 'cancelledLast7d'
       | 'returnedThisMonth';
     ```

3. **Estender mocks** (`web/src/lib/mocks/orders.ts`)
   - Popular `statusHistory` e `financialBreakdown` em cada mock order.
   - Aplicar `reconciliation` e `attentionPreset` em `mockOrdersResponse`.
   - Garantir que `mockOrdersKpis.attention.*` já reflete a contagem correta (revisar).

4. **Criar badges compartilhados**
   - `web/src/components/orders/OrderMarginBadge.tsx` — recebe `marginPercent` e `marginCents`, renderiza cor + tooltip.
   - `web/src/components/orders/ReconciliationBadge.tsx` — recebe `status`, renderiza badge + tooltip.

**Critério de conclusão do lote 1:** `npm run build` passa. Tipos exportados e strings acessíveis. Badges renderizam standalone em isolação.

---

### Lote 2 — Tabela enriquecida + chips de atenção 🟨
**Depende do Lote 1. Pode ser 1 subagente `ui`.**

1. **`AttentionChips.tsx`**
   - Ler contagens de `useOrdersKpis(filterParams)` (já disponível).
   - Renderizar 5 chips com contagem; único selecionado por vez.
   - Ao clicar, seta `preset=<key>` na URL. Clicar no ativo remove.
   - Posição: entre `OrdersKpiBar` e `OrdersFiltersBar` em `OrdersPage.tsx`.

2. **Atualizar `OrdersPage.tsx`**
   - Adicionar leitura de `preset` do URL → `filterParams.attentionPreset`.
   - Adicionar colunas na `<table>`:
     - **Margem** → `<OrderMarginBadge>`
     - **Conciliação** → `<ReconciliationBadge>`
   - Atualizar `ExportMenu` para incluir as novas colunas.
   - Ajustar `<thead>` e `colspan` do empty state (6 → 8).

**Critério de conclusão do lote 2:** Clicar em chip filtra a tabela. Colunas novas aparecem em todas as linhas (inclusive "—" para null). Export reflete as novas colunas. Build + typecheck passam.

---

### Lote 3 — Drawer rico + mobile cards 🟦
**Depende do Lote 1. Pode rodar **em paralelo** ao Lote 2 (arquivos distintos).**

1. **`OrderFinancialDecomposition.tsx`**
   - Recebe `order.financialBreakdown` + `order.netMarginCents`.
   - Renderiza waterfall textual: receita bruta → comissão (−) → frete (−) → outras taxas (−) → custo (−) → margem líquida (=).
   - Quando `productCostCents === null`: banner "Custo não informado" + botão desabilitado "Informar custo" com `// TODO(phase-3):`.

2. **`OrderStatusTimeline.tsx`**
   - Lista vertical de eventos a partir de `order.statusHistory`.
   - Dot colorido + label + timestamp. Sem lib externa.

3. **`OrderDetailDrawer.tsx`** (extrair de `OrdersPage.tsx`)
   - Mover `OrderDetailDrawer` atual para arquivo próprio.
   - Reorganizar em seções:
     1. Identificação (grid atual)
     2. `<OrderFinancialDecomposition>`
     3. Status de conciliação (`<ReconciliationBadge>` + explicação + diff em BRL quando `AMOUNT_MISMATCH`)
     4. `<OrderStatusTimeline>`
     5. Itens (existente)
     6. Footer com "Ver no marketplace" + "Marcar como revisado" (ambos `disabled` + `// TODO(phase-3):`).
   - Importar no `OrdersPage.tsx` e remover o bloco inline.

4. **`OrderCardMobile.tsx`**
   - Card compacto: linha 1 externalId + status badge; linha 2 marketplace + data; linha 3 total + `<OrderMarginBadge>`; linha 4 `<ReconciliationBadge>`.
   - Clique abre o drawer.

5. **Ajustar `OrdersPage.tsx`**
   - `<table>` em `hidden md:table`; lista de `OrderCardMobile` em `md:hidden`.
   - Mesma fonte de dados (`data?.data`).

**Critério de conclusão do lote 3:** Drawer mostra todas as 6 seções. Mobile (< 768px) mostra cards em vez de tabela, tap abre drawer. Build + typecheck passam.

---

### Lote 4 — Polimento final ⚪
**Sequencial, depois de 2 e 3.**

1. Revisar strings pt-BR hardcoded remanescentes em qualquer componente novo → mover para `strings.ts`.
2. Garantir todos os curto-circuitos de mock têm `// TODO(phase-3):`.
3. Testar responsividade em 3 breakpoints (< 768, 768–1023, ≥ 1024).
4. Validar que `npm run build` e `npm run lint` passam.
5. Validar que `api/**` não foi tocado.
6. Demo para o usuário → ir para Fase B.

---

## 4. Paralelização sugerida

| Passo | Lote | Pode paralelizar com | Agente sugerido |
|---|---|---|---|
| Fundações (strings + tipos + mocks + badges) | 1 | — | `ui` |
| Chips + tabela enriquecida | 2 | Lote 3 | `ui` |
| Drawer rico + mobile cards | 3 | Lote 2 | `ui` |
| Polimento final | 4 | — | inline |

**Regra crítica:** Lotes 2 e 3 só podem rodar em paralelo porque editam arquivos distintos — a **única** zona de colisão é `OrdersPage.tsx`. Resolver isso dividindo a edição:
- Lote 2 edita `OrdersPage.tsx` para adicionar chips + novas colunas na tabela.
- Lote 3 edita `OrdersPage.tsx` para extrair o drawer e adicionar o switch table/cards.

Se rodar em paralelo, o segundo lote precisa rebasear manualmente. **Preferível sequencial** (2 → 3) dada a sobreposição.

---

## 5. Arquivos afetados — visão consolidada

### A criar
```
web/src/components/orders/AttentionChips.tsx
web/src/components/orders/OrderMarginBadge.tsx
web/src/components/orders/ReconciliationBadge.tsx
web/src/components/orders/OrderDetailDrawer.tsx
web/src/components/orders/OrderCardMobile.tsx
web/src/components/orders/OrderFinancialDecomposition.tsx
web/src/components/orders/OrderStatusTimeline.tsx
```

### A modificar
```
web/src/pages/OrdersPage.tsx          # chips + colunas + switch table/cards + drawer extraído
web/src/hooks/useOrders.ts            # tipos statusHistory + financialBreakdown + attentionPreset + reconciliation
web/src/lib/mocks/orders.ts           # popular novos campos + filtros preset/reconciliation
web/src/lib/constants/strings.ts      # novas seções
```

### Não tocar
```
api/**
web/src/pages/DashboardPage.tsx
web/src/pages/ReconciliationPage.tsx
```

---

## 6. Fase B — Backend (referência)

Inalterada em relação ao `ORDERS_REDESIGN_PLAN.md` §"Fase B — Backend". Só executa após validação visual da Fase A completa. Resumo dos entregáveis:
- Estender `GET /api/v1/orders` com os novos query params + campos `netMarginCents`, `netMarginPercent`, `reconciliationStatus`.
- Novo `GET /api/v1/orders/kpis` com cache Redis 60s, envelope ADR-014, tenant scope ADR-015.
- `OrdersModule` importa `FinancialModule`.
- Testes unitários em `orders.service.spec.ts`.
- Remover todos os `// TODO(phase-3):` do front após o switch.

---

## 7. Critérios de aceite — Fase A completa

- [ ] `cd web && npm run build` passa
- [ ] `cd web && npm run lint` passa
- [ ] Typecheck passa
- [ ] Página renderiza completa sem backend rodando
- [ ] Todos os filtros refletem em URL e "Limpar filtros" zera tudo
- [ ] Chips de atenção atualizam contagens e aplicam filtro composto
- [ ] Coluna Margem e Conciliação presentes em cada linha da tabela
- [ ] Drawer mostra: identificação, decomposição financeira, conciliação, timeline, itens, ações
- [ ] Mobile < 768px mostra cards (não tabela); tap abre drawer
- [ ] Desktop, tablet, mobile todos intencionais
- [ ] Nenhuma string pt-BR hardcoded fora de `strings.ts`
- [ ] Nenhum arquivo em `api/**` modificado
- [ ] Todos os short-circuits de mock marcados com `// TODO(phase-3):`

---

## 8. ADRs relevantes

- **ADR-006** — Financial engine (aritmética em cents, decomposição completa)
- **ADR-008** — UI (shadcn, Tailwind, skeletons, strings centralizadas, URL state, responsivo)
- **ADR-014** — Envelope de resposta, paginação por cursor (Fase B)
- **ADR-015** — Multi-tenancy (Fase B)
- **ADR-004** — Redis TTL explícito (Fase B)
