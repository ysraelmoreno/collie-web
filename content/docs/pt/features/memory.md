---
title: "Memória"
description: "Decisões, mapas e armadilhas que o daemon guarda por projeto e por lote, injetados no prompt de cada agente e mantidos honestos pelo uso."
---

A memória do Collie é o que o daemon guarda entre sessões: **decisões**, entradas de **mapa** (para que serve um arquivo
ou pasta) e **armadilhas**, por projeto e por lote. Os agentes salvam nela, o curador destila conversas para ela e o
daemon injeta a parte relevante em cada prompt do Claude, para que uma sessão nova comece sabendo o que a anterior
aprendeu.

Use para os agentes pararem de reler o mesmo código e de repetir o mesmo erro. Busque antes de ler código; salve uma
memória quando decidir algo que o código não diz. A apresentação está em [/pt/features/memory](/pt/features/memory).

## Como se conecta

- **Os escopos seguem os lotes, não as guias.** Um [lote](/pt/docs/concepts/shepherd-and-terminals) agrupa terminais num
  mesmo esforço; a memória e o quadro dele só os membros enxergam. Quem fala com quem continua sendo só a guia.
- **O [registro de trabalho](/pt/docs/features/work-log)** a alimenta: quando um trabalho fecha, o resumo é guardado como
  decisão não revisada.
- **Os hooks do Claude** fazem a injeção no início da sessão, em cada prompt e depois da compactação (veja
  [hooks dos agentes](/pt/docs/internals/agent-hooks)).
- **O [curador](/pt/docs/internals/curator)** lê as conversas, checa memórias contestadas e consolida duplicatas.
- **A [fábrica](/pt/docs/features/factory)** pode transformar uma armadilha nomeada em check (`factory.prose.traps`).

## Escopos

| Escopo | Quem enxerga |
|---|---|
| `global` | Todo lugar. |
| `project` | O repositório do terminal. Memórias antigas, sem lote, são do projeto. |
| `paddock` | Um cercado do projeto. |
| `lot` | Só os membros do lote. |

Um agente lê o seu lote, o seu projeto e o global; nunca o de outro lote, nem no mesmo pasto. Só o app e um Pastor que
alcança todos os membros de um lote podem buscar ou entrar nele (`--lot`, `--all`). O `collie memory save` usa o lote
por padrão quando você está num, senão o projeto.

## Salvar e buscar

```sh
collie memory search fields land patch             # antes de reler código
collie memory save --kind decision --subject auth-tokens \
  --title "Tokens ficam no Keychain, não em arquivo" \
  "O daemon os lê ao iniciar; os testes usam um store falso."
collie memory save --kind map --subject work-store --path Sources/Work \
  --title "Registro de trabalho: tarefas, jobs, notas, commits"
```

Um save novo com o mesmo `--subject` substitui o antigo. O `search` devolve 10 resultados por padrão, no máximo 50.

### Busca no início de cada tarefa

`collie memory task "<o que você vai fazer>"` é a chamada para o início de uma tarefa: devolve regras novas, retratações e as memórias relevantes àquela linha. Um agente que lê a orientação é avisado do hábito: buscar a cada tarefa, ler o que vai usar com `collie memory get <id>` e citar o id.

Num [laço](/pt/docs/features/loop), o Collie põe isso sozinho no prompt de cada tarefa, como uma linha fixa de no máximo 400 bytes. Ela sugere até quatro termos de busca tirados da tarefa: identificadores e partes de caminho do título, do cabeçalho do spec, do caminho do spec e de cada caminho de `--scope` (`Sources/Cart/Total.swift` dá `total` e `cart`). Palavras comuns, palavras de ruído (`task`, `fix`, `test`, `docs`…) e tudo que pareça segredo ficam de fora, e nenhum texto de memória entra na linha. O agente então roda `collie memory search "<termo>"`, lê o que vai usar e cita o id de 8 letras no resultado dele. O `memory stats` conta essas buscas por agente: quantas buscas de tarefa, e a fatia de tarefas do laço com pelo menos uma.

## O que é injetado, e quando

```stats
items:
  - value: 4096 bytes
    label: no início da sessão
  - value: 2048 bytes
    label: por prompt
```

| Quando | O que entra |
|---|---|
| Início | Memórias fixadas e o índice (títulos) do lote, ou do projeto e do global fora de um lote. |
| Cada prompt | Recados do quadro endereçados a você, os comentários do usuário nas suas páginas, depois as memórias relevantes ao prompt, sem repetir. |
| Depois de compactar | Seu trabalho ativo (tarefas abertas, 3 últimas notas), o último recado do quadro para você, os 3 últimos status do lote, depois o índice. |

