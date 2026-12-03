const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  Header, Footer, AlignmentType, LevelFormat, TableOfContents, HeadingLevel,
  BorderStyle, WidthType, ShadingType, VerticalAlign, PageNumber, PageBreak,
} = require("docx");

const IMG = path.join(__dirname, "img");
const CW = 9360;
const ACCENT = "256354";
const LABELBG = "E0F0EA";
const HEADBG = "256354";
const GREY = "F4F5F7";

const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const P = (t, opts = {}) => new Paragraph({ spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: t, ...opts })] });

function bullets(items, ref = "bullets") {
  return items.map((it) => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 60 }, children: [new TextRun(it)] }));
}
function numbered(items, ref) {
  return items.map((it) => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 60 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun(it)] }));
}
function caption(t) {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 200 }, children: [new TextRun({ text: t, italics: true, size: 19, color: "555555" })] });
}
const bd = { style: BorderStyle.SINGLE, size: 1, color: "BBBBBB" };
const borders = { top: bd, bottom: bd, left: bd, right: bd, insideHorizontal: bd, insideVertical: bd };
const cellMargins = { top: 70, bottom: 70, left: 120, right: 120 };

function cellPars(val) {
  if (Array.isArray(val)) return val.map((v) => new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: "•  " + v, size: 20 })] }));
  if (typeof val === "object" && val.paras) return val.paras;
  return [new Paragraph({ children: [new TextRun({ text: String(val), size: 20 })] })];
}
function kvTable(rows, labelW = 2200) {
  const valW = CW - labelW;
  return new Table({
    width: { size: CW, type: WidthType.DXA }, columnWidths: [labelW, valW],
    rows: rows.map(([label, val]) => new TableRow({ children: [
      new TableCell({ borders, width: { size: labelW, type: WidthType.DXA }, margins: cellMargins,
        shading: { fill: LABELBG, type: ShadingType.CLEAR }, verticalAlign: VerticalAlign.CENTER,
        children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 20, color: ACCENT })] })] }),
      new TableCell({ borders, width: { size: valW, type: WidthType.DXA }, margins: cellMargins, children: cellPars(val) }),
    ] })),
  });
}
function dataTable(headers, rows, colW) {
  return new Table({
    width: { size: CW, type: WidthType.DXA }, columnWidths: colW,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => new TableCell({
        borders, width: { size: colW[i], type: WidthType.DXA }, margins: cellMargins,
        shading: { fill: HEADBG, type: ShadingType.CLEAR }, verticalAlign: VerticalAlign.CENTER,
        children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: "FFFFFF", size: 20 })] })] })) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => new TableCell({
        borders, width: { size: colW[i], type: WidthType.DXA }, margins: cellMargins,
        children: [new Paragraph({ children: [new TextRun({ text: String(c), size: 20 })] })] })) })),
    ],
  });
}
function img(file, w, h, title) {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 },
    children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(IMG, file)), transformation: { width: w, height: h }, altText: { title, description: title, name: title } })] });
}
function placeholder(text) {
  const dashed = { style: BorderStyle.DASHED, size: 1, color: "AAAAAA" };
  return new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: [CW],
    rows: [new TableRow({ children: [new TableCell({
      borders: { top: dashed, bottom: dashed, left: dashed, right: dashed },
      width: { size: CW, type: WidthType.DXA }, margins: { top: 500, bottom: 500, left: 120, right: 120 },
      shading: { fill: GREY, type: ShadingType.CLEAR },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text, italics: true, color: "888888", size: 20 })] })] })] })] });
}

