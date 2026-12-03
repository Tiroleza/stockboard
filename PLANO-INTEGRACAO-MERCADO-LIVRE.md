# Plano de integração real com o Mercado Livre

Atualizado em 27/10/2026 após conferir o código local e a documentação oficial.

## Objetivo e escopo inicial

Entregar: entrar no StockBoard → autorizar conta ML → confirmar vendedor →
sincronizar pedidos → consultar dados reais ou ausência de vendas confirmada →
renovar autorização → desconectar/reconectar.

Proposta inicial: uma conta ML por empresa do StockBoard; várias empresas podem
conectar suas próprias contas. A mesma conta externa não será compartilhada entre
empresas automaticamente. Múltiplas lojas por empresa exigem modelagem própria
antes de ampliar esse escopo.

Primeiro marco: conexão e pedidos funcionando. Financeiro, custos, contestações e
webhooks têm entregas posteriores. Não apresentar margem fictícia enquanto isso.

## Base existente e lacunas confirmadas

- Reutilizar MercadoLivreAuthService, AES, Redis, BullMQ, adapters e telas de pedidos.
- MarketplaceController tem somente listagem de conexões; faltam rotas de OAuth,
  desconexão, sync manual e estado da execução.
- AuthService do ML usa upsert tenantId_marketplace, sem unicidade correspondente
  no schema; não persiste user_id em externalAccountId.
- Consulta de pedidos não envia seller e usa date_created_after; substituir por
  filtros documentados e estratégia que capture alterações de pedidos antigos.
- SyncProcessor atualiza lastSyncAt antes de verificar os erros acumulados.
- A tela Conexões usa mocks; não é evidência de autorização real.
- Configuração não valida ML_REDIRECT_URI. Credenciais de outro ambiente não foram
  verificadas nesta revisão; confirmar configuração antes do piloto.

## 1. Preparação no portal e infraestrutura

Responsável pela conta/projeto:

1. Acessar o portal Developers com a conta proprietária da aplicação e verificar
   requisitos de cadastro/validação apresentados no console.
2. Criar ou selecionar a aplicação do StockBoard. A aplicação identifica o sistema;
   cada vendedor posteriormente concede sua própria autorização.
3. Definir endereço HTTPS estável para o callback da API. Exemplo ilustrativo:
   https://api.seudominio.com/api/v1/marketplace/mercadolivre/callback.
4. Registrar exatamente esse endereço e configurar permissões mínimas de leitura
   e acesso offline, conforme recursos e opções disponíveis no console. Conferir
   permissões funcionais necessárias aos endpoints usados, sem pedir escrita por padrão.
5. Habilitar PKCE, recomendado para o fluxo proposto, e implementar seus parâmetros.
6. Disponibilizar uma conta de vendedor autorizada para o piloto. Uma loja sem
   vendas permite comprovar conexão e consulta vazia.

Implementação/configuração:

- Backend: ML_APP_ID, ML_CLIENT_SECRET, ML_REDIRECT_URI, URL do frontend e chave AES
  própria; banco persistente, REDIS_URL, API e worker ativos.
- Segredos ficam no ambiente do backend; não em VITE_*, repositório ou chat.
- Para desenvolvimento, usar homologação HTTPS ou túnel estável configurado no
  portal; não deixar a URI mudar a cada execução sem atualizar o cadastro.
- Restringir CORS, validar sessão do StockBoard e testar cookies nos domínios finais.
- Mostrar “Integração não configurada” quando faltarem credenciais/redirect.

Aceite: aplicação e callback cadastrados; API/banco/Redis/worker operacionais;
configuração válida sem expor segredos. Acesso e eventuais aprovações do portal
são dependências externas; o desenvolvimento pode avançar enquanto são resolvidas.

## 2. Persistência e autorização segura

1. Definir unicidade de empresa + marketplace para o escopo inicial. Verificar
   duplicatas antes de aplicar migração e remover casts que ocultam o erro.
2. Persistir user_id do ML, identidade exibível do vendedor, expiração e tokens
   criptografados; obter/confirmar a identidade via /users/me.
3. Modelar estados conectado/reconexão necessária/desconectado e tentativas OAuth
   expirantes. Separar estado da conexão do estado de sincronização.
4. Gerar state aleatório associado a usuário, empresa e tentativa; guardar também
   o verificador PKCE. Consumir a tentativa uma única vez, de forma atômica.
5. Exigir proprietário para iniciar conexão/desconectar. O callback resolve a
   empresa pela tentativa validada; não exige bearer enviado pelo ML nem aceita
   tenantId livre do navegador. Vincular a tentativa ao contexto iniciador.
6. Fazer a troca do code somente no backend, com o redirect fixo cadastrado.
7. Em troca de vendedor, impedir mistura de histórico: exigir confirmação explícita
   e definir política de dados/identidade antes de substituir a conta. Watermarks,
   jobs e caches não podem continuar vinculados ao vendedor anterior.

Rotas propostas, sob /api/v1 (nomes podem ser ajustados na implementação):

| Método e rota | Resultado |
| --- | --- |
| POST /marketplace/mercadolivre/authorize | URL de autorização, com sessão e papel validados |
| GET /marketplace/mercadolivre/callback | Valida tentativa, troca code, salva conexão e redireciona para tela fixa |
| GET /marketplace/connections | Identidade/estado, sem tokens |
| DELETE /marketplace/connections/:id | Desconecta no StockBoard e impede sync futuro |
| POST /marketplace/connections/:id/sync | Retorna jobId somente se a fila aceitar |
| GET /marketplace/connections/:id/sync | Última tentativa, sucesso, andamento e erro seguro |

