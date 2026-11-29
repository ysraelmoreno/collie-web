---
title: "Network"
description: "Capture HTTP(S) from an Android emulator, an iOS Simulator, a Collie terminal or, from the app, the whole Mac, and answer requests with map rules you approve."
---

The **"Network"** panel captures HTTP(S) requests: method, host, path, status, size and time, with headers and bodies for
each one. It can also answer a request in the server's place: a map rule returns a response you wrote, sends the request
to another destination, or cuts the connection, and the server is never called.

Use it when a screen breaks and the cause is probably in a request (a missing field, a 500, a slow reply), and when you
want to test the app against a response the backend cannot give you yet. For the overview, see
[/features/network](/features/network).

## Capture targets

Every capture session has one **target**, named by an id you pass as `--target`. `collie network targets` lists what could
be captured right now, each as `{id, kind, label, state, reason?}`, and attaches nothing. `state` is `available`,
`attached` or `unavailable`; when unavailable, `reason` says the step to free it.

| Target | Id | How traffic arrives | Who turns it on |
|---|---|---|---|
| Android emulator | `emulator-5554` | `adb reverse`, the emulator's proxy and Collie's CA on the device | you in the panel, or an agent leashed to a Network panel |
| iOS Simulator | `sim:<UDID>`, or `sim:*` with `--all-sims` | the Mac's system proxy plus the CA added to that simulator's keychain | a leashed terminal or you |
| Collie terminal | `term:<id>` | proxy and CA in the terminal's own environment | `summon --net`, or the terminal itself |
| Whole Mac ("host") | `host` | the system proxy, only for hosts you allow | **only you, from the app** |

`--target` replaces `--serial` on every `collie network …` command; for an emulator the two are the same, and passing two
different ones is refused.

```sh
collie network targets                              # what can be captured now
collie network attach --target emulator-5554
collie network attach --target sim:<UDID>           # one booted simulator
collie network attach --all-sims                    # every booted simulator, target sim:*
collie network list --target term:<id> --limit 20
```

Coverage differs by target. None of them sees traffic from apps that pin their certificate.

- **Emulator:** apps that respect Android's proxy and trust the user CA.
- **Simulator:** `URLSession` and whatever honors the system proxy. Raw sockets and SDKs that ignore the proxy are not
  seen.
- **Terminal:** `curl`, `npm`, `pip`, Node, Python, git and dev servers. Binaries that ignore proxy variables (Java
  without flags, some Go) are not seen.
- **Host:** browsers, Electron apps and `URLSession`, on the allowed hosts only.

### Android emulator

- **mitmproxy.** The proxy is `mitmdump`, and it is not bundled. Install it with `brew install --cask mitmproxy`, or point
  `COLLIE_MITMDUMP` at the binary. Without it, attaching fails with "mitmdump not found".
- **A rootable image.** Only emulators are captured (serials that start with `emulator-`), not physical devices. The image
  must accept `adb root`: a "Google APIs" or AOSP image, or the `collie-lite` AVD. Google Play images and production
  builds are refused, and the error says which image to use. See [Devices](/docs/features/devices).

```callout
kind: warning
title: adb root restarts adbd
body: "If the emulator was not root yet, `attach` runs `adb root`, which restarts adbd. That drops every `adb reverse` and ends an open Device panel's screen session; the next viewer starts a new one."
```

### iOS Simulator