const RFs = [
  ["RF0001", "Cadastro de usuário", ["Nome", "E-mail", "Senha", "Consentimento LGPD"], "O usuário informa seus dados e aceita os termos de uso (LGPD) para criar sua conta. Campos inválidos retornam estado de erro indicando o que corrigir."],
  ["RF0002", "Login", ["E-mail", "Senha"], "O usuário informa e-mail e senha para acessar o painel. O sistema emite um access token (15 min) e um refresh token em cookie HTTP-only."],
  ["RF0003", "Logout", ["Sessão ativa"], "O usuário encerra a sessão; o refresh token é invalidado no servidor."],
  ["RF0004", "Renovação automática de sessão", ["Refresh token (cookie)"], "Ao expirar o access token, o sistema renova a sessão automaticamente via refresh token, sem reautenticação manual."],
  ["RF0005", "Manter conta", ["Nome"], "O usuário atualiza os dados do seu perfil mantendo a conta atualizada."],
  ["RF0006", "Alterar senha", ["Senha atual", "Nova senha"], "O usuário troca a senha; todas as sessões (refresh tokens) existentes são invalidadas."],
  ["RF0007", "Trocar e-mail", ["Novo e-mail", "Código de confirmação"], "Troca de e-mail em duas etapas, com código de confirmação enviado ao novo endereço."],
  ["RF0008", "Exportar dados pessoais (LGPD)", ["Sessão ativa"], "O usuário solicita a exportação de todos os seus dados pessoais armazenados."],
  ["RF0009", "Excluir conta (LGPD)", ["Sessão ativa"], "O usuário solicita a exclusão da conta (soft-delete), registrada em log de auditoria."],
  ["RF0010", "Conectar marketplace", ["Tipo de marketplace", "Autorização OAuth"], "O sócio autoriza o StockBoard a acessar os dados do marketplace via OAuth 2.0. O token é criptografado (AES-256) e armazenado."],
  ["RF0011", "Desconectar marketplace", ["Conexão ativa"], "O sócio remove a conexão de um marketplace; a sincronização cessa."],
  ["RF0012", "Sincronizar dados do marketplace", ["Conexão ativa", "lastSyncAt"], "O sistema sincroniza pedidos e dados financeiros de forma incremental e assíncrona a cada 30 minutos via fila."],
  ["RF0013", "Visualizar dashboard de KPIs", ["Período"], "O usuário visualiza KPIs (receita bruta/líquida, ticket médio, volume, cancelamentos) calculados no servidor com cache."],
  ["RF0014", "Visualizar gráficos de desempenho", ["Período", "Marketplace"], "O usuário visualiza evolução de receita, comparativo por marketplace e breakdown de taxas em gráficos."],
  ["RF0015", "Consultar pedidos", ["Filtros (status, marketplace, período)", "Cursor"], "O usuário lista pedidos com filtros avançados e paginação por cursor, com estado persistido na URL."],
  ["RF0016", "Visualizar detalhe do pedido", ["ID do pedido"], "O usuário abre o detalhe de um pedido com itens, pagamentos e taxas associados."],
  ["RF0017", "Calcular margem líquida", ["Receita", "Taxas", "Frete", "Custo do produto"], "O sistema calcula a margem líquida por venda em centavos, rastreável até os registros de origem. Custo ausente resulta em estado 'incompleto'."],
  ["RF0018", "Conciliar pagamentos", ["Pedidos", "Pagamentos"], "O sistema cruza pedidos e pagamentos, produzindo os status MATCHED, UNMATCHED_SALE, UNMATCHED_PAYMENT ou AMOUNT_MISMATCH."],
  ["RF0019", "Exportar relatórios", ["Filtro aplicado", "Formato (CSV/PDF)"], "O usuário exporta relatórios; até 1.000 linhas no cliente (CSV/PDF), acima disso de forma assíncrona no servidor. Cada exportação é auditada."],
  ["RF0020", "Convidar membro", ["E-mail", "Papel (Owner/Assistant)"], "O sócio convida um novo membro para a organização, respeitando o limite do plano. Exclusivo do papel OWNER."],
  ["RF0021", "Alterar papel de membro", ["ID do membro", "Novo papel"], "O sócio altera o papel de um membro. Exclusivo do papel OWNER."],
  ["RF0022", "Remover membro", ["ID do membro"], "O sócio remove um membro da organização. Exclusivo do papel OWNER."],
  ["RF0023", "Monitorar saúde das conexões", ["Conexões ativas"], "O usuário visualiza o status de cada marketplace (sync, cota, token, circuit breaker) e últimos erros."],
];
const RNFs = [
  ["RNF0001", "Aplicação web responsiva", "A interface deve se adaptar a desktop (≥1024px), tablet (768–1023px) e mobile (<768px)."],
  ["RNF0002", "Desempenho do painel", "O painel de KPIs deve carregar em até 3 segundos."],
  ["RNF0003", "Disponibilidade e degradação graciosa", "Quando um marketplace está indisponível, o sistema exibe dados em cache com indicador de última atualização (circuit breaker), sem derrubar o painel."],
  ["RNF0004", "Autenticação segura", "Access token JWT de 15 minutos; refresh token de 7 dias em cookie HTTP-only seguro, com rotação e detecção de reuso."],
  ["RNF0005", "Armazenamento de senhas", "Senhas armazenadas com bcrypt (fator de custo ≥ 12)."],
  ["RNF0006", "Criptografia de tokens", "Tokens OAuth dos marketplaces criptografados com AES-256 em repouso."],
  ["RNF0007", "Limitação de requisições", "Rotas de autenticação com rate limiting por IP (ex.: 5 logins/min)."],
  ["RNF0008", "Conformidade LGPD", "Consentimento explícito no cadastro, exportação de dados pessoais e exclusão de conta com soft-delete."],
  ["RNF0009", "Auditoria imutável", "Ações sensíveis registradas em log append-only (nunca alterado/excluído) com usuário, ação, recurso, IP e timestamp."],
  ["RNF0010", "Precisão financeira", "Todos os valores monetários armazenados e calculados em centavos (inteiros), sem ponto flutuante."],
  ["RNF0011", "Resiliência de integração", "Erros transientes (429, 5xx) com retry e backoff exponencial; jobs esgotados vão para dead-letter queue sem bloquear ciclos futuros."],
  ["RNF0012", "Isolamento multi-tenant", "Toda consulta a dados de loja é filtrada por tenant_id, reforçada por Row Level Security no banco."],
  ["RNF0013", "Observabilidade", "Logs estruturados em JSON (timestamp, nível, requestId, módulo, mensagem) e endpoint de health checando banco, Redis e sincronizações."],
  ["RNF0014", "Validação de configuração", "Variáveis de ambiente validadas via Zod no startup; a aplicação falha rápido com mensagem clara se algo estiver ausente/malformado."],
  ["RNF0015", "API versionada e padronizada", "Endpoints sob o prefixo /api/v1, com respostas em envelope padronizado e datas em ISO 8601 UTC."],
];
const UCs = [
  { nome: "Login", descricao: "Usuário com conta cadastrada inicia sessão para acessar as funcionalidades do painel.", ator: "Sócio / Funcionário", pre: ["Possuir conta cadastrada"], pos: ["Sessão iniciada e acesso liberado ao painel"], rf: "RF0002 — Login", basico: ["O sistema exibe a tela de login", "O usuário preenche e-mail e senha", "O usuário aciona o botão de entrar", "O sistema valida as credenciais", "O sistema emite os tokens e direciona ao dashboard"], alt: ["FA01 — Credenciais inválidas: o sistema exibe erro genérico (sem enumeração de usuário)", "FA02 — Campos vazios: o sistema aponta os campos obrigatórios"] },
  { nome: "Conectar marketplace", descricao: "O sócio autoriza o StockBoard a acessar os dados de um marketplace via OAuth.", ator: "Sócio (Owner)", pre: ["Estar autenticado", "Possuir conta no marketplace"], pos: ["Conexão criada e token criptografado armazenado", "Sincronização agendada"], rf: "RF0010 — Conectar marketplace", basico: ["O sócio seleciona o marketplace a conectar", "O sistema redireciona para a autorização OAuth do marketplace", "O sócio autoriza o acesso", "O marketplace retorna o código de autorização", "O sistema troca o código por tokens, criptografa e persiste a conexão"], alt: ["FA01 — Autorização negada: o sistema informa que a conexão não foi concluída", "FA02 — Token inválido na primeira chamada: a conexão é marcada como inválida"] },
  { nome: "Visualizar dashboard", descricao: "O usuário acompanha os indicadores consolidados de desempenho e finanças por canal.", ator: "Sócio / Funcionário", pre: ["Estar autenticado", "Possuir ao menos um marketplace conectado e sincronizado"], pos: ["KPIs e gráficos exibidos para o período selecionado"], rf: "RF0013, RF0014", basico: ["O usuário acessa a página inicial", "O sistema solicita os KPIs do período ao servidor", "O servidor retorna os KPIs (com cache)", "O sistema renderiza cards e gráficos"], alt: ["FA01 — Marketplace indisponível: exibe dados em cache com indicador de última atualização", "FA02 — Erro de carga: exibe estado de erro com opção de tentar novamente"] },
  { nome: "Conciliar pagamentos", descricao: "O sistema cruza pedidos e pagamentos e classifica cada caso de conciliação.", ator: "Sócio / Funcionário (consulta) / Sistema (cálculo)", pre: ["Possuir pedidos e pagamentos sincronizados"], pos: ["Cada par classificado em um dos quatro status de conciliação"], rf: "RF0018 — Conciliar pagamentos", basico: ["O sistema obtém pedidos e pagamentos do período", "Para cada pedido, busca o pagamento correspondente", "Compara os valores", "Classifica em MATCHED, UNMATCHED_SALE, UNMATCHED_PAYMENT ou AMOUNT_MISMATCH", "O usuário visualiza o resumo por status"], alt: ["FA01 — Pagamento sem pedido: classifica como UNMATCHED_PAYMENT", "FA02 — Divergência de valor: classifica como AMOUNT_MISMATCH"] },
  { nome: "Exportar relatório", descricao: "O usuário exporta os dados visualizados em CSV ou PDF.", ator: "Sócio / Funcionário", pre: ["Estar autenticado", "Possuir dados no período/filtro selecionado"], pos: ["Arquivo gerado e disponibilizado para download", "Exportação registrada em auditoria"], rf: "RF0019 — Exportar relatórios", basico: ["O usuário aplica filtros e aciona a exportação", "O sistema verifica o volume de dados", "Até 1.000 linhas: gera no cliente (CSV/PDF)", "O arquivo é baixado", "A ação é registrada no log de auditoria"], alt: ["FA01 — Volume ≥ 1.000 linhas: gera de forma assíncrona no servidor e disponibiliza link com expiração"] },
  { nome: "Convidar membro", descricao: "O sócio adiciona um novo membro à organização com um papel definido.", ator: "Sócio (Owner)", pre: ["Estar autenticado como OWNER", "Não exceder o limite de usuários do plano"], pos: ["Membro criado e vinculado ao tenant"], rf: "RF0020 — Convidar membro", basico: ["O sócio acessa as configurações da organização", "O sócio informa e-mail, nome e papel do novo membro", "O sistema valida o limite do plano", "O sistema cria o membro e registra a ação em auditoria"], alt: ["FA01 — Limite do plano atingido: o sistema bloqueia o convite e informa o motivo", "FA02 — E-mail já cadastrado: o sistema aponta o conflito"] },
];
const HIST_SOCIO = [
  "Como sócio, quero conectar meus marketplaces (Mercado Livre e Shopee) para ver todas as vendas em um só lugar.",
  "Como sócio, quero ver o lucro líquido por canal, já descontadas comissões, frete e custo, para decidir onde investir.",
  "Como sócio, quero conferir se os repasses recebidos batem com as vendas (conciliação) para detectar divergências.",
  "Como sócio, quero exportar relatórios em CSV/PDF para compartilhar com meu contador.",
  "Como sócio, quero convidar um funcionário com acesso de leitura para me ajudar a acompanhar a operação.",
  "Como sócio, quero que meus dados estejam seguros e em conformidade com a LGPD, podendo exportá-los ou excluir minha conta.",
];
const HIST_FUNC = [
  "Como funcionário, quero visualizar o dashboard e os pedidos para acompanhar a operação do dia.",
  "Como funcionário, quero filtrar pedidos por status e marketplace para encontrar rapidamente uma venda.",
  "Como funcionário, quero ver as pendências e divergências para tratá-las com prioridade.",
];
const SPRINTS = [
  ["Semana 1", "Fundação + Autenticação", "Monorepo, CI, NestJS+Fastify, Vite+React+Tailwind+shadcn, schema base (User, Tenant, MarketplaceConnection), autenticação completa (registro, login, JWT access+refresh, Guards RBAC), telas de login/registro e shell de layout."],
  ["Semana 2", "Adapter Mercado Livre + APIs REST", "Interface MarketplaceAdapter, tipos normalizados, modelos de negócio (Order, OrderItem, Payment, Fee), Redis, fila BullMQ (retry, dead-letter), endpoints REST e adapter completo do Mercado Livre (OAuth, pedidos, financeiro, webhook HMAC). 47 testes."],
  ["Semana 3", "Adapter Shopee + Motor Financeiro", "Adapter Shopee (OAuth HMAC, escrow, sync incremental), motor financeiro (MarginService em centavos, ReconciliationService com 4 status, KpiService com cache Redis) e script de seed determinístico."],
  ["Semana 4", "Interface do Dashboard", "Design system, TanStack Query e Recharts. Quatro páginas: Dashboard, Pedidos (paginação por cursor, filtros em URL), Conciliação e Conexões. Exportação CSV/PDF, ErrorBoundary e Toast."],
  ["Semana 5", "Hardening + Relatórios + E2E", "PrismaService tipado, AuditLog, endpoint de health, hierarquia de erros e filtro global, rate limiting, interceptor de auditoria, endpoints LGPD, circuit breaker real, BaseAdapter, testes E2E (Playwright) e RLS no Supabase."],
  ["Semana 6", "Gestão de Usuários + Configurações", "Módulo de usuários (perfil, organização, convite de membros, troca de e-mail em 2 passos, exclusão LGPD), layout de Settings com 6 abas, sparklines nos KPI cards e gráfico de tendência de receita."],
];
const TESTS = [
  ["CT01", "Margem com dados completos", "Pedido com receita, taxas, frete e custo informados", "Margem líquida calculada corretamente em centavos", "Aprovado"],
  ["CT02", "Margem com custo ausente", "Pedido sem custo do produto informado", "Sistema retorna estado 'incompleto' em vez de calcular", "Aprovado"],
  ["CT03", "Conciliação correspondente", "Pedido e pagamento com mesmo valor", "Status MATCHED", "Aprovado"],
  ["CT04", "Conciliação com divergência", "Pedido e pagamento com valores diferentes", "Status AMOUNT_MISMATCH", "Aprovado"],
  ["CT05", "Login válido", "E-mail e senha corretos", "Sessão iniciada; tokens emitidos", "Aprovado"],
  ["CT06", "Login inválido", "Senha incorreta", "Erro genérico, sem revelar se o e-mail existe", "Aprovado"],
  ["CT07", "Reuso de refresh token", "Refresh token já rotacionado é reutilizado", "Toda a família de tokens é invalidada", "Aprovado"],
  ["CT08", "Webhook com assinatura inválida", "Webhook Shopee com assinatura HMAC incorreta", "Evento rejeitado e registrado", "Aprovado"],
  ["CT09", "Abertura do circuit breaker", "5 falhas consecutivas no marketplace", "Circuito passa para OPEN; chamadas seguintes são rejeitadas", "Aprovado"],
];
const BIB = [
  "NESTJS. NestJS — A progressive Node.js framework. Disponível em: https://nestjs.com.",
  "PRISMA. Prisma ORM Documentation. Disponível em: https://www.prisma.io/docs.",
  "MERCADO LIVRE. Documentação de APIs para desenvolvedores. Disponível em: https://developers.mercadolivre.com.br.",
  "SHOPEE. Shopee Open Platform Documentation. Disponível em: https://open.shopee.com.",
  "BRASIL. Lei nº 13.709, de 14 de agosto de 2018. Lei Geral de Proteção de Dados Pessoais (LGPD).",
  "MARTIN, Robert C. Clean Architecture: A Craftsman's Guide to Software Structure and Design. Prentice Hall, 2017.",
  "FOWLER, Martin. Patterns of Enterprise Application Architecture. Addison-Wesley, 2002.",
];

