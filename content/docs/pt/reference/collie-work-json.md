---
title: "collie-work.json"
description: "O arquivo do projeto que define o portão do laço, as áreas de check, a harness, os fields, o limite de checks e o perfil de fábrica, com as regras de landing."
---

O `collie-work.json` é um arquivo opcional na raiz de um projeto. Ele dá ao [laço](/pt/docs/features/loop) os seus padrões (o portão e o pré-check), dá nome a comandos de teste para que as tarefas sejam checadas por área, define como os [fields](/pt/docs/features/fields) se comportam, guarda as regras da [harness](/pt/docs/features/harness) para o trabalho fora de um laço e o perfil da [fábrica](/pt/docs/features/factory). Sem ele, todo comando funciona como se ele não existisse.

Commite o arquivo. O laço, a harness e o landing leem a versão do commit (`HEAD`), nunca a sua árvore de trabalho, para que os agentes que eles julgam não mudem as regras editando o arquivo. Na harness, um commit vale na hora, mais frouxo ou não: veja [A harness commitada](/pt/docs/features/harness#a-harness-commitada).

## Exemplo

O arquivo do próprio repositório do Collie:

```json collie-work.json
{
  "version": 1,
  "gate": "scripts/ci/lint.sh && scripts/ci/check-architecture.sh",
  "smoke": "swift test --disable-sandbox --filter WorkLoopTests --filter AttemptMachineTests --filter WorkStoreTests --filter LoopJournalTests --filter CommandsTests",
  "areas": {
    "work": "swift test --disable-sandbox --filter WorkCommandTests --filter WorkLoopReviewTests --filter LaneHostTests",
    "factory": "swift test --disable-sandbox --filter FactoryDoctorTests --filter FactoryProfileTests --filter FactoryBaitTests --filter FactoryModelsTests --filter RatchetTests",
    "ask": "swift test --disable-sandbox --filter AskTests --filter AskClockTests"
  },
  "factory": {
    "version": 1,
    "static": {
      "architecture": ["scripts/ci/check-architecture.sh"]
    },
    "review": {
      "personas": ["correcao", "motor-concorrencia", "seguranca", "simplicidade", "testes"],
      "threshold": "major",
      "callOwner": true
    },
    "guardrails": {
      "budgetSeconds": 14400,
      "maxTries": 3,
      "destructive": ["git push", "git reset --hard", "git clean", "rm -rf", "paddock land"],
      "land": "manual"
    },
    "prose": {
      "traps": ["07d5be97", "2f68ae8d", "d38f661a", "0d2e6e32", "1dcc610a", "33d74083"]
    }
  }
}
```

## Chaves de primeiro nível

| Chave | Tipo | Padrão | O que faz |
|---|---|---|---|
| `version` | número | — | Opcional. Se houver, precisa ser `1`. |
| `gate` | comando | nenhum | Padrão do `collie work run --gate`: roda depois de cada check que passou. Obrigatório para `--auto-land`. |
| `precheck` | comando | nenhum | Padrão do `collie work run --precheck`: um check rápido na sessão do agente antes do completo. |
| `smoke` | comando | nenhum | Somado a todo check montado a partir de áreas. |
| `areas` | objeto, nome → comando | `{}` | Checks com nome para o `collie work task add --area`. |
| `full` | comando | nenhum | Lido e mostrado pelo `collie work config`. Nada mais o usa. |
| `fields` | objeto | — | `default` e `max`, abaixo. |
| `harness` | objeto | nenhum | Checks e guardrails fora de um laço, abaixo. |
| `bays` | objeto | nenhum | `maxChecks`, abaixo. |
| `factory` | objeto | nenhum | O perfil de fábrica, abaixo. |

Uma chave desconhecida no primeiro nível ou dentro de `fields` é um aviso ("chave desconhecida ignorada: …"), não um erro.

### Comandos

Todo comando é um texto de até 1000 caracteres, não vazio, sem caracteres de controle (quebra de linha, tab, NUL) e sem caracteres de formato invisíveis. Ele roda num shell, na worktree, sob o sandbox do laço; exit 0 quer dizer que passou.

O `smoke` e os comandos de `areas` são unidos com `&&`, por isso não podem ter `;`, `||`, `#` nem um `&` sozinho: isso mudaria o sentido do check montado. Ponha essa lógica num script do projeto e chame o script. `gate`, `precheck` e `full` não são unidos e não passam por essa checagem.

### Áreas

Um nome de área usa `a-z`, `0-9` e `-`, de 1 a 40 caracteres; no máximo 50 áreas.

```sh
collie work task add "Corrigir timeout do ask" --spec docs/ask.md --area ask,work
```

monta o check da tarefa como `<ask> && <work> && <smoke>`, na ordem pedida, cada área uma vez. `--area` e `--check` juntos são recusados. O check é montado quando a tarefa é criada, a partir do arquivo da árvore de trabalho, e a tarefa guarda o comando montado.

### fields

| Chave | Tipo | Padrão | Faixa |
|---|---|---|---|
| `fields.default` | booleano | `false` | Com `true`, o `collie summon` dá um field ao agente sempre que `--field` seria aceito. `--no-field` desliga numa convocação. |
| `fields.max` | inteiro | `4` | De 1 a 8 fields vivos por cercado. |

Lido do `HEAD` do cercado. Arquivo inválido vale como padrão.

```callout
kind: status
title: Prévia
body: "Os fields são prévia desde a 0.3.0."
```

### harness

Checks e guardrails para agentes que trabalham fora de um laço. É lida com rigor, como o `factory`: um campo desconhecido em qualquer nível é erro com o caminho (`campo desconhecido 'harness.commit.retries' na harness`), e um bloco inválido invalida o arquivo inteiro: os ganchos então liberam com um aviso (uma sessão que já carregou a harness continua guardando com ela). Sem a chave, nada muda. O que cada camada faz, os modos e a base estão em [Harness](/pt/docs/features/harness); esta tabela é só a forma.

| Chave | Tipo | Padrão | Limites |
|---|---|---|---|
| `precheck` | comando | nenhum | Roda 5 s, no primeiro prompt da sessão. |
| `edit` | lista de `{paths, run, mode?, timeout?}` | `[]` | Até 10 regras; `paths` de 1 a 10 globs; `timeout` de 1 a 600 s, padrão 5. |
| `turnEnd` | `{run, mode?, timeout?}` | nenhum | `run` é um comando ou `"areas"`. `timeout` de 1 a 600 s, padrão 120. |
| `commit` | `{run, mode?, timeout?}` | nenhum | `run` é um comando ou `"gate"`. `timeout` de 1 a 600 s, padrão 600. |
| `guardrails.deny` | lista de `{match, mode?, message?}` | `[]` | Até 40. |
| `guardrails.protect` | lista de globs | `[]` | Até 40. |
| `guardrails.protectMode` | `"advisory"`, `"ask"` ou `"block"` | `"block"` | O que é uma batida de `protect`. |
| `guardrails.requireBefore` | lista de `{match, check}` | `[]` | Até 40. `check` é `"gate"`, `"smoke"` ou o nome de uma área do arquivo. |

`mode` é `"advisory"`, `"ask"` ou `"block"` e o padrão é `advisory`. Comandos seguem as regras dos outros comandos (1000 caracteres, sem caracteres de controle). Um `match`, glob ou `message` é texto não vazio de até 200 caracteres, sem controle. Um `commit` de `"gate"` num arquivo sem `gate` não roda nada e diz isso na hora do commit.

O [`collie harness init`](/pt/docs/features/harness#presets) grava uma seção inicial.

### bays

```json
{ "bays": { "maxChecks": 2 } }
```

`bays.maxChecks` é quantos checks a máquina roda ao mesmo tempo, seja qual for o laço que os roda: um inteiro de 1 a 8, padrão 1. Vale quando um laço aprovado com ele começa, então o `collie work config` mostra o limite em vigor. Qualquer outra chave em `bays` é erro ("chave desconhecida em 'bays' de collie-work.json: k (só maxChecks)").

## O bloco factory

O `factory` é lido com rigor: um campo desconhecido em qualquer nível é erro ("campo desconhecido '…' no perfil de fábrica"), e um bloco inválido faz o `collie work run` recusar, numa linha. Ele é aplicado a partir do commit base, nunca da árvore do agente.

| Chave | Tipo | Padrão | Notas |
|---|---|---|---|
| `version` | número | — | Obrigatório, `1`. |
| `static.architecture` | lista de comandos | `[]` | Até 50. |
| `static.ratchets` | lista de `{name, measure, baseline?}` | `[]` | Até 50. `name` no formato de área, `measure` um comando, `baseline` um caminho no repositório. Nomes não se repetem. |
| `verification.scenarios` | lista de `{area, command, timeout?}` | `[]` | Até 100. `timeout` de 1 a 600 s, padrão 120. Um cenário sai com 0 quando o comportamento vale; o `collie factory verify` o roda no sandbox e grava o resultado. |
| `review.personas` | lista de nomes | `[]` | Até 20, de `docs/fabrica/personas`, sem repetir. |
| `review.threshold` | `"blocker"` ou `"major"` | `"major"` | A partir de que gravidade um achado confirmado veta. |
| `review.callOwner` | booleano | `false` | |
| `guardrails.budgetSeconds` | inteiro, 60–86400 | `14400` | Padrão do `--budget`; acima do teto do laço, 43200, é limitado a ele. |
| `guardrails.maxTries` | inteiro, 1–10 | `3` | Padrão do `--tries`. |
| `guardrails.destructive` | lista de textos | `[]` | Até 50, 200 caracteres cada. Só aparece como aviso; não bloqueia nada. |
| `guardrails.land` | `"manual"` ou `"factory-paddock"` | `"manual"` | Mostrado, não imposto: o auto-land só roda com `work run --auto-land`. |
| `guardrails.autoLandPerDay` | inteiro, 1–20 | `3` | Lands por 24 h. |
| `autoland.ci` | comando | `scripts/ci/run-tests.sh` | O CI local que o auto-land roda. |
| `autoland.timeoutSeconds` | inteiro, 60–86400 | `1800` | |
| `prose.traps` | lista de ids | `[]` | Até 200 ids de memória, 8 caracteres hexadecimais minúsculos cada. |
| `land` | objeto | nenhum | Como uma baia aterrissa no cercado, abaixo. Ausente, o landing validado fica desligado. |

Um caminho de `baseline` precisa ser relativo, com até 200 caracteres, sem parte `..`, `.` ou vazia, e não pode apontar para `.git`, `.collie` nem para o `collie-work.json`.

Transformar um cercado em cercado fábrica (`collie paddock factory <nome> on`, só o dono) exige um perfil cujas camadas `static` e `judge` do doutor tenham nota 1 ou mais, commitado e fora do `.gitignore`. O `collie factory doctor` dá as notas.

```callout
kind: status
title: Prévia
body: "A fábrica e o auto-land são prévia desde a 0.2.0. Um auto-land é um merge `--no-ff` local: nunca faz push, nunca abre PR, nunca cria tag."
```

### factory.land

As regras para aterrissar uma **baia** (uma raia de trabalho dentro de um cercado, na sua própria branch) na base do cercado. São lidas do `collie-work.json` commitado no `HEAD` do **cercado**, nunca da baia: uma regra afrouxada dentro de uma baia só vale depois que essa baia aterrissou. O `collie bay land <nome>` roda o pré-check e nunca aterrissa; o clique do dono aterrissa, a não ser que a regra auto abaixo deixe.

| Chave | Tipo | Padrão | O que faz |
|---|---|---|---|
| `tests` | `"smoke"`, `"areas"` ou `{"command": "…"}` | `"smoke"` | O pré-check sobre o resultado do merge. `"areas"` roda as áreas dos arquivos alterados mais o `smoke`; o objeto roda um comando sozinho, não encadeado. `smoke` e `areas` pedem um `smoke` no primeiro nível ("factory.land.tests é 'smoke' mas o arquivo não define smoke"). |
| `areas` | lista de nomes de área | nenhum | Só com `tests: "areas"`: quais áreas, em vez das dos arquivos alterados. Até 20, cada uma precisa existir em `areas`. |
| `mode` | `"merge"`, `"squash"` ou `"rebase"` | `"merge"` | Como a baia entra na base. `"pr"` é recusado: é o botão "Abrir PR", não um modo de landing. |
| `base` | `"open"` ou `"protected"` | `"open"` | Com `"protected"` a base não recebe landing direto: a baia fica bloqueada com "esta base exige PR". |
| `auto` | objeto | nenhum | Os limites do dono para um landing sem clique. Ausente, todo landing pergunta. |
| `curator` | booleano | `false` | Um agente revisor que só pode perguntar. Sem `auto`, não tem efeito. |

Uma baia também fica bloqueada se a harness do cercado, avaliando `collie bay land <nome>`, responde `block` ou `ask` (um landing não pode perguntar).

#### auto

```json
"land": {
  "tests": "areas",
  "auto": {
    "maxFiles": 20,
    "maxLines": 800,
    "allowPaths": ["docs/**", "*.md"],
    "denyPaths": ["docs/legal/**"]
  },
  "curator": true
}
```

`maxFiles` (1 a 500) e `maxLines` (1 a 20000) são obrigatórios: um `auto` vazio nunca é "sem limite". O diff contado é a árvore do pré-check contra a árvore da base, sem detecção de renomeação, então é o que de fato entra.

| Chave | Limites |
|---|---|
| `allowPaths` | Até 40 globs. **Uma baia só aterrissa sozinha se todo caminho do diff bater com um.** Vazio, sempre pergunta. A primeira parte do glob precisa de um caractere literal e não pode ter `**`: nunca `**`, `*`, `*/**`, `.collie`, `.git` nem `collie-work.json`. `docs/**` e `*.md` servem. |
| `denyPaths` | Até 40 globs. Um caminho que bate sempre pergunta. |

Os globs são relativos ao repositório, até 200 caracteres, sem `/`, `~` ou `$` no início, sem componente `..`, sem barra invertida e sem repetição; `**` atravessa `/`, `*` e `?` não; a caixa é ignorada. Não ponha testes, scripts, `Package.swift` nem arquivos de build em `allowPaths`: o pré-check roda a cópia que a própria baia tem deles, e isso aceita que uma baia reescreva o seu check.

Pergunta sempre, não importa o que as listas digam, para o `collie-work.json` ou qualquer coisa em `.collie/`, um link simbólico, um submódulo (ou o `.gitmodules`) e um arquivo binário (que conta como acima de `maxLines`).

A regra só vale depois que **você a fixa**: Preferências › Laços, "Baias que aterrissam sozinhas", "Fixar regra mostrada". A fixação é um hash de tudo que o landing lê: todo o `factory.land`, o `smoke` e as `areas`. Mude qualquer um e as baias voltam a perguntar, com "a regra auto do collie-work.json mudou depois de fixada pelo dono", até você fixar de novo. Uma regra não fixada ou mudada nunca chega ao curador.

Com `curator: true` e uma regra fixada que passou, um agente lê o diff (uma cópia somente leitura, 300 s) atrás de segredos, mudanças de release ou de CI, apagamento em massa, mudanças de sandbox ou de harness, dependências novas e migrações. Ele pode transformar um `auto` em pergunta, com uma linha por preocupação; nunca pode afrouxar. Qualquer falha do curador é uma pergunta.

## Qual valor vence

No `work run`, uma flag explícita vence o perfil, e o perfil vence o padrão embutido. O `collie work status` diz de onde veio cada valor: "flag", "perfil" ou "padrão".

| Ajuste | Ordem |
|---|---|
| Portão, pré-check | `--gate` / `--precheck`, depois `gate` / `precheck` |
| Tentativas | `--tries`, depois `guardrails.maxTries`, depois 3 |
| Orçamento | `--budget`, depois `guardrails.budgetSeconds` (até 43200), depois 14400 |
| Revisão | `--review` ou `--no-review`, depois `factory.review` |

## Como o laço lê o arquivo

```steps
items:
  - title: Do commit
    result: "O `work run` lê o `collie-work.json` do `HEAD`. O arquivo precisa ser comum (não um link), com até 16 KB."
  - title: Mudanças não commitadas
    result: "\"aviso: collie-work.json tem mudanças não commitadas; o laço usa a versão do commit (HEAD), sem elas\""
  - title: Inválido fora da fábrica
    result: "Um aviso, e o laço roda com os padrões embutidos."
  - title: Bloco factory inválido
    result: "O `work run` recusa."
  - title: Uma tentativa edita o arquivo
    result: "A tentativa não é julgada (\"alterou collie-work.json\"), a não ser que o spec da tarefa cite o arquivo."
```

## collie work config

O `collie work config` mostra no que o arquivo da árvore de trabalho resulta e não roda nada. Ele imprime o caminho, os comandos `gate`, `precheck`, `smoke` e `full` ("(não definido)" quando faltam), cada área como o check completo em que ela vira e os avisos; depois, "Só leitura: nenhum comando do arquivo foi executado." Também lista a harness em vigor (a base, com o commit de onde veio, não a da árvore de trabalho), a linha de `bays.maxChecks` e "limite de checks da máquina em vigor: N ao mesmo tempo". Não mostra `fields` nem `factory`. Com `--json`, as chaves são `output`, `exists`, `source`, `path`, `warnings`, `areas`, `gate`, `precheck`, `smoke`, `full`, `harness` e `maxChecks`. Sem arquivo: "nenhum collie-work.json neste projeto".

## Erros

| Caso | Mensagem |
|---|---|
| Mais de 16 KB | `collie-work.json tem N bytes; o limite é 16 KB` |
| Não é JSON | `collie-work.json não é JSON válido` |
| Não é objeto | `collie-work.json precisa ser um objeto JSON ({ ... })` |
| Versão errada | `collie-work.json tem version V; só a version 1 é aceita` |
| Comando longo demais | `o comando 'k' tem N caracteres; o limite é 1000` |
| Caractere de controle | `o comando 'k' tem caractere de controle (quebra de linha, tab, NUL...)` |
| Comando vazio | `o comando 'k' está vazio` |
| `;`, `\|\|`, `#`, `&` no smoke ou numa área | `o comando 'k' tem 'T', que muda o sentido do check montado (área && smoke); ponha isso num script do projeto e chame o script` |
| Nome de área inválido | `nome de área inválido 'n': use a-z, 0-9 e '-', de 1 a 40 caracteres` |
| Área desconhecida | `área 'n' não existe em collie-work.json; existem: …` |
| `bays.maxChecks` fora da faixa | `'bays.maxChecks' em collie-work.json é N; use de 1 a 8` |
| `factory.land` sem `smoke` | `factory.land.tests é 'smoke' mas o arquivo não define smoke` |
| Entrada inválida em `allowPaths` | `'g' em 'factory.land.auto.allowPaths[i]' não pode valer como allowPaths: …` |
| `fields.max` fora da faixa | `'fields.max' em collie-work.json é N; use de 1 a 8` |
| Um link | `collie-work.json é um link simbólico; só um arquivo regular é lido` |

## Pontos de partida

Em `docs/fabrica/modelos/`, no repositório do Collie, há perfis para Swift, Node e Python, cada um com um script de `gate`, um `precheck`, um `smoke`, uma área e um bloco de fábrica. A skill de Pastor `factory-init` escolhe um para a sua stack.

## Veja também

- [Laço](/pt/docs/features/loop): o que o portão e o check julgam.
- [Fábrica](/pt/docs/features/factory): o doutor, a revisão e o auto-land.
- [Harness](/pt/docs/features/harness): as camadas e os modos por trás da chave `harness`.
- [Referência da CLI](/pt/docs/reference/cli): `work run`, `work task add`, `work config`.
