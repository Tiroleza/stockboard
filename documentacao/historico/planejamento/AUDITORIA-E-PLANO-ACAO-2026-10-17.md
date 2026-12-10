# Auditoria das tasks e plano de ação — 17/10/2026

## Resultado

As 13 tasks da captura não cobrem todos os bloqueios para uso real. Há uma base
aproveitável de autenticação, banco, pedidos, indicadores, conciliação e adapters,
mas a jornada de conectar uma loja e importar dados reais ainda está incompleta.
Nenhuma das 13 deve ser encerrada apenas pela existência de telas ou serviços.

Esta auditoria considera o checkout atual, incluindo alterações locais já existentes.
Não modifica essas implementações nem encerra issues no GitHub. Os documentos
MVP-REVISAO.md e MVP-PLANO-IMPLEMENTACAO.md foram usados como contexto e os
principais achados foram conferidos novamente no código.

Limites: os corpos das issues não ficaram acessíveis (GitHub não carregou e gh não
está instalado). O escopo das 13 foi interpretado pelos títulos da captura. Não
houve autenticação em marketplaces, alterações em banco ou teste de produção.
Uma consulta ao health local não encontrou API respondendo na porta 3000.

## Verificações executadas

| Verificação | Resultado |
| --- | --- |
| API: npm run typecheck | Passou |
| API: npm run build | Passou |
| API: npm test -- --runInBand | 5 suítes e 119 testes passaram |
| API: npm run lint | Falhou: ESLint não encontra arquivos com o padrão src |
| Web: npm run build | Passou; alerta de bundle acima de 500 kB e base Browserslist antiga |
| Web: npm run lint | Falhou: 5 erros |
| Health HTTP local | Sem resposta; disponibilidade não comprovada |
| E2E com API/banco e OAuth real | Não executados nesta auditoria |

Erros do lint web: exportações em components/ui/button.tsx e form.tsx; catch vazio
em hooks/useNotifPrefs.ts; atualização síncrona de estado em effects de
PendenciasPage.tsx e settings/PreferencesPage.tsx.

Os testes de adapters usam fixtures/mocks; há inclusive teste que espera enfileirar
o ID externo do vendedor como tenantId. Portanto, uma suíte verde pode preservar
comportamento incompatível com o processamento real. Rever os contratos testados.

## Situação das 13 tasks

Os caminhos desta seção são relativos à raiz do repositório. Parcial significa que
há componentes reaproveitáveis, mas falta o fluxo completo e seu aceite.

| Issue | Situação observada | Evidência e trabalho restante | Ordem |
| --- | --- | --- | --- |
| #1 CORS por ambiente | Pendente | api/src/main.ts usa origin: true e credentials: true. Criar allowlist por ambiente, validar configuração e testar origens permitidas/negadas com cookies. | P0 |
| #2 Diretórios de execução no CI | Problema precisa ser reescopado | .github contém templates de issues, mas nenhum workflow neste checkout. Criar/restaurar CI executando em api/ e web/, com instalação reproduzível, Prisma, build, testes e lint corrigido. Conferir o workflow citado na issue antes de encerrá-la. | P0 |
| #3 Custos por SKU | Pendente | OrderItem não tem SKU nem custo próprio; MarginService usa feeCents como custo, enquanto o ML grava sale_fee nesse campo. Criar catálogo/custo por empresa e SKU, registrar custo no item da venda e ligar edição/importação ao cálculo. | P1 |
| #4 Modelo de casos de atenção | Pendente no backend | PendenciasPage usa MOCK_CASES. Não há modelo persistente de casos no Prisma. Definir tipo, evidência, chave de deduplicação, estado, revisão e reabertura; expor endpoints com isolamento por empresa. | P1 |
| #5 Detectar pagamentos e contestações | Parcial | ReconciliationService detecta ausência/diferença de pagamentos, mas não constitui sistema de casos nem ingere disputas. Integrar #4, definir quando pagamento é esperado e validar fontes reais de contestação. | P1/P2 |
| #6 TOTP para proprietário | Não encontrado | Sem configuração/segredo TOTP, desafio de login ou recuperação no schema/rotas. Implementar cadastro, confirmação, proteção do segredo, códigos de recuperação, limitação de tentativas e desativação autenticada. | P2 |
| #7 Sessões ativas | Parcial | Há revoke-all e um refreshTokenHash por usuário; não há sessão por dispositivo, listagem ou revogação individual. A promessa da tela excede a revogação efetiva de access tokens já emitidos. Corrigir refresh antes de ampliar sessões. | P0 base; P2 gestão |
| #8 Preferências de notificação | Parcial | useNotifPrefs usa localStorage com chave global; User só tem notifEmailLogin, sem endpoint que ligue as preferências da tela a esse campo. Persistir por usuário e empresa e respeitar as opções na entrega. | P2 |
| #9 Limiares de alertas financeiros | Pendente | Não foram encontrados configuração persistida, avaliação de regras ou pipeline de alertas. Depende de custos/cálculos confiáveis, #8 e eventos reais. Definir unidade, janela, deduplicação e recuperação. | P2 |
| #10 Plano padrão no backend | Pendente; frontend divergente | BillingPage fixa starter, enquanto auth.store admite FREE/VIP opcional e a API não retorna plano. Definir vocabulário único e endpoint autenticado, fonte persistida/default explícito e integração com a tela. | P2 |
| #11 Simular limites de plano | Pendente | Sem domínio de assinatura/quota no schema ou enforcement identificado. Definir limites e comportamento, executar bloqueios na API e manter simulação identificada como demonstração. Depende de #10. | P2 |
| #12 Email de desenvolvimento | Parcial | Há código de troca de email e alerta de login, mas entrega é console/log. Integrar transporte de desenvolvimento e templates; remover código sensível de logs em produção e não afirmar envio sem sucesso. | P1 |
| #13 Conexão Redis | Implementada em código; operação pendente | RedisService já usa ioredis/TLS, TTLs e ping; QueueService e SyncProcessor usam BullMQ. REDIS_URL está ausente nos arquivos locais examinados. Validar Redis, fila, worker, processamento/retry e reinício; não basta um PING. | P0 |

