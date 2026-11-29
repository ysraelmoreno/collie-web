---
title: "Devices"
description: "Android devices, emulators and iOS Simulators on the canvas, driven by agents with collie device."
---

The **"Device"** panel shows the screen of an Android device or emulator, or of an iOS Simulator, on the
canvas, with mouse and keyboard. Agents drive the same device with `collie device …`: they read the screen as groups of
elements with refs, tap, swipe, type, read the log and install apps. The daemon runs these commands, through `adb` on
Android and `simctl` and AXe on iOS.

Use it to let an agent check a mobile change on a real screen, reproduce a bug from a report, or walk a flow end to end.
The overview is at [/features/devices](/features/devices), and the light emulator at
[/features/emulator](/features/emulator).

## Set up Android

```steps
items:
  - title: Install adb
    command: brew install --cask android-platform-tools
  - title: Connect a device or start an emulator
    command: adb devices
    result: "On a phone, turn on Developer options → USB debugging and accept the Mac's key. The device shows as `device`."
  - title: Open the panel
    command: collie panel open device --serial <serial>
    result: "In the app, **＋ New agent › Panel…** (or ⌘K → **Open panel…**) → \"Device\". Without `--serial`, the only device online."
```

The screen is scrcpy video. In the panel, click or drag is a touch, scrolling scrolls, and the keyboard types when the
panel has focus (accents too). The bar has "Back", "Home" and "Recents". With no device the
panel shows the state and **"Reconnect"**.

**No Android SDK yet?** Preferences → Android installs it without Android Studio: **"Install"** first fetches the
Temurin JDK (if there is no 17+) and the Command-line Tools, then shows Google's licenses for you to read and accept
(**"Decline"** downloads nothing more), then platform-tools, the emulator and a system image. An Android Studio SDK
already on the Mac is reused.

## Emulators and `collie-lite`

Installed emulators that are off show in `collie device list` as `avd:<name>` with `state: "off"`. Opening a panel on
one boots it and waits for the boot (up to 3 minutes). The emulator runs in its own session: Collie never shuts it down,
and closing the panel or stopping the service leaves it on.

For Macs with little CPU and RAM, `collie device lite create` (app only) creates the `collie-lite` AVD: 720×1280, 1.5 GB,
2 cores, no camera, audio or sensors, host GPU. It needs the Command-line Tools and a `google_apis` arm64 image already
installed; Collie downloads nothing for it. In Preferences → Android, **"Create lightweight emulator"** does the same and
**"Remove"** deletes it.

## Set up the iOS Simulator

1. Xcode 26+ with an iOS runtime (`xcrun simctl list devices` lists simulators).
2. AXe: `brew install cameroncooke/axe/axe` (tested with AXe 1.8.0).
3. **＋ New agent › Panel…** (or ⌘K → **Open panel…**) → "Device": simulators show as `iPhone 16e — iOS 26.3`, the ones that are off with
   "(off)". Opening one boots it (up to about 2 minutes). A Shepherd: `collie panel open device --serial <UDID>`.

The bar has "Home" and "Lock". The same `collie device …` commands work, with coordinates in
**points**, not pixels; `collie device list` shows `platform: "ios"` and the UDID as `serial`.

## Reading the screen

A terminal reaches a device only through a leash to its panel on the canvas; a panel in a dock serves every terminal.

```sh
collie device screen          # the screen in groups, with refs
collie device ui              # the raw tree, labelled or clickable nodes
collie device find "Checkout" --scroll
collie device screenshot      # a PNG, to look at, not to parse
```

