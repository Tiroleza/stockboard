# StockBoard — Issues e Tasks do Projeto Aplicado

> Escopo calibrado para apresentacao academica: o app deve demonstrar praticas de produto e engenharia, sem assumir custo completo de operacao em producao real.

## Alta prioridade

### fix(api): restrict CORS origins by environment

**Tipo:** Bug / Security  
**Prioridade:** Alta  
**Motivo:** Mesmo para projeto aplicado, CORS permissivo enfraquece a narrativa de seguranca de um app financeiro. E uma correcao simples, visivel tecnicamente e de baixo custo.

**Escopo sugerido:**
- Adicionar `CORS_ORIGINS` na validacao de ambiente da API.
- Atualizar `api/.env.example`.
- Alterar `api/src/main.ts` para aceitar somente origens configuradas.
- Preservar suporte a ambiente local.

**Criterios de aceite:**
- Frontend local consegue chamar a API.
- Origem fora da lista configurada e rejeitada.
- `.env.example` documenta a configuracao.

---

### fix(ci): run api and web scripts from their package directories

**Tipo:** Bug / CI  
**Prioridade:** Alta  
**Motivo:** Os workflows chamam scripts na raiz, mas o projeto tem `api/` e `web/` independentes. CI confiavel ajuda na demonstracao de qualidade de software.

**Escopo sugerido:**
- Ajustar workflows para rodar `npm run build --prefix api`, `npm run build --prefix web`, etc.
- Separar typecheck, lint e testes por pacote.
- Garantir cache/install adequado para `api` e `web`.

**Criterios de aceite:**
- Workflow de PR roda sem depender de `package.json` raiz.
- Build, lint e testes executam para API e Web.

---

### feat(financial): add product cost tracking by SKU

**Tipo:** Feature  
**Prioridade:** Alta  
**Motivo:** A promessa central do StockBoard e mostrar margem/lucro real. Sem custo do produto, o app mostra receita e taxas, mas nao fecha a pergunta principal do lojista.

**Escopo sugerido:**
- Criar modelo/campo para custo por SKU.
- Permitir cadastro ou seed de custos.
- Atualizar calculo de margem para usar custo real quando disponivel.
- Mostrar estado incompleto quando custo estiver ausente.

**Criterios de aceite:**
- KPIs/margem usam custo real por SKU.
- Pedido sem custo nao gera margem falsa.
- Seed contem exemplos com custos preenchidos e ausentes.

---

### feat(financial): add attention cases domain model

**Tipo:** Feature  
**Prioridade:** Alta  
**Motivo:** A tela de Pendencias transforma o produto de dashboard passivo em central acionavel. Para apresentacao, isso diferencia o app de apenas graficos.

**Escopo sugerido:**
- Criar modelo `AttentionCase`.
- Representar tipo, estado, marketplace, valor, SLA, origem e acao sugerida.
- Criar endpoints de listagem e atualizacao de estado.
- Substituir dados mockados da tela por dados da API.

**Criterios de aceite:**
- `/pendencias` consome API real.
- Casos exibem valor, tipo, SLA e acao sugerida.
- Usuario consegue marcar caso como resolvido/ignorado ou equivalente.

---

### feat(financial): detect payout and dispute attention cases

**Tipo:** Feature  
**Prioridade:** Alta  
**Motivo:** Repasses e contestacoes sao os casos com melhor relacao impacto/esforco. Eles usam dados financeiros ja existentes e sao bons para demo.

**Escopo sugerido:**
- Gerar casos de repasse a partir de pagamentos previstos/seedados.
- Gerar casos de contestacao a partir de divergencias de reconciliacao.
- Aplicar threshold minimo para evitar ruido.
- Registrar casos de forma idempotente.

**Criterios de aceite:**
- Seed gera casos demonstraveis de repasse e contestacao.
- Re-sync nao duplica casos.
- A tela ordena casos por prioridade/valor/SLA.

---

## Media prioridade

### feat(auth): add demonstrable TOTP 2FA for owner accounts

**Tipo:** Feature / Security  
**Prioridade:** Media  
**Motivo:** 2FA e uma feature forte para defender seguranca em app financeiro. Para o projeto, basta uma versao demonstravel, sem fluxos completos de recuperacao de producao.

**Escopo sugerido:**
- Adicionar campos de 2FA no usuario.
- Criar fluxo para ativar/desativar 2FA em Settings > Security.
- Validar codigo TOTP no login quando ativo.
- Exibir status de 2FA na tela de seguranca.

**Criterios de aceite:**
- Owner consegue ativar 2FA.
- Login exige codigo quando 2FA esta ativo.
- Fluxo funciona com seed/demo local.

---

### feat(auth): add basic active sessions management

**Tipo:** Feature / Security  
**Prioridade:** Media  
**Motivo:** Sessao ativa por dispositivo e facil de explicar na apresentacao e reforca a maturidade do produto, mesmo sem fingerprint sofisticado.

**Escopo sugerido:**
- Criar modelo simples de sessao com user agent, IP, criado em, ultimo uso e revogado em.
- Registrar sessao no login.
- Listar sessoes em Settings > Security.
- Permitir revogar sessao.

**Criterios de aceite:**
- Tela mostra sessoes recentes.
- Usuario consegue encerrar uma sessao.
- Revogar todas as sessoes continua disponivel.

---

### feat(notifications): persist notification preferences

**Tipo:** Feature  
**Prioridade:** Media  
**Motivo:** Preferencias em `localStorage` parecem prototipo. Persistir no backend fecha melhor a experiencia de configuracoes e ajuda a parecer SaaS real.