const children = [];
const coverLine = (t, opts = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: t, ...opts })] });
children.push(
  new Paragraph({ spacing: { before: 600, after: 120 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "PONTIFÍCIA UNIVERSIDADE CATÓLICA DE CAMPINAS", bold: true, size: 28 })] }),
  coverLine("Escola Politécnica — Engenharia de Software", { size: 24 }),
  new Paragraph({ spacing: { before: 2400, after: 80 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "STOCKBOARD", bold: true, size: 56, color: ACCENT })] }),
  coverLine("Dashboard consolidado para e-commerce multicanal", { size: 26, italics: true }),
  new Paragraph({ spacing: { before: 2200, after: 120 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "[PREENCHER — nomes dos integrantes]", size: 24, bold: true, color: "1F6FEB" })] }),
  coverLine("Orientadora: Eliane Ferraz Young de Azevedo", { size: 22 }),
  new Paragraph({ spacing: { before: 2000 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Campinas — 2025", size: 22 })] }),
  new Paragraph({ children: [new PageBreak()] }),
);
children.push(H1("Sumário"));
children.push(new TableOfContents("Sumário", { hyperlink: true, headingStyleRange: "1-3" }));
children.push(new Paragraph({ children: [new PageBreak()] }));

children.push(H1("1  Modelo Descritivo"));
children.push(H2("1.1  Introdução"));
children.push(H3("1.1.1  Objetivos do projeto"));
children.push(P("O StockBoard é um dashboard consolidado para e-commerce multicanal no Brasil. Seu objetivo é unificar, em um único painel, os dados financeiros e de desempenho de múltiplos marketplaces, permitindo ao lojista tomar decisões baseadas em dados em vez de trabalhar com planilhas fragmentadas por canal."));
children.push(P("O foco central é a clareza financeira por canal: quanto cada marketplace realmente gera de lucro líquido, após descontar comissões, frete e custo do produto — com precisão de centavos e rastreabilidade total até o pedido de origem. A plataforma também consolida o status operacional dos pedidos, as pendências e a saúde das integrações."));
children.push(H3("1.1.2  Cenário atual do mercado"));
children.push(P("O comércio eletrônico brasileiro é fortemente multicanal: é comum que um mesmo lojista venda simultaneamente em Mercado Livre, Shopee, Amazon e Magazine Luiza. Cada marketplace possui seu próprio painel, suas próprias regras de comissão, prazos de repasse e formatos de relatório, o que dispersa a informação financeira do vendedor."));
children.push(H3("1.1.2.1  Cenário do vendedor multicanal"));
children.push(P("Na prática, o vendedor consolida manualmente dados de várias origens em planilhas para entender seu lucro real. Esse processo é trabalhoso, sujeito a erros de arredondamento e não acompanha, em tempo hábil, divergências entre o valor vendido e o valor efetivamente repassado pelo marketplace."));
children.push(H3("1.1.2.2  Plataformas concorrentes"));
children.push(P("Existem ERPs e hubs de integração (como Bling, Olist e Tiny) que atuam na gestão de pedidos e estoque multicanal. O diferencial do StockBoard é o recorte financeiro: foco em margem líquida rastreável por venda, conciliação automática de repasses e resiliência por marketplace, em vez de uma suíte de gestão genérica."));
children.push(H2("1.2  Motivação"));
children.push(P("A motivação do projeto nasce da dor concreta do vendedor multicanal: a dificuldade de saber, com precisão, quanto cada canal realmente dá de lucro. A fragmentação das informações e a ausência de conciliação automática levam a decisões baseadas em estimativas imprecisas."));
children.push(H3("1.2.1  Oportunidades encontradas"));
children.push(...bullets([
  "Centralizar finanças e desempenho de múltiplos marketplaces em um único painel.",
  "Calcular margem líquida real por venda, com rastreabilidade até order, payment e fee.",
  "Conciliar automaticamente vendas e repasses, sinalizando divergências.",
  "Oferecer resiliência: um marketplace fora do ar não derruba o restante do painel.",
  "Garantir conformidade com a LGPD desde a concepção.",
]));
children.push(H2("1.3  Círculo Dourado"));
children.push(H3("1.3.1  O quê?"));
children.push(P("Um dashboard que unifica finanças e desempenho de múltiplos marketplaces brasileiros em um único painel."));
children.push(H3("1.3.2  Como?"));
children.push(P("Por meio de integrações (adapters) que normalizam pedidos e dados financeiros de cada marketplace, um motor financeiro que calcula margem e concilia pagamentos em centavos, e uma interface clara com KPIs, gráficos e filtros."));
children.push(H3("1.3.3  Por quê?"));
children.push(P("Para que o lojista tome decisões baseadas em dados confiáveis — sabendo o lucro real por canal — em vez de depender de planilhas fragmentadas e estimativas."));
children.push(H2("1.4  Regras de Negócio"));
children.push(...numbered([
  "Cada loja corresponde a um tenant; todos os dados são isolados por tenant.",
  "Existem dois papéis de usuário: Sócio (Owner) e Funcionário (Assistant).",
  "Apenas o Sócio pode gerenciar a organização: convidar, alterar papel e remover membros.",
  "O número de usuários e marketplaces conectados respeita o limite do plano contratado.",
  "Todo valor monetário é tratado em centavos (inteiro), sem ponto flutuante.",
  "A margem líquida considera receita, comissões, frete e custo do produto; se o custo não foi informado, o resultado é 'incompleto'.",
  "A conciliação classifica cada caso como MATCHED, UNMATCHED_SALE, UNMATCHED_PAYMENT ou AMOUNT_MISMATCH.",
  "A sincronização com marketplaces é incremental e assíncrona (a cada 30 minutos), nunca durante a requisição do usuário.",
  "Ações sensíveis são registradas em log de auditoria imutável.",
  "O cadastro exige consentimento explícito com a LGPD.",
], "rn"));
children.push(H2("1.5  Descrição dos Requisitos Funcionais"));
children.push(P("Os requisitos funcionais descrevem o que o sistema deve fazer. Cada requisito é apresentado no formato a seguir."));
RFs.forEach((rf, i) => {
  children.push(new Paragraph({ spacing: { before: 160, after: 40 }, children: [new TextRun({ text: `Tabela ${i + 1}: ${rf[0]} — ${rf[1]}`, bold: true, size: 19, color: "555555" })] }));
  children.push(kvTable([["Identificador", rf[0]], ["Nome", rf[1]], ["Dados / Campos", rf[2]], ["Descrição / Regras", rf[3]]]));
});
children.push(H2("1.6  Descrição dos Requisitos Não-Funcionais"));
children.push(P("Os requisitos não-funcionais descrevem as qualidades e restrições do sistema."));
RNFs.forEach((rn, i) => {
  children.push(new Paragraph({ spacing: { before: 160, after: 40 }, children: [new TextRun({ text: `Tabela ${RFs.length + 1 + i}: ${rn[0]} — ${rn[1]}`, bold: true, size: 19, color: "555555" })] }));
  children.push(kvTable([["Identificador", rn[0]], ["Nome", rn[1]], ["Descrição / Regras", rn[2]]]));
});
children.push(H2("1.7  Tecnologias e Linguagens de Programação Utilizadas"));
children.push(P("O projeto é um monorepo TypeScript com dois produtos independentes (backend e frontend) que se comunicam exclusivamente por uma API REST."));
children.push(dataTable(["Camada", "Tecnologia"], [
  ["Linguagem", "TypeScript (full-stack)"], ["Backend", "NestJS 10 com adaptador Fastify"],
  ["Banco de dados", "PostgreSQL via Supabase (Prisma ORM)"], ["Cache e filas", "Upstash Redis + BullMQ"],
  ["Autenticação", "JWT (passport-jwt) + bcrypt"], ["Frontend", "React + Vite"],
  ["Estado / dados", "Zustand + TanStack Query (React Query)"], ["Interface", "shadcn/ui + Tailwind CSS + Recharts"],
  ["Validação", "Zod (schemas compartilhados)"], ["Testes", "Jest (unitários/integração) + Playwright (E2E)"],
], [2800, 6560]));

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("2  Diagrama de Casos de Uso")] }));
children.push(P("O diagrama a seguir apresenta os principais casos de uso do StockBoard e seus atores: o Sócio (Owner), o Funcionário (Assistant) e o ator externo Marketplace, que provê os dados sincronizados."));
children.push(img("usecase.png", 620, 430, "Diagrama de Casos de Uso"));
children.push(caption("Figura 1 — Diagrama de Casos de Uso do StockBoard"));

