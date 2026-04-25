/**
 * Centralized UI strings — externalized for i18n readiness (ADR-008, Rule 13).
 * All user-facing text must be referenced from here, never hardcoded inline.
 */

export const STRINGS = {
  app: {
    name: 'StockBoard',
    tagline: 'Painel multichannel para e-commerce',
    loading: 'Carregando...',
  },

  nav: {
    dashboard: 'Dashboard',
    orders: 'Pedidos',
    pendencias: 'Pendências',
    connections: 'Conexões',
  },

  auth: {
    login: {
      title: 'Entrar',
      subtitle: 'Acesse sua conta StockBoard',
      emailLabel: 'E-mail',
      emailPlaceholder: 'seu@email.com',
      passwordLabel: 'Senha',
      passwordPlaceholder: '••••••••',
      submitButton: 'Entrar',
      submittingButton: 'Entrando...',
      registerLink: 'Ainda não tem acesso? Solicite um convite',
      genericError: 'Credenciais inválidas. Tente novamente.',
      landing: {
        badge: 'Beta privada para lojistas multichannel',
        headerCta: 'Conhecer o produto',
        openCardButton: 'Entrar',
        collapseCardButton: 'Fechar',
        heroEyebrow: 'OPERACAO, CAIXA E MARGEM EM UMA SO LEITURA',
        heroTitle: 'A porta de entrada do StockBoard agora vive na propria landing.',
        heroAccent: 'Entre daqui para o painel privado.',
        heroDescription:
          'StockBoard centraliza pedidos, repasses, margem e alertas operacionais em uma experiencia unica. Enquanto abrimos o produto por ondas, quem ja tem acesso entra direto por esta pagina.',
        heroPrimaryButton: 'Entrar',
        heroSecondaryButton: 'Ver a visao do produto',
        heroProofs: [
          'Mercado Livre, Shopee, Amazon e Magalu em uma unica leitura.',
          'Cada numero aponta para pedido, pagamento e taxa.',
          'Acesso controlado durante a beta com onboarding gradual.',
        ],
        metrics: [
          { value: '04', label: 'marketplaces na mesma visao' },
          { value: '15 min', label: 'ritmo de sincronizacao da operacao' },
          { value: '100%', label: 'rastreabilidade por pedido e repasse' },
        ],
        previewEyebrow: 'Acesso para convidados',
        previewTitle: 'Um card de vidro pequeno, direto e pronto para abrir.',
        previewDescription:
          'Ao clicar em entrar, o card se expande e vira o formulario de login da plataforma.',
        previewHighlights: [
          'Painel consolidado com leitura diaria da operacao',
          'Reconciliação financeira com divergencias por canal',
          'Alertas para quedas de margem e atrasos de repasse',
        ],
        formEyebrow: 'Login',
        formTitle: 'Entrar na plataforma',
        formDescription:
          'Use suas credenciais para abrir o painel privado do StockBoard sem sair desta pagina.',
        formFootnote:
          'Acesso em beta fechada. Se sua operacao ainda nao recebeu credenciais, solicite um convite.',
        featureEyebrow: 'O que chega com o produto',
        featureTitle: 'Uma pagina de lancamento que ja se comporta como entrada oficial.',
        featureDescription:
          'Em vez de separar landing e login, juntamos narrativa do produto e acesso real numa unica experiencia mais coerente.',
        featureCards: [
          {
            title: 'Painel consolidado',
            description:
              'Receita, pedidos, margem e reconciliacao aparecem juntos para voce abrir o dia com contexto completo.',
          },
          {
            title: 'Financeiro rastreavel',
            description:
              'Cada valor nasce de dados normalizados por canal, sem depender de planilhas paralelas para fechar a conta.',
          },
          {
            title: 'Lançamento por ondas',
            description:
              'A plataforma entra no ar em beta privada, com onboarding gradual e textos alinhados a um produto prestes a ser lancado.',
          },
        ],
        footerDescription:
          'Produto em lancamento para lojistas que precisam enxergar operacao, caixa e margem multichannel no mesmo painel.',
        footerColumns: [
          {
            title: 'Produto',
            items: ['Painel consolidado', 'Reconciliação financeira', 'Alertas operacionais'],
          },
          {
            title: 'Lançamento',
            items: ['Beta privada', 'Convites por ondas', 'Novas integracoes em breve'],
          },
          {
            title: 'Empresa',
            items: ['Construido no Brasil', 'Foco em e-commerce', 'Contato sob demanda'],
          },
        ],
        footerStatus: '© 2026 StockBoard. Lancamento em breve para lojistas convidados.',
        footerNote: 'Produto em desenvolvimento com acesso controlado durante a beta.',
      },
    },
    register: {
      title: 'Criar conta',
      subtitle: 'Cadastre sua empresa no StockBoard',
      tenantNameLabel: 'Nome da empresa',
      tenantNamePlaceholder: 'Minha Loja',
      emailLabel: 'E-mail',
      emailPlaceholder: 'seu@email.com',
      passwordLabel: 'Senha',
      passwordPlaceholder: '••••••••',
      confirmPasswordLabel: 'Confirmar senha',
      confirmPasswordPlaceholder: '••••••••',
      lgpdConsentLabel: 'Li e aceito os termos de uso e a política de privacidade (LGPD)',
      submitButton: 'Criar conta',
      submittingButton: 'Criando conta...',
      loginLink: 'Já tem conta? Entre aqui',
      genericError: 'Erro ao criar conta. Tente novamente.',
    },
    logout: {
      button: 'Sair',
    },
  },

  dashboard: {
    title: 'Painel de Controle',
    subtitle: 'Visão geral do ecossistema StockBoard. Suas métricas de hoje.',

    kpis: {
      totalRevenue: 'Receita Total',
      averageTicket: 'Ticket Médio',
      orderVolume: 'Volume de Pedidos',
      averageMargin: 'Margem Média',
      marginNull: '—',
      computedAt: 'Atualizado em',
    },

    charts: {
      revenueByMarketplace: 'Receita por Marketplace',
      matchRateByMarketplace: 'Taxa de Reconciliação por Marketplace',
      revenueAxisLabel: 'Receita (R$)',
      matchRateAxisLabel: 'Match Rate (%)',
      tooltipRevenue: 'Receita',
      tooltipMatchRate: 'Match Rate',
    },

    marketplaceLabels: {
      MERCADO_LIVRE: 'Mercado Livre',
      SHOPEE: 'Shopee',
    },

    comparison: {
      title: 'Comparativo por Marketplace',
      colMarketplace: 'Marketplace',
      colRevenue: 'Receita',
      colOrders: 'Pedidos',
      colTicket: 'Ticket Médio',
      colMargin: 'Margem',
      colMatchRate: 'Reconciliação',
    },

    marginDecomposition: {
      title: 'Decomposição de Margem',
      subtitle: 'Composição do resultado por canal',
      grossRevenue: 'Receita bruta',
      commission: 'Comissão',
      shipping: 'Frete',
      otherFees: 'Outras taxas',
      productCost: 'Custo produto',
      netProfit: 'Lucro líquido',
      costMissing: 'Custo não informado',
    },

    error: {
      title: 'Não foi possível carregar os dados',
      description: 'Ocorreu um erro ao buscar os KPIs. Verifique sua conexão e tente novamente.',
    },
  },

  errors: {
    retry: 'Tentar novamente',
    generic: 'Ocorreu um erro inesperado.',
    network: 'Erro de conexão. Verifique sua internet.',
    unauthorized: 'Sessão expirada. Faça login novamente.',
    boundaryTitle: 'Algo deu errado',
    boundaryDescription: 'Ocorreu um erro inesperado. Tente recarregar a página.',
  },

  exports: {
    csvSuccess: 'Arquivo CSV exportado com sucesso',
    csvError: 'Erro ao exportar CSV. Tente novamente.',
    pdfSuccess: 'Arquivo PDF exportado com sucesso',
    pdfError: 'Erro ao exportar PDF. Tente novamente.',
  },

  connections: {
    pageTitle: 'Conexões de Marketplace',
    pageSubtitle: 'Gerencie as integrações com seus marketplaces.',

    marketplace: {
      MERCADO_LIVRE: 'Mercado Livre',
      SHOPEE: 'Shopee',
    },

    status: {
      connected: 'Conectado',
      disconnected: 'Desconectado',
    },

    circuitBreaker: {
      label: 'Circuit Breaker',
      operational: 'Operacional',
    },

    sync: {
      lastSync: 'Último sync',
      never: 'Nunca sincronizado',
      orders: 'Pedidos sincronizados',
      ordersUnavailable: '—',
    },

    actions: {
      connect: 'Conectar',
      disconnect: 'Desconectar',
      disconnectConfirm: (marketplace: string) =>
        `Tem certeza que deseja desconectar o ${marketplace}? Esta ação interromperá a sincronização de dados.`,
    },

    connectSheet: {
      title: (marketplace: string) => `Conectar ${marketplace}`,
      description: (marketplace: string) =>
        `Você será redirecionado para autorizar no ${marketplace}. Esta funcionalidade requer credenciais OAuth configuradas.`,
      note: 'Nota: O fluxo OAuth ainda não está disponível neste ambiente. Configure as credenciais do marketplace no painel de administração para habilitar a conexão.',
      close: 'Fechar',
    },

    error: {
      title: 'Não foi possível carregar as conexões.',
      description: 'Verifique sua conexão e tente novamente.',
    },
  },

  reconciliation: {
    title: 'Reconciliação Financeira',
    subtitle: 'Confronto entre pedidos e pagamentos por marketplace',
    summaryLabel: 'Resumo de reconciliação',
    filtersLabel: 'Filtros de reconciliação',
    tableLabel: 'Tabela de itens de reconciliação',
    loadingLabel: 'Carregando dados de reconciliação',
    nullValue: '—',
    empty: 'Nenhum item encontrado para os filtros selecionados.',

    statusLabels: {
      MATCHED: 'Reconciliado',
      UNMATCHED_SALE: 'Venda sem Pagamento',
      UNMATCHED_PAYMENT: 'Pagamento sem Venda',
      AMOUNT_MISMATCH: 'Divergência de Valor',
    },

    cards: {
      matchedSubtitle: 'Pedidos com pagamento confirmado',
      unmatchedSaleSubtitle: 'Pedidos sem pagamento correspondente',
      unmatchedPaymentSubtitle: 'Pagamentos sem pedido correspondente',
      amountMismatchSubtitle: 'Pedidos com valor divergente',
      totalDivergent: 'Valor Divergente Total',
      totalDivergentSubtitle: 'Soma das divergências em aberto',
    },

    filters: {
      marketplaceLabel: 'Marketplace',
      allMarketplaces: 'Todos os marketplaces',
      mercadoLivre: 'Mercado Livre',
      shopee: 'Shopee',
      statusLabel: 'Status de reconciliação',
      allStatuses: 'Todos os status',
      matched: 'Reconciliado',
      unmatchedSale: 'Venda sem Pagamento',
      unmatchedPayment: 'Pagamento sem Venda',
      amountMismatch: 'Divergência de Valor',
    },

    table: {
      columns: [
        { key: 'orderId', label: 'ID Pedido' },
        { key: 'paymentId', label: 'ID Pagamento' },
        { key: 'status', label: 'Status' },
        { key: 'orderAmount', label: 'Valor Pedido' },
        { key: 'paymentAmount', label: 'Valor Pagamento' },
        { key: 'diff', label: 'Divergência' },
      ],
    },

    error: {
      title: 'Não foi possível carregar os dados de reconciliação',
      description:
        'Ocorreu um erro ao buscar os dados. Verifique sua conexão e tente novamente.',
    },
  },

  orders: {
    pageTitle: 'Pedidos',
    pageSubtitle: 'Acompanhe os pedidos de todos os seus marketplaces.',

    filters: {
      label: 'Filtros',
      marketplace: 'Marketplace',
      status: 'Status',
      allMarketplaces: 'Todos os marketplaces',
      allStatuses: 'Todos os status',
      searchPlaceholder: 'Buscar por ID externo...',
      dateFrom: 'De',
      dateTo: 'Até',
      minAmount: 'Mín R$',
      maxAmount: 'Máx R$',
      clearFilters: 'Limpar filtros',
      advanced: 'Filtros avançados',
    },

    marketplace: {
      MERCADO_LIVRE: 'Mercado Livre',
      SHOPEE: 'Shopee',
    },

    status: {
      PENDING: 'Pendente',
      PAID: 'Pago',
      SHIPPED: 'Enviado',
      DELIVERED: 'Entregue',
      CANCELLED: 'Cancelado',
      RETURNED: 'Devolvido',
    },

    table: {
      externalId: 'ID Externo',
      marketplace: 'Marketplace',
      status: 'Status',
      totalAmount: 'Valor Total',
      shippingCost: 'Frete',
      margin: 'Margem',
      reconciliation: 'Conciliação',
      date: 'Data',
      empty: 'Nenhum pedido encontrado para os filtros selecionados.',
      total: (n: number) => `${n} pedido${n !== 1 ? 's' : ''} no total`,
    },

    pagination: {
      next: 'Próxima',
      previous: 'Anterior',
    },

    detail: {
      drawerTitle: 'Detalhes do Pedido',
      id: 'ID interno',
      externalId: 'ID externo',
      marketplace: 'Marketplace',
      status: 'Status',
      totalAmount: 'Valor total',
      shippingCost: 'Frete',
      createdAt: 'Data do pedido',
      updatedAt: 'Última atualização',
      items: 'Itens do pedido',
      itemTitle: 'Produto',
      itemQuantity: 'Qtd.',
      itemUnitPrice: 'Preço unitário',
      sectionFinancial: 'Financeiro',
      sectionReconciliation: 'Conciliação',
      sectionTimeline: 'Histórico',
      sectionActions: 'Ações',
      actionViewMarketplace: 'Ver no marketplace',
      actionMarkReviewed: 'Marcar como revisado',
      reconciliationDiff: 'Diferença',
    },

    error: {
      title: 'Não foi possível carregar os pedidos.',
      description: 'Verifique sua conexão e tente novamente.',
    },
  },
  ordersKpiBar: {
    orderCount: 'Pedidos',
    orderCountDesc: 'Total de pedidos no período',
    grossRevenue: 'Receita Bruta',
    grossRevenueDesc: 'Valor total de vendas antes das deduções',
    averageTicket: 'Ticket Médio',
    averageTicketDesc: 'Valor médio por pedido',
    netMargin: 'Margem Líquida',
    netMarginDesc: 'Lucro após taxas e custos',
    cancellationRate: 'Cancelamentos',
    cancellationRateDesc: 'Proporção de pedidos cancelados',
    marginIncomplete: 'Incompleto',
    noData: '—',
  },
  ordersAttention: {
    divergences: 'Divergências',
    negativeMargin: 'Margem negativa',
    stalePending: 'Pendentes antigos',
    cancelledLast7d: 'Cancelados (7d)',
    returnedThisMonth: 'Devolvidos (mês)',
  },
  ordersMargin: {
    negative: 'Margem negativa',
    incomplete: 'Custo não informado',
    tooltipLabel: 'Margem líquida',
  },
  ordersReconciliation: {
    MATCHED: 'Reconciliado',
    UNMATCHED_SALE: 'Venda sem pagamento',
    UNMATCHED_PAYMENT: 'Pagamento sem venda',
    AMOUNT_MISMATCH: 'Divergência de valor',
    none: '—',
  },
  ordersDecomposition: {
    grossRevenue: 'Receita bruta',
    marketplaceFee: 'Comissão marketplace',
    shipping: 'Frete',
    otherFees: 'Outras taxas',
    productCost: 'Custo do produto',
    netMargin: 'Margem líquida',
    costMissing: 'Custo não informado',
    informCost: 'Informar custo',
  },
  ordersTimeline: {
    PENDING: 'Pedido criado',
    PAID: 'Pagamento confirmado',
    SHIPPED: 'Enviado',
    DELIVERED: 'Entregue',
    CANCELLED: 'Cancelado',
    RETURNED: 'Devolvido',
  },
} as const;
