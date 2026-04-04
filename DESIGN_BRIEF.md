# StockBoard — Design Brief

> Documento de referencia para o designer criar o sistema visual completo do StockBoard.
> A parte tecnica e funcional esta especificada aqui. Decisoes de estilo, identidade visual, paleta de cores, tipografia e microinteracoes sao responsabilidade do designer.

---

## 1. Sobre o Produto

**StockBoard** e um dashboard consolidado para e-commerce multicanal. Unifica financas e performance de multiplos marketplaces brasileiros (Mercado Livre, Shopee, Amazon, Magazine Luiza) em um unico painel para tomada de decisao baseada em dados.

### Publico-alvo

| Perfil | Descricao |
|---|---|
| **Lojista multicanal** | Vende em 2+ marketplaces, fatura R$ 50k–500k/mes, 1–5 funcionarios. Precisa de visao consolidada sem abrir 4 paineis diferentes. |
| **Gestor financeiro** | Precisa entender margem real por produto/marketplace apos descontar todas as taxas. |
| **Assistente** | Acesso read-only ao painel. Consulta pedidos e status mas nao altera configuracoes. |

### Proposta de valor em uma frase

> "Veja quanto voce realmente lucra em cada marketplace — sem planilhas, sem surpresas."

---

## 2. Estrutura de Navegacao

### Mapa de telas

```
/login                  Tela publica — autenticacao
/register               Tela publica — cadastro com consentimento LGPD

/                       Home / Dashboard (KPIs + graficos)
/orders                 Lista de pedidos (tabela paginada + filtros)
/orders/:id             Detalhe do pedido (drawer ou modal)
/reconciliation         Reconciliacao financeira (pedido vs pagamento)
/connections            Conexoes de marketplace (status + OAuth connect)
```

### Layout shell

```
┌─────────────────────────────────────────────────┐
│                   Topbar (64px)                  │
│  [Menu mobile]              [usuario@email] [Sair] │
├──────────┬──────────────────────────────────────┤
│          │                                      │
│ Sidebar  │           Conteudo principal          │
│ (240px)  │                                      │
│          │                                      │
│ - Dashboard  │                                  │
│ - Pedidos    │                                  │
│ - Reconciliacao │                               │
│ - Conexoes   │                                  │
│          │                                      │
└──────────┴──────────────────────────────────────┘
```

- **Desktop (>= 1024px):** sidebar fixa + conteudo ao lado
- **Tablet (768–1023px):** sidebar recolhida, abre via overlay
- **Mobile (< 768px):** sidebar em sheet/drawer, topbar com botao de menu

---

## 3. Telas e Componentes

### 3.1 Login (`/login`)

**Funcao:** autenticacao do usuario existente.

| Elemento | Tipo | Detalhe |
|---|---|---|
| Logo/nome do app | Branding | "StockBoard" + tagline opcional |
| Campo e-mail | Input | Placeholder: "seu@email.com" |
| Campo senha | Input (password) | Placeholder: "••••••••" |
| Botao "Entrar" | Button (primario) | Estado loading: "Entrando..." |
| Link "Nao tem conta?" | Link | Leva para /register |
| Mensagem de erro | Alert/Toast | "Credenciais invalidas. Tente novamente." |

**Estados:** default, loading (botao desabilitado), erro (mensagem visivel).

---

### 3.2 Registro (`/register`)

**Funcao:** criacao de conta + tenant (empresa).

| Elemento | Tipo | Detalhe |
|---|---|---|
| Campo "Nome da empresa" | Input | Placeholder: "Minha Loja" |
| Campo e-mail | Input | Placeholder: "seu@email.com" |
| Campo senha | Input (password) | Min 8 caracteres |
| Campo confirmar senha | Input (password) | Validacao de match |
| Checkbox LGPD | Checkbox | "Li e aceito os termos de uso e a politica de privacidade (LGPD)" — obrigatorio |
| Botao "Criar conta" | Button (primario) | Estado loading: "Criando conta..." |
| Link "Ja tem conta?" | Link | Leva para /login |

