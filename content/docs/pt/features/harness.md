---
title: "Harness"
description: "Checks e guardrails para os agentes que trabalham fora de um laço, definidos no collie-work.json e aplicados por ganchos do Claude, do Cursor e do git."
---

O [laço](/pt/docs/features/loop) tem o seu próprio portão. A harness é a mesma ideia para tudo que fica fora de um laço: um agente Claude ou Cursor com quem você conversa, um trabalhador que um Pastor convocou ou você mesmo num terminal do cercado. Você escreve as regras uma vez, na chave `harness` do [`collie-work.json`](/pt/docs/reference/collie-work-json), e o Collie as aplica onde o agente age: antes de uma chamada de ferramenta, no fim de um turno, no `git commit` e no `git push`.

É um guardrail para um agente cooperativo, não uma prisão. Os limites honestos estão no fim desta página.

## Um exemplo

```json collie-work.json
{
  "version": 1,
  "gate": "scripts/ci/lint.sh",
  "smoke": "scripts/ci/smoke.sh",
  "areas": { "api": "scripts/ci/api.sh" },
  "harness": {
    "precheck": "scripts/harness-precheck.sh",
    "edit": [{ "paths": ["src/**/*.ts"], "run": "scripts/ci/lint.sh", "mode": "advisory" }],
    "turnEnd": { "run": "areas", "mode": "ask" },
    "commit": { "run": "gate", "mode": "block" },
    "guardrails": {
      "deny": [{ "match": "git push --force*", "mode": "block", "message": "push forçado é do dono" }],
      "protect": ["scripts/ci/**", "collie-work.json"],
      "requireBefore": [{ "match": "git push*", "check": "gate" }]
    }
  }
}
```

Sem a chave, nada muda. Com ela, todo campo é opcional e todo modo começa em `advisory`.

## As camadas

| Chave | Roda | O que faz |
|---|---|---|
| `precheck` | No primeiro prompt da sessão e de novo quando o `HEAD` ou o estado do laço muda | Um comando (5 s, saída cortada em 1 KB) cuja saída vai ao contexto do agente. Falha vira um aviso curto, nunca um bloqueio. |
| `edit` | Antes de uma escrita num arquivo que bate com `paths` | Só lembra o agente: "depois desta edição rode `<run>`". O Collie não o roda. Até 10 regras, 10 globs cada, `timeout` de 1 a 600 s (padrão 5). |
| `turnEnd` | Quando o turno do agente acaba com arquivos alterados | Roda `run`: um comando, ou `"areas"` para as áreas cujo nome é uma pasta dos caminhos alterados, mais o `smoke`. Padrão 120 s. |
| `commit` | No `pre-commit` do git | Roda `run`: um comando ou `"gate"`. Padrão e teto de 600 s. |
| `guardrails.deny` | Antes de um comando de shell | Um glob sobre o comando (`git push*`) com uma `message` opcional. Até 40. |
| `guardrails.protect` | Antes de uma escrita e no fim do turno | Caminhos que o agente não pode mudar. Até 40. |
| `guardrails.requireBefore` | Antes de um comando de shell | O comando só passa depois que `collie harness check <gate\|smoke\|área>` passou nesta árvore exata. Até 40. |

Um arquivo alterado no turno é o que difere na árvore (`git status` mais um hash do conteúdo), não só o que as ferramentas de escrita informaram: um turno que editou com `sed -i` também roda o `turnEnd`. Acima de 500 arquivos, o `"areas"` roda o `smoke` em vez de escolher áreas.

## Modos

Cada regra tem um `mode`: `advisory`, `ask` ou `block`. Ele significa coisas diferentes em cada camada.

```tabs
tabs:
  - label: advisory
    body: "O agente é avisado e segue. Uma batida de `deny` vira contexto (\"harness: …\"); um `turnEnd` que falha vira um aviso; um `commit` que falha imprime a saída e o commit segue."
  - label: ask
    body: "Uma confirmação é devida. **Nesta versão o app não tem cartão para isso, então um `ask` é recusado** (a mensagem diz que a confirmação não chegou). Um `turnEnd` que falha em `ask` bloqueia o turno como o `block`."
  - label: block
    body: "Recusado. Uma chamada de ferramenta recebe a recusa com a mensagem da regra; um `turnEnd` que falha bloqueia o Stop (no máximo 3 seguidos, o 4º fim de turno passa); um `commit` ou push que falha sai com 1."
```

