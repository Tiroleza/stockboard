export const STRINGS = {
  app: {
    name: 'StockBoard',
    loading: 'Carregando...',
  },

  nav: {
    dashboard: 'Dashboard',
    orders: 'Pedidos',
    pendencias: 'Pendências',
    reconciliation: 'Reconciliação',
    connections: 'Conexões',
  },

  assistant: {
    title: 'Assistente financeiro',
    open: 'Abrir assistente financeiro',
    close: 'Recolher assistente financeiro',
    alerts: 'Alertas da loja',
    newAlerts: 'Novos alertas',
    noAlerts: 'Nenhum alerta ativo.',
    alertsUnavailable: 'Não foi possível atualizar os alertas.',
    alertsLoading: 'Consultando alertas…',
    welcome: 'Posso resumir as vendas e ajudar a interpretar margem, custos e repasses. O que você quer consultar?',
    conversation: 'Conversa com o assistente',
    suggestionLabel: 'Perguntas sugeridas',
    suggestions: [
      'Resumo da loja',
      'Vendas por canal',
      'Como está minha margem?',
      'Quanto gastei em taxas e frete?',
      'Como acompanhar os repasses?',
    ],
    period: 'Período de análise',
    sourcePeriod: 'Janela do painel',
    sourceUpdate: 'Última alteração registrada',
    inputLabel: 'Escreva sua pergunta',
    inputPlaceholder: 'Ex.: Quanto vendi por canal?',
    send: 'Enviar',
    loading: 'Consultando os indicadores…',
    error: 'Não foi possível consultar os indicadores. Tente enviar a pergunta novamente.',
    senderUser: 'Você',
    senderAssistant: 'Assistente',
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
      registerLink: 'Não tem conta? Cadastre-se',
      genericError: 'Credenciais inválidas. Tente novamente.',
      landing: {
        navLinks: [
          { label: 'Produto', href: '#produto' },
          { label: 'Como funciona', href: '#como-funciona' },
          { label: 'Diferenciais', href: '#valor' },
          { label: 'Contato', href: '#contato' },
        ],
        announcement: '',
        heroTitle: 'StockBoard',
        heroSubtitle:
          'Controle vendas, pedidos, repasses e margem por marketplace em uma única visão.',
        loginButton: 'Login',
        heroPrimaryCta: 'Entrar no painel',
        heroSecondaryCta: 'Ver produto',
        showroomEyebrow: 'Showroom',
        showroomTitle: 'Uma visão clara para vender melhor em cada canal.',
        showroomSlides: [
          {
            label: 'Vendas',
            title: 'Vendas de hoje.',
            description: 'Receita, volume e canal no topo.',
            points: ['Vendas do dia', 'Receita por canal', 'Ticket médio'],
          },
          {
            label: 'Pedidos',
            title: 'Pedidos em ordem.',
            description: 'Status, filtros e exceções no mesmo fluxo.',
            points: ['Status por pedido', 'Filtros rápidos', 'Pendências claras'],
          },
          {
            label: 'Margem',
            title: 'Margem sem adivinhação.',
            description: 'Taxas, repasses e lucro conectados à venda.',
            points: ['Margem por venda', 'Taxas rastreáveis', 'Repasses previstos'],
          },
        ],
        metrics: [
          { value: '2+', label: 'canais' },
          { value: '24h', label: 'vendas' },
          { value: '100%', label: 'visível' },
        ],
        insightCards: [
          {
            title: 'Vendas',
            description: 'Total por canal.',
          },
          {
            title: 'Pedidos',
            description: 'Status em tempo real.',
          },
          {
            title: 'Margem',
            description: 'Lucro por venda.',
          },
        ],
        featureEyebrow: 'Produto',
        featureTitle: 'Tudo o que importa para vender melhor.',
        featureSubtitle: 'O vendedor acompanha performance, operação e resultado no mesmo lugar.',
        featureCards: [
          {
            title: 'Vendas',
            description: 'Receita por marketplace.',
          },
          {
            title: 'Pedidos',
            description: 'Status e pendências.',
          },
          {
            title: 'Margem',
            description: 'Lucro real por venda.',
          },
          {
            title: 'Canais',
            description: 'Mercado Livre e Shopee.',
          },
        ],
        flowEyebrow: 'Fluxo',
        flowTitle: 'Conecte. Acompanhe. Venda melhor.',
        flowSteps: [
          {
            kicker: '01',
            title: 'Conectar canais',
            description: 'Marketplaces em uma só base.',
          },
          {
            kicker: '02',
            title: 'Acompanhar vendas',
            description: 'Receita, pedidos e status.',
          },
          {
            kicker: '03',
            title: 'Melhorar margem',
            description: 'Taxas, repasses e lucro.',
          },
        ],
        formEyebrow: 'Acesse sua operação',
        formSubtitle: 'Entre no painel com uma experiência simples e direta.',
        registerButton: 'Criar cadastro',
        registerHighlights: [
          'Criação em poucos minutos',
          'Ambiente separado por empresa',
          'Você convida a equipe depois',
        ],
        footerEyebrow: 'Próximo passo',
        footerTitle: 'Veja suas vendas com clareza.',
        footerSubtitle: 'Entre no painel e acompanhe seus marketplaces sem ruído.',
        footerPrimaryCta: 'Abrir login',
        footerSecondaryCta: 'Rever produto',
        footerCopyright: '© 2026 StockBoard. Todos os direitos reservados.',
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
