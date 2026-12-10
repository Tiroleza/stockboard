# Revisão do MVP — 08/10/2026

## Resultado

Cadastro e login locais funcionam, e os endpoints de pedidos, indicadores,
conexões e conciliação consultam o PostgreSQL. A integração com Mercado Livre
e Shopee ainda não está disponível de ponta a ponta: existem serviços internos
para tokens e importação, mas faltam as rotas de autorização e a interface real.
Várias telas autenticadas ainda apresentam informações fictícias.

Nesta revisão, uma conta de teste existente foi usada na API local. Não foi
autorizada uma loja real em nenhum marketplace. Resultado das consultas:

| Endpoint | HTTP | Conta sem vendas/conexões |
| --- | --- | --- |
| `/orders` | 200 | Lista vazia |
| `/marketplace/connections` | 200 | Lista vazia |
| `/kpis?period=30` | 200 | Zero pedidos, receita zero, margem nula |
| `/reconciliation` | 200 | Lista vazia |

Uma conta conectada sem vendas deve permanecer um estado válido: conexão real
confirmada, sincronização concluída com zero registros e indicadores zerados.
Uma falha de autorização ou importação não pode aparecer como ausência de vendas.

## 1. Bloqueios para conectar contas reais

### Fluxo de autorização ainda não exposto

`api/src/modules/marketplace/marketplace.controller.ts` tem apenas GET de
conexões. Os módulos de ML e Shopee não registram controllers de OAuth ou
webhooks. Os serviços `MercadoLivreAuthService.connect` e
`ShopeeAuthService.connect` não estão ligados a um fluxo HTTP usado pelo usuário.

Implementar início de autorização, callback, desconexão e sincronização manual.
O backend deve criar um estado imprevisível, com validade curta, uso único,
vinculado à sessão/usuário, empresa e marketplace. O callback valida esse estado
antes de trocar o código por tokens. Não confiar em tenantId enviado livremente
pelo navegador. Validar permissão de proprietário para conectar/desconectar.
Usar callback configurado no servidor, não um redirect arbitrário do cliente.

Configuração local inspecionada sem expor segredos:

- ML_APP_ID e ML_CLIENT_SECRET: placeholders.
- SHOPEE_PARTNER_ID e SHOPEE_PARTNER_KEY: placeholders.
- ML_REDIRECT_URI e SHOPEE_REDIRECT_URI: ausentes.
- REDIS_URL: ausente.

É necessário cadastrar os aplicativos, obter as credenciais de desenvolvimento
ou produção, configurar os redirects e confirmar permissões das lojas nas
plataformas. Não marcar integração real como validada apenas com fixtures.

O usuário confirmou nesta revisão que os aplicativos ainda não foram
cadastrados. Esse é um bloqueio externo para testar a autorização de lojas
reais. A implementação das rotas, limpeza de mocks e estados vazios pode
avançar enquanto os aplicativos são cadastrados; a validação externa precisa
aguardar credenciais, configuração de callback e acesso concedido pelas plataformas.

### Persistência de conexão incompatível com o schema

Ambos os serviços de autenticação usam `upsert` com
`where.tenantId_marketplace`, mas `MarketplaceConnection` em
`api/prisma/schema.prisma` não define `@@unique([tenantId, marketplace])`.
O uso de `as any` esconde a incompatibilidade do TypeScript.

Decidir o escopo: para o MVP, uma conta por marketplace por empresa. Adicionar
a restrição e migração, validar duplicatas antes de aplicar em um banco com
dados, regenerar Prisma e remover casts que escondem incompatibilidades.
Se múltiplas lojas forem requisito, a chave precisa incluir a conta externa.

ML não grava `tokenResponse.user_id` em `externalAccountId`. Persistir esse ID
na criação e atualização da conexão; a Shopee já grava `shop_id`. Filtrar
`deletedAt: null` na listagem (`marketplace.service.ts`) para não mostrar contas
desconectadas como ativas.

### Corrigir consultas dos adaptadores

Mercado Livre: `mercadolivre.orders.service.ts` monta `/orders/search` sem
`seller`, e o ID do vendedor não é salvo pela autenticação. Incluir o vendedor
autorizado, revisar parâmetros de data conforme a API atual e importar mudanças
de status, não somente pedidos criados depois da última sincronização.

