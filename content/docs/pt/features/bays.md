---
title: "Baias"
description: "Uma worktree longa dentro do cercado, com aba, laço e landing validado próprios; PR só quando você manda (prévia)."
---

Uma baia é uma segunda worktree dentro de um [cercado](/pt/docs/concepts/paddocks-and-worktrees), para um trabalho que
dura: uma feature, um bug, um relatório. Tem branch própria (`collie/bay/<nome>`), agentes próprios, aba própria no canvas
e laço próprio. O trabalho volta para a branch do cercado por um **landing** que testa o resultado exato antes de mover
qualquer coisa.

Use uma baia quando dois esforços precisam andar lado a lado no mesmo cercado e cada um pede mais que um agente rápido.
Para a worktree curta de um agente, veja [fields](/pt/docs/features/fields); para esforços que nunca dividem uma base, um
cercado para cada.

## Baia, field ou agente comum

| | Agente comum | [Field](/pt/docs/features/fields) | Baia |
|---|---|---|---|
| Worktree | a do cercado | a de um terminal, `field-<nome>` | uma longa, `bay-<nome>` |
| Agentes nela | quaisquer | um | vários, e um Pastor |
| Laço | o do cercado | nenhum próprio | o dela, um por baia |
| Volta por | nada a integrar | `field land` / `ask --check` | landing validado, ou um PR |
| Criada por | `summon` | `summon --field` | `bay new` |

A folha "Nova baia" do app mostra os três lado a lado.

## Como se conecta