`guardrails.protectMode` define o que é uma batida de `protect`: `block` por padrão. Abaixo de `block`, um arquivo protegido que difere da base no fim do turno vira um aviso com os nomes.

## Regras embutidas

Sempre ligadas, fora do arquivo, `block`. Existem para o agente não conseguir desligar os hooks de git:

- `--no-verify` (qualquer abreviação sem ambiguidade) e `-n` no `git commit`.
- `git -c core.hooksPath=…`, `git config core.hooksPath` (definir ou apagar), `include.path` / `includeIf`.
- Escrever em `GIT_CONFIG_*`, `GIT_DIR`, `GIT_WORK_TREE`, `GIT_EXEC_PATH`, `GIT_INDEX_FILE` ou `GIT_OBJECT_DIRECTORY` em qualquer forma de shell (atribuição, `export`, `read`, `printf -v`, `let`, `for`, `((…))`, nameref), ou apagá-las (`unset`, `env -i`).
- `git commit-tree` (commit sem hooks), definir um alias de git, `git update-index --skip-worktree` / `--assume-unchanged` e `git config` de `filter.*`, `core.attributesFile`, `core.fsmonitor`.
- `collie-work.json` e `.collie/**` estão sempre protegidos.

## Como um comando é lido

Um comando de shell é dividido em segmentos (`&&`, `;`, `|`, `$(…)`, `sh -c`, `eval`, wrappers como `env`, `sudo`, `xargs`), cada um normalizado (`git -C x push` → `git push`, `/usr/bin/git` → `git`) e comparado com o glob. Vale o veredito mais severo; num empate, o primeiro. O que ele não consegue ler (aspas abertas, palavra de comando dinâmica, fundo ou longo demais, caracteres de controle) falha fechado: com uma regra `block` no arquivo o comando é recusado citando-a; sem uma, vira um `ask`.

O `protect` segue o alvo real: relativo, `~`, `../`, `cd` e links simbólicos, em qualquer caixa, e olha também o resultado: no fim do turno ele compara o conteúdo dos arquivos protegidos com a base, quem quer que os tenha escrito.

## Onde é aplicada

| Camada | Claude | Cursor |
|---|---|---|
| `precheck` | Contexto no `UserPromptSubmit` | Contexto no `sessionStart` |
| `edit`, `protect`, `deny`, `requireBefore` | Recusa ou contexto no `PreToolUse` | Recusa no `preToolUse`; o texto de aviso não aparece |
| `turnEnd` | Bloqueia o `Stop` (até 3 seguidos) | Sem gancho de fim de turno: após ~2 s parado, a falha é digitada como a próxima mensagem, até 3 por sessão. `block` vale como `advisory`. |
| `commit`, `requireBefore` no push | Hooks de git | Hooks de git |

Os hooks de git cobrem todo terminal do cercado, agente ou shell: o daemon dá a cada terminal uma pasta somente leitura com `pre-commit` e `pre-push` por variáveis de ambiente `GIT_CONFIG_*`, nunca no `.git/config`. O `pre-commit` roda o `commit`; o `pre-push` exige o check do `requireBefore` no commit que sai (apagar uma branch remota não deve nenhum). Depois que passam, roda o hook do próprio repositório. Terminais que um laço em andamento conduz ficam de fora: o laço tem o seu portão. O Pastor, os trabalhadores convocados e os seus terminais continuam sob a harness. Detalhes em [Ganchos dos agentes](/pt/docs/internals/agent-hooks).

## A base

O agente de um cercado pode mover o `HEAD` e editar o arquivo, então "o que o `HEAD` diz agora" não é a regra. Cada cercado guarda uma **base**: a primeira harness legível vista ali e o commit de onde veio, na pasta do daemon, fora da worktree.

```steps
items:
  - title: HEAD ao menos tão estrito
    result: "Toda regra mantida no mesmo modo ou num mais estrito, todo `protect`, `deny` e `requireBefore` ainda lá, comandos iguais. Ele troca a base sozinho."
  - title: HEAD mais frouxo
    result: "Regra sumiu, modo baixou, comando mudou, sem harness, sem arquivo ou ilegível. Ignorado: a base vale, com um aviso."
  - title: Só o dono afrouxa
    command: collie harness adopt --paddock <id>
    result: "Token de admin, recusado dentro de um terminal do Collie. `--clear` apaga a base (a do repositório também); a próxima leitura fixa a do `HEAD`."
```