Shopee: `generateSignature` usa apenas partner_id + path + timestamp para todas
as chamadas. As chamadas de loja também enviam access_token e shop_id; separar
a assinatura pública da assinatura de loja e validar com documentação e
requisições autorizadas. Revisar os limites de janela temporal do order list;
hoje a primeira consulta usa 30 dias em uma única janela. Revisar a conversão
monetária: o código presume que total_amount, preços e frete já são centavos.
Confirmar com payload real em BRL e testes com valores decimais. `TO_RETURN`
é convertido em CANCELLED; definir o mapeamento correto de devoluções.

O portal da Shopee recusou acesso automatizado nesta revisão. Os detalhes
atuais de assinatura, limites, unidades e notificações precisam ser conferidos
no console oficial antes de declarar compatibilidade em produção.

## 2. Sincronização não operacional no ambiente atual

Sem REDIS_URL, `queue.service.ts` não cria a fila e `sync.processor.ts` não cria
o worker. O scheduler continua chamando enqueueSync, mas os trabalhos são
ignorados. Isso foi útil para o login local, mas não serve para importar vendas.

Configurar Redis acessível e verificar BullMQ, ou implementar outra execução
persistente explícita. Enfileirar a primeira importação após autorização,
oferecer sincronização manual, depois executar o ciclo periódico. Mostrar
estados reais: aguardando, sincronizando, concluído, falhou e requer reconexão.

`sync.processor.ts` grava lastSyncAt antes de lançar erros acumulados dos
adaptadores. Isso pode avançar o ponto de retomada mesmo quando a importação
falha. Separar última tentativa de última sincronização bem-sucedida, salvar
o watermark apenas após sucesso e usar sobreposição temporal com upserts para
evitar perda de atualizações durante a execução. Falha ao salvar o watermark
também precisa tornar o trabalho malsucedido.

Os serviços de webhooks enfileiram user_id do ML ou shop_id da Shopee como
tenantId. O processor pesquisa esse valor como ID interno da empresa, sem
resolver a conexão por externalAccountId. Corrigir o vínculo antes de enfileirar.
Também faltam rotas públicas de notificações. Validar o protocolo oficial e
corpo original quando exigido, deduplicar atomicamente e não consumir o evento
quando o enqueue falhar. Para o MVP, polling correto pode vir antes de webhooks.

Auditar logs de URLs da Shopee: hoje URLs usadas em erros podem conter
access_token na query. Redigir tokens e demais parâmetros sensíveis.

## 3. Dados simulados e funcionalidades sem backend

| Área | Origem atual | Tratamento para o MVP |
| --- | --- | --- |
| Conexões | ConnectionsPulse lê CONNECTIONS_MOCK | Usar `/marketplace/connections`, configuração real e ações OAuth; sem loja, mostrar "Não conectado" |
| Pendências | PendenciasPage lê MOCK_CASES e KPI_DATA | Construir somente pendências derivadas de pedidos/pagamentos reais; sem dados, mostrar estado vazio; disputas/SLA exigem dados próprios |
| Taxas por canal | useChannelFees devolve MOCK_CHANNEL_FEES | Consultar taxas importadas; sem evidência, "Indisponível"; nenhuma taxa simulada pode aparecer como source=api |
| Minigráficos do dashboard | Multiplicadores fixos do valor atual | Usar série histórica real ou retirar o gráfico |
| Plano e faturamento | CURRENT_PLAN fixo em BillingPage | Ocultar cobrança/alteração de plano até integrar faturamento |
| Notificações | useNotifPrefs salva apenas localStorage | Persistir por usuário e ligar a eventos reais, ou retirar preferências sem execução |
| Alerta de login por email | AuthService apenas escreve log | Não prometer envio; integrar provedor se fizer parte do MVP |
| Troca de email | UsersService escreve código no console | Integrar entrega de código ou retirar a troca de email por enquanto |
| Ações em pedido | Botões desativados/TODO | Implementar abrir marketplace, custo e revisão, ou remover ações indisponíveis |
| Suporte | mailto para endereço fixo | Confirmar canal real antes de prometer suporte |
| `/demo/pedidos` | Dados fictícios explicitamente identificados | Retirar da navegação/versão real; conservar fixtures somente para testes, se úteis |

As ilustrações da landing page podem continuar como exemplos visuais claramente
identificados. Isso é diferente de apresentar dados fictícios dentro da conta
autenticada de uma pessoa.

## 4. Financeiro precisa de uma fonte consistente

`orders.service.ts` calcula margem sem custo de produto e retorna
`reconciliationStatus: null` para todos os pedidos. Já `margin.service.ts` e
`kpi.service.ts` usam OrderItem.feeCents como custo do produto. Porém, o adaptador
ML grava a taxa de venda nesse campo; não é custo de compra do produto.

