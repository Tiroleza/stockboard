# Plano de implementação do MVP por camadas

Base: revisão do código em `MVP-REVISAO.md`, em 08/10/2026.

## Objetivo e ordem

Primeiro completar a integração real, começando pelo Mercado Livre e depois
Shopee. Em seguida ligar as funcionalidades existentes aos dados importados,
retirando os mocks de cada área conforme ela for integrada.

Primeiro marco utilizável: usuário cadastrado → loja autorizada → conexão
salva no PostgreSQL → sincronização manual concluída → pedidos reais ou
confirmação de que não há vendas. A existência de vendas não é condição para
conectar uma conta.

Escopo inicial: uma conta do Mercado Livre e uma loja Shopee por empresa,
importação de pedidos, atualização de status e consulta de indicadores.
Não incluir Amazon/Magalu, faturamento de assinatura ou disputas avançadas
neste primeiro ciclo. Webhooks vêm depois de polling funcionar.

## Visão das camadas

| Camada | Entrega | Dependência | Critério de conclusão |
| --- | --- | --- | --- |
| 0 | Aplicativos, callbacks e infraestrutura | Cadastro nas plataformas | Credenciais configuradas, banco e Redis acessíveis |
| 1 | Base comum de conexões e sincronização | 0 para executar; desenvolvimento pode começar antes | Persistência, estado de autorização, jobs e estados de execução testados |
| 2 | Mercado Livre completo | 1 + aplicativo ML | Autorizar loja real, consultar/importar pedidos, desconectar e reconectar |
| 3 | Shopee completa | 1 + aplicativo Shopee; aproveitar fluxo validado em 2 | Mesmo ciclo validado com uma loja Shopee autorizada |
| 4 | Pedidos e dashboard reais | 2/3 | Filtros, resumo, detalhes, gráficos e exportações concordam com o banco |
| 5 | Financeiro e conciliação | Pedidos importados + APIs financeiras autorizadas | Valores rastreáveis, custos separados de taxas e cálculo consistente |
| 6 | Pendências reais | 4/5 | Somente ocorrências derivadas de dados reais; conta vazia não apresenta casos |
| 7 | Funções complementares e preparação para uso | Fluxo principal validado | Sessões, preferências e ações disponíveis funcionam; recursos incompletos ficam fora da navegação |

As camadas 2 e 3 têm validação separada: é possível entregar ML funcional
enquanto o cadastro/acesso da Shopee estiver pendente. Não declarar os dois
integrados se apenas um tiver passado pela autorização externa.

## Camada 0 — Preparar acesso às plataformas e infraestrutura

**Ações externas necessárias:** cadastrar o aplicativo no Mercado Livre
Developers e na Shopee Open Platform, selecionar ambiente de teste/produção,
obter credenciais e confirmar quais lojas podem conceder autorização.
As condições de acesso e os contratos atuais precisam ser conferidos nos
consoles oficiais, sobretudo na Shopee, cujo portal bloqueou acesso automatizado
na revisão.

**Implementação:** definir URLs fixas para frontend, API e callbacks; configurar
credenciais somente no backend; usar uma chave AES própria para os tokens;
ativar Redis e BullMQ; manter PostgreSQL local para desenvolvimento e definir
banco hospedado para acesso fora deste computador. Verificar se os callbacks
locais são permitidos; quando necessário, usar endereço HTTPS público estável.

O health check deve distinguir serviço desativado, indisponível e operacional.
O sistema deve mostrar "Integração não configurada" se faltarem credenciais,
em vez de abrir autorização com placeholders.

**Aceite:** API, banco, fila e worker respondem; credenciais reais e redirects
estão configurados. Enquanto isso não ocorrer, testes locais não comprovam
conexão real com marketplaces.

## Camada 1 — Corrigir a base comum

**Banco:** adicionar unicidade de empresa + marketplace em MarketplaceConnection,
verificar duplicatas antes da migração, persistir externalAccountId e filtrar
conexões desconectadas. Preparar campos para última tentativa, último sucesso,
estado da sincronização e erro seguro. Preservar contas e registros existentes.

**Autorização:** criar início de conexão autenticado e restrito ao proprietário;
armazenar estado imprevisível, expirável e de uso único, vinculado à empresa,
usuário e marketplace. O callback deve resolver esse vínculo no servidor e
validá-lo antes da troca do código. Aplicar o mecanismo de correlação suportado
por cada plataforma; não assumir que o parâmetro funciona igual nas duas.

**Fila:** jobs identificados pela conexão, bloqueio de sincronizações concorrentes,
retentativas controladas e resultado persistido. Pedido de sincronização só
retorna "enfileirado" se a fila aceitou o trabalho. Nunca tratar worker desligado
como sincronização bem-sucedida.