Herança: um cercado novo parte da base do repositório (a primeira harness lida em qualquer lugar dele), nunca da branch em que o criador está; um cercado criado a partir de um clone toma a base do criador, e o aviso diz "herdado de" ele. Uma baia (uma raia de trabalho dentro de um cercado) recebe uma cópia congelada da base do cercado quando é criada e passa a ter a sua.

Para o `protect`, a base guarda também o conteúdo dos arquivos protegidos. Um arquivo que difere é o caso do `protectMode`; um que é igual à ponta da branch base ou ao merge-base dela com o `HEAD` só avisa "a base mudou", então o dono que faz merge de uma mudança nunca bloqueia o agente.

## Comandos

```sh
collie harness explain "git push origin main"
```

Lê a harness commitada (a base) e diz no que o comando bateria, sem rodá-lo. Qualquer terminal pode perguntar; a ferramenta MCP é `harness_explain`:

```text
comando: git push origin main
modo: block
regra: guardrails.requireBefore 'git push*'
mensagem: rode `collie harness check gate` antes
requireBefore exige: gate
```

| Comando | O que faz |
|---|---|
| `collie harness explain "<comando>"` | A regra, o modo, a mensagem e os checks em que um comando bate; mais a tabela por camada do que pode bloquear no Claude e no Cursor. Em `--json` também: `command`, `mode`, `rule`, `message`, `requires`. |
| `collie harness check <gate\|smoke\|área>` | Roda o check do arquivo commitado no sandbox do terminal e grava o resultado para este terminal, esta árvore e este `HEAD`. Sai com 1 se falha ou se a árvore mudou enquanto rodava. Também é ferramenta MCP. |
| `collie harness doctor` | Confere a pasta de hooks de git do terminal: presente, legível, sem escrita, os dois scripts executáveis. Se falta, o git roda sem eles. Sai com 1 num problema. |
| `collie harness init [--preset <nome>] [--print]` | Grava uma seção `harness` pronta. |
| `collie work config` | Também lista a harness em vigor, com o commit de onde veio. |

### Presets

O `harness init` é do dono: recusa dentro de um terminal do Collie e quando o arquivo já tem a chave `harness` (mesmo `{}`). Ele insere a seção como texto, deixa o resto do arquivo byte a byte e recusa um resultado acima de 16 KB. Commite o arquivo depois. O padrão é `minimo`; `--print` mostra o arquivo e não grava nada.

| Preset | Acrescenta |
|---|---|
| `minimo` | `deny` de `git push*`, `*--no-verify*` e `rm -rf*` (todos `block`); `protect` de `collie-work.json` e `scripts/ci/**`. |
| `estrito` | `minimo`, mais `commit` rodando o `gate` em `block`, `turnEnd` `"areas"` em `ask` (só se o arquivo define áreas) e `requireBefore` do `gate` em `git push*`. Exige um `gate`. |
| `semgrep` | `minimo`, mais `commit` rodando `semgrep --error` em `block`. Avisa se não há `.semgrep.yml`. |

## O que ela não impede

```callout
kind: warning
title: Um agente cooperativo
body: "Um hook de git segura um agente que segue as regras. As regras embutidas recusam os caminhos de contorno no Claude e no Cursor, e o modo somente leitura da pasta só segura sob o sandbox do Collie. Um push só é de fato barrado pela proteção de branch no remoto."
```

- Interpretadores (`python -c`, `node -e`) e scripts rodados por caminho não são examinados.
- O `preToolUse` do Cursor só mostra recusas: uma batida `advisory` e os lembretes do `edit` não chegam a um agente Cursor.
- O Codex não tem ganchos da harness. Os hooks de git valem para ele.
- O Cursor não tem gancho de fim de turno, então o `turnEnd` ali é uma mensagem de acompanhamento.
- Uma chave errada é um erro com o caminho, nunca um aviso, para que um erro de digitação não desligue um guardrail em silêncio: `campo desconhecido 'harness.commit.retries' na harness`.

## Veja também

- [collie-work.json](/pt/docs/reference/collie-work-json): todas as chaves do arquivo.
- [Ganchos dos agentes](/pt/docs/internals/agent-hooks): o que o Collie grava para cada terminal.
- [Laço](/pt/docs/features/loop): o portão de que a harness se afasta.
- [Sandbox](/pt/docs/features/sandbox): o que mantém a pasta de hooks somente leitura.
