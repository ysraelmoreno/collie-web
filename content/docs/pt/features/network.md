---
title: "Rede"
description: "Capture HTTP(S) de um emulador Android, do Simulador iOS, de um terminal do Collie ou, pelo app, do Mac inteiro, e responda requisições com regras de mapeamento que você aprova."
---

O painel **Rede** captura requisições HTTP(S): método, host, caminho, status, tamanho e tempo, com cabeçalhos e corpos de
cada uma. Ele também responde uma requisição no lugar do servidor: uma regra de mapeamento devolve uma resposta que você
escreveu, manda a requisição para outro destino ou corta a conexão, e o servidor nunca é chamado.

Use quando uma tela quebra e a causa provavelmente está numa requisição (um campo faltando, um 500, uma resposta lenta),
e quando você quer testar o app contra uma resposta que o backend ainda não dá. A visão geral está em
[/pt/features/network](/pt/features/network).

## Alvos de captura

Toda sessão de captura tem um **alvo**, nomeado por um id que você passa em `--target`. `collie network targets` lista o
que pode ser capturado agora, cada um como `{id, kind, label, state, reason?}`, sem ligar nada. `state` é `available`,
`attached` ou `unavailable`; quando indisponível, `reason` diz o passo para liberar.

| Alvo | Id | Como o tráfego chega | Quem liga |
|---|---|---|---|
| Emulador Android | `emulator-5554` | `adb reverse`, o proxy do emulador e a CA do Collie no aparelho | você no painel, ou um agente com guia até um painel Rede |
| Simulador iOS | `sim:<UDID>`, ou `sim:*` com `--all-sims` | o proxy do sistema do Mac mais a CA no keychain daquele simulador | um terminal com guia, ou você |
| Terminal do Collie | `term:<id>` | proxy e CA no ambiente do próprio terminal | `summon --net`, ou o próprio terminal |
| Mac inteiro ("host") | `host` | o proxy do sistema, só para os hosts que você permite | **só você, pelo app** |

`--target` substitui `--serial` em todo `collie network …`; para um emulador os dois são iguais, e passar dois diferentes
é recusado.

```sh
collie network targets                              # o que pode ser capturado agora
collie network attach --target emulator-5554
collie network attach --target sim:<UDID>           # um simulador ligado
collie network attach --all-sims                    # todos os simuladores ligados, alvo sim:*
collie network list --target term:<id> --limit 20
```

A cobertura muda por alvo. Nenhum vê o tráfego de apps que fixam o certificado (*certificate pinning*).

- **Emulador:** apps que respeitam o proxy do Android e confiam na CA de usuário.
- **Simulador:** `URLSession` e o que respeita o proxy do sistema. Sockets crus e SDKs que ignoram o proxy não aparecem.
- **Terminal:** `curl`, `npm`, `pip`, Node, Python, git e servidores de desenvolvimento. Binários que ignoram as variáveis
  de proxy (Java sem flags, alguns Go) não aparecem.
- **Host:** navegadores, apps Electron e `URLSession`, só nos hosts permitidos.

### Emulador Android

- **mitmproxy.** O proxy é o `mitmdump`, que não vem no bundle. Instale com `brew install --cask mitmproxy`, ou aponte
  `COLLIE_MITMDUMP` para o binário. Sem ele, o attach falha com "mitmdump not found".
- **Uma imagem que aceita root.** Só emuladores são capturados (serial começando com `emulator-`), não aparelhos físicos. A
  imagem precisa aceitar `adb root`: uma imagem "Google APIs" ou AOSP, ou o AVD `collie-lite`. Imagens com Google Play e
  builds de produção são recusadas, e o erro diz qual imagem usar. Veja [Dispositivos](/pt/docs/features/devices).

```callout
kind: warning
title: adb root reinicia o adbd
body: "Se o emulador ainda não era root, o `attach` roda `adb root`, que reinicia o adbd. Isso derruba todo `adb reverse` e encerra a sessão de tela de um painel Dispositivo aberto; o próximo a olhar começa uma nova."
```

### Simulador iOS

