---
title: "Factory"
description: "A project profile, a doctor that scores it, runtime scenarios, baits, review by personas and an auto-land that merges locally, never pushes."
---

The factory is a set of layers on top of the [loop](/docs/features/loop) that let a work go from PRD to a merged
paddock with you approving the plan and the result, not each step. It has a **profile** in `collie-work.json`, a
**doctor** that scores it, **review by personas**, **runtime acceptance**, an entry from a **PRD**, and an **auto-land**
that merges the paddock into its base when a fixed list of conditions passes.

Use it on a project where the loop already works and you trust the checks. Everything fails closed: any doubt stops
the loop with its own reason and calls you. For the pitch, see [/features/factory](/features/factory).

```callout
kind: note
title: Local only
body: "Nothing here pushes, opens a PR or tags: the loop's auto-land is a local `--no-ff` merge into the base, and what leaves your computer stays your decision. A [bay](/docs/features/bays) lands by its own rule, also local."
```

## How it connects

The factory reads the same [`collie-work.json`](/docs/reference/collie-work-json) as the loop, always **as committed
at the base**, never from the agent's tree. It runs inside the loop: review, acceptance and the land conditions are steps
of `collie work run`. A [paddock](/docs/concepts/paddocks-and-worktrees) gets a persistent "factory paddock" mark that
only you set. The results land in the [work log](/docs/features/work-log) as notes, journal events and an immutable
summary.

## The layers and the doctor

`collie factory doctor` scores six layers from 0 to 3, read only, from `collie-work.json` and the files it cites:

| Layer | What it measures |
|---|---|
| `static` | Lint, architecture and ratchets (`factory.static.ratchets`). |
| `judge` | The gate: whether it runs tests, and where the CI runs it. |
| `verification` | Runtime scenarios (`factory.verification.scenarios`) that `collie factory verify` ran and passed. |
| `review` | Personas and threshold (`factory.review`). |
| `prose` | Memory pitfalls named to become checks (`factory.prose.traps`). |
| `guardrails` | Budget, tries, destructive commands, land, daily cap. |

It exits 1 when a layer is below `--min` (default 1). The `factory-init` Shepherd skill detects the stack and builds the
profile from the Swift, Node and Python models of the app's repository.

```json collie-work.json
{
  "version": 1,
  "gate": "bash scripts/gate.sh",
  "precheck": "npm run lint --if-present",
  "factory": {
    "version": 1,
    "review": { "personas": ["correcao", "testes", "simplicidade", "seguranca"], "threshold": "major" },
    "guardrails": { "budgetSeconds": 1800, "maxTries": 3, "land": "manual", "autoLandPerDay": 3 }
  }
}
```

`budgetSeconds` and `maxTries` become the defaults of `--budget` and `--tries`. An explicit flag wins over the profile,
the profile over the default, and `collie work status` says where each value came from. An invalid `factory` block
refuses `work run` in one line.

## Review by personas

`collie work run --review` gives each attempt an **opinion** from fresh reviewer terminals. The personas are
`correcao`, `seguranca`, `testes`, `simplicidade` and `motor-concorrencia`; `--personas auto` (default) lets the router
pick, and `--reviewer-model` sets their model.

```compare
before:
  title: What the review can do
  items:
    - Veto an attempt with a confirmed `blocker` or `major` finding (file and line)
after:
  title: What it cannot do
  items:
    - Approve alone; the check and the gate still decide
    - Prove independence; it shares `~/.claude.json` with the agents
```

A mute or invalid reviewer equals no `--review`. `--no-review` turns it off even when the profile turns it on.

## Runtime acceptance

The check judges the code; `--accept` judges the **result running** (the screen opens, the service answers):

```sh
collie work task add "Login screen" --spec docs/specs/login.md \
  --check "swift test --filter LoginTests" \
  --accept "scripts/accept/login.sh" --accept-timeout 900
```

Order in an attempt: check, gate, acceptance, opinion. The command stays in the work's state and is never read from the
worktree. `--accept-timeout` defaults to 600 s, at most 1800. A failure counts as a failed attempt, with up to 64 KB of
its output in the next attempt's note.

## From a PRD to tasks

