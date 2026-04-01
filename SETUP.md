# Boilerplate Claude — Setup Guide

Template de orquestração Claude Code para qualquer projeto. Inclui ADRs, agents especializados, memory persistente, skills, GitHub Actions, PR/issue templates, CODEOWNERS e conventional commits.

---

## Quick Start

### 1. Clone o template

Copie o conteudo deste repositorio para a raiz do seu projeto (ou use como GitHub template).

### 2. Customize `CLAUDE.md`

Arquivo mais importante — Claude Code le automaticamente a cada conversa.

1. Substitua todos os `{{PLACEHOLDERS}}` com os dados do seu projeto
2. Preencha **About the Project** com stack, arquitetura e target
3. Atualize **Agent → ADR Ownership** conforme cria agents
4. Adicione **Detection Signatures** para cada ADR aceita

### 3. Escreva suas ADRs

ADR-000 (Adoption of ADRs) e ADR-001 (Conventional Commits) ja vem prontas. Adicione as do seu projeto:

1. Copie `.claude/adr/TEMPLATE.md` para `.claude/adr/ADR-NNN-{{Title}}.md`
2. Foque na secao **Rules** — sao as regras que viram checks automaticos
3. Atualize `.claude/adr/README.md` com a nova entrada
4. Adicione detection signatures no `CLAUDE.md`

**ADRs sugeridas por tipo de projeto:**

| Tipo | ADRs sugeridas |
|---|---|
| Web API (Python/Go/Node) | Directory Structure, Error Handling, Auth, Database Access, Testing, Logging |
| Frontend (React/Vue/Svelte) | Component Structure, State Management, Styling, Routing, Testing, Build |
| Mobile (Android/iOS/Flutter) | Project Structure, Architecture, Navigation, Network, Testing, Build |
| CLI | Module Structure, Config, Error Handling, Testing, Release |

### 4. Crie agents especializados

Cada agent e um domain expert que conhece seus ADRs e acumula memoria entre conversas.

1. Copie `.claude/agents/AGENT_TEMPLATE.md` para `.claude/agents/{{nome}}.md`
2. Preencha frontmatter (`name`, `description` com exemplos, `model`, `color`)
3. Customize o system prompt com a expertise do agent
4. Crie o diretorio de memoria:
   ```bash
   mkdir -p .claude/agent-memory/{{nome}}
   echo "# {{Nome}} — Agent Memory" > .claude/agent-memory/{{nome}}/MEMORY.md
   ```
5. Registre na tabela Agent → ADR Ownership do `CLAUDE.md`

**Arquetipos recomendados:**

| Agent | Foco |
|---|---|
| `architect` | Estrutura, diretorio, padroes de componentes |
| `data-layer` | Fluxo de dados, repositorios, estado, rede |
| `security` | Secrets, auth, permissoes |
| `test-engineer` | Testes, coverage, mocks |
| `build-release` | Build, CI/CD, packaging |
| `observability` | Logging, monitoring, crash reporting |

### 5. Configure permissoes

Edite `.claude/settings.local.json` com os comandos da sua stack:

```json
{
  "permissions": {
    "allow": [
      "Bash(git status:*)",
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "Bash(git add:*)",
      "Bash(git commit:*)",
      "Bash(npm test:*)"
    ],
    "deny": [
      "Bash(rm -rf /:*)",
      "Bash(sudo:*)",
      "Bash(git push --force:*)"
    ]
  }
}
```

### 6. Configure o GitHub

**Workflows** (`.github/workflows/`):
- Jobs de **ADR compliance** e **secrets scan** funcionam out-of-the-box
- Jobs de **build/test/lint** vem comentados com exemplos por linguagem
- Para ativar: *"configure o pr-check.yml para [sua stack]"*

**CODEOWNERS** (`.github/CODEOWNERS`):
- Substitua os `@{{placeholders}}` pelos usernames/teams do GitHub
- Mapeie os paths espelhando a tabela Agent → ADR Ownership do CLAUDE.md

**Branch protection** (Settings → Branches → Add rule para `main`):
- [x] Require a pull request before merging
- [x] Require status checks to pass (`ADR Compliance`, `Secrets Scan`)
- [x] Require branches to be up to date before merging

**Secrets** (Settings → Secrets and variables → Actions):
- Adicione variaveis sensiveis do build de prod
- Referencie nos workflows como `${{ secrets.NOME }}`

**.gitignore**:
- Vem com secoes por linguagem comentadas — descomente a sua
- Ou peca ao Claude: *"customize o .gitignore para [sua stack]"*

---

## File Reference

