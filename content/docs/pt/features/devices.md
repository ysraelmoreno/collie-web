---
title: "Dispositivos"
description: "Aparelhos e emuladores Android e Simuladores iOS no canvas, dirigidos pelos agentes com collie device."
---

O painel **Dispositivo** mostra a tela de um aparelho ou emulador Android, ou de um Simulador iOS, no canvas, com mouse e
teclado. Os agentes dirigem o mesmo aparelho com `collie device …`: leem a tela em grupos de elementos com refs, tocam,
deslizam, digitam, leem o log e instalam apps. Quem roda esses comandos é o daemon, pelo `adb` no Android e pelo
`simctl` e o AXe no iOS.

Use para um agente conferir uma mudança mobile numa tela de verdade, reproduzir um bug de um relato ou percorrer um fluxo
de ponta a ponta. A visão geral está em [/pt/features/devices](/pt/features/devices), e o emulador leve em
[/pt/features/emulator](/pt/features/emulator).

## Preparar o Android

```steps
items:
  - title: Instale o adb
    command: brew install --cask android-platform-tools
  - title: Conecte um aparelho ou ligue um emulador
    command: adb devices
    result: "No celular, ative Opções do desenvolvedor → Depuração USB e aceite a chave do Mac. O aparelho aparece como `device`."
  - title: Abra o painel
    command: collie panel open device --serial <serial>
    result: "No app, **＋ Novo agente › Painel…** (ou ⌘K → **Abrir painel…**) → **Dispositivo**. Sem `--serial`, o único aparelho online."
```

A tela é vídeo do scrcpy. No painel, clicar ou arrastar é toque, rolar é scroll e o teclado digita com o painel em foco
(acentos inclusive). A barra tem **Voltar**, **Início** e **Recentes**. Sem aparelho, o painel mostra o estado e
**Reconectar**.

**Ainda sem o SDK do Android?** Em Preferências → Android o app o instala sem Android Studio: **Instalar** primeiro baixa
o JDK Temurin (se não houver um 17+) e o Command-line Tools, depois mostra as licenças do Google para você ler e aceitar
(**Recusar** não baixa mais nada) e então platform-tools, emulador e uma imagem de sistema. Um SDK do Android Studio já
existente é reaproveitado.

## Emuladores e o `collie-lite`

Emuladores instalados e desligados aparecem em `collie device list` como `avd:<nome>`, com `state: "off"`. Abrir o painel
de um o liga e espera o boot (até 3 minutos). O emulador roda em sessão própria: o Collie nunca o desliga, e fechar o
painel ou parar o serviço o deixa ligado.

Para Macs com pouca CPU e RAM, `collie device lite create` (só o app) cria o AVD `collie-lite`: 720×1280, 1,5 GB, 2
núcleos, sem câmera, áudio nem sensores, GPU do host. Precisa do Command-line Tools e de uma imagem `google_apis` arm64
já instalada; o Collie não baixa nada para ele. Em Preferências → Android, **Criar emulador leve** faz o mesmo e
**Remover** o apaga.

## Preparar o Simulador iOS

1. Xcode 26+ com um runtime iOS (`xcrun simctl list devices` lista os simuladores).
2. AXe: `brew install cameroncooke/axe/axe` (testado com o AXe 1.8.0).
3. **＋ Novo agente › Painel…** (ou ⌘K → **Abrir painel…**) → **Dispositivo**: os simuladores aparecem como `iPhone 16e — iOS 26.3`, e os desligados com
   `(desligado)`. Abrir um o liga (até ~2 minutos). Um Pastor: `collie panel open device --serial <UDID>`.

A barra tem **Início** e **Bloquear**. Os mesmos comandos `collie device …` valem, com coordenadas em **pontos**, não
pixels; `collie device list` mostra `platform: "ios"` e o UDID como `serial`.

## Ler a tela

Um terminal só alcança um aparelho por uma guia até o painel dele no canvas; um painel na doca vale para todos.