P0 = bloqueia base confiável ou publicação; P1 = completa o produto principal;
P2 = complementos depois da primeira integração real. Complexidade não é prioridade:
expor um plano padrão é mais simples que corrigir sync, mas não torna o produto útil.

## O que já existe e deve ser reaproveitado

- Cadastro cria empresa e proprietário em transação; login, cookie HTTP-only,
  validação de access token e consulta do usuário no banco estão implementados.
- Endpoints de usuários, organização, auditoria, pedidos, pagamentos, KPIs,
  timeline e conciliação já existem. Disponibilidade em execução precisa ser testada.
- Pedidos possuem unicidade por empresa, marketplace e ID externo.
- Tokens dos marketplaces têm serviço AES e rotinas internas de troca/renovação.
- Redis, fila, worker, scheduler, circuit breaker e retentativas têm implementação.
- Exportações e interfaces de pedidos/dashboard são reaproveitáveis, após validar
  consistência e escopo dos dados exportados.
- Há timeline consultada na API. Os minigráficos dos cards do dashboard continuam
  artificiais; não é correto classificar todo o dashboard como mock.
- O modo demo de pedidos é explícito; a lista autenticada normal consulta a API.

## Bloqueios adicionais fora das 13 tasks

### A. Autorização real dos marketplaces

marketplace.controller.ts expõe somente GET connections. Faltam início de
autorização, callbacks, desconexão, sincronização manual e consulta de execução.
Os serviços connect existem, mas não fecham a jornada HTTP.

Os serviços usam tenantId_marketplace em upsert, enquanto MarketplaceConnection
não define essa unicidade. Casts as any escondem a incompatibilidade. ML também
precisa persistir a identidade externa da conta; a listagem deve excluir deletedAt.
Definir uma loja por marketplace/empresa inicialmente, ou modelar múltiplas lojas
antes de escolher a chave. Validar duplicatas antes de adicionar restrições.

Criar estado de autorização imprevisível, expirável e de uso único, associado ao
usuário/empresa e validado no callback. Não confiar em tenantId ou redirect livre
enviado pelo navegador. Conectar/desconectar deve exigir papel apropriado.

### B. Importação e retomada com risco de perda

sync.processor.ts atualiza lastSyncAt antes de verificar os erros dos adapters;
também apenas registra uma falha ao salvar essa data. Uma tentativa malsucedida
pode avançar a próxima consulta e perder registros. Separar tentativa de sucesso,
pedidos de financeiro, e salvar o ponto de retomada apenas após a etapa concluída.

Adicionar bloqueio por conexão, jobs identificáveis, sobreposição temporal,
upserts idempotentes e estado persistido da execução. Fila desativada hoje ignora
enqueueSync; isso precisa aparecer como indisponibilidade ao solicitante.

### C. Contratos externos ainda sem prova real

- ML: pesquisa de pedidos não recebe a identidade do vendedor no fluxo atual.
  Revisar consultas incrementais para capturar mudanças de pedidos antigos.
- Shopee: consultas usam create_time; normalização presume valores em centavos;
  TO_RETURN é mapeado para CANCELLED. Assinatura genérica precisa ser confrontada
  com a assinatura exigida por cada classe de endpoint.
- Financeiro ML mistura recursos ML/Mercado Pago e pressupostos sobre billing_info.
  Confirmar permissões e formato antes de usá-los como evidência financeira.
