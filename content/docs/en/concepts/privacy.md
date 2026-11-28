---
title: "No telemetry"
description: "Collie collects nothing about you or your work. What stays on your Mac, and the few requests the app makes."
---

Collie has **no telemetry**. No analytics, no crash reporter, no usage counters, no account. It does not collect any
information about you, your projects or what your agents do. We are proud of that, and it is not a setting you have to
find: there is simply no code that sends it.

Everything Collie keeps (terminals, paddocks, project memory, the work log, design files, artifacts, settings) lives on
your Mac, in your user folder and in your repositories. The service (`collied`) listens on a local Unix socket,
and nothing it keeps is sent anywhere.

## What the app does ask the internet for

Only these, and none of them carries your data:

| Request | When | To |
|---|---|---|
| Update check | Automatically, unless you turn off "Check for updates automatically" in Preferences › "Updates". | GitHub releases of Collie (`appcast.xml`, `update.json`). The only thing it sends is the `Collie/<version>` user agent. Sparkle's system profiling is off. |
| Plug-in catalog | When you browse or install plug-ins. | GitHub releases of Collie. Each package is checked by signature and hash. |
| Downloads you start | Android setup, `collie font add`. | Google's Android repository and Adoptium; Google Fonts. |

```callout
kind: note
title: Your agents are another story
body: "Claude Code, Codex and the other agents you run in Collie talk to their own providers under their own terms. Collie does not see or forward that traffic, and adds nothing to it."
```

## How it connects

- The local service and its socket: [How it connects](/docs/concepts/how-it-connects).
- Where memory lives: [Memory](/docs/features/memory).
- What agents may reach on disk and on the network: [Sandbox](/docs/features/sandbox).