`attach --target sim:<UDID>` liga os proxies web e seguro do serviço de rede ativo do Mac (`networksetup`) em
`127.0.0.1:<porta>`, e confia na CA do Collie **só naquele simulador** (`simctl keychain add-root-cert`); nada entra no
keychain do Mac. O proxy do sistema é o do Mac, então todo app do Mac que o respeita passa por ele também, e os
simuladores o compartilham: com dois ou mais ligados, um único `sim:<UDID>` é recusado ("desligue os outros ou passe
--all-sims"), e `--all-sims` captura todos juntos, sem como separá-los.

O que estava configurado no proxy antes do primeiro attach fica num arquivo de estágio, então um daemon que caiu
restaura tudo ao iniciar. `detach --target sim:<UDID>` devolve o proxy; com `--purge` o keychain do simulador também é
zerado (isso remove a CA).

### Terminal do Collie

Um Pastor inicia um terminal já com a captura no ambiente:

```sh
collie summon web --net
```

O `--net` coloca `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY` e as variáveis do pacote de CA (`SSL_CERT_FILE`,
`NODE_EXTRA_CA_CERTS`, `REQUESTS_CA_BUNDLE`, `CURL_CA_BUNDLE`, `GIT_SSL_CAINFO`) no ambiente daquele terminal, com
`localhost` direto. Nada muda no Mac nem no keychain. O ambiente de um processo em execução não muda, então
`network attach --target term:<id>` num terminal que já roda é recusado ("reinicie o terminal com --net"); num que ainda
não está rodando, só o marca para iniciar com o proxy.

O terminal lê e mocka a **própria** sessão (`term:<seu id>`) sem precisar de guia até um painel Rede. Ele nunca alcança o
`term:` de outro terminal, e as regras dele morrem com ele.

### Mac inteiro (modo host)

O modo host manda o HTTP(S) do Mac inteiro pelo proxy do Collie, então carrega a senha e o token de todo app que faz uma
chamada. É só seu:

- **Só você, pelo app.** No painel, o chip **host** recebe uma allowlist ("hosts permitidos") e **Interceptar** liga.
  Terminal, Pastor ou MCP nunca ligam o `host`, nem o leem nem o mockam; para ler, o agente pede a você
  (`access request`).
- **A allowlist é obrigatória.** Globs separados por vírgula (`api.example.com,*.example.dev`), até 50. O `*` vale por
  parte de um rótulo e nunca cruza um ponto (`*.dev` casa `x.dev`, não `x.y.dev`); uma lista só de curingas é recusada.
  Todo outro host passa como túnel TCP: o TLS não é aberto e nada é gravado.
- **A CA entra no seu keychain de login.** Confiada só para SSL, com uma CA própria que nenhum outro alvo usa. O macOS pede
  confirmação e o Collie não contorna o pedido. Se você negar, a captura não liga e o painel mostra o passo: aceite o
  pedido e ligue de novo.
- **Um banner vermelho fica fixo.** Com o host ligado, o painel mostra "Interceptando o Mac inteiro" com os hosts
  permitidos, a contagem de fluxos e se a CA está confiada. Os botões: **Desligar** (devolve o proxy e depois remove a CA
  e a chave dela) e **Desligar e manter CA**. Desligado com a CA ainda confiada, o banner oferece **Remover CA**.
- **O Mac nunca fica com proxy morto.** O valor anterior é gravado antes num arquivo de estágio; o daemon o restaura ao
  iniciar e ao parar, e desliga o proxy do sistema se o `mitmdump` cair. Fechar o último painel Rede também desliga o host.

## Abrir o painel e interceptar

No app, **Abrir painel… → Rede**; um Pastor pode rodar `collie panel open network`. O painel mostra um **chip por alvo**
(vindo de `network.targets`), cada um com o tipo ("emulador", "simulador", "terminal", "Mac inteiro") e o estado escrito
("capturando", "disponível", "indisponível"); passe o mouse num chip indisponível para ver o passo que o libera. Escolha
um chip e clique **Interceptar**; **Parar** encerra. Trocar de chip mantém todas as sessões rodando. O chip **Todos** junta
os fluxos de todas as sessões, e a coluna **Alvo** aparece quando há duas ou mais.

Por um terminal:

```sh
collie network attach            # o único emulador online, ou --target / --serial
collie network status            # {attached, serial, target, port, flows}
collie network detach
```

O `attach` sobe um mitmdump por sessão, em `127.0.0.1` e porta efêmera. Cada passo confere antes de agir: um attach num
alvo já interceptado só repara o que falta, e um detach num alvo limpo não muda nada. Sem `--target`, um comando cai no
único emulador capturado; nunca cai no `host`, e com várias sessões pede uma ("pass --serial or --target"). Fechar o
último painel Rede encerra as sessões de emulador e simulador e restaura os aparelhos; as de terminal ficam até o
terminal fechar.

## A guia é a permissão

O tráfego capturado carrega tokens e cookies, então um terminal só lê o de um emulador ou simulador se tiver uma guia até
um painel Rede. Sem guia, todo `collie network …` falha com "Nenhum painel de rede alcançável. Abra um com `panel open
network` (ou, para o próprio tráfego, summon --net)." A exceção é o terminal no próprio `term:`. O app não precisa de
guia. As guias estão explicadas em [Pastor e terminais](/pt/docs/concepts/shepherd-and-terminals).

Mesmo com guia, o agente vê `Authorization`, `Proxy-Authorization`, `Cookie`, `Set-Cookie` e cabeçalhos terminados em
`-token` ou `-key` como "masked". No próprio `term:`, `--reveal` os mostra.

## Ler o tráfego

```sh
collie network list --target term:<id> --limit 20 --host api.example.com
collie network get <flow-id>     # um fluxo, com cabeçalhos e corpos, decodificados quando possível
collie network curl <flow-id>    # a requisição como comando cURL
collie network clear             # esquece os fluxos capturados
```

O `list` devolve `{id, method, host, path, status, size, durationMs, state}` por fluxo, do mais antigo ao mais novo;
`--limit` fica com os N mais novos (padrão 100). Os fluxos ficam só na memória, por sessão. O painel guarda os 2.000
fluxos mais novos, até 256 MiB deles, e descarta os mais antigos primeiro.

## Regras de mapeamento

Uma regra diz o que casar e o que responder:

- **Casar:** `--method`, `--host` (um glob, `*.example.com`), `--path` (um glob sem a query, `/v1/pdp*`) e
  `--query k=v` (repetível).
- **Responder:** `--status` (100–599, padrão 200), `--header "Nome: valor"` (repetível; `content-encoding` e
  `content-length` são recusados), `--body`, `--body-file` ou o apelido `--file`, `--delay` em ms (0–60000), ou `--drop`
  para cortar a conexão (com `--delay`, um timeout).
- **Outro destino:** `--remote esquema://host[:porta][/prefixo]` (ou `host[:porta]`) manda a requisição como está para
  outro lugar, como `http://localhost:3000`. Não combina com `--drop`, `--status`, `--header`, `--body`, `--file` nem
  `--from`.
- **Qual sessão:** `--target <id>` limita a regra a uma sessão (`emulator-…`, `sim:<UDID>`, `host` ou o seu próprio
  `term:<id>`). Sem ele, a regra vale para todas as sessões.
- **`--from <fluxo>`** parte de uma resposta capturada (status, cabeçalhos, corpo decodificado); as outras flags
  sobrescrevem. O fluxo está na sessão dada por `--target`/`--serial`, ou na padrão. `--disabled` cria a regra desligada.

```sh
collie network rule-add --name checkout-ok --method POST --path "/v2/checkout" \
  --from <flow-id> --target emulator-5554 --status 200
collie network rule-add --host api.prod.com --remote http://localhost:3000
collie network rule-list
collie network rule-disable <rule-id>
```

**A primeira regra ligada que casa vence.** Até 100 regras, e um terminal guarda no máximo 20.

### Regras por alvo

Onde a regra vale, e quem pode criá-la, depende do alvo:

- **Regra de um agente no próprio terminal.** Num terminal `summon --net`, o `rule-add` cria uma regra apontada para o
  próprio `term:`, dele, e ela nasce ligada, sem cartão (só afeta o processo dele). Some quando o terminal fecha.
- **Regra de um agente para qualquer outro alvo** (emulador, simulador) nasce desligada, e um cartão aparece no app.
- **As regras de `host` são suas.** Um agente não cria, lista, liga nem remove regra apontada para o `host`.
- **Regra sem alvo feita por um agente** vale só para a sessão do próprio agente, nunca para o `host` nem para o terminal
  de outro agente.

```steps
items:
  - title: O agente cria uma regra
    command: collie network rule-add --path "/v2/checkout" --from <flow-id> --status 200
    result: A regra nasce desligada, e um cartão aparece no app.
  - title: Você responde o cartão
    result: "**Permitir** a liga; **Negar**, ou nenhuma resposta em 120 s, a deixa desligada."
  - title: O app recebe a resposta mapeada
    result: O servidor nunca é chamado para aquela requisição.
```

O `rule-enable` numa regra desligada também espera o seu ok. Negada, o comando falha com "the user did not allow map rule
'<id>'; it stays off". O cartão mostra a requisição e a resposta (status, tamanho, atraso), e o alcance da regra (qual
alvo) na linha de escopo.