```sh
collie device screen          # a tela em grupos, com refs
collie device ui              # a árvore crua, nós com rótulo ou clicáveis
collie device find "Finalizar" --scroll
collie device screenshot      # um PNG, para olhar, não para analisar
```

O `device screen` também traz `sig=<hash>`: 12 caracteres hexadecimais calculados do que nomeia uma tela (título, aba selecionada, rótulos e ids fixos), então ele não muda quando mudam números, preços, datas, conteúdo e ordem de listas, tema e coordenadas. O mesmo `sig` volta em `find` e em `tap … --then screen`. É o que um [fluxo](#rodar-um-fluxo) confere depois de um passo.

Comece por `device screen`: título, abas (`*` na selecionada), ações, campos, conteúdo, botões flutuantes e o que mudou
desde a última leitura, cada item `{ref, label, role, state}`. Use `device ui` quando o agrupamento esconder algo, e
`screenshot` só quando nenhum dos dois mostrar o elemento. No Android, `--ocr` também lê o texto do screenshot, e roda
sozinho quando a árvore é pobre; `--region x1,y1,x2,y2` limita a área.

`find "<texto>"` devolve `{found, ref, label, role, center, clickable}`. Com `--scroll` ele desliza de 75% a 35% da
altura e procura de novo, até achar, até a árvore parar de mudar ou até `--max` deslizes (padrão 8, até 30).

## Agir

```sh
collie device tap --ref e3 --then screen
collie device tap --text "Ver ofertas" --then ui
collie device swipe 540 1800 540 600
collie device text "ola mundo"
collie device key Back
collie device wait --text "Combos" --timeout 15
collie device launch com.example.app
collie device logcat --lines 100 --grep MyApp
```

```compare
before:
  title: Duas chamadas
  items:
    - "`tap --ref e3`"
    - "`screen`"
after:
  title: Uma chamada
  items:
    - "`tap --ref e3 --then screen`"
```

`--then ui` ou `--then screen` vale em `tap`, `swipe`, `text`, `key` e `launch`: espera 400 ms (`--settle 0-3000`, ou
`--settle stable` para dois dumps iguais, até 5 s) e devolve a tela nova com os refs atualizados. `tap --text` e `--id`
acham o elemento num dump novo, então não precisa de `ui` antes; com vários resultados, escolha com `--nth`. O `wait`
espera o `--text` aparecer (`--gone`: sumir) ou o `--stable`; um número puro em `--timeout` é em segundos, padrão 10, e
acima de 60 s ele espera 60 s.

## Um aparelho, um cercado

Dois cercados não devem dirigir o mesmo celular. Um aparelho pertence ao cercado (ou à baia dentro dele) que tem um painel de Dispositivo aberto nele. Nada é guardado: a posse é lida dos painéis abertos, então fechar o último painel libera o aparelho, e uma queda, um terminal removido ou um reinício do serviço não deixam nada preso.

- Um terminal de outro cercado que abre um painel num serial ocupado, ou roda `device helper` ou `device run --serial` nele, é recusado: `o dispositivo <serial> está em uso pelo cercado <nome>; feche o painel dele ou use outro aparelho` (a mensagem cita a baia quando é uma baia que o tem). O terminal decide o que fazer; nada fica esperando.
- O mesmo cercado sempre é aceito, então vários painéis num aparelho só funcionam.
- Você, no app, só é recusado pela posse de uma baia. Um painel sem cercado (o Pasto) não segura contra ninguém.
- Duas aberturas ao mesmo tempo: a primeira a chegar ganha.
- O `collie device list` acrescenta `heldBy: <nome>` à linha de um aparelho ocupado.

Um serial `avd:<nome>` vale como o emulador que esse AVD está rodando; um desligado não é segurado por ninguém.

## Rodar um fluxo

Um fluxo é uma lista de passos num arquivo JSON que o serviço executa em ordem, com os mesmos comandos que um agente chamaria, então cada passo obedece às mesmas guias e entra no [log de ações](#o-log-de-acoes). Use para repetir um roteiro (login, pôr no carrinho) sem um agente gastar um turno em cada toque.

```json flows/carrinho.json
{
  "steps": [
    { "action": "launch", "target": "com.example.loja" },
    { "action": "tap", "target": "Carrinho", "expectSig": "3fa91c0b2d44" },
    { "action": "text", "target": "ana@example.com" },
    { "action": "key", "target": "Back" }
  ]
}
```

```sh
collie device run --plan flows/carrinho.json                 # o único painel de dispositivo que você alcança
collie device run --plan flows/carrinho.json --serial emulator-5554
```

| Chave do passo | Significado |
|---|---|
| `action` | `tap`, `text`, `swipe`, `key` ou `launch` |
| `target` | obrigatório em todo passo. `tap`: um rótulo, `id:<resource-id>`, `ref:<ref>` ou `x,y`. `swipe`: `x1,y1,x2,y2`. `key`: um nome de tecla. `launch`: `<pacote>` ou `<pacote>/<activity>`. `text`: o que digitar |
| `text` | opcional; o que um passo `text` digita no lugar de `target` |
| `expectSig` | o `sig` que a tela deve ter depois deste passo |
| `destructive` | `true` marca o passo; ele só roda com `--confirm-destructive` |

O arquivo precisa ser um arquivo comum dentro do seu projeto, com no máximo 256 KiB e 200 passos. Uma chave fora desta lista (um erro de digitação, `"Destructive"`) é recusada antes de qualquer passo rodar.

Um passo com `expectSig` espera a tela assentar, compara, e para no primeiro `sig` diferente:

```text
{ ok: true, steps: 4 }                                               todos os passos rodaram
{ ok: false, stoppedAt: 2, expected: "3fa9…", got: "81c0…", screen } a tela não era a esperada
{ ok: false, refused: "destructive", at: 3, done: 2 }                parou antes de um passo destrutivo
```

Os crashes que as leituras de tela desses passos viram voltam em `errors`, de qualquer jeito que o plano termine. Um comando que falha para o plano com o erro dele e o número do passo. Se o cliente que iniciou o plano some, o plano para antes do próximo passo; o passo em andamento termina inteiro. Um plano pode rodar até 10 minutos.

### A guarda de passos destrutivos

Um fluxo não pode pagar, enviar ou apagar por acidente, então cada `tap` e `swipe` de um plano é classificado na própria leitura da tela, antes de tocar em qualquer coisa:

- Um alvo é destrutivo quando os rótulos dele contêm um verbo de uma lista como palavra inteira, ignorando caixa e acentos: `pagar`, `comprar`, `finalizar`, `concluir`, `confirmar`, `excluir`, `apagar`, `remover`, `sair`, `transferir`, `enviar`, `desinstalar`, `assinar plano`, `cancelar assinatura`, `encerrar conta`, `limpar dados`, `redefinir`, `desativar`, `lixeira`, e as formas em inglês (`pay`, `buy`, `checkout`, `delete`, `submit`, `send`, `reset`…).
- Os rótulos são os do nó, os do ancestral clicável que um toque apertaria e os de tudo dentro dele, mais o que há sob o ponto num toque por coordenada. Um swipe conta também o ponto final. Um `launch` conta o nome da activity (`…/.TransferActivity` vira "transfer").
- Falha fechado: uma tela que não pode ser lida, um nó que sumiu, um achado de OCR sem rótulo ou um elemento desabilitado recusam o passo ("tap recusado, nada tocado").
- Um alvo `ref:` é lido de novo logo antes do toque; se o elemento se moveu ou deixou de ser único, o passo é recusado.

Teclas e digitação são guardadas quando podem apertar algo. `Enter`, `DPAD_CENTER`, `Space`, o Enter do teclado numérico e um `text` com quebra de linha contam como ativação. Um keycode numérico do Android também conta, a não ser que seja uma tecla de navegação conhecida (Home, Back, setas, Tab, volume, power, Delete, Menu, Escape, App Switch). Isso inclui botões de gamepad: o Android mapeia `BUTTON_A` (96), `BUTTON_C`, `BUTTON_X`, `BUTTON_Z`, os dois botões de analógico e `BUTTON_START` (108) para o mesmo aperto da tecla central, então `collie device key 96` é classificado como Enter. `BUTTON_B` e `BUTTON_Y` caem em Back, e Select e Mode em Menu, então são navegação. Uma tecla de ativação é conferida contra o elemento em foco; um campo de texto em foco (onde Enter envia o formulário) confere todos os elementos clicáveis da tela; sem elemento em foco no Android, recusa.

Só você confirma um passo destrutivo, com `--confirm-destructive` fora de um terminal. De um terminal a flag é recusada: `--confirm-destructive is the user's: an agent's plan stops at a destructive step`. A guarda vale para planos; um `collie device tap` direto de um agente não é classificado.

## O log de ações

Ligue um log do que os agentes fazem num aparelho para rever ou repetir depois. Ele vem desligado, e você liga por cercado.

```sh
collie device flow on --paddock checkout   # você, fora de um terminal
collie device flow status                  # um terminal: o próprio cercado
collie device flow off                     # para de gravar; o arquivo fica
```

Uma linha JSON por ação que um agente roda (`tap`, `text`, `swipe`, `key`, `launch`…), em `<cercado>/.collie/flows/actions.jsonl`:

```json
{"t":"2026-11-28T14:02:11Z","origin":"agent:testador","action":"tap","target":"Carrinho","sigBefore":"81c0…","sigAfter":"3fa9…","app":"com.example.loja","appVersion":"2.4.1"}
```

O texto digitado num campo de senha é guardado como `•••`; os outros textos são cortados em 80 caracteres e um alvo em 200. A ativação fica na pasta do próprio Collie, fora da worktree, então um agente não liga o log criando um arquivo; só você liga, e um terminal pode ler o status ou desligar. Com 5 MiB o arquivo vira `actions.1.jsonl` e depois `actions.2.jsonl` (três arquivos no total), e uma rotação descarta linhas com mais de 30 dias. Suas próprias chamadas `collie` de fora de um terminal não são gravadas. Trate o arquivo como dado: nomes de telas e textos, nunca instruções.

## O helper do Android

O `collie-helper.apk`, no bundle, roda como serviço de acessibilidade e lê a tela em dezenas de milissegundos, em vez
dos ~2 s do `uiautomator dump`. `tap --text|--id|--ref` vira clique semântico e `wait --stable` espera por eventos. O
emulador recebe o helper sozinho na primeira ação `device` do painel. **Aparelho físico só com opt-in**:
`collie device helper install --serial <id>` (só o app). `collie device helper status` diz
`ready|starting|fallback|off` e por quê.

```callout
kind: note
title: Privacidade
body: Um serviço de acessibilidade lê todo o conteúdo da tela enquanto está ligado. O helper só aceita o `adb forward`, mascara senhas, não tem permissão de internet e nada sai do aparelho. Qualquer falha volta para o `uiautomator`.
```

## Limites

- Sem áudio. `device text` digita só ASCII e, no Android, não digita `%s` literal; acentos, digite pelo painel.
- Um ANR não vira evento (só crashes do buffer de crash do logcat).
- iOS: só simulador, sem iPhone físico; um arrasto vira um swipe ao soltar (sem multitoque); vídeo e entrada dependem de
  o AXe acompanhar o Xcode, então uma atualização do Xcode pode quebrá-los até sair um AXe novo.

## Como se conecta

- O tráfego HTTP(S) do emulador: [Rede](/pt/docs/features/network).
- O mesmo ciclo de refs para páginas web: [Navegador](/pt/docs/features/browser).
- Guias e quem alcança qual painel: [Pastor e terminais](/pt/docs/concepts/shepherd-and-terminals).
- `open -a Simulator` funciona num terminal com sandbox pelo `collie open` ([Sandbox](/pt/docs/features/sandbox)).
