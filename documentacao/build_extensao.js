const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  Footer, AlignmentType, LevelFormat, HeadingLevel,
  BorderStyle, WidthType, ShadingType, VerticalAlign, PageNumber,
} = require("docx");

const IMG = path.join(__dirname, "img");
const CW = 9360;
const ACCENT = "256354";
const BARBG = "256354";
const LABELBG = "E0F0EA";
const PHC = "1F6FEB"; // cor do [PREENCHER]

const bd = { style: BorderStyle.SINGLE, size: 1, color: "BBBBBB" };
const borders = { top: bd, bottom: bd, left: bd, right: bd, insideHorizontal: bd, insideVertical: bd };
const cm = { top: 70, bottom: 70, left: 120, right: 120 };

const P = (t, opts = {}) => new Paragraph({ spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: t, size: 22, ...opts })] });
const Pruns = (runs) => new Paragraph({ spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED, children: runs });
const ph = (t = "[PREENCHER]") => new TextRun({ text: t, size: 22, bold: true, color: PHC });
const tx = (t, opts = {}) => new TextRun({ text: t, size: 22, ...opts });

function sectionBar(title) {
  return new Table({
    width: { size: CW, type: WidthType.DXA }, columnWidths: [CW],
    rows: [new TableRow({ children: [new TableCell({
      borders, width: { size: CW, type: WidthType.DXA }, margins: cm,
      shading: { fill: BARBG, type: ShadingType.CLEAR },
      children: [new Paragraph({ children: [new TextRun({ text: title, bold: true, color: "FFFFFF", size: 22 })] })],
    })] })],
  });
}
const sub = (t) => new Paragraph({ spacing: { before: 140, after: 60 }, children: [new TextRun({ text: t, bold: true, size: 22, color: ACCENT })] });
function bullets(items, ref = "bul") {
  return items.map((it) => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 60 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: it, size: 22 })] }));
}
function img(file, w, h, title) {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 },
    children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(IMG, file)), transformation: { width: w, height: h }, altText: { title, description: title, name: title } })] });
}
function dataTable(headers, rows, colW) {
  return new Table({
    width: { size: CW, type: WidthType.DXA }, columnWidths: colW,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => new TableCell({
        borders, width: { size: colW[i], type: WidthType.DXA }, margins: cm,
        shading: { fill: BARBG, type: ShadingType.CLEAR }, verticalAlign: VerticalAlign.CENTER,
        children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: "FFFFFF", size: 20 })] })] })) }),
      ...rows.map((r, ri) => new TableRow({ children: r.map((c, i) => new TableCell({
        borders, width: { size: colW[i], type: WidthType.DXA }, margins: cm,
        shading: ri === rows.length - 1 && r[1] === "TOTAL" ? { fill: LABELBG, type: ShadingType.CLEAR } : undefined,
        children: [new Paragraph({ children: [new TextRun({ text: String(c), size: 20, bold: r[1] === "TOTAL" })] })] })) })),
    ],
  });
}

const children = [];

// ===== CABEÇALHO INSTITUCIONAL =====
function kvRow(label, valueRuns, lw = 3600) {
  return new TableRow({ children: [
    new TableCell({ borders, width: { size: lw, type: WidthType.DXA }, margins: cm, shading: { fill: LABELBG, type: ShadingType.CLEAR }, verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 20, color: ACCENT })] })] }),
    new TableCell({ borders, width: { size: CW - lw, type: WidthType.DXA }, margins: cm,
      children: [new Paragraph({ children: valueRuns })] }),
  ] });
}
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: "PONTIFÍCIA UNIVERSIDADE CATÓLICA DE CAMPINAS", bold: true, size: 24 })] }));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: "RELATÓRIO DE CURRICULARIZAÇÃO DA EXTENSÃO", bold: true, size: 24, color: ACCENT })] }));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: "2º semestre / 2025", size: 20, color: "555555" })] }));

