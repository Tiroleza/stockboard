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
    title: 'Dashboard',
    subtitle: 'Em construção',
  },

  errors: {
    retry: 'Tentar novamente',
    generic: 'Ocorreu um erro inesperado.',
    network: 'Erro de conexão. Verifique sua internet.',
    unauthorized: 'Sessão expirada. Faça login novamente.',
  },
} as const;