`attach --target sim:<UDID>` turns on the web and secure proxies of the Mac's active network service (`networksetup`) at
`127.0.0.1:<port>`, and trusts Collie's CA **in that simulator only** (`simctl keychain add-root-cert`); nothing goes in
the Mac's keychain. The system proxy is the Mac's, so every Mac app that honors it passes through too, and the
simulators share it: with two or more booted, a single `sim:<UDID>` is refused ("shut the others down or pass
--all-sims"), and `--all-sims` captures them together with no way to tell them apart.

The proxy settings found before the first attach are kept in a stage file, so a crashed daemon restores them at start.
`detach --target sim:<UDID>` puts them back; add `--purge` to also reset the simulator's keychain (that removes the CA).

### Collie terminal

A Shepherd starts a terminal with the capture already in its environment:

```sh
collie summon web --net
```

`--net` puts `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY` and the CA bundle variables (`SSL_CERT_FILE`, `NODE_EXTRA_CA_CERTS`,
`REQUESTS_CA_BUNDLE`, `CURL_CA_BUNDLE`, `GIT_SSL_CAINFO`) in that terminal's environment, with `localhost` direct. Nothing
changes on the Mac or in the keychain. The environment of a running process cannot change, so `network attach --target
term:<id>` on a terminal that is already running is refused ("restart the terminal with --net"); on one that is not
running yet it only marks it to start with the proxy.

The terminal reads and mocks **its own** session (`term:<its id>`) without a leash to a Network panel. It never reaches
another terminal's `term:`, and its rules die with it.

### Whole Mac (host mode)

Host mode sends the whole Mac's HTTP(S) through Collie's proxy, so it carries the password and token of every app that
makes a call. It is yours alone:

- **Only you, from the app.** In the panel, the **"host"** chip takes an allowlist ("allowed hosts") and **"Intercept"**
  turns it on. A terminal, a Shepherd or MCP never turns `host` on, reads it or mocks it; to read it, the agent asks you
  (`access request`).
- **The allowlist is required.** Globs separated by commas (`api.example.com,*.example.dev`), up to 50. `*` stands for
  part of one label and never crosses a dot (`*.dev` matches `x.dev`, not `x.y.dev`); a list of only wildcards is
  refused. Every other host passes as a plain TCP tunnel: TLS is not opened and nothing is recorded.
- **The CA goes in your login keychain.** Trusted for SSL only, with a CA of its own that no other target uses. macOS asks
  for confirmation and Collie does not bypass it. If you refuse, capture does not start and the panel says the step:
  accept the prompt and turn it on again.
- **A red banner stays on.** While host is on, the panel shows "Intercepting the whole Mac" with the allowed hosts, the
  flow count and whether the CA is trusted. Its buttons: **"Turn off"** (restores the proxy, then removes the CA and its
  key) and **"Turn off, keep CA"**. Off with the CA still trusted, the banner offers **"Remove CA"**.
- **The Mac is never left on a dead proxy.** The previous setting is written to a stage file first; the daemon restores it
  at start and on stop, and turns the system proxy off if `mitmdump` dies. Closing the last Network panel also turns host
  off.

## Open the panel and attach

In the app, **"Open panel…" → "Network"**; a Shepherd can run `collie panel open network`. The panel shows one **chip per
target** (from `network.targets`), each with its kind ("emulator", "simulator", "terminal", "whole Mac") and its state
written out ("capturing", "available", "unavailable"); hover an unavailable chip for the step to free it. Pick a chip and
click **"Intercept"**; **"Stop"** stops it. Switching chips keeps every session running. The **"All"** chip merges the
flows of every session, and a **"Target"** column appears once two or more sessions run.

From a terminal:

```sh
collie network attach            # the only emulator online, or --target / --serial
collie network status            # {attached, serial, target, port, flows}
collie network detach
```

`attach` starts one mitmdump per session, on `127.0.0.1` and an ephemeral port. Every step checks before it acts, so
attaching an attached target only repairs what is missing, and detaching a clean one changes nothing. Without
`--target`, a command falls to the only emulator captured; it never falls to `host`, and with several sessions it asks for
one ("pass --serial or --target"). Closing the last Network panel stops the emulator and simulator sessions and restores
the devices; terminal sessions stay until the terminal closes.

## The leash is the permission

Captured traffic carries tokens and cookies, so a terminal reads an emulator's or a simulator's traffic only if it is
leashed to a Network panel. Without a leash every `collie network …` fails with "No network panel reachable. Open one with
`panel open network` (or, for your own traffic, summon --net)." The exception is a terminal on its own `term:`. The app
needs no leash. Leashes are explained in [Shepherd and terminals](/docs/concepts/shepherd-and-terminals).

Even leashed, an agent sees `Authorization`, `Proxy-Authorization`, `Cookie`, `Set-Cookie` and headers ending in
`-token` or `-key` as "masked". On its own `term:`, `--reveal` shows them.

## Read the traffic

```sh
collie network list --target term:<id> --limit 20 --host api.example.com
collie network get <flow-id>      # one flow, headers and bodies, decoded when possible
collie network curl <flow-id>     # the request as a cURL command
collie network clear              # forget the captured flows
```

`list` returns `{id, method, host, path, status, size, durationMs, state}` per flow, oldest first; `--limit` keeps the
newest N (default 100). Flows live in memory only, per session. The panel keeps the newest 2,000 flows and up to 256 MiB of
them, and drops the oldest first.

## Map rules

A map rule says what to match and what to answer:

- **Match:** `--method`, `--host` (a glob, `*.example.com`), `--path` (a glob without the query, `/v1/pdp*`) and
  `--query k=v` (repeatable).
- **Answer:** `--status` (100–599, default 200), `--header "Name: value"` (repeatable; `content-encoding` and
  `content-length` are refused), `--body`, `--body-file` or its alias `--file`, `--delay` in ms (0–60000), or `--drop` to
  cut the connection (with `--delay`, a timeout).
- **Another destination:** `--remote scheme://host[:port][/prefix]` (or `host[:port]`) sends the request as it is to
  another place, such as `http://localhost:3000`. It does not combine with `--drop`, `--status`, `--header`, `--body`,
  `--file` or `--from`.
- **Which session:** `--target <id>` limits the rule to one session (`emulator-…`, `sim:<UDID>`, `host`, or your own
  `term:<id>`). Without it, the rule applies to every session.
- **`--from <flow>`** starts from a captured response (status, headers, decoded body); the other flags override it. The
  flow is in the session named by `--target`/`--serial`, or the default one. `--disabled` creates the rule off.

```sh
collie network rule-add --name checkout-ok --method POST --path "/v2/checkout" \
  --from <flow-id> --target emulator-5554 --status 200
collie network rule-add --host api.prod.com --remote http://localhost:3000
collie network rule-list
collie network rule-disable <rule-id>
```

The **first enabled rule that matches wins**. Up to 100 rules, and a terminal holds at most 20.

### Rules by target

Where a rule applies, and who may create it, depends on the target:

- **An agent's rule on its own terminal.** From a `summon --net` terminal, `rule-add` creates a rule aimed at its own
  `term:`, owned by it, and it is on from the start with no card (it only affects its own process). It disappears when
  the terminal closes.
- **An agent's rule on anything else** (emulator, simulator) is born off, and a card shows in the app.
- **`host` rules are yours.** An agent cannot create, list, switch or remove a rule aimed at `host`.
- **A rule with no target made by an agent** applies only to that agent's own session, never to `host` or to another
  agent's terminal.

```steps
items:
  - title: The agent adds a rule
    command: collie network rule-add --path "/v2/checkout" --from <flow-id> --status 200
    result: The rule is born off, and a card shows in the app.
  - title: You answer the card
    result: "**Allow** turns it on; **Deny**, or no answer in 120 s, leaves it off."
  - title: The app gets the mapped response
    result: The server is never called for that request.
```

`rule-enable` on a rule that is off waits for your OK the same way. Denied, the command fails with "the user did not
allow map rule '<id>'; it stays off". The card shows the request and the response (status, size, delay), plus the rule's
reach (which target) in its scope row.

**`--from` across targets.** An agent that copies a flow from a session that is not its own `term:` keeps only the
response's **shape**: the status, a short list of headers (`content-type`, `content-encoding`, `cache-control`,
`content-language`, `vary`) and the body's structure with values replaced by `<omitido>` (the same text in both languages; JSON keys never
leak). The card and `rule-list` say "copied from … (shape only; values omitted…)". For the real body, pass `--file` or create the
rule in the app.