Separar a importação de pedidos da importação financeira. Cada domínio tem
estado e ponto de retomada próprios: uma falha de permissão financeira não
pode impedir que pedidos corretamente importados fiquem disponíveis.

**Contratos propostos:** iniciar autorização; listar conexões/configuração;
desconectar; solicitar sincronização; consultar andamento/resultado. Callbacks
externos pertencem a cada adapter. A listagem não expõe tokens ou segredos.

**Reutilizar:** PrismaService, RedisService, QueueService, SyncProcessor,
AesService e os módulos atuais de marketplace. Remover casts que escondem
incompatibilidades entre serviços e schema nos pontos modificados.

**Aceite:** empresa A não acessa conexão de B; callback expirado/reutilizado é
rejeitado; tokens ficam criptografados; falha não avança último sucesso.

## Camada 2 — Mercado Livre de ponta a ponta

Ligar MercadoLivreAuthService ao início de OAuth e callback. Salvar user_id do
vendedor em externalAccountId, confirmar a conta autorizada e atualizar a
conexão existente sem criar duplicatas. Conexão concluída deve disparar a
primeira importação de pedidos.

Corrigir a pesquisa de pedidos com o vendedor autorizado, revisar parâmetros
de data e atualização conforme a API atual, paginar, normalizar valores/status
e persistir por chave externa. Usar sobreposição temporal para capturar mudanças
sem perdas; gravar ponto de retomada apenas após a etapa bem-sucedida.

Garantir renovação de tokens e estado "Reconexão necessária" em autorização
revogada. Desconectar impede trabalhos futuros e jobs já pendentes revalidam
se a conexão ainda está ativa. Uma troca de vendedor não pode continuar
usando o watermark nem o cache da conta anterior.

Criar a interface mínima de Conexões ligada a useConnections: "Não conectado",
"Conectado", "Sincronizando", "Falhou" e "Reconexão necessária", identidade
da conta e última execução real. Substituir CONNECTIONS_MOCK nessa área e
ocultar métricas de cota/token que ainda não tenham fonte real.

**Aceite real:** autorizar uma conta de vendedor; salvar a identidade e tokens;
consultar pedidos com a autorização obtida; execução com zero vendas termina
com sucesso; sincronização repetida não duplica; reconexão e desconexão funcionam.
Com vendas disponíveis, comparar pelo menos um pedido importado com a origem.

## Camada 3 — Shopee de ponta a ponta

Usar a base comum e ligar ShopeeAuthService ao fluxo de autorização de loja.
Salvar shop_id, conferir identidade da loja e distinguir ambientes de teste e
produção. Validar o callback de acordo com os parâmetros efetivamente suportados.

Separar assinatura de endpoints públicos da assinatura de loja. Confirmar na
documentação atual os componentes da assinatura, campos opcionais de detalhes,
janelas de consulta e unidade monetária em BRL. Dividir a carga inicial em
janelas permitidas, paginar e buscar detalhes em lotes suportados.

Rever mapeamento de devoluções e sincronização por atualização: pedidos antigos
que mudam de status precisam ser importados novamente. Implementar renovação
de tokens, revogação e estados reais na mesma tela de Conexões.

**Aceite real:** autorização de loja, consulta/importação, zero vendas,
renovação/reconexão e desconexão funcionando. Validar conversão de valores
decimais e idempotência. Fixtures servem para testar falhas, não para substituir
a confirmação de acesso externo.

## Camada 4 — Ligar pedidos e dashboard

Reaproveitar OrdersPage, filtros, resumo por status, drawer, KPIs, timeline e
exportações. Remover o link e a rota de demonstração da experiência real;
conservar dados fictícios somente como fixtures de testes quando úteis.

Ligar os detalhes ao pedido persistido, implementar o acesso ao marketplace
quando houver URL válida e explicitar ações ainda indisponíveis. Garantir que
resumo por status considere todo o conjunto filtrado, não apenas a página;
para conjuntos grandes, agregar no backend e evitar busca truncada no navegador.

No dashboard, remover as séries geradas por multiplicadores e usar a timeline
real. Taxas por canal passam a usar fonte real na camada financeira; até lá,
ocultar esse bloco ou mostrar indisponibilidade, sem taxas fictícias.

Criar estados separados: nenhuma conta conectada; conta conectada aguardando
primeira importação; importação com sucesso e nenhuma venda; filtro sem
resultado; importação/API com erro. Falha não deve gerar uma lista vazia falsa.

**Aceite:** pedido e status reais aparecem nas telas; filtros e totais batem
com o banco; exportação declara se contém a página ou o conjunto completo;
conta sem vendas mostra zeros/estado vazio e chamada para conectar ou sincronizar.

## Camada 5 — Ligar financeiro, custos e conciliação