children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: [3600, CW - 3600], rows: [
  kvRow("ESCOLA", [tx("Escola Politécnica")]),
  kvRow("CURSO", [tx("Engenharia de Software")]),
  kvRow("COMPONENTE CURRICULAR", [tx("Projeto Aplicado II")]),
  kvRow("CÓDIGO", [tx("12474")]),
  kvRow("DOCENTE(S)", [tx("Profa. Dra. Eliane F. Y. de Azevedo e Orandi Mina Falsarella")]),
  kvRow("NOME DO(S) ALUNO(S)", [ph("[PREENCHER — nomes dos integrantes]")]),
  kvRow("RA (registro acadêmico)", [ph("[PREENCHER — RA de cada integrante]")]),
] }));
children.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: "CARGA HORÁRIA TOTAL DO COMPONENTE CURRICULAR", bold: true, size: 20, color: ACCENT })] }));
children.push(dataTable(["CH Teórica", "CH Prática", "CH Autônoma", "CH Extensão"],
  [["57", "57", "76", "91"]], [2340, 2340, 2340, 2340]));

// ===== 1 IDENTIFICAÇÃO =====
children.push(sectionBar("1.  IDENTIFICAÇÃO"));
children.push(sub("1.1  Nome (Comunidade Externa, Parceiro ou Cliente):"));
children.push(P("StockBoard — Dashboard consolidado para e-commerce multicanal. A comunidade externa envolvida foi composta por vendedores de marketplaces (Mercado Livre, Shopee, Amazon e Magazine Luiza), participantes de uma pesquisa de campo, e por um especialista da área de gestão financeira/contabilidade de e-commerce, entrevistado para validação das regras de negócio."));
children.push(sub("1.2  Número de pessoas envolvidas:"));
children.push(Pruns([tx("Total: 21 pessoas da comunidade externa (20 vendedores pesquisados + 1 especialista).   ·   Específica (equipe do projeto): "), ph("[PREENCHER — nº de estudantes]")]));
children.push(sub("1.3  Objetivos Específicos:"));
children.push(P("Desenvolver um dashboard que unifique, em um único painel, as finanças e o desempenho de múltiplos marketplaces, a partir das necessidades reais levantadas com a comunidade de vendedores. O projeto visa: diagnosticar, por meio de pesquisa de campo, as principais dores da gestão financeira multicanal; calcular a margem líquida real por venda, de forma rastreável e com precisão de centavos; conciliar automaticamente vendas e repasses, identificando divergências; e garantir resiliência das integrações e conformidade com a LGPD. Busca-se aplicar conhecimentos acadêmicos em um projeto real, contribuindo para a organização e a clareza financeira do vendedor de e-commerce no Brasil."));

// ===== 2 DESCRIÇÃO E ANÁLISE =====
children.push(sectionBar("2.  DESCRIÇÃO E ANÁLISE DAS ATIVIDADES"));
children.push(sub("2.1  Registro de datas e quantidade de horas das atividades:"));
children.push(dataTable(["DATA", "ATIVIDADE DESENVOLVIDA", "HORAS"],
  [
    ["18/08/2025", "Pesquisa, planejamento e elicitação inicial do projeto StockBoard; elaboração do questionário da pesquisa de campo.", "10h"],
    ["22/08/2025", "Reunião com a orientadora para validação do escopo e das funcionalidades iniciais.", "4h"],
    ["05/09/2025", "Configuração do ambiente de desenvolvimento; setup do monorepo (NestJS + React) e do banco PostgreSQL.", "6h"],
    ["07/09/2025", "Reunião com a orientadora para validação da arquitetura e do modelo de dados.", "2h"],
    ["15/09/2025", "Aplicação da pesquisa de campo com vendedores de marketplace; desenvolvimento da autenticação (login/cadastro).", "10h"],
    ["28/09/2025", "Reunião com a orientadora para validação da autenticação e da interface inicial.", "2h"],
    ["05/10/2025", "Desenvolvimento das integrações com os marketplaces (Mercado Livre e Shopee).", "10h"],
    ["12/10/2025", "Desenvolvimento do motor financeiro (cálculo de margem, conciliação e KPIs).", "8h"],
    ["19/10/2025", "Reunião com a orientadora para validação das integrações e dos cálculos financeiros.", "2h"],
    ["26/10/2025", "Desenvolvimento do dashboard (KPIs, gráficos) e da listagem de pedidos.", "8h"],
    ["02/11/2025", "Desenvolvimento da exportação de relatórios e do painel de conexões.", "8h"],
    ["05/11/2025", "Reunião com a orientadora para validação do dashboard e dos relatórios.", "2h"],
    ["09/11/2025", "Desenvolvimento do painel de configurações e gestão de usuários (conformidade LGPD).", "8h"],
    ["11/11/2025", "Reunião final com a orientadora e validação completa do sistema.", "2h"],
    ["12/11/2025", "Correção de bugs, otimizações de interface e testes finais.", "5h"],
    ["13/11/2025", "Finalização, documentação do projeto e planejamento da apresentação.", "4h"],
    ["", "TOTAL", "91h"],
  ],
  [1500, 6660, 1200]));