children.push(H1("3  Especificação dos Casos de Uso"));
children.push(P("Esta seção detalha os principais casos de uso, descrevendo ator, pré e pós-condições, requisitos funcionais relacionados e os fluxos básico e alternativo."));
UCs.forEach((uc, i) => {
  children.push(new Paragraph({ spacing: { before: 200, after: 40 }, children: [new TextRun({ text: `Tabela ${RFs.length + RNFs.length + 1 + i}: Especificação — ${uc.nome}`, bold: true, size: 19, color: "555555" })] }));
  children.push(kvTable([
    ["Nome", uc.nome], ["Descrição", uc.descricao], ["Ator", uc.ator], ["Pré-condições", uc.pre], ["Pós-condições", uc.pos], ["Requisitos funcionais", uc.rf],
    ["Fluxo básico", { paras: uc.basico.map((s, n) => new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: `${n + 1}. ${s}`, size: 20 })] })) }],
    ["Fluxo alternativo", { paras: uc.alt.map((s) => new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: s, size: 20 })] })) }],
  ]));
});

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("4  Protótipo das Interfaces do Sistema")] }));
children.push(P("Esta seção apresenta as principais telas do sistema. As imagens devem ser substituídas pelas capturas de tela correspondentes da aplicação."));
[
  ["4.1", "Tela de Login", "Acesso ao painel com e-mail e senha; recuperação de sessão via cookie."],
  ["4.2", "Dashboard (KPIs e gráficos)", "Cards de KPI com sparklines, evolução de receita, comparativo por marketplace e breakdown de taxas."],
  ["4.3", "Pedidos", "Listagem com filtros, paginação por cursor e drawer de detalhes do pedido."],
  ["4.4", "Conexões", "Saúde de cada marketplace conectado: sync, cota, token, estado do circuit breaker e últimos erros."],
  ["4.5", "Pendências", "Casos que exigem atenção: divergências, repasses e contestações."],
  ["4.6", "Configurações", "Conta, organização, notificações, segurança e plano."],
].forEach(([n, t, d]) => {
  children.push(H2(`${n}  ${t}`)); children.push(P(d)); children.push(placeholder(`[INSERIR SCREENSHOT — ${t}]`)); children.push(caption(`Figura — ${t}`));
});

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("5  Documentação de Iteração")] }));
children.push(H2("5.1  Histórias de Usuário"));
children.push(H3("5.1.1  Histórias do Sócio (Owner)"));
children.push(...bullets(HIST_SOCIO));
children.push(H3("5.1.2  Histórias do Funcionário (Assistant)"));
children.push(...bullets(HIST_FUNC));
children.push(H2("5.2  Sprints"));
children.push(P("O desenvolvimento foi organizado em sprints semanais. A tabela resume o escopo entregue em cada uma."));
children.push(dataTable(["Sprint", "Tema", "Entregas"], SPRINTS.map((s) => [s[0], s[1], s[2]]), [1300, 2400, 5660]));

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("6  Modelo Entidade-Relacionamento (MER)")] }));
children.push(P("O modelo de dados é multi-tenant: a entidade Tenant é a raiz de isolamento, e todas as entidades de negócio referenciam o tenant. Valores monetários são armazenados em centavos (inteiro). Todas as tabelas possuem carimbos de criação/atualização e suporte a soft-delete."));
children.push(img("mer.png", 640, 430, "Modelo Entidade-Relacionamento"));
children.push(caption("Figura 2 — Modelo Entidade-Relacionamento do StockBoard"));
children.push(H2("6.1  Principais entidades"));
children.push(...bullets([
  "Tenant — raiz multi-tenant (uma loja = um tenant).",
  "User — usuários da loja, com papéis OWNER ou ASSISTANT.",
  "MarketplaceConnection — credenciais OAuth criptografadas e controle de sincronização.",
  "Order e OrderItem — pedidos normalizados e seus itens.",
  "Payment — pagamentos e respectivos status.",
  "Fee — taxas detalhadas (comissão, frete, outros).",
  "AuditLog — registro imutável de ações sensíveis.",
  "EmailChangeRequest — fluxo de troca de e-mail em duas etapas.",
]));

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("7  Modelo Arquitetural")] }));
children.push(P("A arquitetura segue Clean Architecture com padrão Adapter/Plugin por marketplace. O frontend (SPA) comunica-se com a API exclusivamente por REST. Na API, as responsabilidades são separadas em camadas de Apresentação, Domínio (núcleo de negócio) e Infraestrutura."));
children.push(img("arquitetura.png", 640, 470, "Modelo Arquitetural"));
children.push(caption("Figura 3 — Modelo Arquitetural do StockBoard"));
children.push(H2("7.1  Decisões arquiteturais"));
children.push(...bullets([
  "Isolamento por marketplace: adicionar um novo canal é criar um módulo que implementa a interface MarketplaceAdapter, sem tocar no núcleo financeiro ou na UI.",
  "Núcleo de negócio independente de framework e de detalhes de integração.",
  "Sincronização assíncrona via filas (BullMQ), nunca durante a requisição do usuário.",
  "Resiliência por design: circuit breaker por marketplace, retry com backoff e dead-letter queue.",
  "Cache em Redis para KPIs e tokens, sempre com TTL.",
]));

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("8  Procedimentos de Backup, Segurança e Contingência")] }));
children.push(H2("8.1  Segurança"));
children.push(dataTable(["Mecanismo", "Implementação"], [
  ["Senhas", "bcrypt com fator de custo 12"],
  ["Tokens de sessão", "Access token JWT (15 min) + refresh token (cookie HTTP-only, com rotação)"],
  ["Tokens de marketplace", "Criptografados com AES-256 em repouso"],
  ["Transporte", "TLS obrigatório em produção"],
  ["Limitação de requisições", "Rate limiting por IP nas rotas de autenticação"],
  ["Autorização", "Guards de papel (RBAC) — Owner e Assistant"],
  ["Isolamento de dados", "Filtragem por tenant_id + Row Level Security (RLS)"],
  ["Segredos", "Validados no startup (Zod); nunca versionados (.env.example com placeholders)"],
], [3000, 6360]));
children.push(H2("8.2  Backup e Contingência"));
children.push(...bullets([
  "O banco de dados (PostgreSQL/Supabase) conta com backups automáticos gerenciados pela plataforma.",
  "Exclusões de registros financeiros e transacionais são lógicas (soft-delete), preservando histórico.",
  "Falhas transientes de integração são reprocessadas com retry e backoff; jobs esgotados vão para dead-letter queue.",
  "Indisponibilidade de um marketplace é contornada com circuit breaker e exibição de dados em cache.",
  "O endpoint de health monitora banco, Redis e os horários de última sincronização.",
]));
children.push(H2("8.3  Conformidade LGPD"));
children.push(...bullets([
  "Consentimento explícito coletado no cadastro.",
  "Exportação de dados pessoais sob demanda.",
  "Exclusão de conta com soft-delete.",
  "Log de auditoria imutável de todas as ações sensíveis.",
]));

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("9  Casos de Teste")] }));
children.push(P("O projeto possui 119 testes automatizados (unitários e de integração) e 12 testes E2E cobrindo os fluxos críticos. A tabela apresenta casos de teste representativos."));
children.push(dataTable(["ID", "Cenário", "Entrada", "Resultado esperado", "Status"], TESTS, [900, 2200, 2600, 2660, 1000]));