```
your-project/
├── CLAUDE.md                              # Instrucoes master (lido toda conversa)
├── .claude/
│   ├── settings.local.json                # Permissoes de ferramentas
│   ├── agents/
│   │   └── AGENT_TEMPLATE.md              # Template para criar agents
│   ├── agent-memory/
│   │   └── README.md                      # Como funciona a memoria
│   ├── sessions/
│   │   └── README.md                      # Contextos de trabalho para retomada sem custo
│   ├── skills/
│   │   └── check-adrs/
│   │       └── SKILL.md                   # Skill /check-adrs
│   └── adr/
│       ├── README.md                      # Indice de ADRs
│       ├── TEMPLATE.md                    # Template para novas ADRs
│       ├── ADR-000-Adoption-of-ADRs.md    # ADR fundacional
│       └── ADR-001-Conventional-Commits.md # Padrao de commits
├── .github/
│   ├── CODEOWNERS                         # Auto-assign reviewers por path
│   ├── pull_request_template.md           # Checklist padrao de PR
│   ├── workflows/
│   │   ├── pr-check.yml                   # Validacao de PRs
│   │   └── prod-build.yml                 # Build de prod pos-merge
│   └── ISSUE_TEMPLATE/
│       ├── bug_report.md                  # Bug report
│       ├── feature_request.md             # Feature request
│       └── adr_proposal.md               # Proposta de ADR
├── .gitignore                             # Multi-linguagem (secoes comentadas)
└── SETUP.md                               # Este arquivo
```

---

## How the System Works

### O ciclo de feedback

```
ADR (regras) → CLAUDE.md (detection signatures) → Agents (quem checa) → /check-adrs (quando checar)
```

1. Voce escreve uma ADR com regras concretas
2. Adiciona detection signatures no CLAUDE.md
3. Um agent e dono da ADR e a enforces durante desenvolvimento
4. `/check-adrs` faz review automatico contra todas as signatures

### Orquestracao de agents

A conversa principal age como **orquestrador**. Quando uma tarefa casa com o dominio de um agent, ele e lancado como subagent:

1. Le seus ADRs e detection signatures
2. Le sua memoria persistente (MEMORY.md)
3. Executa a tarefa com expertise de dominio
4. Atualiza sua memoria com aprendizados
5. Retorna resultados ao orquestrador

Multiplos agents rodam **em paralelo** em file sets independentes.

### Camadas de memoria

| Camada | Escopo | Persistencia | Proposito |
|---|---|---|---|
| Conversa | Chat atual | Ate o chat acabar | Contexto de trabalho imediato |
| Sessions | Por tarefa | Entre conversas | Retomada de tarefas complexas sem re-custo |
| Agent memory | Por agent | Entre conversas | Conhecimento institucional reutilizavel |
| Main memory | Por projeto | Entre conversas | Preferencias, contexto do projeto |
| CLAUDE.md | Global | No git | Instrucoes e regras compartilhadas |

---

## Tips

- **Comece pequeno.** 2-3 ADRs e 2-3 agents sao suficientes. Adicione conforme padroes emergirem.
- **Detection signatures sao a chave.** Sem elas, ADRs sao so documentacao. Com elas, viram guardrails automaticos.
- **Descricoes de agents importam.** O campo `description` no frontmatter determina quando o orquestrador lanca o agent.
- **Deixe a memoria crescer organicamente.** Nao pre-popule — ela cresce conforme agents trabalham.
- **CLAUDE.md e a fonte da verdade.** Mudou algo no projeto? Atualize CLAUDE.md primeiro.
- **Crie sessions antes de precisar.** Para tarefas longas, crie `.claude/sessions/{{tarefa}}/context.md` no inicio — nao espere acabar os creditos no meio. Retomar custa caro; registrar estado custa quase nada.

---

## Pre-Development Checklist

Antes de escrever a primeira linha de codigo, confirme que tudo esta configurado:

### CLAUDE.md
- [ ] Todos os `{{PLACEHOLDERS}}` substituidos
- [ ] Secao **About the Project** preenchida (stack, arquitetura, target)
- [ ] Tabela **Agent → ADR Ownership** mapeada
- [ ] Detection signatures existem para cada ADR aceita

### ADRs
- [ ] ADR-000 revisada e com data/autor preenchidos
- [ ] ADR-001 (Conventional Commits) revisada
- [ ] ADRs do projeto criadas (pelo menos: directory structure, testing)
- [ ] `.claude/adr/README.md` atualizado com todas as ADRs
- [ ] Detection signatures de cada ADR adicionadas no CLAUDE.md

### Agents
- [ ] Pelo menos 2-3 agents criados a partir do `AGENT_TEMPLATE.md`
- [ ] Cada agent tem diretorio em `.claude/agent-memory/` com `MEMORY.md`
- [ ] Cada agent registrado na tabela Agent → ADR Ownership

### Permissoes
- [ ] `.claude/settings.local.json` com comandos de build/test/lint da stack
- [ ] Comandos destrutivos no `deny`

### GitHub
- [ ] `.gitignore` customizado (secao da linguagem descomentada)
- [ ] `.github/CODEOWNERS` com owners reais (sem `@{{placeholders}}`)
- [ ] `pr-check.yml` com jobs de build/test descomentados e configurados
- [ ] `prod-build.yml` com job de build de prod configurado
- [ ] Branch protection ativada em `main`
- [ ] Secrets de build/deploy configurados no GitHub (se necessario)

### Validacao final
- [ ] Rodar `/check-adrs` e confirmar zero violations
- [ ] Abrir PR de teste e confirmar que workflows rodam
- [ ] Confirmar que CODEOWNERS atribui reviewers corretamente
- [ ] Deletar este arquivo (`SETUP.md`) — ele cumpriu seu papel
