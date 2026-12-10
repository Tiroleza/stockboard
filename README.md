# StockBoard

Projeto de conclusão de curso de Engenharia de Software da PUC-Campinas. O StockBoard reúne pedidos, custos, repasses e indicadores financeiros para vendedores que operam em mais de um marketplace.

A versão de apresentação está na branch [`apresentacao-2`](https://github.com/Tiroleza/stockboard/tree/apresentacao-2). A [revisão `2de1bbb`](https://github.com/Tiroleza/stockboard/tree/2de1bbb4341eda0502a7338e253c67a09641989c) é a referência dos relatórios de entrega do segundo semestre de 2026.

## Demonstração local

O roteiro usa macOS, Homebrew, PostgreSQL 17 e Node.js 20.19.4, conforme a versão em `.nvmrc`. Na raiz da cópia do repositório, execute:

```sh
brew install postgresql@17
npm ci --prefix api
npm ci --prefix web
npm run demo:setup --prefix api
npm run demo:start --prefix api
```

Abra [a página de acesso](http://localhost:5173/login) e use a conta indicada no [guia de execução local](api/LOGIN-LOCAL.md#apresentação-com-dados-simulados). O preparo aplica as migrações e carrega 360 pedidos fictícios de Mercado Livre e Shopee nos últimos 90 dias, além de seis produtos. A execução funciona com PostgreSQL local e Redis opcional.

1. Abra o painel, selecione 90 dias e compare o desempenho dos canais.
2. Em **Pedidos**, abra uma venda e confira a composição da margem. Em **Pendências**, use **Ver pedido** para localizar a venda de origem.
3. Em **Produtos e custos**, compare o custo unitário de um produto com o preço e o estoque de seus anúncios por loja.
4. Em **Conexões**, sincronize um canal para acrescentar três pedidos fictícios. Consulte **Vendas por canal** no assistente financeiro.

Encerre a API e o frontend com `Ctrl+C`. Para parar o PostgreSQL local, execute `npm run db:local:stop --prefix api`.

## Estrutura

| Local | Conteúdo |
| --- | --- |
| [web/](web/) | Interface em React, TypeScript e Vite, com rotas públicas e área autenticada. |
| [api/](api/) | API NestJS com Fastify, módulos de pedidos, produtos, finanças, conexões e assistente. |
| [api/prisma/](api/prisma/) | Schema e migrações do PostgreSQL. |
| [web/e2e/](web/e2e/) | Testes de navegação no navegador. |
| [documentacao/](documentacao/) | Materiais do projeto. Os documentos da versão avaliada devem acompanhar a entrega acadêmica. |

Com o servidor ativo, a [documentação OpenAPI](http://localhost:3000/api/docs) apresenta os endpoints, e o [endpoint de saúde](http://localhost:3000/api/v1/health) informa o estado dos serviços.

## Verificação da versão

```sh
npm run build --prefix api
npm run typecheck --prefix api
npm test --prefix api -- --runInBand
npm run build --prefix web
npm run lint --prefix web
```

Com PostgreSQL, API e frontend em execução e o Chrome instalado, rode os testes da apresentação em `web/`:

```sh
npx playwright test --config playwright.presentation.config.ts
npx playwright test --config playwright.calculator.config.ts calculator.e2e-spec.ts
```

Em uma execução separada, após a janela de um minuto do limite de logins, verifique o catálogo. O teste lê `api/.env` e `api/.env.local`. O primeiro arquivo pode ficar vazio no ambiente de demonstração, e o segundo é criado pelo preparo.

```sh
touch ../api/.env
npx playwright test --config playwright.products.config.ts
```

Na revisão da versão de apresentação passaram 154 testes da API e 10 cenários atuais de navegador, incluindo os testes de catálogo executados separadamente.

## Escopo da versão

A demonstração utiliza dados simulados e grava as alterações de anúncios no banco local. O piloto com contas reais do Mercado Livre exige configuração da aplicação, autorização da loja e fila de sincronização. A autorização de contas Shopee permanece em preparação. A tela de planos serve para comparar preços.