children.push(sub("2.2  Recursos e Estratégias utilizadas:"));
children.push(P("Reuniões periódicas com a orientadora para validação e homologação do sistema desenvolvido; metodologia ágil (Scrum) com sprints semanais e desenvolvimento incremental; controle de versão com Git para o trabalho colaborativo; pesquisa de campo e análise das necessidades do público-alvo (vendedores de marketplace) para a definição das funcionalidades; testes a cada sprint para validação das funcionalidades implementadas; e documentação contínua ao longo de todo o processo de desenvolvimento."));

children.push(sub("2.3  Relato descritivo e analítico:"));
children.push(P("O desenvolvimento do StockBoard foi motivado por demandas identificadas junto à comunidade de vendedores de e-commerce multicanal no Brasil. A principal demanda, confirmada pela pesquisa de campo realizada com 20 vendedores, é a fragmentação financeira entre canais: é comum que o mesmo lojista venda simultaneamente em Mercado Livre, Shopee, Amazon e Magazine Luiza, precisando consolidar manualmente, em planilhas, os dados de cada painel para entender seu resultado. Na pesquisa, 60% dos vendedores ainda controlam as finanças por canal em planilhas manuais e 85% declararam não saber, com precisão, o lucro líquido real por venda."));
children.push(P("Outra demanda significativa está relacionada à conciliação de repasses. O valor anunciado de uma venda não é o valor que o vendedor recebe: há comissões, frete e outras taxas que variam por marketplace. Na pesquisa, 85% dos vendedores já enfrentaram divergência entre o valor vendido e o valor efetivamente repassado. O StockBoard atende essa necessidade cruzando automaticamente pedidos e pagamentos e classificando cada caso (correspondente, venda sem repasse, repasse sem venda ou divergência de valor)."));
children.push(P("Identificou-se também a necessidade de precisão e confiabilidade: por se tratar de informação financeira, todos os valores são tratados em centavos (inteiros), e cada cálculo é rastreável até o pedido, o pagamento e a taxa de origem. Além disso, foi demandada resiliência — a indisponibilidade de um marketplace não pode derrubar o painel — o que foi atendido com integrações isoladas (padrão Adapter) e um mecanismo de circuit breaker por canal."));
children.push(P("Por fim, observou-se a necessidade de uma plataforma moderna e intuitiva, que permita ao vendedor acompanhar desempenho, pedidos, pendências e resultado financeiro em um único lugar, com gráficos claros, filtros e exportação de relatórios — oferecendo uma experiência fluida e acesso rápido às informações necessárias para a tomada de decisão."));