**`--from` entre alvos.** Um agente que copia um fluxo de uma sessão que não é o próprio `term:` leva só a **forma** da
resposta: o status, uma lista curta de cabeçalhos (`content-type`, `content-encoding`, `cache-control`,
`content-language`, `vary`) e a estrutura do corpo com os valores trocados por `<omitido>` (chaves de JSON nunca
vazam). O cartão e o `rule-list` dizem "copiada de … (só a forma; valores omitidos…)". Para o corpo real, passe `--file`
ou crie a regra pelo app.

O `--body-file` (e o `--file`) precisa ser um arquivo comum dentro do seu projeto, até 5 MiB, sem link simbólico nem hard
link; ele é lido quando a regra é salva e copiado para o store. As regras são globais no Mac
(`<root>/network/rules.json`), não por emulador, e todas voltam **desligadas** quando o Collie abre.

## O painel por alvo

- **Aba Fluxos.** Os chips filtram por alvo; **Todos** mostra todas as sessões, com a coluna **Alvo**. Colunas: método,
  host / caminho, status, tamanho, tempo. Um fluxo respondido por uma regra mostra "Resposta fabricada pela regra …. O
  servidor não foi chamado." O detalhe tem a alternância Request / Response, os botões "URL" e "cURL" e **Mapear**.
