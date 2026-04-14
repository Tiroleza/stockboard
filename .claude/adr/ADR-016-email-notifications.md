# ADR-016 — Email & In-App Notifications

## Status

**Proposed**

> **Escopo MVP:** Apenas notificações in-app (seção 4) são implementadas no MVP. Envio de email real via Resend é **pós-MVP** — bloqueado por ausência de domínio próprio. Todo fluxo de email no MVP opera com `EMAIL_DRY_RUN=true` (apenas loga, não envia). Esta ADR passa para **Accepted** quando o domínio for registrado e o Resend configurado.

## Context

StockBoard já possui dois casos de uso que exigem envio de email:
1. **Email change** — código de verificação 6 dígitos para troca de e-mail (hoje apenas `console.log`).
2. **User invite** — link de convite para novos membros da organização (hoje apenas `console.log`).

No backlog imediato há alertas de reconciliação e notificações de sync. O frontend já possui um painel de notificações (`NotificationsPage.tsx`, `useNotifPrefs.ts`) sem backend real.

### Avaliação de Providers — Custo vs Complexidade

Como o projeto tem backend próprio (NestJS no Railway), o email pode ser enviado via **Nodemailer** com qualquer SMTP relay, sem necessidade de SDK proprietário. Isso desacopla o código do provider e permite trocar sem refatoração.

| Provider | Free tier | Custo escalado | Integração | Complexidade |
|---|---|---|---|---|
| **Nodemailer + Brevo SMTP** | 300/dia (~9k/mês) | $25/mo → 20k/mês | SMTP credentials | Baixa |
| **Nodemailer + Gmail** | 500/dia | Não escala | OAuth2 complexo | Alta (OAuth2) |
| **Resend** (SDK REST) | 3k/mês, 100/dia | $20/mo → 50k/mês | SDK próprio | Baixa, mas lock-in |
| **AWS SES** | 62k/mês (EC2) / 0 fora | $0.10/1k emails | SDK aws-sdk | Média + setup DNS |
| **Postmark** | 100/mês trial | $15/mo → 10k/mês | SDK ou SMTP | Baixa, alta entregabilidade |
| **Mailgun** | 1k/mês (3 meses) | $15/mo → 10k/mês | SMTP ou REST | Baixa |

### Decisão sobre provider

**Resend** pós-MVP (quando houver domínio próprio registrado):

- Free tier: 3.000 emails/mês, 100/dia — cobre qualquer volume pós-MVP inicial.
- Não requer configuração SMTP — só uma API key.
- Permite enviar do domínio compartilhado `resend.dev` durante transição, antes do domínio próprio estar verificado.
- SDK mínimo (~4 linhas), sem lock-in real.

**No MVP:** `EMAIL_DRY_RUN=true` — o EmailProcessor loga o conteúdo em vez de enviar. Nenhuma conta de email precisa ser criada agora.

**Por que não Gmail SMTP:** Limites baixos, OAuth2 complexo, não é para produção transacional.

## Decision

### 1. Transport: Nodemailer via SMTP (provider-agnóstico)

O módulo de email usa `nodemailer` com configuração SMTP via variáveis de ambiente. Nenhum SDK de provider específico é importado no código de aplicação.

```
EMAIL_SMTP_HOST=smtp-relay.brevo.com
EMAIL_SMTP_PORT=587
EMAIL_SMTP_USER=...
EMAIL_SMTP_PASS=...
EMAIL_FROM=noreply@stockboard.app
```

Migração de provider = trocar as quatro variáveis acima. Zero refatoração.

### 2. Templates: HTML manual com utilitários simples

Para o MVP, templates são strings HTML parametrizadas em `api/src/modules/email/templates/`. Sem dependência de framework de template (Handlebars, MJML, React Email).

Quando a variedade de templates justificar, migrar para **React Email** (biblioteca de componentes que gera HTML estático) — mas essa decisão requer novo ADR ou atualização deste.

Regras de template:
- Todo email deve ter versão texto puro (`text` field no nodemailer) além de HTML.
- Templates não contêm lógica de negócio — recebem dados já formatados do serviço.
- Sujeito (subject) é definido no template, não no serviço chamador.

### 3. Entrega assíncrona via BullMQ

Nenhum email é enviado inline dentro de um request HTTP. O fluxo é:

```
Controller/Service → enqueue job em `email.send` queue → EmailProcessor → nodemailer.sendMail()
```

- Retry: 3 tentativas com backoff exponencial (igual às demais queues — ADR-005 pattern).
- Dead-letter: após 3 falhas, job vai para DLQ `email.dead-letter` com payload completo.
- Prioridade: emails transacionais (troca de email, reset de senha) têm prioridade `high`; alertas e notificações têm `normal`.