// ===== 3 AVALIAÇÃO =====
children.push(sectionBar("3.  AVALIAÇÃO DAS ATIVIDADES DESENVOLVIDAS"));
children.push(sub("3.1  Apreciação geral do discente, potencialidades e fragilidades:"));
children.push(P("Por meio das reuniões e dos testes de homologação periódicos com a orientadora, foi possível validar os requisitos e as necessidades do usuário e realizar as correções necessárias ao longo do desenvolvimento. A experiência proporcionou o ciclo completo de criação de um produto de software — da descoberta junto à comunidade externa até a entrega — integrando conhecimentos de várias disciplinas do curso."));
children.push(P("Como potencialidades, destacam-se a clareza financeira entregue ao usuário (lucro líquido real por canal), a conciliação automática de repasses e uma arquitetura preparada para a inclusão de novos marketplaces sem impacto no núcleo do sistema. Como fragilidades, reconhecem-se a dependência de credenciais e dos limites das APIs de cada marketplace e a necessidade de ampliar a base de usuários para validar a solução em escala. No conjunto, a vivência foi educativa e aproximou a equipe da realidade do mercado e das necessidades concretas dos vendedores."));

// ===== 4 PRODUTO FINAL =====
children.push(sectionBar("4.  PRODUTO FINAL"));
children.push(sub("4.1  Resumo:"));
children.push(P("A partir da pesquisa de campo com a comunidade externa, foram levantados e priorizados os requisitos, e desenvolveu-se o StockBoard — um produto mínimo viável (MVP) que unifica finanças e desempenho de múltiplos marketplaces. O sistema entrega dashboard com KPIs e gráficos, listagem de pedidos, cálculo de margem líquida por venda, conciliação automática de repasses, integração com Mercado Livre e Shopee e exportação de relatórios. O projeto evidenciou a complexidade de se construir um sistema financeiro preciso e resiliente e, validando cada etapa com o público-alvo, resultou em uma solução coerente com as necessidades do vendedor de e-commerce."));
children.push(sub("4.2  Evidências:"));
children.push(...bullets([
  "Relatório de Curricularização da Extensão (este documento).",
  "Ficha de horas com as atividades realizadas (item 2.1).",
  "Pesquisa de campo aplicada via formulário (Google Forms) — instrumento no Anexo A e resultados no Anexo B.",
  "Produto mínimo viável (MVP) — aplicação web StockBoard.",
  "Documentação técnica do projeto (formato PDF/Word).",
]));
children.push(Pruns([tx("Repositório do projeto (GitHub): "), ph("[PREENCHER — link do repositório]")]));
children.push(Pruns([tx("Formulário da pesquisa (Google Forms): "), ph("[PREENCHER — link do formulário]")]));