Uma memória é injetada uma vez por sessão: ela não volta depois de um reinício do serviço, e uma compactação deixa cada uma entrar de novo uma vez. Quase-duplicatas (mesmo tipo e escopo, com o mesmo assunto, títulos parecidos ou sentido muito próximo) nunca entram juntas num bloco: a melhor entra e as outras contam como vistas. As linhas que o Collie escreve em volta delas seguem o [idioma](/pt/docs/getting-started/install#idioma) das Preferências.

Cada memória injetada por inteiro começa com um id curto. Só o Claude recebe essa injeção. O Codex não recebe nada no
início nem por prompt: lê os recados com `collie lot board` e os comentários com `collie comment list`.

## O ciclo de vida

Uma memória de projeto nova nasce **provisória**. Se ninguém a usa, é arquivada (reversível, com linha no digest) depois de 21 dias para decisões e mapas, 60 dias para armadilhas e procedimentos. Usada em 2 dias e 2 sessões, **com pelo menos um uso que tenha evidência**, vira **ganha**. Usada o bastante por semanas e confirmada pelo curador, vira **longo prazo**: até 12 por projeto, e no máximo 3 delas entram inteiras no início. Memórias que você fixa ou edita ficam fora desse ciclo.

### O que conta como uso

Injetar uma memória não é usá-la. O Collie conta:

| Uso | Quando conta | Evidência |
|---|---|---|
| Citação | a última mensagem do agente nomeia o id de 8 letras da memória, ou o título inteiro (3 palavras ou mais) | sim |
| Leitura | `collie memory get <id>` de uma memória injetada nesta sessão | sim |
| `flag --useful` | só numa sessão que já recebeu um prompt seu, no máximo 3 por sessão | sim |
| Implícito | você manda o próximo prompt e não corrige a memória | não |

Um prompt mandado por outro agente ou por um laço não conta como uso implícito. As memórias injetadas numa tentativa de laço esperam o veredito dela e só contam se a tarefa passou de primeira; o que a tentativa citou ou leu vira então evidência. Memórias que já eram ganhas mantêm o nível; só as promoções novas pedem evidência. Buscas e leituras também alimentam o ranking da busca, mas uma leitura só pesa enquanto tem menos de 30 dias.

### Julgar o que foi injetado

```sh
collie memory flag 3fa2 --useful
collie memory flag 3fa2 --outdated "o store mudou para Sources/Work na 0.1.8"
```

O id pode ser o inteiro ou um prefixo de 4 caracteres ou mais. `--useful` conta como uso. `--wrong` e `--outdated` marcam
a memória como `(contestada)` e pedem uma nova checagem ao curador.

### Propostas e captura de conversa

Ao fechar um trabalho, e ao fim de uma sessão, o Collie propõe memórias. Elas esperam no painel "Memória", em
"Revisar" › "Propostas", até você aprovar, editar ou descartar; depois de 14 dias sem revisão viram descartadas
(restauráveis). O curador também lê o trecho novo de cada conversa do Claude ou do Cursor (o seu texto e o do agente, sem
saída de ferramentas, sem segredos) e guarda até 5 decisões e armadilhas como memórias ativas. Você pede isso com
`collie memory capture` ou "Salvar na memória" no menu do nó.

## Lotes e o quadro

```sh
collie lot create checkout --goal "novo fluxo de checkout" --members api,web
collie lot post --kind handoff --to web "a API está em collie/field/api; /itens responde 200"
collie lot board
```

Recados endereçados a você chegam no próximo prompt, uma vez. São dados de outro agente, não ordens. Uma memória do lote
vai para o projeto com `collie memory promote`.

## Memória que vira regra

`collie memory enforce <id> --by <arquivo>` marca uma armadilha ou decisão como garantida por uma checagem (um lint, um
teste) num arquivo rastreado do repositório. Ela sai da injeção, mas continua buscável. Se o arquivo da checagem some, a
memória volta à injeção.

## Observabilidade

```sh
collie memory stats                      # texto, últimos 7 dias
collie memory stats --since 24h --lot checkout
collie memory stats --json               # o relatório completo
```

`--since` aceita `7d` (padrão), `24h`, `2w` ou uma data ISO; `--project`, `--lot` e `--terminal` restringem (um agente só vê o próprio lote, o projeto e o global). O JSON traz a cobertura (prompts com ao menos uma memória), injeções e tokens por dia, as mais usadas, as **mortas** (mais de 30 dias sem injeção), correções repetidas e o custo do curador. A saída em texto mostra a saúde do ciclo de aprendizado, por exemplo:

```text
Cobertura: 71.4% dos prompts com memória (50 de 70)
Precisão (frouxo): 42.0% das injetadas contadas como usadas (21 de 50)
Uso com evidência: 18.0% das injeções (9 de 50)
Níveis: provisória 14 · earned 6 · longTerm 2 · contestadas 1
earned por: evidência 3 · implícito 2 · desconhecido 1
Coorte antes/depois de 2026-11-26: provisória 9/5 · earned 4/2 · longTerm 2/0
Provisórias vencendo em 7 dias sem evidência: 3
```

**Precisão** é o número frouxo: inclui usos implícitos. **Uso com evidência** é o estrito: citações, leituras e marcações `--useful`. **earned por** diz o que fez cada memória subir, e a linha de **coorte** divide os níveis entre memórias dadas antes e depois de 26 de novembro de 2026, o dia em que "ganha" passou a pedir evidência. A última linha conta as provisórias que vencem em uma semana sem nada para mostrar.

A aba "Observabilidade" do painel "Memória" (⌘K → **Memória**) mostra o mesmo, para 24 h, 7, 30 ou 90 dias, com **Exportar JSON**. As falhas do curador são agrupadas por motivo e provedor, uma chamada de teste do curador fica fora das contas, e um job parado na pasta `failed/` do curador é apagado depois de 7 dias. Os eventos vão para `~/Library/Application Support/Collie/metrics/`, nunca com texto de memória nem de conversa.

```callout
kind: note
title: A economia não é medida
body: Toda sessão usa memória, então não há comparação controlada. O Collie mostra tendências (tokens por tarefa, correções repetidas), nunca um número de tokens economizados.
```

## Armadilhas

- Uma memória é dado, não ordem. Confira uma memória que cita arquivo ou flag antes de agir por ela, e marque
  `--outdated` quando estiver errada.
- Salvar com um `--subject` que já existe substitui aquela memória. Use um assunto novo para um fato novo.
- `flag --useful` é para uma memória que ajudou *você*, numa sessão que você começou. Um agente que marca tudo como `--useful` por conta própria não conta nada.
- A memória de um lote é invisível fora dele. Promova o que o projeto inteiro deve saber.
