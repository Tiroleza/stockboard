# ADR-017 — Deployment & Infrastructure

## Status

**Proposed**

> **Escopo MVP:** Esta ADR é **pós-MVP**. O MVP (entrega acadêmica) roda inteiramente local com Supabase e Upstash como únicos serviços externos. Nenhum deploy em nuvem é necessário para a entrega. Esta ADR documenta a intenção de infraestrutura para quando o projeto evoluir para produção real.

## Context

O MVP do StockBoard roda localmente:
- Frontend: `vite dev` na máquina do desenvolvedor
- Backend: `nest start --watch` na máquina do desenvolvedor
- Banco: Supabase (cloud, free tier)
- Redis: Upstash (cloud, free tier)

Para evoluir para produção após o MVP, as decisões de plataforma precisam ser formalizadas antes de serem implementadas, para evitar escolhas ad-hoc que depois são difíceis de reverter.

## Decision

### Plataformas escolhidas

| Camada | Plataforma | Plano inicial | Motivo |
|---|---|---|---|
| **Frontend (SPA)** | Vercel | Hobby (free) | Deploy automático por push, CDN global, preview por PR |
| **Backend (NestJS)** | Railway | Hobby ($5/mês + uso) | Suporte nativo a Node.js, variáveis de ambiente simples, sem configuração de servidor |
| **Banco** | Supabase | Free → Pro ($25/mês) | Já em uso, sem migração necessária |
| **Redis** | Upstash | Free → Pay-as-you-go | Já em uso, escala por demanda |

### Por que Vercel para o frontend

- O frontend é uma SPA estática (Vite build) — Vercel serve esse caso sem configuração.
- Deploy automático a cada push em `main`.
- Preview deployments por PR para revisão antes de merge.
- Free tier (Hobby) cobre indefinidamente para SPA com tráfego moderado.

### Por que Railway para o backend

- NestJS com cron ativo (sync a cada 30min) não pode ficar em plataforma que hiberna o servidor (ex: Render free tier).
- Railway mantém o processo vivo 24/7 no plano Hobby.
- Variáveis de ambiente gerenciadas diretamente no painel (integra com ADR-013).
- Sem necessidade de Dockerfile ou configuração de infraestrutura complexa para começar.

### Estratégia de ambientes

```
branch: dev   → deploy automático → Railway (staging) + Vercel (preview)
branch: main  → deploy automático → Railway (produção) + Vercel (produção)
```

Banco separado por ambiente: Supabase projeto `stockboard-staging` e `stockboard-prod`.

### Migrations em produção

Nunca rodar `prisma migrate dev` em produção. O fluxo é:

```
1. prisma migrate dev    (local — gera o arquivo de migration)
2. commit + PR para main
3. CI roda: prisma migrate deploy  (aplica migration no banco de produção)
```

Migration destrutiva (drop column, rename) segue o processo multi-step de ADR-004 antes de qualquer deploy.

### Custo estimado pós-MVP

| Serviço | Plano | Custo/mês |
|---|---|---|
| Vercel | Hobby | $0 |
| Railway | Hobby + uso (~256MB RAM, 1 vCPU) | ~$5–10 |
| Supabase | Free (até 500MB) | $0 → $25 quando escalar |
| Upstash Redis | Free (10k cmd/dia) | $0 → pay-as-you-go |
| Resend | Free (3k emails/mês) | $0 |
| **Total inicial** | | **~$5–10/mês** |

## Consequences

### Positive
- Stack simples: dois serviços de plataforma (Vercel + Railway), ambos com deploy por git push.
- Sem gerenciamento de servidor, containers ou Kubernetes.
- Custo inicial baixo (~$5-10/mês) e escala por demanda.

### Negative
- Railway não tem free tier real — $5/mês mínimo assim que o deploy acontecer.
- Supabase free tier pausa projetos inativos por 1 semana (irrelevante em produção com cron ativo).

### Risks
- Railway tem histórico de mudanças de preço — monitorar antes de comprometer workloads grandes.
- Preview deployments do Vercel apontam para o mesmo Supabase de staging se não houver isolamento — cuidado com dados de teste contaminando staging.

## O que fazer antes de implementar esta ADR

- [ ] Registrar domínio próprio (necessário para Vercel custom domain e Resend)
- [ ] Criar conta Railway e verificar plano atual
- [ ] Criar projeto Supabase separado para staging
- [ ] Configurar variáveis de ambiente no Railway seguindo ADR-013
- [ ] Configurar pipeline CI/CD (GitHub Actions) para rodar `prisma migrate deploy` em merge para `main`

## References

- ADR-013 — Environment & Secrets Management (variáveis de ambiente e secrets no Railway)
- ADR-004 — Data Layer (processo de migration segura)
- ADR-016 — Email & Notifications (Resend configurado junto com o domínio)

---

**Date:** 2026-04-09
**Author(s):** Tiroleza
