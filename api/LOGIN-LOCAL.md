# Cadastro e login locais

O ambiente local usa PostgreSQL, Prisma e a autenticação existente com bcrypt,
JWT e cookie HTTP-only. As contas permanecem no disco após reiniciar.

No macOS, instale `brew install postgresql@17`. Na pasta `api`, execute:

```sh
npm run db:local
npm run db:deploy
npm run dev
```

Na pasta `web`, execute `npm run dev`. Na tela inicial, abra Entrar e selecione
a opção de criar conta. Cadastre o nome da loja, email e senha e aceite os termos.
Depois de sair, entre usando a mesma conta.

O comando `db:local` cria um banco exclusivo na porta 55432, acessível apenas
em 127.0.0.1, e salva sua conexão em `api/.env.local`. A configuração existente
em `.env` é preservada; `.env.local` tem prioridade para a API e as migrações.
As credenciais e os dados em `.local` são ignorados pelo Git.

Para parar o banco: `npm run db:local:stop`. Para iniciá-lo novamente:
`npm run db:local`. Não apague `.local` se quiser preservar as contas.

Esse banco é independente do Supabase: usuários e pedidos da nuvem não são
copiados automaticamente. A demonstração pública de pedidos continua usando
dados fictícios identificados.

## Apresentação com dados simulados

Na raiz do repositório, prepare o ambiente com:

```sh
npm run demo:setup --prefix api
npm run demo:start --prefix api
```

Abra http://localhost:5173 e entre com `stockboard@visitante.com` / `stock777@`.
A senha é a inicial da conta demonstrativa; executar a preparação novamente não
altera senhas existentes. A carga usa uma empresa exclusiva, TechStore • Demonstração,
com 360 pedidos de Mercado Livre e Shopee distribuídos nos últimos 90 dias.
Os três usuários que já existiam antes desta preparação foram preservados.

O comando `demo:prepare` (na pasta api) restaura somente essa empresa, atualiza as
datas e remove os pedidos extras gerados pelas sincronizações de demonstração.
Ele recusa bancos externos e produção, e executa a substituição numa transação.
Se o email da apresentação pertencer a outra empresa, a operação é interrompida.

No modo demonstrativo, os canais são identificados como simulados. Sincronizar
adiciona três pedidos locais e atualiza os indicadores. Não são feitas chamadas aos
marketplaces. O agendador e o worker oficiais ignoram conexões demonstrativas.
Os dados financeiros usam custos explícitos; taxas são exemplos, não condições
comerciais oficiais. Vendas pagas, enviadas e entregues compõem receita e lucro;
cancelamentos, devoluções e pagamentos pendentes ficam fora desses indicadores.

Roteiro: painel → período de 90 dias → pedidos → detalhe financeiro → filtro de
margem negativa → pendências → exportar CSV/PDF → conexões → sincronizar demonstração.
A exportação de pedidos contém a página visível, com até 20 registros; o painel
exporta o resumo por canal, e pendências exporta os casos do filtro selecionado.

Para verificar o fluxo com o banco e os serviços iniciados:

```sh
cd web
npx playwright test --config playwright.presentation.config.ts
```

O teste usa o Chrome instalado, verifica os totais e gera três pedidos extras.
Execute `npm run demo:prepare --prefix api` na raiz antes de apresentar, caso queira
voltar aos 360 pedidos originais. Redis é opcional nesta demonstração; sem ele o
health retorna `redis: disabled`. As integrações oficiais continuam dependendo
de configuração e autorização futuras, fora do fluxo demonstrativo.
