# StockBoard

O StockBoard reúne pedidos, custos e indicadores financeiros para lojistas que operam em marketplaces. Esta é a versão de entrega do projeto de Engenharia de Software da PUC-Campinas. O ambiente de apresentação usa dados simulados de Mercado Livre e Shopee.

[Documentação técnica oficial](documentacao/StockBoard-Documentacao-Tecnica.docx) · [Guia local e conta de demonstração](api/LOGIN-LOCAL.md) · [Histórico do projeto](documentacao/historico/README.md)

## Rodar a demonstração no macOS

Com nvm e Homebrew disponíveis, execute na raiz do projeto:

```sh
nvm install
nvm use
brew install postgresql@17
npm ci --prefix api
npm ci --prefix web
npm run demo:setup --prefix api
npm run demo:start --prefix api
```

Abra o [StockBoard](http://localhost:5173/login) e acesse a conta do guia local. O preparo aplica as migrações e carrega 360 pedidos fictícios de 90 dias e seis produtos em um banco de demonstração local. Redis é opcional nesse ambiente.

1. No **Painel**, selecione 90 dias para comparar os canais.
2. Em **Pedidos**, abra os detalhes de uma venda e confira a composição da margem. Em **Pendências**, use **Ver pedido** para localizar a venda de origem.
3. Em **Produtos e custos**, compare custos, preços e estoques por loja.
4. Em **Conexões**, sincronize um canal para acrescentar três pedidos simulados.

Use `Ctrl+C` para encerrar a API e o frontend. Execute `npm run db:local:stop --prefix api` para parar o PostgreSQL preservando os dados.

## Estrutura

| Local | Conteúdo |
| --- | --- |
| [web/](web/) | Interface React com TypeScript, Vite e Tailwind CSS. |
| [api/](api/) | API REST em NestJS e Fastify com adaptadores por marketplace. |
| [api/prisma/](api/prisma/) | Modelo de dados e migrações do PostgreSQL. |
| [web/e2e/](web/e2e/) | Jornadas de navegador em Playwright. |

Com os serviços ativos, consulte o [Swagger](http://localhost:3000/api/docs) e o [health da API](http://localhost:3000/api/v1/health). A versão de Node 24 LTS está fixada em [.nvmrc](.nvmrc). Para servir o frontend em outra origem, configure `CORS_ORIGINS` na API conforme o [modelo de ambiente](api/.env.example).

## Verificar a versão

```sh
npm run typecheck --prefix api
npm run build --prefix api
npm test --prefix api -- --runInBand
npm run typecheck --prefix web
npm run lint --prefix web
npm run build --prefix web
```

Para testar a demonstração no navegador, rode `npx playwright test --config playwright.presentation.config.ts` em `web/` com os serviços ativos e o Chrome instalado. O cenário de sincronização acrescenta pedidos simulados.

O piloto com contas reais segue as etapas registradas nas [issues do repositório](https://github.com/Tiroleza/stockboard/issues), incluindo CI, isolamento em homologação, pedidos e conciliação financeira.