- Webhooks têm serviços sem controllers expostos. Enfileiram user_id/shop_id como
  tenantId; resolver a conexão interna primeiro e tornar deduplicação atômica e
  recuperável se enqueue falhar. Polling correto pode ser entregue primeiro.
- URLs de chamadas Shopee podem conter tokens; redigir parâmetros sensíveis nos logs.

Esses pontos são achados do código e riscos a validar. Esta auditoria não confirmou
contratos atuais das plataformas; consultar documentação oficial e executar chamadas
autorizadas ao implementar, sem assumir que fixtures representam o contrato real.

### D. Números financeiros inconsistentes

OrdersService calcula margem sem custo e pode somar frete do pedido com taxas de
frete; MarginService usa taxa do item como custo. Centralizar cálculo e definir
fonte de receita, taxas, frete, devoluções e custo. Custo desconhecido deve produzir
margem indisponível; custo zero explícito deve ser diferente de custo não informado.

Payment não possui unicidade de origem; findFirst seguido de create não impede
duplicação concorrente. Adicionar chave idempotente após verificar duplicatas.
Conciliação considera apenas o pagamento aprovado mais recente: definir tratamento
de pagamentos parciais/múltiplos, estornos e divergência entre bruto e líquido.

Na lista, reconciliationStatus é sempre null. Filtros divergences/negativeMargin
não são implementados no buildWhere. O frontend limita agregação a 20 páginas de
100 pedidos; useOrdersKpis pode apresentar totais parciais sem avisar. O resumo por
status detecta excesso e pede refinamento. Mover agregações ao backend.
Há ainda regra divergente de pendência antiga: 48h no backend e 7 dias no resumo web.

### E. Dados fictícios na conta real

ConnectionsPulse usa CONNECTIONS_MOCK; PendenciasPage usa MOCK_CASES/KPI_DATA;
useChannelFees retorna mocks, alguns rotulados source=api; cards do dashboard
geram séries por multiplicadores fixos. Substituir por fonte real ou estado
indisponível. Recursos demonstrativos devem ficar separados e identificados.

### F. Ciclo de sessão precisa de correção

O controller de refresh decodifica o JWT sem verificar assinatura/expiração; o
serviço compara o JWT inteiro via bcrypt. Revisar esse desenho: verificar o token,
usar identificador único de sessão/token, digest sem truncamento e rotação atômica.
Testar replay e concorrência. Não considerar revogação concluída porque apenas o
refresh hash mudou: JwtStrategy não verifica sessão/revogação do access token.
Requisições 401 paralelas no cliente também precisam compartilhar um único refresh.

### G. Entrega reproduzível e operação

Não há workflow de CI neste checkout. Criar bootstrap documentado e validar
migrations em banco descartável: existem migrations que dependem de auth.uid() e
roles do Supabase; não presumir compatibilidade com PostgreSQL vazio comum.
Definir estratégia de isolamento e provar acesso entre empresas com a role real
da aplicação; existência de políticas SQL não comprova aplicação em execução.

Definir deploy de web/API/worker, HTTPS, cookies conforme os domínios efetivos,
segredos, health/readiness de fila e worker, backups com restauração testada,
logs sem tokens, monitoramento de atrasos/falhas e procedimento de rollback.
Validar também exclusão de conta: há promessa de exclusão posterior em 30 dias,
mas não foi encontrado job que a execute; outra rota realiza exclusão imediata.
Unificar o comportamento anunciado e efetivamente entregue.

## Plano de ação executável

### Entrega 0 — Base verificável (P0)