**Exceção:** Em desenvolvimento (`NODE_ENV !== 'production'`) o EmailProcessor pode logar o conteúdo em vez de enviar. Controlado por variável de ambiente `EMAIL_DRY_RUN=true`.

### 4. Notificações in-app

O painel de notificações no frontend consome dados do backend — não há WebSocket no MVP.

**Schema Prisma:**
```prisma
model Notification {
  id        String    @id @default(cuid())
  tenantId  String
  userId    String
  type      String    // ex: SYNC_FAILED, RECONCILIATION_ALERT, INVITE_ACCEPTED
  title     String
  body      String?
  readAt    DateTime?
  createdAt DateTime  @default(now())

  tenant    Tenant    @relation(...)
  user      User      @relation(...)

  @@index([userId, readAt])
  @@index([tenantId])
}
```

**Endpoints:**
- `GET /api/v1/notifications` — lista não lidas + últimas 20 lidas (cursor pagination)
- `PATCH /api/v1/notifications/:id/read` — marca como lida
- `PATCH /api/v1/notifications/read-all` — marca todas como lidas

Frontend usa polling via TanStack Query com `refetchInterval: 30_000` (30s). WebSocket é considerado backlog, não MVP.

### 5. Tipos de notificação e email

| Evento | Email? | In-app? | Template |
|---|---|---|---|
| Invite de usuário | Sim (link) | Não | `user-invite` |
| Troca de email (código) | Sim (código) | Não | `email-change-code` |
| Sync falhou 3x consecutivos | Não (MVP) | Sim | — |
| Reconciliação: divergência alta | Não (MVP) | Sim | — |
| Senha alterada | Não (MVP) | Sim | — |

Emails de alerta operacional (sync failure, reconciliação) são considerados backlog — MVP foca em emails transacionais de identidade (invite, email change).

### 6. Domínio de envio

- Deve usar domínio próprio (`noreply@stockboard.app`), nunca domínio do provider.
- DNS: SPF, DKIM e DMARC configurados no domínio antes do go-live em produção.
- Configuração DNS documentada em `.claude/runbooks/email-dns-setup.md` (a criar quando configurar).

## Consequences

### Positive
- Zero lock-in de provider — troca por variável de ambiente.
- Free tier do Brevo cobre o MVP inteiramente.
- Migração natural para AWS SES quando o custo justificar ($0.10/1k vs $25/mo fixo).
- BullMQ já existente — sem nova infraestrutura.
- Notificações in-app sem WebSocket eliminam complexidade de gateway de socket no MVP.

### Negative
- Templates HTML manuais escalam mal em variedade — aceito como trade-off para o MVP.
- Polling de 30s para notificações in-app tem latência perceptível — aceitável para alertas não críticos.

### Risks
- Brevo pode suspender conta por bounces excessivos se emails de teste forem enviados para endereços inválidos durante desenvolvimento — mitigado pelo `EMAIL_DRY_RUN=true` em dev.
- SPF/DKIM mal configurados → emails vão para spam. Mitigado pela checklist de DNS antes do go-live.

## Detection Signatures

Violation signals:

- Email enviado inline dentro de um request HTTP (sem BullMQ) — exceto `EMAIL_DRY_RUN` em dev.
- SDK de provider de email importado diretamente no código de aplicação (em vez de nodemailer).
- Template com lógica de negócio (cálculos, condicionais de dados) em vez de receber dados já formatados.
- Email enviado sem versão texto puro (`text` field ausente no `sendMail` options).
- `Notification` criada sem `tenantId` (viola ADR-015).
- Endpoint de notificações retornando dados de outro tenant (viola ADR-015).
- Polling de notificações com intervalo menor que 15s sem justificativa documentada.
- Email enviado a partir de domínio do provider (ex: `@smtp-brevo.com`) em produção.

Not a violation:

- `EMAIL_DRY_RUN=true` logando email em desenvolvimento em vez de enviar.
- Intervalo de polling ajustado por feature flag (ex: reduzido durante um incidente ativo).
- Notificações sem email correspondente (in-app only) — é o padrão para alertas operacionais no MVP.

## References

- ADR-005 — Marketplace Integration Contracts (padrão de retry BullMQ)
- ADR-013 — Environment & Secrets Management (variáveis SMTP)
- ADR-015 — Multi-tenancy Isolation (tenantId em Notification)

---

**Date:** 2026-04-09
**Author(s):** Tiroleza