children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("10  Conclusões")] }));
children.push(P("O StockBoard demonstra, em um MVP funcional, como unificar finanças e desempenho de múltiplos marketplaces em um único painel, com precisão financeira garantida por arquitetura (valores em centavos), rastreabilidade de cada cálculo e resiliência por integração."));
children.push(P("Entre os diferenciais técnicos destacam-se o isolamento total por marketplace via padrão Adapter, a conciliação automática de repasses, a degradação graciosa diante de indisponibilidades e a conformidade com a LGPD desde a concepção. O projeto entregou dois marketplaces integrados (Mercado Livre e Shopee), motor financeiro completo, dashboard com gráficos e uma base de testes sólida."));
children.push(P("Como trabalhos futuros, prevê-se a integração de novos marketplaces (Amazon e Magazine Luiza), 2FA, serviço de e-mail transacional, alertas configuráveis e o pipeline de implantação em produção."));

children.push(H1("11  Bibliografia"));
children.push(...bullets(BIB, "bib"));

const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 32, bold: true, font: "Arial", color: ACCENT }, paragraph: { spacing: { before: 280, after: 160 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 26, bold: true, font: "Arial", color: "1C2026" }, paragraph: { spacing: { before: 200, after: 120 }, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 23, bold: true, font: "Arial", color: "333333" }, paragraph: { spacing: { before: 160, after: 100 }, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 280 } } } }] },
    { reference: "rn", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 280 } } } }] },
    { reference: "bib", levels: [{ level: 0, format: LevelFormat.BULLET, text: "—", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 280 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "StockBoard — Documentação do Projeto", size: 16, color: "999999" })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Página ", size: 18, color: "999999" }), new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "999999" })] })] }) },
    children,
  }],
});
Packer.toBuffer(doc).then((buffer) => {
  const out = path.join(__dirname, "Documentacao_StockBoard.docx");
  fs.writeFileSync(out, buffer);
  console.log("Gerado:", out, "(" + buffer.length + " bytes)");
});