**Estados:** default, validacao inline (erros por campo), loading, erro generico.

---

### 3.3 Dashboard / Home (`/`)

**Funcao:** visao geral do negocio. Primeira coisa que o usuario ve apos login. Deve carregar em menos de 3 segundos.

#### KPI Cards (4 cards no topo)

| KPI | Formato | Exemplo |
|---|---|---|
| Receita total | Moeda BRL | R$ 127.450,00 |
| Margem media | Percentual | 23,4% |
| Ticket medio | Moeda BRL | R$ 189,50 |
| Volume de pedidos | Numero inteiro | 672 pedidos |

Cada card deve suportar:
- **Loading:** skeleton retangular (nunca spinner)
- **Dado disponivel:** valor + label + variacao vs periodo anterior (opcional, a criterio do designer)
- **Erro:** mensagem amigavel + botao "Tentar novamente"

#### Graficos (area principal)

| Grafico | Tipo | Dados |
|---|---|---|
| Receita por periodo | Linha (line chart) | Eixo X = dias/semanas, Eixo Y = valor em R$. Uma linha por marketplace + linha total |
| Margem por marketplace | Barras (bar chart) | Comparativo ML vs Shopee, margem em % |

#### Filtros

| Filtro | Tipo | Opcoes |
|---|---|---|
| Periodo | Date range picker | Ultimos 7d, 30d, 90d, custom |
| Marketplace | Multi-select | Mercado Livre, Shopee, Todos |

---

### 3.4 Pedidos (`/orders`)

**Funcao:** lista completa de pedidos com busca e filtros avancados.

#### Tabela

| Coluna | Tipo | Sortavel |
|---|---|---|
| Numero do pedido | Texto (externalId) | Nao |
| Marketplace | Badge com icone/cor | Sim |
| Status | Badge colorido | Sim |
| Valor total | Moeda BRL | Sim |
| Itens | Numero | Nao |
| Data | Data/hora | Sim (padrao: mais recente primeiro) |

- Paginacao cursor-based (botoes "Anterior" / "Proximo", nao page numbers)
- Clicar na linha abre detalhe do pedido

#### Filtros avancados

| Filtro | Tipo | Persistencia |
|---|---|---|
| Periodo | Date range | URL query params |
| Marketplace | Select | URL query params |
| Status | Multi-select | URL query params |
| Busca | Text input | URL query params |

**Importante:** todos os filtros devem persistir na URL (query params). Recarregar a pagina ou compartilhar o link mantem os filtros aplicados.

#### Detalhe do pedido (drawer/modal)

Abre sobre a lista sem navegar para outra pagina.

| Secao | Conteudo |
|---|---|
| Cabecalho | Numero do pedido, marketplace, status, data |
| Itens | Tabela: nome do produto, quantidade, preco unitario, taxa |
| Financeiro | Valor total, frete, fees (comissao, frete marketplace) |
| Reconciliacao | Status do match com pagamento (badge colorido) |

---

### 3.5 Reconciliacao (`/reconciliation`)

**Funcao:** visualizacao da saude financeira — cruzamento pedido vs pagamento.

#### Status de reconciliacao (4 estados)

| Status | Significado | Sugestao de semantica |
|---|---|---|
| `MATCHED` | Pedido e pagamento batem | Positivo/sucesso |
| `UNMATCHED_SALE` | Pedido sem pagamento correspondente | Alerta/atencao |
| `UNMATCHED_PAYMENT` | Pagamento sem pedido correspondente | Alerta/atencao |
| `AMOUNT_MISMATCH` | Pedido e pagamento existem mas valores divergem | Erro/critico |

#### Painel de resumo (topo)

| Metrica | Formato |
|---|---|
| % matched | Percentual com barra visual |
| Total de divergencias | Numero |
| Valor total divergente | Moeda BRL |

#### Tabela