Aceite: autorizar vendedor real e ver sua identidade; negar state inválido,
expirado ou reutilizado, usuário sem permissão e acesso de outra empresa.
Cancelamento da autorização deve retornar mensagem útil sem conexão fictícia.

## 3. Sincronização confiável de pedidos

1. Enfileirar importação após conexão salva. Usar ID interno da conexão e revalidar
   vínculo/estado ao processar; bloquear trabalhos simultâneos da mesma conexão.
2. Consultar /orders/search com seller autorizado e filtros de datas documentados;
   paginar e tratar limites/429 com retentativa e espera controladas.
3. Proposta de carga inicial: últimos 30 dias, com período informado na interface.
   Disponibilizar importação histórica posterior conforme limites da API.
4. Persistir pedidos idempotentes e capturar alterações de status, cancelamentos e
   devoluções, inclusive de pedidos antigos. Usar atualização temporal com margem
   de sobreposição e um limite superior estável por execução.
5. Separar última tentativa de último sucesso. Falhas não avançam o ponto de
   retomada; checkpoints parciais, se usados, precisam ser explícitos e seguros.
6. Separar pedidos de financeiro: falha num endpoint financeiro não pode impedir
   visualização de pedidos importados nem usar o mesmo watermark para ambos.
7. Invalidar caches após persistência e registrar contagens/erros seguros.

Aceite: zero vendas termina com sucesso; duas execuções não duplicam pedidos;
pedido antigo alterado é atualizado; falha intermediária permite retomada sem
perda; reinício de worker e Redis indisponível geram estado recuperável.

## 4. Tela Conexões e uso dos dados

Substituir CONNECTIONS_MOCK pela API; mostrar vendedor, não conectado, aguardando,
sincronizando, concluído, falhou e reconexão necessária. Disponibilizar autorizar,
sync manual, reconectar e desconectar. Não exibir cota/token fictícios.

Pedidos/dashboard usam dados importados. Diferenciar sem loja, primeira sync
pendente, consulta bem-sucedida sem vendas, filtro vazio e erro externo. Informar
o período importado. Remover séries e taxas simuladas da conta real.

Aceite: usuário novo consegue realizar o fluxo sem editar banco ou copiar tokens;
os mesmos pedidos/valores aparecem na API, tela e exportação.

## 5. Renovação, desconexão e operação contínua

Renovar pelo expires_in retornado, persistir o refresh token novo atomicamente e
controlar concorrência por conexão. Invalid_grant exige diagnosticar/reconectar,
sem repetir indefinidamente. Não confundir renovação ML com refresh do login do
StockBoard, que também precisa de correção antes de publicação externa.

Desconectar bloqueia jobs pendentes, remove caches e aplica política de retenção
de tokens. Distinguir desconexão local da revogação da permissão no portal ML;
implementar revogação externa somente por mecanismo oficialmente suportado.

Aceite: expiração renova com sucesso; revogação externa exige reconexão; jobs
antigos não reativam conta desconectada. Testar isolamento com duas empresas.

## 6. Financeiro e notificações após pedidos

- Validar os recursos/permissões financeiros efetivamente disponíveis. Não assumir
  que token ML libera qualquer recurso Mercado Pago nem que billing_info é fonte
  completa de taxas. Implementar idempotência de pagamentos e rastreabilidade.
- Separar custo do produto de sale_fee e centralizar cálculo. Margem deve ficar
  indisponível quando os dados necessários não existirem.
- Implementar webhook orders_v2 conforme protocolo oficial, sem presumir que o
  HMAC atual está correto. Resolver user_id externo para conexão interna, validar
  tópico/aplicação/recurso, deduplicar e confirmar recebimento após aceite durável.
  Consultar o recurso com token da conta; nunca fazer fetch de URL arbitrária.
- Manter polling como recuperação de eventos perdidos e rotina de reconciliação.

Aceite: valores comparados com amostra real legítima; notificações repetidas não
duplicam dados; falha na fila não perde evento; financeiro falho não interrompe pedidos.

## Ordem de execução e conclusão

1. Portal/callback/ambiente em paralelo com schema e implementação OAuth.
2. OAuth + identidade real + tela mínima de Conexões.
3. Sync de pedidos + retomada + visualização real.
4. Renovação, isolamento, desconexão e piloto em homologação.
5. Financeiro validado e webhooks; publicação com monitoramento e backup.

O primeiro marco está pronto somente quando uma conta autoriza, é identificada,
consulta pedidos com sucesso e consegue reconectar/desconectar. Testes locais e
mocks não substituem esse aceite. Loja sem vendas é válida: registrar que a
consulta vazia passou e a conferência de valores aguarda amostra legítima.

## Referências oficiais consultadas em 27/10/2026

- [Criar aplicação e configurar callback HTTPS](https://developers.mercadolivre.com.br/en_us/introduction-products/register-your-application)
- [Autenticação, state e PKCE](https://developers.mercadolivre.com.br/autenticacao-e-autorizacao)
- [Renovação e armazenamento do novo refresh token](https://developers.mercadolivre.com.br/devcenter/desenvolvimento-in-house)
- [Permissões funcionais](https://developers.mercadolivre.com.br/pt_br/produto-consulta-de-usuarios/permissoes-funcionais)
- [Identidade da conta autorizada](https://developers.mercadolivre.com.br/pt_br/consulta-de-usuarios)
- [Consulta e atualização de pedidos](https://developers.mercadolivre.com.br/pt_br/gerenciamento-de-vendas)
- [Notificações orders_v2](https://developers.mercadolivre.com.br/produto-receba-notificacoes)