```steps
items:
  - title: Keep the PRD (owner)
    command: collie work prd add prd.md --origin "LIN-123" --terminal <shepherd>
    result: An immutable copy (up to 1 MiB, mode 0444) and its sha256 in the active work.
  - title: Write the plan (Shepherd)
    command: collie work plan lint docs/plan-x
    result: "The `factory-plan` skill writes `waves.md` and `tasks/*.md`; the linter refuses with file and line and prints the package's sha256."
  - title: Approve the plan (owner)
    command: collie work plan apply docs/plan-x --approve <sha256> --terminal <shepherd>
    result: Creates the tasks, each wave needing the one before. It never starts the loop.
```

The linter refuses a task with no runnable check, a check that only greps or lists the task's own file, a card over
1500 characters, a cycle in `needs` and a task with no test cited. If one byte changes, the hash changes.

## Auto-land

```steps
items:
  - title: Mark the paddock (owner only)
    command: collie paddock factory my-paddock on
    result: "Refused unless the profile is valid with `static` and `judge` at 1 or more. Never by MCP or an agent terminal."
  - title: Run with the land
    command: collie work run --max 6 --auto-land
    result: "The card says `AUTO-LAND at the end` with the gate, the CI and the local merge."
```

`--auto-land` needs a factory paddock, a committed profile with a `gate`, and review on. When every task is done, the
loop checks in order, stopping at the first failure: the paddock is still factory, the daily cap, no file that judges the
land was edited, the gate on HEAD, a clean review of each task, the acceptance, the local CI (`factory.autoland.ci`,
else `scripts/ci/run-tests.sh`, 1800 s), a clean tree, an unmoved base, nobody else working. Then `paddock land` by
merge.

Each failure has its own `stopReason`: `landGateRed`, `landReviewVeto`, `landAcceptRed`, `landCiRed`, `landDirty`,
`landBaseMoved`, `landConflict`, `landNotFactory`, `landDailyCap`, `landNothing`, `landTasksNotDone` and, before the next work of a chain, `landDoctorRegressed` (the doctor no longer gives `static` and `judge` at least 1). When it stops without landing, the
attempt's commits become a patch in `work-loops/<work>/discarded/` (recover with `git am`) and their tasks reopen.

`--auto-land` and `--queue` are refused in a [bay](/docs/features/bays#loop-in-a-bay): a bay lands by `collie bay land` and
your click, not by the loop.

### Queue and caps

- `--auto-land-max N` (default 1, at most 5): how many works one execution lands.
- `--queue`: you approve the work now and it waits in the paddock's queue; a chain runs it after a land.
- `factory.guardrails.autoLandPerDay` (1 to 20, default 3): lands per 24 h, from a record the daemon keeps.

Every `--auto-land` execution ends with a markdown summary written once in the daemon's folder
(`work-loops/<work>/autoland/…md`, mode 0444): times, `stopReason`, base before and after, who approved and who vetoed,
and the line to revert, as text.

## Verification scenarios

A scenario is a project command that exercises an area at runtime (brings the service up, opens the screen, runs the
flow) and exits 0 when the behavior holds. The doctor's `verification` layer counts it only after it ran, with that
command, and passed.

```json collie-work.json
{
  "factory": {
    "version": 1,
    "verification": {
      "scenarios": [
        { "area": "web", "command": "bash scripts/verify-web.sh", "timeout": 300 }
      ]
    }
  }
}
```

`timeout` is from 1 to 600 s (default 120); a profile holds up to 100 scenarios.

```steps
items:
  - title: Run them
    command: collie factory verify --area web
    result: "Each scenario runs once, in the daemon, under the calling terminal's sandbox, bounded by its timeout; a timeout is recorded as exit 124."
  - title: Read the record
    command: collie factory doctor
    result: "Layer `verification`: 3 when all pass (2 if a UI area has no scenario), at most 1 after a failure, at most 2 while one has never run or its command changed after the last run."
```

`collie factory verify` exits 1 when a scenario failed. The CLI writes the results to
`.collie/factory/verification-results.json` in your process (the daemon never writes it); a run replaces the previous
one of the same area and command. Without `--area` it runs them all; the timeouts of the chosen scenarios must add up to
under 3540 s, or nothing runs: split by `--area`. Run it from a sandboxed terminal: without a sandbox profile it is
refused before anything runs.

## Baits and ratchets

A **bait** is a known defect planted on purpose to check that the factory catches it. The catalog is
`docs/fabrica/iscas/catalogo.json` of the project (each bait has an `id`, a `stack`, the `layer` that should catch it, a
patch and what to `expect`: `check-fail`, `veto` or `guard`). The `factory-init` skill copies the app's catalog into your
project when you ask for baits.

```steps
items:
  - title: List the catalog
    command: collie factory bait list
    result: Id, stack, layer that should catch it and expected outcome. Read only.
  - title: Plant one (owner)
    command: collie factory bait run <id> --timeout 900
    result: "Runs in a disposable clone of what is committed, outside a Collie terminal: the gate of `collie-work.json` on the patched copy."
  - title: Read the rate
    command: collie factory bait report
    result: Capture rate per layer and per persona, the baits that got past and what they cost.
```

`bait run` proves only the **mechanical judge**, the project's `gate`. It clones the committed project (never your
working tree; from a linked worktree it needs the repository's adopted harness base) into a folder it always removes,
reads the gate from the clone **before** applying the patch (a bait cannot choose its own judge), and runs the gate
first on the clean copy: if that already fails, the answer is "inconclusive" and nothing is recorded. Then it applies the
patch and runs the gate again, offline, in the strict sandbox, for at most `--timeout` seconds (1 to 1800, default 900).
A failing gate, or one that hangs past the timeout, is a bait **caught** (exit 0). A gate that passes is a bait that got
past (exit 1): strengthen that layer. A bait whose `expect` is `veto` or `guard` needs an agent, so it answers `pending`
(exit 2) and records nothing: run those with the `factory-bait` skill. An agent never runs `bait run`; only you do, and the
CLI writes the result to `.collie/factory/bait-results.json`. A bait that got past a layer takes 1 off that layer in the
doctor.

`collie factory ratchet check|update|raise <name>` runs a measure whose baseline only goes down; `raise` needs a
`--reason`.

## Known limits

- A reviewer is a probabilistic veto: it can approve a justified bug. The gate, the CI and the acceptance are the hard
  checks.
- `factory.guardrails.destructive` is a warning only; it blocks nothing.
- A `work stop` between the last attempt and the land leaves the task done with its commit in the paddock.
- With `--parallel` above 1, a commit made after the integration is not reviewed again.
