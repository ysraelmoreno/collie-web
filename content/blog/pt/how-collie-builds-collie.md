---
title: "Check verde não basta: como o Collie constrói o Collie"
date: 2026-11-29
summary: "Hoje os agentes escrevem quase todo o Collie. O que torna isso seguro não é o agente: é a spec, um check que começa vermelho, a revisão por personas e uma revisão independente repetida até uma rodada não achar nada grave. Um caso real, com os bugs que os checks verdes deixaram passar."
draft: false
---

Um agente de código entrega código que compila, um teste verde e uma explicação convincente. Nada disso prova que o código está certo.

A gente constrói o Collie com o Collie, então convive com isso todo dia. Este post é sobre o que colocamos em volta do agente para confiar no que ele entrega, contado por um trabalho real: três bugs graves que todos os checks aprovaram, e a correção de um deles que também estava errada.

```callout
kind: note
title: Relato de uso, não benchmark
body: Tudo aqui vem do nosso repositório e do histórico do git. Nada foi medido em condições controladas.
```

## A correção que parecia certa

O trabalho era um recurso novo: o dono publica o trabalho de um agente como pull request com um comando. O agente trabalha numa worktree isolada, dentro de um sandbox. O comando do dono roda o `git push` como o dono, com as chaves do dono.

Um revisor independente leu a primeira versão e reportou um **major**: o push rodava os hooks do git do repositório. Num repositório com `core.hooksPath=.husky`, o agente podia editar `.husky/pre-push`, e o push do dono executaria esse arquivo fora do sandbox, com acesso a chaves e credenciais.

A correção parecia razoável: rodar só os hooks da pasta `hooks` do próprio repositório, dentro do `.git`, onde o agente não escreve. Os checks passaram.

A segunda rodada de revisão achou o furo. As ferramentas que as pessoas usam de verdade (pre-commit, lefthook, husky v4) instalam um pequeno script fixo exatamente nessa pasta. E esse script lê a configuração da working tree, que o agente escreve. O hook estava num lugar seguro, mas o que ele executava vinha do agente.

A correção certa foi mais simples e mais radical: **o push do dono nunca executa hooks do repositório.** Ele faz o push com `core.hooksPath=/dev/null` e avisa o dono quando o repositório tinha hooks que ficaram de fora.

```callout
kind: warning
title: A lição
body: "Segurança que depende de onde o arquivo está não é barreira se o que ele executa vem de outro lugar. Uma decisão de segurança tem de ficar fora do alcance do agente: uma lista de permissão fixada pelo dono, não uma lista de bloqueio no repositório."
```

## A fábrica, em quatro peças

O [post sobre fábrica de software](/pt/blog/software-factory) explica o porquê. Aqui está como ela roda no nosso próprio repositório.

### 1. Uma spec por tarefa

Cada tarefa tem um arquivo de spec: o problema, o que construir, os critérios de aceite e o que não fazer. O agente nunca escreve o próprio critério de aceite.

### 2. Um check que começa vermelho

O check é um script fixo, escrito antes do trabalho. Ele exige uma suíte de testes que ainda não existe, com um número mínimo de testes. Assim, "um filtro que não casa nenhum teste" não passa como verde, e o agente não consegue marcar a tarefa como feita sem escrever os testes.

### 3. O laço

`collie work run` roda as tarefas em sequência, sem ninguém no meio, com teto de tentativas e um portão (lint, arquitetura). Tarefa que não passa é adiada, não forçada. Uma tarefa adiada é descartada e refeita como spec nova, já com as restrições que a revisão apontou.

### 4. Revisão por personas, dentro do laço

Cada tentativa recebe cinco leituras de agentes novos: correção, concorrência, segurança, simplicidade e testes. Qualquer um pode vetar com um achado `major` confirmado.

```steps
items:
  - title: Spec
    result: Problema, critérios de aceite, o que não fazer.
  - title: Check que começa vermelho
    result: Script fixo; exige testes que ainda não existem.
  - title: Laço
    command: collie work run --review
    result: Tentativas com teto, portão e revisão por personas.
  - title: Revisão independente, em rodadas
    result: Revisores só leitura reportam só majors, até uma rodada não achar nenhum.
  - title: O dono faz o merge
    result: Nada sai da máquina sem um OK.
```