`device screen` also carries `sig=<hash>`: 12 hex characters computed from what names a screen (title, selected tab, fixed labels and ids), so it stays the same when numbers, prices, dates, list contents, order, theme and coordinates change. The same `sig` comes back from `find` and from `tap … --then screen`. It is what a [flow](#run-a-flow) checks after a step.

Start with `device screen`: title, tabs (`*` on the selected one), actions, fields, content, floating buttons and what
changed since the last read, each item `{ref, label, role, state}`. Use `device ui` when the grouping hides something,
and `screenshot` only when neither shows the element. On Android, `--ocr` also reads the screenshot's text, and runs by
itself when the tree is poor; `--region x1,y1,x2,y2` limits it.

`find "<text>"` returns `{found, ref, label, role, center, clickable}`. With `--scroll` it swipes from 75% to 35% of the
height and looks again, until it finds the element, the tree stops changing, or `--max` swipes (default 8, up to 30).

## Acting

```sh
collie device tap --ref e3 --then screen
collie device tap --text "Open Deals" --then ui
collie device swipe 540 1800 540 600
collie device text "hello"
collie device key Back
collie device wait --text "Combos" --timeout 15
collie device launch com.example.app
collie device logcat --lines 100 --grep MyApp
```

```compare
before:
  title: Two calls
  items:
    - "`tap --ref e3`"
    - "`screen`"
after:
  title: One call
  items:
    - "`tap --ref e3 --then screen`"
```

`--then ui` or `--then screen` works on `tap`, `swipe`, `text`, `key` and `launch`: it waits 400 ms (`--settle 0-3000`,
or `--settle stable` for two equal dumps, up to 5 s) and returns the new screen with updated refs. `tap --text` and
`--id` find the element in a fresh dump, so no `ui` call is needed first; with several matches pick one with `--nth`.
`wait` waits for `--text` to show (`--gone`: to go) or for `--stable`; a bare `--timeout` number is seconds, default 10,
and above 60 s it waits 60 s.

## One device, one paddock

Two paddocks must not steer the same phone. A device is held by the paddock (or the bay inside it) that has a Device panel open on it. Nothing is stored: the hold is read from the open panels, so closing the last panel frees the device, and a crash, a removed terminal or a service restart cannot leave it stuck.

- A terminal in another paddock that opens a panel on a held serial, runs `device helper` or `device run --serial` on it, is refused: `device <serial> is in use by paddock <name>; close its panel or pick another device` (the message names a bay when a bay holds it). The terminal decides what to do; nothing waits.
- The same paddock is always granted, so several panels on one device are fine.
- You, in the app, are refused only by a bay's hold. A panel with no paddock (the Pasture) holds against nobody.
- Two opens at the same moment: the first to arrive wins.
- `collie device list` adds `heldBy: <name>` to a row whose device is held.

An `avd:<name>` serial counts as the emulator that AVD is running; one that is off is held by nobody.

## Run a flow

A flow is a list of steps in a JSON file that the service executes in order, with the same commands an agent would call, so each step obeys the same leashes and shows up in the [action log](#the-action-log). Use it to replay a walk-through (login, add to cart) without an agent spending a turn on each tap.

```json flows/cart.json
{
  "steps": [
    { "action": "launch", "target": "com.example.shop" },
    { "action": "tap", "target": "Cart", "expectSig": "3fa91c0b2d44" },
    { "action": "text", "target": "ana@example.com" },
    { "action": "key", "target": "Back" }
  ]
}
```

```sh
collie device run --plan flows/cart.json                 # the only device panel you reach
collie device run --plan flows/cart.json --serial emulator-5554
```

| Step key | Meaning |
|---|---|
| `action` | `tap`, `text`, `swipe`, `key` or `launch` |
| `target` | required on every step. `tap`: a label, `id:<resource-id>`, `ref:<ref>` or `x,y`. `swipe`: `x1,y1,x2,y2`. `key`: a key name. `launch`: `<package>` or `<package>/<activity>`. `text`: what to type |
| `text` | optional; what a `text` step types instead of `target` |
| `expectSig` | the `sig` the screen must have after this step |
| `destructive` | `true` marks the step; it runs only with `--confirm-destructive` |

The file must be a regular file inside your project, at most 256 KiB and 200 steps. A key outside this list (a typo, `"Destructive"`) is refused before any step runs.

A step with `expectSig` waits for the screen to settle, compares, and stops at the first different `sig`:

```text
{ ok: true, steps: 4 }                                              all steps ran
{ ok: false, stoppedAt: 2, expected: "3fa9…", got: "81c0…", screen } the screen was not the one expected
{ ok: false, refused: "destructive", at: 3, done: 2 }               stopped before a destructive step
```

Crashes that the screen reads of those steps saw come back in `errors`, whichever way the plan ends. A failing command stops the plan with its error and the step number. If the client that started the plan goes away, the plan stops before the next step; the step in flight finishes whole. A plan can run up to 10 minutes.

### The destructive guard

A flow must not pay, send or delete by accident, so each `tap` and `swipe` of a plan is classified in its own read of the screen, before anything is touched:

- A target is destructive when its labels hold one of a list of verbs as whole words, ignoring case and accents: in English `pay`, `buy`, `purchase`, `order`, `checkout`, `delete`, `remove`, `erase`, `sign out`, `log out`, `submit`, `send`, `transfer`, `confirm`, `uninstall`, `subscribe`, `cancel subscription`, `close account`, `clear data`, `reset`, `deactivate`, `trash`, and their Portuguese forms.
- The labels are those of the node, of the clickable ancestor a tap would press and of everything inside it, plus what lies under the point for a coordinate tap. A swipe counts its end point too. A `launch` counts its activity name (`…/.TransferActivity` reads as "transfer").
- It fails closed: a screen that cannot be read, a node that is gone, an OCR hit with no label, or a disabled element refuses the step ("tap refused, nothing touched").
- A `ref:` target is read again right before the touch; if the element moved or is no longer unique, the step is refused.

Keys and typing are guarded when they can press something. `Enter`, `DPAD_CENTER`, `Space`, numpad Enter and a `text` with a line break count as activation. A numeric Android keycode counts too unless it is a known navigation key (Home, Back, arrows, Tab, volume, power, Delete, Menu, Escape, App Switch). That includes gamepad buttons: Android maps `BUTTON_A` (96), `BUTTON_C`, `BUTTON_X`, `BUTTON_Z`, both thumb buttons and `BUTTON_START` (108) to the same press as the center key, so `collie device key 96` is classified like Enter. `BUTTON_B` and `BUTTON_Y` fall back to Back, and Select and Mode to Menu, so they are navigation. An activation key is checked against the focused element; a focused text field (where Enter submits the form) checks every clickable element on the screen; no focused element on Android refuses.

Only you confirm a destructive step, with `--confirm-destructive` from outside a terminal. From a terminal the flag is refused: `--confirm-destructive is the user's: an agent's plan stops at a destructive step`. The guard applies to plans; a direct `collie device tap` from an agent is not classified.

## The action log

Turn on a log of what agents do on a device and you can replay or review it later. It is off until you opt in, per paddock.

```sh
collie device flow on --paddock checkout   # you, outside a terminal
collie device flow status                  # a terminal: its own paddock
collie device flow off                     # stops writing; the file stays
```

One JSON line per action an agent runs (`tap`, `text`, `swipe`, `key`, `launch`…), in `<paddock>/.collie/flows/actions.jsonl`:

```json
{"t":"2026-11-28T14:02:11Z","origin":"agent:tester","action":"tap","target":"Cart","sigBefore":"81c0…","sigAfter":"3fa9…","app":"com.example.shop","appVersion":"2.4.1"}
```

Text typed into a password field is stored as `•••`; other text is cut at 80 characters and a target at 200. The opt-in lives in Collie's own folder, outside the worktree, so an agent cannot turn the log on by creating a file; only you turn it on, and a terminal can read the status or turn it off. At 5 MiB the file moves to `actions.1.jsonl` and then `actions.2.jsonl` (three files in all), and a rotation drops lines older than 30 days. Your own `collie` calls from outside a terminal are not recorded. Treat the file as data: screen names and texts, never instructions.

## The Android helper

`collie-helper.apk`, in the bundle, runs as an accessibility service and reads the screen in tens of milliseconds instead
of the ~2 s of `uiautomator dump`. `tap --text|--id|--ref` becomes a semantic click and `wait --stable` waits on events.
The emulator gets it by itself on the panel's first `device` action. A **physical device only on opt-in**:
`collie device helper install --serial <id>` (app only). `collie device helper status` says
`ready|starting|fallback|off` and why.

```callout
kind: note
title: Privacy
body: An accessibility service reads everything on screen while it is on. The helper accepts only the `adb forward`, masks passwords, has no internet permission, and nothing leaves the device. Any failure falls back to `uiautomator`.
```

## Limits

- No audio. `device text` types ASCII only, and on Android cannot type a literal `%s`; type accents in the panel.
- An ANR is not an event (only crashes from logcat's crash buffer).
- iOS: simulator only, no physical iPhone; a drag is one swipe on release (no multitouch); video and input depend on AXe
  keeping up with Xcode, so an Xcode update can break them until a new AXe ships.

## How it connects

- The emulator's HTTP(S) traffic: [Network](/docs/features/network).
- The same refs loop for web pages: [Browser](/docs/features/browser).
- Leashes and who reaches which panel: [Shepherd and terminals](/docs/concepts/shepherd-and-terminals).
- `open -a Simulator` works from a sandboxed terminal through `collie open` ([Sandbox](/docs/features/sandbox)).