**Escopo sugerido:**
- Criar modelo/campos de preferencias de notificacao.
- Criar endpoints de leitura e atualizacao.
- Atualizar Settings > Notifications para usar API.
- Manter fallback amigavel em caso de erro.

**Criterios de aceite:**
- Preferencias sobrevivem logout/login.
- Preferencias aparecem iguais em outro navegador/dispositivo.
- Estado salvo e refletido na UI.

---

### feat(notifications): add configurable financial alert thresholds

**Tipo:** Feature  
**Prioridade:** Media  
**Motivo:** Alertas configuraveis conectam produto financeiro com personalizacao por lojista. Isso melhora a demonstracao de valor de negocio.

**Escopo sugerido:**
- Permitir configurar margem minima, valor minimo de contestacao e SLA critico.
- Salvar thresholds por tenant.
- Usar thresholds nos detectores de pendencias/alertas.

**Criterios de aceite:**
- Usuario altera thresholds em configuracoes.
- Novos casos respeitam os thresholds configurados.
- Seed inclui valores padrao.

---

### feat(billing): expose seeded subscription plan from backend

**Tipo:** Feature / Demo  
**Prioridade:** Media  
**Motivo:** Checkout real nao e necessario para faculdade, mas plano vindo do backend torna a tela de billing mais crivel que dados hardcoded.

**Escopo sugerido:**
- Criar plano atual no seed ou modelo simples.
- Criar endpoint para retornar plano atual e limites.
- Atualizar Settings > Billing para consumir API.

**Criterios de aceite:**
- Tela de Plano nao depende de constante local para plano atual.
- API retorna plano, status e limites.
- Seed demonstra pelo menos Starter e Pro.

---

### feat(billing): simulate plan limits for demo flows

**Tipo:** Feature / Demo  
**Prioridade:** Media  
**Motivo:** Limites por plano ajudam a explicar o modelo SaaS sem integrar pagamento real.

**Escopo sugerido:**
- Definir limites por plano: marketplaces, usuarios, historico e exports.
- Aplicar pelo menos um limite demonstravel, como numero de conexoes marketplace.
- Exibir mensagens claras quando limite for atingido.

**Criterios de aceite:**
- Plano Starter limita uma capacidade visivel.
- UI comunica o motivo do bloqueio.
- Pro/Scale no seed demonstram limites maiores.

---

### feat(email): add dev mail service for transactional flows

**Tipo:** Feature / Demo  
**Prioridade:** Media  
**Motivo:** Nao precisa Resend/SendGrid real. Uma interface de e-mail com provider de desenvolvimento mostra arquitetura pronta para producao sem custo operacional.

**Escopo sugerido:**
- Criar `MailService` com interface clara.
- Implementar provider de desenvolvimento que loga/envia para painel local.
- Usar em troca de e-mail, convites e alertas de login.
- Remover logs soltos de codigos sensiveis dos services.

**Criterios de aceite:**
- Fluxos transacionais usam `MailService`.
- Em dev, mensagens ficam visiveis para demonstracao.
- Services nao fazem `console.log` direto com codigo.

---

## Qualidade e demonstracao

### test(api): cover core financial calculations

**Tipo:** Test  
**Prioridade:** Media  
**Motivo:** A banca pode questionar a confiabilidade dos calculos. Testes de margem, reconciliacao e KPI sustentam a parte tecnica do projeto.

**Escopo sugerido:**
- Testar margem com custo preenchido.
- Testar margem incompleta sem custo.
- Testar reconciliacao com match, venda sem pagamento, pagamento sem venda e divergencia.
- Testar KPIs principais com dados deterministas.

**Criterios de aceite:**
- Testes rodam no `npm test --prefix api`.
- Casos financeiros principais estao cobertos.
- Testes usam dados deterministas.

---

### test(e2e): cover login dashboard orders export happy path

**Tipo:** Test / E2E  
**Prioridade:** Media  
**Motivo:** Um fluxo feliz de ponta a ponta ajuda a garantir que a demo principal nao quebre e mostra maturidade de QA sem exagerar cobertura.

**Escopo sugerido:**
- Login com usuario seedado.
- Acessar dashboard.
- Navegar para pedidos.
- Aplicar filtro simples.
- Exportar CSV/PDF ou acionar export.

**Criterios de aceite:**
- Teste roda com Playwright.
- Fluxo principal passa em ambiente local.
- Documentar comando para executar o E2E.

---

## Backlog documentado

### feat(queue): add dead-letter queue visibility for failed sync jobs

**Decisao:** Backlog / simular apenas se sobrar tempo.  
**Motivo:** Importante em producao, mas pesado para escopo academico. Pode ser substituido por logs simples de falha de sync na demo.

---

### feat(marketplace): add Amazon SP-API adapter

**Decisao:** Backlog.  
**Motivo:** Boa expansao comercial, mas complexa demais para o objetivo atual. Melhor demonstrar bem ML e Shopee.

---

### feat(marketplace): add Magazine Luiza adapter

**Decisao:** Backlog.  
**Motivo:** Mesma logica da Amazon: expansao futura, nao fundacao da demo.

---

### feat(lgpd): add scheduled hard-delete cleanup after grace period

**Decisao:** Backlog.  
**Motivo:** Para o projeto aplicado, soft-delete/exportacao e documentacao da politica bastam. Hard-delete agendado e detalhe operacional de producao.

---

### feat(billing): implement real subscription checkout

**Decisao:** Backlog.  
**Motivo:** Integração de pagamento real foge do objetivo. Para apresentacao, plano seedado e limites simulados sao suficientes.