- **Aba Regras** ("Regras (n)"). Cada regra é um interruptor mais uma linha de resumo: alvo ("qualquer alvo" ou o nome do
  chip), dono ("você (app)" ou o nome de um terminal), a ação ("resposta local", "mapa remoto" ou "queda") e quem
  aprovou ("criada por você", "aprovada por você (cartão)", "aguarda seu cartão" ou "sem cartão (só o terminal dele)").
  Uma regra sem nenhum critério leva a etiqueta "toda requisição". **Remover** e **Remover todas** limpam.
- **Mapear num fluxo.** O formulário "Mapear esta resposta" já vem preenchido pelo fluxo: nome, método, host, caminho,
  query, **Alvo** (vazio: qualquer sessão), **Mapa remoto** (um destino; preenchido, a ação e o corpo somem), **Ação**
  ("Responder com…" ou "Cortar a conexão"), "Atraso (ms)", cabeçalhos e o corpo (até 5 MiB, sem compressão) ou "Escolher
  arquivo…". **Ligar agora** e **Salvar regra** terminam.

## Armadilhas

- O filtro `--host` do `list` casa texto contido no host; o `--host` de uma regra é um glob. `api.example.com` numa
  regra casa só esse host exato.
- Regra que não dispara: confira no `rule-list` se uma regra ligada anterior casa primeiro, e se o alvo dela é a sessão
  de onde veio a requisição.
- Um terminal que já estava aberto nunca recebe o proxy: reinicie-o com `--net`.
- Dois simuladores ligados não se separam, porque compartilham o proxy do Mac: capture um, ou use `--all-sims`.
- Enquanto uma sessão roda, o daemon a confere a cada 5 s: reinicia um mitmdump que caiu e repara um `adb reverse`
  perdido ou uma CA que sumiu depois de reiniciar o aparelho. Na partida do daemon, o que um daemon que caiu deixou para
  trás é desfeito, para o emulador e o Mac terem a rede de volta, e um daemon que para desliga a captura de todo emulador
  antes.

Se o Collie caiu e o Mac ainda aponta para o proxy (o daemon corrige na próxima partida):

```sh
networksetup -listallnetworkservices
networksetup -setwebproxystate Wi-Fi off
networksetup -setsecurewebproxystate Wi-Fi off
```

## Como se conecta

- O emulador vem do painel [Dispositivos](/pt/docs/features/devices); o agente lê a tela ali e o tráfego aqui.
- A regra da guia é a mesma do `collie device …` e dos outros painéis
  ([Pastor e terminais](/pt/docs/concepts/shepherd-and-terminals)).
- O [sandbox](/pt/docs/features/sandbox) dos terminais é fronteira de arquivos, não de rede: a captura é protegida pela
  guia. O `--body-file` só lê dentro do projeto do agente.
- Todos os comandos: [Referência da CLI](/pt/docs/reference/cli).