## A revisão fora do laço

A revisão por personas vê uma tentativa de cada vez. Ela não vê o que uma leva inteira de trabalho faz junta. Por isso, depois de cada leva, rodamos uma revisão independente.

- Revisores só leitura, cada um no próprio terminal, cada um com um foco: execução fora do sandbox, máscara de segredos, o fluxo de ponta a ponta.
- Eles só reportam **majors**, com arquivo, linha e um cenário concreto. Se não acharem nenhum, respondem "sem majors".
- Repetimos a rodada até uma voltar sem major. Os revisores não escrevem nada. As correções voltam para o laço como specs novas.

A regra: quem revisa não escreveu o código e não herda a convicção de quem escreveu.

## Três rodadas, em números

Esse trabalho tinha quatro tarefas. A revisão independente rodou três vezes.

```stats
items:
  - value: 3
    label: Majors na rodada 1
    note: Todos os checks estavam verdes
  - value: 1
    label: Majors na rodada 2
    note: A própria correção do hook
  - value: 0
    label: Majors na rodada 3
    note: Só então a leva é dada como fechada
```

A rodada 1 achou o hook acima, e mais dois:

- **Uma expressão regular que podia travar o serviço.** O padrão que esconde credenciais na saída do push tinha custo quadrático: uns 110 segundos para 64 mil caracteres. Uma linha longa de um servidor hostil travaria o serviço inteiro do Collie (terminais, o app, as ferramentas dos agentes) por minutos, a cada push. A correção corta o texto antes de qualquer busca e usa um varredor linear. Agora um teste falha se uma linha de 128 mil caracteres levar mais de um segundo.
- **Um marcador esquecido.** Publicar o PR de um trabalho cujo land tinha sido interrompido deixava um marcador no disco. Um reinício podia então resetar o branch base do dono.

Cada correção voltou ao laço como spec própria, com o próprio check que começa vermelho. Todas menos uma passaram na primeira tentativa.

## Limites e custos

```callout
kind: warning
title: O que isto não resolve
body: Revisão em rodadas custa tokens e tempo. E um check só garante o que a spec pede.
```

- **Custa mais.** Cada rodada de revisão multiplica o que o trabalho gasta.
- **Spec fraca dá check fraco.** A fábrica julga contra a spec, então uma spec que erra o ponto deixa o erro passar, verde.
- **Os revisores também são modelos.** Já vimos alarme falso e achado só "plausível". Por isso só aceitamos major com cenário concreto.
- **O dono ainda decide** merge, release e push, e tudo o mais que sai da máquina. O laço nunca faz push.
- **O mundo real ainda é conferido à mão.** Algumas coisas, como um proxy e o certificado dele num Mac de verdade, hoje só uma pessoa verifica.

## Onde o Collie aparece

| Peça                     | No Collie                                                                       |
| ------------------------ | ------------------------------------------------------------------------------- |
| Laço sem ninguém no meio | `collie work run`, tarefas com spec, check e `--needs`                          |
| Revisão por personas     | `--review`, veto a partir de um major confirmado                                |
| Revisão independente     | terminais só leitura com `collie summon`, lidos com `collie check`              |
| Isolamento               | um cercado (git worktree) por trabalho, e o sandbox                             |
| Memória                  | `collie memory save` e `search`: a lição vira memória que o próximo agente cita |
| Controle do dono         | push, tag e release só com OK                                                   |

```callout
kind: status
title: Onde cada peça está
body: "Tudo desta história sai no [Collie 1.0](/pt/changelog#v1.0.0): o laço, a revisão por personas e os cercados, e o pull request do dono como prévia (`collie admin bay pr`)."
```

Veja também: [Uma fábrica de software em que dá para confiar](/pt/blog/software-factory), [Laço](/pt/features/loop), [Memória](/pt/features/memory).