1. Preservar alterações locais existentes; estabelecer baseline de builds/testes.
2. Corrigir scripts/configuração de lint e os cinco erros web; implementar CI (#2).
3. Criar ambiente descartável de PostgreSQL/Redis e testar bootstrap/migrations,
   Prisma, API e worker sem depender do banco pessoal.
4. Implementar allowlist CORS (#1), validar segredos/configuração em produção e
   configurar Redis (#13). Health deve distinguir API viva de serviço pronto.
5. Corrigir refresh, rotação concorrente e alcance real de logout/revogação (#7 base).

Aceite: instalação limpa, migrations e CI verdes; job controlado processado com
retry; configurações inválidas detectadas; refresh expirado/reutilizado rejeitado;
empresa A não acessa dados de B. Redis configurado sem worker não satisfaz o aceite.

### Entrega 1 — Primeira loja real: Mercado Livre (P0)

1. Corrigir schema de conexões, unicidade e identidade externa.
2. Criar autorização/callback seguro, listagem real e desconexão.
3. Corrigir consulta de pedidos e persistência; criar sync manual e primeira sync.
4. Corrigir retomada após erro e concorrência antes de importar dados reais.
5. Ligar a tela de Conexões e exibir erro, reconexão, última tentativa e sucesso.

Dependências externas: aplicativo cadastrado, credenciais válidas, callback permitido
e uma conta de vendedor autorizada. Os arquivos locais têm credenciais ML/Shopee
aparentando placeholders e não têm redirects nem REDIS_URL; não foi validada a
configuração de outro ambiente. Segredos devem ser configurados fora do chat.

Aceite: cadastrar → autorizar loja → confirmar identidade → sincronizar → mostrar
pedidos reais ou zero vendas confirmado → repetir sem duplicação → desconectar e
reconectar. Falha de integração não pode aparecer como zero vendas.

### Entrega 2 — Pedidos e dashboard confiáveis (P1)

1. Substituir dados fictícios das áreas autenticadas por dados reais/indisponibilidade.
2. Agregar totais e resumos no backend; alinhar filtros e regra de pendência antiga.
3. Validar exportação, paginação, datas/fuso e totais com o mesmo conjunto de dados.
4. Remover ações que não executam operação ou implementar abrir origem/revisar.

Aceite: tela, API e exportação concordam também acima de 2.000 pedidos; estados de
conta sem conexão, sync pendente, sucesso vazio, filtro vazio e erro são distintos.

### Entrega 3 — Financeiro e pendências reais (P1)

1. Implementar SKU/custo com histórico ou snapshot na venda (#3).
2. Validar fontes financeiras autorizadas; separar sync financeiro do sync de pedidos.
3. Criar idempotência de pagamentos e cálculo único; definir regra de conciliação.
4. Implementar casos persistidos (#4) e ligar detecção real (#5 parte pagamentos).
5. Integrar email de desenvolvimento (#12), sem declarar esse transporte suficiente
   para produção; configurar entrega real antes de habilitar fluxos que a exigem.

Aceite: taxas nunca viram custo; reimportar não apaga custo manual nem altera
indevidamente histórico; pagamentos não duplicam; cada pendência tem evidência;
empresa sem vendas não exibe casos; código de email é entregue e expira.

### Entrega 4 — Shopee real (P1)

Reutilizar a base, validar assinatura/valores/paginação/janelas/status/renovação e
executar os mesmos aceites da integração ML. Pode avançar após a Entrega 1 se houver
acesso à plataforma; não precisa bloquear a entrega do primeiro canal funcional.

Aceite: loja autorizada, sync repetível, zero vendas válido, valores conferidos
quando houver amostra legítima e reconexão/desconexão comprovadas separadamente.

### Entrega 5 — Complementos completos (P2)

- #8 preferências persistidas → #9 regras/limiares → entrega de alertas com retry
  e deduplicação; testar usuários distintos no mesmo navegador.
- #7 sessões por dispositivo após corrigir a base; #6 TOTP e recuperação.
- #10 plano padrão com domínio único → #11 limites aplicados na API. Resolver
  divergência starter versus FREE/VIP antes de usar plano para restringir anúncios.
- #5 contestações somente após obter fonte real e regra de atualização.
- Webhooks após polling confiável, com verificação do protocolo oficial.

Aceite: cada controle visível executa o que promete. Se planos não forem parte do
primeiro lançamento, ocultar cobrança temporariamente; isso adia #10/#11, não as
marca como implementadas. Mesma regra para TOTP, disputas e notificações incompletas.

### Entrega 6 — Piloto e publicação (P0 para disponibilizar externamente)

Preparar ambiente hospedado e executar teste de restauração/rollback, observabilidade,
cookies/HTTPS, revogação e isolamento. Validar usuário novo, conta sem vendas, loja
com pedidos quando disponível, API externa indisponível, tokens revogados, falha
do Redis e reinício do worker. Garantir que jobs não sejam perdidos nem duplicados.

Aceite: jornada completa com loja autorizada e dados rastreáveis, falhas visíveis e
recuperáveis, nenhum mock apresentado como dado real e operação documentada.
Teste simulado não substitui o aceite externo; se não houver vendas, registrar
explicitamente que autorização/consulta vazia passaram e valores aguardam amostra.

## Backlog adicional sugerido

Criar tasks separadas para: CI ausente/lint; bootstrap e migrations; refresh seguro;
OAuth e persistência de conexões; sync confiável; integração ML real; integração
Shopee real; remoção de mocks; agregações/filtros; cálculo financeiro único;
idempotência de pagamentos; webhooks; operação/backup; exclusão de conta coerente.
Vincular as issues existentes a essas entregas para evitar implementações isoladas.

Primeiro marco recomendado: Entrega 0 + Entrega 1 + tela de pedidos honesta da
Entrega 2. Isso cria um produto utilizável com um canal; completar as demais
entregas amplia o produto sem confundir recursos demonstrativos com operação real.