Adicionar campo próprio de custo informado pelo vendedor e sua edição, ou
mostrar margem como indisponível até o custo existir. Centralizar o cálculo
para dashboard e pedidos concordarem. Evitar descontar frete/taxas duas vezes.
Sem dados financeiros completos, não chamar o saldo de lucro líquido.

Ligar pedidos à conciliação real. Conferir se os filtros de atenção no frontend
têm implementação no backend: divergences e negativeMargin não são tratados
pelo buildWhere atual, embora existam como presets na interface.

ML financeiro usa token do Mercado Livre em endpoints do Mercado Pago e assume
taxas em billing_info. Validar autorização e o contrato desses recursos com
dados reais; não presumir que as permissões e os formatos são intercambiáveis.
Shopee financeiro busca pedidos COMPLETED por create_time: um pedido antigo
que conclui depois pode ser perdido na sincronização incremental. Rever o
campo de atualização e fontes de repasse.

Payment usa findFirst + create/update sem chave única composta. Criar uma
restrição idempotente e evitar sincronizações simultâneas da mesma conexão,
para impedir duplicação de pagamentos e competição na renovação de tokens.

## 5. Jornada mínima aceitável, inclusive sem vendas

1. Usuário cria conta e entra; empresa sem pedidos tem indicadores zerados,
   gráficos vazios, margem indisponível e nenhuma pendência inventada.
2. Conexões mostra ML e Shopee como não conectados, com botão de autorização
   ou mensagem explícita de configuração indisponível.
3. Autorizar uma loja salva o ID externo e tokens criptografados no banco e
   retorna a confirmação da conta conectada, independentemente de haver vendas.
4. Sincronizar zero pedidos termina com sucesso e registra a hora real da
   consulta. Falha/permissão negada aparece como erro, não como "zero vendas".
5. Quando houver venda, importar o pedido sem duplicar, atualizar seu status
   e refletir os mesmos números em dashboard, lista e exportação.
6. Tokens renovam corretamente; autorização revogada exige reconexão;
   desconexão impede novas sincronizações daquela conta.
7. Usuário de outra empresa não acessa a conexão, os pedidos ou o callback.

Para uso fora deste computador: banco persistente hospedado, API/frontend
acessíveis, configuração de callbacks permitida pelas plataformas e HTTPS
quando requerido. Webhooks exigem endpoint público. Substituir defaults de
JWT/AES por segredos próprios e restringir CORS às origens do sistema.
Revisar assinatura/expiração e rotação dos refresh tokens de login antes de
publicar: o fluxo atual compara bcrypt do JWT inteiro e não verifica o JWT
no método refresh; tokens longos também precisam evitar truncamento do bcrypt.

## 6. Ordem de execução e validação

1. Limpar telas autenticadas e estabelecer estados vazios reais; retirar demo
   da experiência principal e esconder funcionalidades fora do escopo.
2. Configurar aplicativos/redirects/segredos e corrigir schema das conexões.
3. Implementar autorização completa de ML; validar com loja real sem vendas.
4. Implementar autorização completa de Shopee e assinaturas específicas;
   validar com loja autorizada sem vendas.
5. Ativar fila/worker, primeira importação e sincronização manual; corrigir
   retomada, atualizações, idempotência e exibição de erros.
6. Unificar indicadores, custos e conciliação; importar vendas reais quando
   disponíveis. Para erros externos usar testes de contrato; não realizar
   compra real artificialmente apenas para testar.
7. Testar revogação/reconexão, isolamento entre empresas, importação repetida,
   falhas de rede e ausência de dados; preparar hospedagem se necessária.

Critério de conclusão: cadastro → autorização real → conta conectada → sync
bem-sucedido (inclusive zero pedidos) → dados reais/estado vazio → reconexão
e desconexão. Testes que simulam fetch não comprovam esse ciclo externamente.

## Referências externas

- [Mercado Livre: autenticação e autorização](https://developers.mercadolivre.com.br/autenticacao-e-autorizacao): callback estático e state no fluxo de autorização.
- [Mercado Livre: desenvolvimento in-house](https://developers.mercadolivre.com.br/pt_br/trabalho-com-imagens/desenvolvimento-in-house): vínculo de state à sessão e controles de acesso ao seller.
- [Shopee: guia oficial](https://open.shopee.com/developer-guide/16): consultar pelo console; acesso automatizado retornou 403 nesta revisão.
- [Shopee: get_order_list](https://open.shopee.com/documents/v2/v2.order.get_order_list): validar no portal os limites, unidades e campos atuais.
