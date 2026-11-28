---
title: "Sem telemetria"
description: "O Collie não coleta nada sobre você nem sobre o seu trabalho. O que fica no seu Mac e os poucos pedidos que o app faz."
---

O Collie **não tem telemetria**. Sem analytics, sem relatório de falhas, sem contador de uso, sem conta. Ele não coleta
nenhuma informação sobre você, seus projetos ou o que os seus agentes fazem. A gente se orgulha disso, e não é uma opção
escondida que você precisa desligar: simplesmente não existe código que mande isso.

Tudo o que o Collie guarda (terminais, cercados, memória do projeto, diário do trabalho, arquivos de design, artifacts,
preferências) fica no seu Mac, na sua pasta de usuário e nos seus repositórios. O serviço (`collied`) escuta num socket
Unix local, e nada do que ele guarda vai para lugar nenhum.

## O que o app pede à internet

Só isto, e nada disso leva dados seus:

| Pedido | Quando | Para onde |
|---|---|---|
| Checagem de atualização | Automática, a menos que você desligue "Procurar atualizações automaticamente" em Preferências › "Atualizações". | Releases do Collie no GitHub (`appcast.xml`, `update.json`). A única coisa enviada é o user agent `Collie/<versão>`. O perfil de sistema do Sparkle está desligado. |
| Catálogo de plug-ins | Quando você navega ou instala plug-ins. | Releases do Collie no GitHub. Cada pacote é conferido por assinatura e hash. |
| Downloads que você inicia | Configuração do Android, `collie font add`. | Repositório Android do Google e Adoptium; Google Fonts. |

```callout
kind: note
title: Seus agentes são outra história
body: "Claude Code, Codex e os outros agentes que você roda no Collie falam com os próprios provedores, nos termos deles. O Collie não vê nem repassa esse tráfego, e não acrescenta nada a ele."
```

## Como se conecta

- O serviço local e o socket: [Como tudo se liga](/pt/docs/concepts/how-it-connects).
- Onde a memória mora: [Memória](/pt/docs/features/memory).
- O que os agentes alcançam no disco e na rede: [Sandbox](/pt/docs/features/sandbox).
