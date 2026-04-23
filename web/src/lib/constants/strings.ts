export const STRINGS = {
  app: {
    name: 'StockBoard',
    loading: 'Carregando...',
  },

  nav: {
    dashboard: 'Dashboard',
    orders: 'Pedidos',
    reconciliation: 'Reconciliação',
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
      registerLink: 'Não tem conta? Cadastre-se',
      genericError: 'Credenciais inválidas. Tente novamente.',
      landing: {
        navLinks: [
          { label: 'Produto', href: '#produto' },
          { label: 'Benefícios', href: '#beneficios' },
          { label: 'Contato', href: '#contato' },
        ],
        announcement: 'Clareza para quem vende em marketplaces',
        heroTitleLead: 'Ver',
        heroTitle:
          'pedidos, taxas e margem com a elegância que a sua operação merece.',
        heroSubtitle:
          'O StockBoard foi desenhado para comerciantes que precisam ver rápido, entender melhor e decidir sem ruído.',
        loginButton: 'Login',
        heroPrimaryCta: 'Ver o produto',
        heroSecondaryCta: 'Ver benefícios',
        trustLabel:
          'Shopee e Mercado Livre em uma leitura única, limpa e profissional.',
        marketplaces: ['Shopee', 'Mercado Livre', 'Visão unificada'],
        heroHighlights: [
          'Receita em visão clara',
          'Margem sem planilha paralela',
          'Alertas para agir rápido',
        ],
        galleryEyebrow: 'Produto',
        galleryTitle: 'Espaços prontos para as imagens reais da plataforma.',
        previewSubtitle:
          'Troque os placeholders abaixo por capturas reais da dashboard quando vocês fecharem o visual final.',
        galleryItems: [
          {
            kicker: 'Foto 01',
            title: 'Dashboard geral',
            description: 'Use uma captura ampla com KPIs, gráfico principal e visão executiva.',
          },
          {
            kicker: 'Foto 02',
            title: 'Pedidos e operação',
            description: 'Use uma imagem com lista de pedidos, filtros ou estados importantes.',
          },
          {
            kicker: 'Foto 03',
            title: 'Financeiro e margem',
            description: 'Use uma captura com repasses, taxas, margem ou leitura financeira.',
          },
        ],
        featureEyebrow: 'Benefícios',
        featureTitle: 'Minimalismo para ver o que realmente importa.',
        featureSubtitle:
          'Uma interface pensada para reduzir distração e valorizar leitura, foco e decisão.',
        flowEyebrow: 'Fluxo',
        flowTitle: 'Ver, entender e agir em poucos movimentos.',
        flowSubtitle:
          'Uma leitura visual criada para transformar operação dispersa em direção clara.',
        flowSteps: [
          {
            kicker: '01',
            title: 'Ver o que mudou',
            description:
              'A abertura do painel destaca o que merece atenção sem te afogar em excesso.',
          },
          {
            kicker: '02',
            title: 'Ver com contexto',
            description:
              'Pedidos, taxas e margem aparecem conectados para a leitura fazer sentido rápido.',
          },
          {
            kicker: '03',
            title: 'Ver para decidir',
            description:
              'Menos ruído visual, mais clareza para priorizar o que move a operação.',
          },
        ],
        features: {
          multichannelTitle: 'Ver tudo em uma leitura',
          multichannelDescription:
            'Shopee e Mercado Livre lado a lado em uma experiência contínua e objetiva.',
          financeTitle: 'Ver o financeiro com contexto',
          financeDescription:
            'Margem, taxas e repasses com uma leitura que ajuda a decidir sem fricção.',
          alertsTitle: 'Ver sinais antes do problema',
          alertsDescription:
            'Descubra desvios, oportunidades e gargalos antes que eles virem problema operacional.',
        },
        formEyebrow: 'Acesse sua operação',
        formSubtitle: 'Entre no painel com uma experiência simples e direta.',
        registerButton: 'Criar cadastro',
        footerEyebrow: 'Contato',
        footerTitle: 'Ver melhor é operar melhor.',
        footerSubtitle:
          'Uma experiência criada para quem quer clareza, foco visual e leitura profissional.',
        footerPrimaryCta: 'Abrir login',
        footerSecondaryCta: 'Ver o produto',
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