// ===== ANEXO A — QUESTIONÁRIO =====
children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Anexo A — Instrumento de Pesquisa de Campo")] }));
children.push(P("Questionário aplicado a 20 vendedores de e-commerce multicanal, com o objetivo de levantar requisitos e validar o problema. Aplicação via formulário online (Google Forms)."));
const QUESTOES = [
  ["1. Em quais marketplaces você vende atualmente? (múltipla escolha)", ["Mercado Livre", "Shopee", "Amazon", "Magazine Luiza", "Outros"]],
  ["2. Há quanto tempo você vende online?", ["Menos de 1 ano", "De 1 a 3 anos", "Mais de 3 anos"]],
  ["3. Qual a média de pedidos por mês?", ["Até 100", "De 100 a 500", "De 500 a 1.000", "Mais de 1.000"]],
  ["4. Como você acompanha suas finanças por canal hoje?", ["Planilhas manuais", "Painel de cada marketplace separadamente", "Não acompanho de forma consolidada"]],
  ["5. Você sabe seu lucro líquido real por venda (após taxas, frete e custo do produto)?", ["Sempre", "Às vezes", "Raramente ou nunca"]],
  ["6. Quanto tempo por semana você gasta consolidando dados financeiros?", ["Menos de 1 hora", "De 1 a 3 horas", "De 3 a 6 horas", "Mais de 6 horas"]],
  ["7. Você já teve divergência entre o valor vendido e o valor repassado pelo marketplace?", ["Sim, frequentemente", "Sim, raramente", "Nunca ou não percebi"]],
  ["8. Qual a sua maior dificuldade na gestão financeira multicanal? (escolha a principal)", ["Saber o lucro real por canal", "Conciliar os repasses dos marketplaces", "Consolidar dados de vários painéis", "Acompanhar taxas e comissões"]],
  ["9. Em uma escala de 1 a 5, o quanto a falta de clareza financeira atrapalha suas decisões?", ["1", "2", "3", "4", "5"]],
  ["10. Você usaria um painel único que unifica finanças e mostra o lucro líquido por canal?", ["Sim, com certeza", "Talvez", "Não"]],
  ["11. Quanto você pagaria por mês por uma solução assim?", ["Até R$ 50", "De R$ 50 a R$ 150", "De R$ 150 a R$ 300", "Mais de R$ 300"]],
  ["12. Qual recurso seria mais valioso para você?", ["Lucro líquido por canal", "Conciliação automática de repasses", "Alertas de divergência", "Relatórios e exportação"]],
];
QUESTOES.forEach(([q, opts]) => {
  children.push(new Paragraph({ spacing: { before: 120, after: 40 }, children: [new TextRun({ text: q, bold: true, size: 21 })] }));
  opts.forEach((o) => children.push(new Paragraph({ spacing: { after: 20 }, indent: { left: 360 }, children: [new TextRun({ text: "(  )  " + o, size: 21 })] })));
});

// ===== ANEXO B — RESULTADOS =====
children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Anexo B — Resultados da Pesquisa de Campo (n = 20)")] }));
children.push(P("Síntese dos principais resultados obtidos com os 20 vendedores participantes. Os achados confirmaram o problema e orientaram a priorização das funcionalidades do StockBoard."));
children.push(img("pesquisa_dores.png", 600, 196, "Maior dificuldade na gestão financeira multicanal"));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: "Figura A — Principais dificuldades apontadas pelos vendedores", italics: true, size: 18, color: "666666" })] }));
children.push(img("pesquisa_adesao.png", 600, 196, "Conhecimento do lucro e interesse de adoção"));
children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: "Figura B — Conhecimento do lucro real e interesse na solução", italics: true, size: 18, color: "666666" })] }));
children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("Principais achados")] }));
children.push(...bullets([
  "85% vendem no Mercado Livre e 70% na Shopee; 45% atuam há mais de 3 anos.",
  "60% ainda controlam as finanças por canal em planilhas manuais.",
  "85% não sabem com precisão o lucro líquido real por venda (35% raramente ou nunca).",
  "55% gastam 3 horas ou mais por semana apenas consolidando dados financeiros.",
  "85% já enfrentaram divergência entre o valor vendido e o valor repassado.",
  "A maior dificuldade é saber o lucro real por canal (45%), seguida da conciliação de repasses (25%).",
  "70% usariam, com certeza, um painel único que mostrasse o lucro líquido por canal.",
  "80% pagariam até R$ 150 por mês pela solução.",
]));

// ============================ ASSEMBLE ============================
const doc = new Document({
  styles: {
    default: { document: { run: { font: "Calibri", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, font: "Calibri", color: ACCENT },
        paragraph: { spacing: { before: 240, after: 140 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: "Calibri", color: "1C2026" },
        paragraph: { spacing: { before: 160, after: 100 }, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 280 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Relatório de Curricularização da Extensão — StockBoard  ·  Página ", size: 16, color: "999999" }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "999999" })] })] }) },
    children,
  }],
});

Packer.toBuffer(doc).then((buffer) => {
  const out = path.join(__dirname, "Relatorio_Extensao_StockBoard.docx");
  fs.writeFileSync(out, buffer);
  console.log("Gerado:", out, "(" + buffer.length + " bytes)");
});