Validar os recursos financeiros e permissões realmente disponíveis para cada
aplicativo. Conferir o uso de token ML em recursos Mercado Pago e as suposições
sobre billing_info. Shopee deve capturar repasses de pedidos antigos concluídos
depois, não consultar apenas create_time posterior ao último ciclo.

Criar unicidade de pagamentos por origem, persistência idempotente e registro
de origem dos valores. Separar taxa de marketplace e custo de compra: adicionar
campo próprio de custo informado pelo vendedor e ligar sua edição à interface.
Não usar feeCents como custo do produto.

Centralizar os cálculos hoje espalhados por OrdersService, MarginService e
KpiService. Rever frete para não descontá-lo duas vezes, elegibilidade de pedidos
cancelados/devolvidos nos totais e diferença entre venda, pagamento e repasse.
Margem/lucro líquido ficam indisponíveis quando faltar informação necessária.

Ligar ReconciliationService à lista de pedidos, aos filtros de atenção e ao
dashboard. Taxas exibidas devem declarar origem e escopo; taxas observadas em
pedidos não são necessariamente a tabela contratual de taxas da loja.

**Aceite:** valores são rastreáveis; cálculo bate com exemplos reais;
reimportação não duplica pagamentos; ausência de custo não vira lucro fictício;
conciliação diferencia ausência de pagamento, diferença e correspondência.

## Camada 6 — Ligar pendências

Substituir MOCK_CASES e KPI_DATA por endpoint autenticado com escopo da empresa,
aproveitando conciliação e filtros reais de pedidos. Começar por pendências
que já tenham evidência: divergência de valores, pagamento ausente quando
esperado, pedido parado segundo regra definida e margem negativa com custo válido.

Definir regras para quando um pagamento é esperado, evitando transformar uma
venda recente ainda não liquidada em falsa divergência. Incluir pedido de origem,
valor, data de detecção e ação útil, como abrir o detalhe. Se houver "Revisado",
persistir esse estado no banco e definir como tratar uma nova alteração do caso.

Não mostrar disputa, contestação, prazo de SLA ou valor recuperável sem recurso
real que comprove essas informações. Essas categorias permanecem fora do MVP
até que os respectivos dados sejam integrados.

**Aceite:** cada pendência é explicável a partir de registros reais; filtros,
totais e exportações concordam; empresa sem dados não exibe casos fictícios.

## Camada 7 — Complementos e preparação para uso

Conectar preferências/notificações ao usuário e eventos reais quando fizerem
parte do escopo. Se não houver provedor de email, não disponibilizar envio de
alertas ou troca de email como se estivessem operacionais. Plano/cobrança ficam
fora da navegação até haver implementação real; confirmar canal de suporte.

Revisar renovação de sessão do login: verificar assinatura e expiração do JWT,
usar identidade única na rotação e hash do token que não sofra truncamento do
bcrypt. Manter a proteção contra acesso entre empresas e permissões de proprietário.

Após polling correto, adicionar webhooks conforme o protocolo atual de cada
plataforma: endpoint público, validação necessária, resolução de externalAccountId
para conexão/empresa e deduplicação que não descarte eventos se o enqueue falhar.

Preparar ambiente hospedado com PostgreSQL/Redis persistentes, worker ativo,
origens CORS restritas, HTTPS e segredos próprios. Não registrar tokens em URLs
de logs nem devolver segredos ao frontend.

**Aceite:** as funções disponíveis ao usuário executam o que prometem; ciclo
de sessão e isolamento funcionam; nenhum dado fictício aparece como dado da
conta; reconexão e recuperação após falha estão verificadas.

## Execução em entregas pequenas

Cada entrega deve informar: comportamento implementado, módulo reutilizado,
migrações necessárias, testes executados e limite da validação externa.

1. Base de configuração/schema/estado/fila, sem alterar telas financeiras.
2. OAuth ML + Conexões mínima real.
3. Sync ML de pedidos + validação real, inclusive zero vendas.
4. OAuth e sync Shopee + validação real.
5. Pedidos/dashboard sem mocks e estados vazios completos.
6. Financeiro/custos/conciliação reais.
7. Pendências reais.
8. Complementos, webhooks e preparação de publicação conforme escopo.

Testar falhas com fixtures controladas; confirmar autorização e leitura com
lojas reais autorizadas. Não fazer compras artificiais para provar a integração.
Se as lojas não têm vendas, é possível concluir autorização e consulta vazia;
validação externa de valores de vendas fica pendente até existir uma amostra
legítima, e essa limitação deve constar da entrega.

## Primeira ação prática

Começar pela base comum e pelo Mercado Livre. Em paralelo ao desenvolvimento,
os responsáveis cadastram os aplicativos e configuram callbacks/credenciais
no ambiente, sem enviar segredos pelo chat. O primeiro marco de entrega é
uma conta ML realmente autorizada com sincronização de pedidos funcionando.