Uma baia é uma worktree do repositório do cercado em `<repo>/.collie/paddocks/bay-<nome>`, cortada do HEAD do cercado (ou
de `--from <ref>`). Precisa de um cercado git, não de um cercado de pasta. Os terminais dela rodam no
[sandbox](/pt/docs/features/sandbox) estrito da baia: gravam a árvore dela e `collie/bay/<nome>`, e o cercado e as outras
baias ficam fechados. A baia divide a [memória](/pt/docs/features/memory) do cercado. O laço dela é o
[laço](/pt/docs/features/loop#numa-baia) rodando na worktree da baia, e o landing lê uma regra do bloco
[factory](/pt/docs/features/factory) do [`collie-work.json`](/pt/docs/reference/collie-work-json).

## Criar e trabalhar nela

```steps
items:
  - title: Criar a baia
    command: collie bay new relatorio --from main
    result: "Uma worktree `.collie/paddocks/bay-relatorio`, branch `collie/bay/relatorio`, estado ativa. No app: \"Nova baia…\" no ⌘K ou a folha."
  - title: Convocar um agente nela
    command: collie summon redator --bay relatorio "escreva o relatório mensal"
    result: O terminal do agente nasce na worktree da baia, no sandbox, e a divide com os outros terminais dela.
  - title: Ver onde está
    command: collie bay list
    result: Cada baia com branch, estado, commits além da base e terminais abertos.
```

O nome usa `a-z`, `0-9` e `-`, até 40 caracteres, um por repositório, e nunca um que um field ou uma faixa já tenha.
`bay new`, `list`, `get`, `drop`, `ready`, `land` e `cancel` são comandos da CLI do Pastor do cercado; não estão no MCP.
Só um Pastor cria baia no próprio cercado; você cria uma no app.

`--bay` é recusado com `--field` ou `--no-field`, `--paddock`, `--cwd` ou `--shepherd`, sem o sandbox de terminais, para
baia de outro cercado, para uma que não existe (o `summon` nunca cria baia), e para uma sendo descartada ou cuja pasta
não é mais a worktree dela. Um cercado com baias não pode ser excluído: descarte-as antes.

## Abas e canvas por baia

Assim que um cercado tem uma baia, o canvas ganha uma barra de abas: **Todos**, **Cercado · base** e uma aba por baia. A
aba de uma baia mostra só os terminais dela e os painéis que eles abriram; **Cercado · base** mostra o Pastor, os agentes
dele e o laço do cercado; **Todos** mostra tudo. A aba diz "2 agentes", ou o estado da baia quando ela não está ativa. Um
ponto marca a aba em que algo espera por você (um cartão, um pedido, um agente que precisa de você). A barra lateral tem as
mesmas baias, cada uma com a própria árvore de agentes, e o ⌘K vai até uma baia.

Sob as abas, uma barra mostra nome, chip de estado, branch, commits à frente, número de agentes e quatro botões:
**Aterrissar…**, **Abrir PR**, **Novo agente nesta baia** e **Descartar baia** (um segundo clique em "Confirmar
descarte"; um patch do trabalho fica guardado).

```callout
kind: note
title: Aterrissar… e Abrir PR nesta versão
body: "No app, os botões **Aterrissar…** e **Abrir PR** aparecem mas ficam desligados (a dica diz \"chega na próxima onda\"). O lado do daemon existe: você o alcança com `collie admin bay …` num terminal comum, fora do Collie. Os dois estão descritos abaixo."
```

## Os estados

| Estado (chip) | Na CLI | Significado |
|---|---|---|
| ativa | `ativo` | Os agentes trabalham; nada pedido ainda. |
| pronta | `pronto` | Marcada para aterrissar. Um pre-check guardado e, se ele pediu, um cartão esperam aqui. |
| verificando | `verificando` | Um pre-check ou um landing está rodando. |
| bloqueada | `bloqueado` | A última tentativa parou por um motivo mostrado na barra, com o que fazer. |
| aguardando PR | `aguardandoPR` | A branch foi publicada; espera o PR ser mergeado. |
| aterrissada | `aterrissado` | Na branch do cercado. Final. |
| descartada | `descartado` | Final. |

Um estado que esta versão não conhece (de uma versão mais nova) é lido como ativa; a baia fica.

## Aterrissar uma baia

Um landing integra a baia na **branch do cercado**, localmente. Nunca faz push. Para ligá-lo, acrescente `factory.land` ao
`collie-work.json` commitado no HEAD do cercado; sem isso o landing responde "landing validado desligado". A regra é sempre
lida desse commit, nunca da baia: uma regra afrouxada dentro de uma baia só vale depois que ela aterrissou.

```json collie-work.json
{
  "version": 1,
  "smoke": "npm test",
  "factory": {
    "version": 1,
    "land": {
      "tests": "smoke",
      "mode": "merge",
      "base": "open",
      "auto": { "maxFiles": 10, "maxLines": 300, "allowPaths": ["docs/**", "src/content/**"], "denyPaths": ["src/auth/**"] },
      "curator": true
    }
  }
}
```

`tests` é `"smoke"` (o `smoke` da base, o padrão), `"areas"` (as áreas que os arquivos mudados tocam, mais o `smoke`) ou
`{"command": "…"}`. `mode` é `merge` (o padrão), `squash` ou `rebase`; `pr` é recusado, porque é o botão "Abrir PR".
`base: "protected"` diz que a base não aceita landing direto.

```steps
items:
  - title: Marcar pronta (Pastor)
    command: collie bay ready relatorio
    result: De ativa ou bloqueada para pronta.
  - title: Verificar (Pastor)
    command: collie bay land relatorio
    result: "Um pre-check numa worktree temporária. Verde: a baia aterrissa sozinha só se a regra permitir; senão espera você, com um cartão."
  - title: Aterrissar (você)
    command: collie admin bay land relatorio --paddock <id-do-cercado>
    result: Usa o pre-check guardado se ele ainda vale para a mesma base e o mesmo head, senão roda outro, e aterrissa. Sem regra de risco, sem curador.
```

### O pre-check

Roda numa worktree desanexada do daemon no commit do HEAD do cercado, e sempre a remove: a sua árvore e a da baia nunca são
tocadas. Aplica o mesmo `mode` do landing (um conflito bloqueia, com os arquivos), roda os testes (até 1800 s) e, se
passam, grava o par: commit da base, head da baia, hash da árvore do resultado, modo e comando. O que não foi commitado na
baia não entra no resultado. Sem commit além da base, nada aterrissa e a baia volta para pronta. Os testes ocupam um dos
slots de check da máquina, `bays.maxChecks` no `collie-work.json` (1 a 8, padrão 1), divididos com os checks do laço.

Antes do pre-check, dois portões: a [harness](/pt/docs/features/harness) do cercado pode recusar o comando
`collie bay land <nome>` (bloqueada por `harness`), e uma base `protected` bloqueia com "esta base exige PR".

### Quando aterrissa sozinha

Depois de um pre-check verde, o `bay land` do Pastor decide por uma regra fixa; na dúvida, pergunta a você. Só aterrissa
sem você quando **todas** estas valem:

- `factory.land.auto` existe com `maxFiles` (1 a 500) e `maxLines` (1 a 20000), os dois obrigatórios.
- Todo caminho que o resultado traz casa com `allowPaths`; sem nenhum listado, todo landing pergunta.
- O resultado está dentro dos limites, medido como a árvore do pre-check contra a árvore da base, igual em todo modo.
- Nenhum caminho casa com `denyPaths`, e nenhum é do próprio Collie (`collie-work.json` na raiz, qualquer coisa sob
  `.collie/`), um symlink, um submódulo (ou `.gitmodules`) ou um binário: esses sempre perguntam.
- Você **fixou** a regra: Preferências › "Laços" › "Baias que aterrissam sozinhas" › "Fixar regra mostrada". Se a regra do
  arquivo mudar depois, toda baia volta a perguntar até você fixar de novo. A fixação cobre tudo que o landing lê do
  arquivo, não só o `auto`.
- Com `curator: true`, o curador também aprova.

Uma entrada de `allowPaths` precisa de um caractere literal na primeira parte e de nenhum `**` ali; nunca `**`, `*`, a raiz
inteira, `.collie`, `.git` ou `collie-work.json`. `*` e `?` não atravessam `/`, `**` atravessa, e `dir/**` também casa com
o próprio `dir`. O pre-check roda os scripts e testes da própria baia, então liste só caminhos de conteúdo (`docs/**`):
listar `Package.swift`, `Tests/**` ou `scripts/**` aceita que uma baia reescreva o próprio check.

O **curador** é um agente novo que lê o diff do landing numa cópia só de leitura, sem repositório e sem comando, com limite
de 300 s. Só pode perguntar: qualquer falha, resposta vazia ou inválida, ou um reject pergunta a você. Só é chamado quando
a regra sozinha disse "auto".

Quando pergunta, a baia fica pronta e o app e `collie admin bay cards` mostram um cartão com até 12 motivos, o mais forte
primeiro (um symlink, depois um submódulo, um caminho do Collie, um caminho negado ou não permitido, limites, binários, o
curador). O cartão é preso a um head: responda com `collie admin bay answer relatorio --paddock <id> --card <id> --allow`
para aterrissar exatamente esse par, ou `--deny` para soltar o cartão. Um commit depois do cartão o anula.

### O landing

O seu land espera até 10 minutos o cercado ficar livre: árvore limpa, ninguém mais trabalhando nele, e o integrador do
cercado, o mesmo que [fields](/pt/docs/features/fields#integrar-descartar-e-dispensar) e o laço usam. Depois reaplica o
merge e o mantém **só se a árvore for a que o pre-check testou**; o portão não roda de novo, o hash é a prova. Se a base
andou nesse meio-tempo, roda o pre-check outra vez, até duas vezes, e então bloqueia `base-mudou`. A branch e a worktree
da baia ficam; descartá-las é com você.

| Bloqueio | O que aconteceu | O que fazer |
|---|---|---|
| `conflito` | O merge conflita nestes arquivos. | Faça o merge da base na baia e peça de novo; o Collie não resolve conflito. |
| `testes` | Os testes do landing falharam ou estouraram o tempo. | Corrija na baia. |
| `base-mudou` | A base mudou várias vezes. | Peça de novo. |
| `integrador-ocupado` | O cercado ficou ocupado além de 10 minutos. | Peça de novo quando acabar. |
| `base-suja` | A árvore do cercado tem mudança não commitada. | Commite ou descarte; o Collie nunca mexe nela. |
| `base-protegida` | `base: protected`, ou o servidor recusou o push. | Use Abrir PR. |
| `harness` | A harness do cercado recusa o land. | Mude a regra ou aterrisse à mão. |
| `land-interrompido` | Um landing foi cortado com o commit já na base e não pôde ser desfeito. | Veja `git log` no cercado, desfaça ou mantenha, e marque a baia pronta. |

Se o daemon morre no meio de um landing, um marcador deixa o próximo start desfazê-lo; quando não dá, a árvore do cercado
fica como está.

## Abrir um PR (prévia)

```steps
items:
  - title: Publicar a branch (você)
    command: collie admin bay pr relatorio --paddock <id-do-cercado>
    result: "Só `collie/bay/relatorio` vai para o remoto; a baia vira `aguardando PR` e o resultado mostra onde o PR é aberto."
  - title: Mergear no host
    result: Com merge ou rebase-merge. Um squash não deixa o commit na base.
  - title: Avisar o Collie
    command: collie admin bay pr-check relatorio --paddock <id-do-cercado>
    result: Marca a baia aterrissada quando a base já tem o commit publicado; senão diz isso e segue esperando.
```

O push é um comando só: `git push <remoto> refs/heads/<branch>:refs/heads/<branch>`, pelo git do próprio daemon, na pasta do
cercado. O remoto é `origin`, ou o único que existir; nunca um que você nomeie. Nenhum outro refspec, nem `-u`, `--force`,
`--tags` ou `--no-verify`, e `push.followTags` e submódulos ficam desligados. **Nenhum hook roda**, nem o de
`<repo>/.git/hooks`: esses atalhos rodam o que a árvore do projeto manda, que um agente pode editar, e este push roda fora
do sandbox com as suas credenciais. Se o repositório tem um hook `pre-push` ou `reference-transaction`, ou um
`core.hooksPath`, o resultado avisa que os hooks não rodaram; rode-os você antes de publicar. Não usa `gh` e roda com as
suas próprias credenciais do git. A URL do host para abrir o pull request aparece para GitHub, GitLab e Azure DevOps, e a
página do repositório para outro host. Um servidor que recusa uma branch protegida deixa a baia `bloqueada` com
`base-protegida`, e uma credencial na saída do remoto é ocultada.

Pede uma baia pronta, bloqueada ou aguardando PR com pelo menos um commit além da base, e recusa uma baia ativa,
verificando, aterrissada ou descartada, ou com um landing interrompido. O `pr-check` busca o alvo do PR numa ref privada
(`refs/collie/pr-base/…`, apagada depois) e aceita o commit publicado como ancestral ou, no rebase-merge, como commits
equivalentes por `git cherry`. Num squash use `collie admin bay merged <nome> --paddock <id>`: sua palavra, sem rede.
Nada vigia em segundo plano, e commits feitos depois do push nunca contam como mergeados.

## Laço numa baia

Um Pastor que está numa baia roda `collie work run` na worktree da baia. O laço e o trabalho pertencem a esse contexto,
então o laço do cercado e um por baia rodam lado a lado. Veja [o laço](/pt/docs/features/loop#numa-baia).

## Descartar uma baia

`collie bay drop <nome> [--keep-branch]` (ou "Descartar baia") dispensa os terminais da baia e o que eles convocaram, grava
o que não foi commitado em `<raiz>/bays/<nome>-wip.patch` e, sem `--keep-branch`, os commits em `<raiz>/bays/<nome>-<n>.patch`,
e remove a worktree e a branch. Se um patch não pode ser gravado o descarte é recusado e nada se perde. Um pre-check em
curso é cancelado antes; o descarte é recusado enquanto um push ou um summon na baia está em andamento.

## Armadilhas

- Uma baia `pronta` com cartão não foi aterrissada. O clique do dono, ou `--allow`, é que aterrissa.
- Duas baias que mexem nos mesmos arquivos conflitam no segundo landing. Divida por área, ou aterrisse a primeira e faça
  o merge da base na segunda.
- O primeiro build de uma baia é frio: a worktree não tem pasta de build.
- Testes que leem os scripts da própria baia se julgam sozinhos: mantenha `allowPaths` em conteúdo.