| Coluna | Tipo |
|---|---|
| Pedido | Link para detalhe |
| Marketplace | Badge |
| Valor do pedido | Moeda BRL |
| Valor do pagamento | Moeda BRL |
| Diferenca | Moeda BRL (destacar se != 0) |
| Status | Badge com cor semantica |

#### Filtros

| Filtro | Tipo | Persistencia |
|---|---|---|
| Status de reconciliacao | Multi-select (4 opcoes) | URL query params |
| Marketplace | Select | URL query params |
| Periodo | Date range | URL query params |

---

### 3.6 Conexoes (`/connections`)

**Funcao:** gerenciar conexoes com marketplaces.

#### Cards de marketplace (1 por marketplace)

Cada card mostra:

| Elemento | Detalhe |
|---|---|
| Logo/icone do marketplace | Mercado Livre, Shopee (futuramente Amazon, Magalu) |
| Nome do marketplace | Texto |
| Status da conexao | "Conectado" (positivo) / "Desconectado" (neutro) |
| Ultimo sync | Timestamp + quantidade de registros sincronizados |
| Erros do ultimo sync | Contador ou lista resumida |
| Estado do circuit breaker | Indicador visivel quando marketplace esta degradado |
| Botao de acao | "Conectar" (OAuth redirect) / "Desconectar" (com confirmacao) |

**Estado degradado (circuit breaker OPEN):** o card deve comunicar visualmente que o marketplace esta com problemas sem parecer um erro do StockBoard. Sugestao: indicador de "dados podem estar desatualizados" com timestamp do ultimo dado valido.

---

## 4. Padroes de Estado

Todas as telas que carregam dados devem implementar 3 estados:

### Loading
- **Usar:** skeleton components que simulam o formato do conteudo final
- **Nao usar:** spinners, loading bars, telas em branco

### Sucesso
- Dados renderizados normalmente

### Erro
- Mensagem amigavel em linguagem humana (nunca codigo de erro, stack trace, ou objeto JSON)
- Botao "Tentar novamente" para retry
- Se apenas um marketplace falhou, mostrar dados dos outros + indicador de dado parcial

---

## 5. Componentes Reutilizaveis

O designer deve considerar a criacao de um sistema de componentes consistente para:

| Componente | Onde aparece |
|---|---|
| **KPI Card** | Dashboard home |
| **Data Table** | Pedidos, reconciliacao |
| **Badge** | Status de pedido, marketplace, reconciliacao |
| **Filter Bar** | Pedidos, reconciliacao |
| **Date Range Picker** | Todos os filtros de periodo |
| **Marketplace Icon/Logo** | Cards de conexao, badges na tabela, graficos |
| **Skeleton** | Toda tela com loading |
| **Empty State** | Tabelas sem dados, graficos sem dados |
| **Error State** | Qualquer fetch que falhe |
| **Confirmation Dialog** | Desconectar marketplace, acoes destrutivas |
| **Drawer / Modal** | Detalhe de pedido |
| **Chart Container** | Wrapper responsivo para graficos |
| **Currency Display** | Formatacao padrao BRL (R$ 1.234,56) |

---

## 6. Dados e Formatos

### Formatos obrigatorios

| Tipo | Formato | Exemplo |
|---|---|---|
| Moeda | BRL, separador de milhar `.`, decimal `,` | R$ 1.234,56 |
| Percentual | 1 casa decimal | 23,4% |
| Data | DD/MM/YYYY | 04/04/2026 |
| Data+hora | DD/MM/YYYY HH:mm | 04/04/2026 14:30 |
| Numeros grandes | Separador de milhar `.` | 1.234 pedidos |

### Marketplaces suportados (MVP)