`--body-file` (and `--file`) must be a regular file inside your project, at most 5 MiB, not a symbolic or hard link; it
is read when the rule is saved and copied into the store. Rules are global to the Mac (`<root>/network/rules.json`), not
per emulator, and all of them come back **off** when Collie opens.

## The panel by target

- **Flows tab.** Chips filter by target; **"All"** shows every session, with a **"Target"** column. Columns: method,
  host / path, status, size, time. A flow answered by a rule shows "Response faked by rule …. The server was not called." Details have a Request / Response toggle, "URL" and "cURL" copy buttons, and **"Map"**.
- **Rules tab** ("Rules (n)"). Each rule is a switch plus a summary line: target ("any target" or the chip's name), owner
  ("you (app)" or a terminal's name), the action ("local response", "map remote" or "drop") and who approved it ("made by
  you", "approved by you (card)", "awaiting your card", or "no card (its own terminal only)"). A rule with no match at
  all is tagged "every request". "Remove" and "Remove all" clean up.
- **"Map" on a flow.** The form "Map this response" is filled from the flow: name, method, host, path, query, **"Target"**
  (empty: any session), **"Map remote"** (a destination; when filled, the action and body disappear), **"Action"**
  ("Respond with…" or "Drop the connection"), "Delay (ms)", headers, and the body (up to 5 MiB, uncompressed) or "Choose
  file…". **"Turn on now"** and **"Save rule"** finish it.

## Pitfalls

- A filter on `--host` matches text the host contains; a rule's `--host` is a glob. `api.example.com` as a rule matches
  only that exact host.
- A rule that does not fire: check `rule-list` for an earlier enabled rule that matches first, and that its target is the
  session the request came from.
- A terminal that was open before `summon --net` was added never gets the proxy: restart it with `--net`.
- Two booted simulators cannot be told apart, because they share the Mac's proxy: capture one, or use `--all-sims`.
- While a session runs, the daemon checks it every 5 s: it restarts a dead mitmdump and repairs a lost `adb reverse` or a
  CA gone after a reboot. At daemon start, a crashed daemon's leftovers are undone so the emulator and the Mac get their
  network back, and a daemon that stops detaches every emulator first.

If Collie died and the Mac still points at the proxy (the daemon fixes it on the next start):

```sh
networksetup -listallnetworkservices
networksetup -setwebproxystate Wi-Fi off
networksetup -setsecurewebproxystate Wi-Fi off
```

## How it connects

- The emulator comes from the [Devices](/docs/features/devices) panel; the agent reads the screen there and the traffic
  here.
- The leash rule is the same as for `collie device …` and the other panels
  ([Shepherd and terminals](/docs/concepts/shepherd-and-terminals)).
- The terminal [sandbox](/docs/features/sandbox) is a file boundary, not a network one: capture is gated by the leash.
  `--body-file` is read only inside the agent's project.
- Every command: [CLI reference](/docs/reference/cli).