| Marketplace | Abreviacao | Cor sugerida (referencia, nao mandatoria) |
|---|---|---|
| Mercado Livre | ML | Amarelo (#FFE600) |
| Shopee | Shopee | Laranja (#EE4D2D) |

Futuro (pos-MVP): Amazon, Magazine Luiza.

### Status de pedido

| Status | Semantica |
|---|---|
| `PENDING` | Neutro/aguardando |
| `PAID` | Positivo |
| `SHIPPED` | Informativo/em andamento |
| `DELIVERED` | Sucesso/completo |
| `CANCELLED` | Negativo |
| `RETURNED` | Alerta |

### Status de pagamento

| Status | Semantica |
|---|---|
| `APPROVED` | Positivo |
| `PENDING` | Neutro |
| `REJECTED` | Negativo |
| `REFUNDED` | Alerta |

---

## 7. Restricoes Tecnicas

O designer precisa estar ciente destas restricoes na implementacao, mas nao precisa resolve-las:

| Restricao | Detalhe |
|---|---|
| **Component library** | shadcn/ui (baseado em Radix UI). Componentes customizados sao permitidos quando shadcn nao oferece equivalente. |
| **CSS** | Tailwind CSS utility classes. Nao usamos CSS modules, styled-components, ou inline styles. |
| **Design tokens** | Cores e tamanhos devem ser definidos como CSS custom properties (variaveis). Nunca hex hardcoded em componentes. |
| **Graficos** | Recharts (baseado em SVG). Suporta line, bar, area, pie, radar, scatter. |
| **Responsividade** | 3 breakpoints obrigatorios: desktop (>= 1024px), tablet (768–1023px), mobile (< 768px). |
| **Dark mode** | Estrutura de tokens ja suporta light e dark. O designer pode propor ambos os temas. |
| **Icones** | Lucide React (mesma familia do shadcn). |
| **Tipografia** | Atualmente usa a stack system do Tailwind. O designer pode propor uma fonte custom. |

### Tokens atuais (referencia, podem ser alterados)

O sistema atual usa tokens HSL via CSS custom properties:

```
--background, --foreground
--card, --card-foreground
--primary, --primary-foreground
--secondary, --secondary-foreground
--muted, --muted-foreground
--accent, --accent-foreground
--destructive, --destructive-foreground
--border, --input, --ring
--radius (0.5rem)
```

O designer pode redefinir todos estes valores. A estrutura de tokens sera mantida.

---

## 8. Entregaveis Esperados do Designer

| Entregavel | Formato | Detalhe |
|---|---|---|
| **Style guide** | Figma/PDF | Paleta de cores (light + dark), tipografia, espacamentos, sombras, border-radius |
| **Component library** | Figma | Todos os componentes da secao 5, com variantes de estado |
| **Telas completas** | Figma | Todas as telas da secao 3, nos 3 breakpoints |
| **Prototipos de fluxo** | Figma interativo | Login → Dashboard → Filtrar pedidos → Ver detalhe |
| **Especificacao de tokens** | Tabela/JSON | Mapeamento dos CSS custom properties para os valores finais |
| **Assets** | SVG | Logo do StockBoard, icones custom (se houver), ilustracoes de empty/error states |

---

## 9. Referencia de Volume de Dados

Para dimensionar o design, considere estes volumes tipicos:

| Dado | Volume tipico | Maximo |
|---|---|---|
| Marketplaces conectados | 2 | 4 |
| Pedidos visiveis na tabela | 20 por pagina | 50 |
| Pedidos totais | ~200 | ~5.000 |
| Itens por pedido | 1–3 | 10 |
| KPIs no dashboard | 4 | 6 |
| Graficos no dashboard | 2 | 4 |
| Filtros ativos simultaneos | 2–3 | 5 |

---

## 10. Tom e Personalidade

O StockBoard e uma ferramenta de gestao financeira para lojistas brasileiros. O designer deve considerar:

- **Confianca:** o usuario precisa confiar nos numeros. Precisao visual importa.
- **Clareza:** dados financeiros complexos devem ser apresentados de forma digerivel.
- **Profissionalismo:** nao e uma rede social. E uma ferramenta de trabalho usada diariamente.
- **Eficiencia:** o usuario quer ver os numeros rapido, filtrar rapido, agir rapido.
- **Brasileiro:** formatacao BRL, linguagem em PT-BR, referencia cultural local.

O tom exato — se mais corporativo, mais moderno, mais minimalista, mais colorido — fica a criterio do designer.
