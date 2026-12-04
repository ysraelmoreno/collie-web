---
title: "collie-work.json"
description: "The per-project file that sets the loop's gate, the check areas, the harness, fields, the check limit and the factory profile, with its landing rules."
---

`collie-work.json` is an optional file at the root of a project. It gives the [loop](/docs/features/loop) its defaults (the gate and the pre-check), names test commands so tasks can be checked by area, sets how [fields](/docs/features/fields) behave, holds the [harness](/docs/features/harness) rules for work outside a loop and the [factory](/docs/features/factory) profile. Without it, every command behaves as if it were not there.

Commit it. The loop, the harness and the landing read the version in the commit (`HEAD`), never your working tree, so the agents they judge cannot change the rules by editing the file. For the harness, a commit applies at once, looser or not: see [The committed harness](/docs/features/harness#the-committed-harness).

## Example

The Collie repository's own file:

```json collie-work.json
{
  "version": 1,
  "gate": "scripts/ci/lint.sh && scripts/ci/check-architecture.sh",
  "smoke": "swift test --disable-sandbox --filter WorkLoopTests --filter AttemptMachineTests --filter WorkStoreTests --filter LoopJournalTests --filter CommandsTests",
  "areas": {
    "work": "swift test --disable-sandbox --filter WorkCommandTests --filter WorkLoopReviewTests --filter LaneHostTests",
    "factory": "swift test --disable-sandbox --filter FactoryDoctorTests --filter FactoryProfileTests --filter FactoryBaitTests --filter FactoryModelsTests --filter RatchetTests",
    "ask": "swift test --disable-sandbox --filter AskTests --filter AskClockTests"
  },
  "factory": {
    "version": 1,
    "static": {
      "architecture": ["scripts/ci/check-architecture.sh"]
    },
    "review": {
      "personas": ["correcao", "motor-concorrencia", "seguranca", "simplicidade", "testes"],
      "threshold": "major",
      "callOwner": true
    },
    "guardrails": {
      "budgetSeconds": 14400,
      "maxTries": 3,
      "destructive": ["git push", "git reset --hard", "git clean", "rm -rf", "paddock land"],
      "land": "manual"
    },
    "prose": {
      "traps": ["07d5be97", "2f68ae8d", "d38f661a", "0d2e6e32", "1dcc610a", "33d74083"]
    }
  }
}
```

## Top-level keys

| Key | Type | Default | What it does |
|---|---|---|---|
| `version` | number | — | Optional. If present, must be `1`. |
| `gate` | command | none | Default for `collie work run --gate`: runs after every check that passed. Required for `--auto-land`. |
| `precheck` | command | none | Default for `collie work run --precheck`: a fast check in the agent's session before the full one. |
| `smoke` | command | none | Appended to every check built from areas. |
| `areas` | object, name → command | `{}` | Named checks for `collie work task add --area`. |
| `full` | command | none | Read and shown by `collie work config`. Nothing else uses it. |
| `fields` | object | — | `default` and `max`, below. |
| `harness` | object | none | Checks and guardrails outside a loop, below. |
| `bays` | object | none | `maxChecks`, below. |
| `factory` | object | none | The factory profile, below. |

An unknown key at the top level or under `fields` is a warning ("chave desconhecida ignorada: …"), not an error.

### Commands

Every command is a string of at most 1000 characters, not blank, with no control characters (newline, tab, NUL) and no invisible format characters. It runs in a shell, in the worktree, under the loop's sandbox, with exit 0 meaning pass.

`smoke` and the `areas` commands are joined with `&&`, so they may not contain `;`, `||`, `#` or a lone `&`: those would change what the joined check means. Put that logic in a script of the project and call the script. `gate`, `precheck` and `full` are not joined and are not checked for these characters.

### Areas

An area name uses `a-z`, `0-9` and `-`, 1 to 40 characters; at most 50 areas.

```sh
collie work task add "Fix ask timeout" --spec docs/ask.md --area ask,work
```

builds the task's check as `<ask> && <work> && <smoke>`, in the order you asked, each area once. `--area` and `--check` together are refused. The check is built when the task is added, from the file in the working tree, and the task keeps the built command.

### fields

| Key | Type | Default | Range |
|---|---|---|---|
| `fields.default` | boolean | `false` | With `true`, `collie summon` gives the agent a field when `--field` would be accepted. `--no-field` turns it off for one summon. |
| `fields.max` | integer | `4` | 1 to 8 live fields per paddock. |

Read from the paddock's `HEAD`. An invalid file means the defaults.

```callout
kind: status
title: Preview
body: "Fields are a preview since 0.3.0."
```

### harness

Checks and guardrails for agents working outside a loop. It is read strictly, like `factory`: an unknown field at any level is an error with its path (the text is in Portuguese: `campo desconhecido 'harness.commit.retries' na harness`), and an invalid block makes the whole file invalid: the hooks then allow with a warning (a session that already loaded the harness keeps guarding with it). Without the key nothing changes. What each layer does, the modes and the base are in [Harness](/docs/features/harness); this table is only the shape.

| Key | Type | Default | Limits |
|---|---|---|---|
| `precheck` | command | none | Runs 5 s, on the session's first prompt. |
| `edit` | list of `{paths, run, mode?, timeout?}` | `[]` | Up to 10 rules; `paths` 1–10 globs; `timeout` 1–600 s, default 5. |
| `turnEnd` | `{run, mode?, timeout?}` | none | `run` is a command or `"areas"`. `timeout` 1–600 s, default 120. |
| `commit` | `{run, mode?, timeout?}` | none | `run` is a command or `"gate"`. `timeout` 1–600 s, default 600. |
| `guardrails.deny` | list of `{match, mode?, message?}` | `[]` | Up to 40. |
| `guardrails.protect` | list of globs | `[]` | Up to 40. |
| `guardrails.protectMode` | `"advisory"`, `"ask"` or `"block"` | `"block"` | What a hit of `protect` is. |
| `guardrails.requireBefore` | list of `{match, check}` | `[]` | Up to 40. `check` is `"gate"`, `"smoke"` or the name of an area of the file. |

`mode` is `"advisory"`, `"ask"` or `"block"` and defaults to `advisory`. Commands follow the rules of the other commands (1000 characters, no control characters). A `match`, glob or `message` is non-empty text of at most 200 characters with no control characters. A `commit` of `"gate"` in a file with no `gate` runs nothing and says so at commit time.

[`collie harness init`](/docs/features/harness#presets) writes a starting section.

### bays

```json
{ "bays": { "maxChecks": 2 } }
```

`bays.maxChecks` is how many checks the machine runs at once, whatever loop runs them: an integer from 1 to 8, default 1. It takes effect when a loop approved with it starts, so `collie work config` shows the limit in force. Any other key under `bays` is an error ("unknown key in collie-work.json's 'bays': k (only maxChecks)").

## The factory block

`factory` is read strictly: an unknown field at any level is an error ("unknown field '…' in the factory profile"), and an invalid block makes `collie work run` refuse, in one line. It is applied from the base commit, never from the agent's tree.

| Key | Type | Default | Notes |
|---|---|---|---|
| `version` | number | — | Required, `1`. |
| `static.architecture` | list of commands | `[]` | Up to 50. |
| `static.ratchets` | list of `{name, measure, baseline?}` | `[]` | Up to 50. `name` is an area-style name, `measure` a command, `baseline` a path in the repository. Names must not repeat. |
| `verification.scenarios` | list of `{area, command, timeout?}` | `[]` | Up to 100. `timeout` 1–600 s, default 120. A scenario exits 0 when the behavior holds; `collie factory verify` runs it sandboxed and records the result. |
| `review.personas` | list of names | `[]` | Up to 20, from `docs/fabrica/personas`, no repeats. |
| `review.threshold` | `"blocker"` or `"major"` | `"major"` | What severity of confirmed finding vetoes. |
| `review.callOwner` | boolean | `false` | |
| `guardrails.budgetSeconds` | integer, 60–86400 | `14400` | Default for `--budget`; above the loop's ceiling of 43200 it is capped. |
| `guardrails.maxTries` | integer, 1–10 | `3` | Default for `--tries`. |
| `guardrails.destructive` | list of strings | `[]` | Up to 50, 200 characters each. Shown as a warning only; blocks nothing. |
| `guardrails.land` | `"manual"` or `"factory-paddock"` | `"manual"` | Shown, not enforced: the auto-land only runs with `work run --auto-land`. |
| `guardrails.autoLandPerDay` | integer, 1–20 | `3` | Lands per 24 h. |
| `autoland.ci` | command | `scripts/ci/run-tests.sh` | The local CI the auto-land runs. |
| `autoland.timeoutSeconds` | integer, 60–86400 | `1800` | |
| `prose.traps` | list of ids | `[]` | Up to 200 memory ids, 8 lowercase hex characters each. |
| `land` | object | none | How a bay lands in its paddock, below. Absent, validated landing is off. |

A `baseline` path must be relative, at most 200 characters, with no `..`, `.` or empty part, and must not point into `.git`, `.collie` or at `collie-work.json`.

Turning a paddock into a factory paddock (`collie paddock factory <name> on`, owner only) needs a profile whose doctor layers `static` and `judge` score at least 1, committed and not ignored by git. `collie factory doctor` gives the scores.

```callout
kind: status
title: Preview
body: "The factory and the auto-land are a preview since 0.2.0. An auto-land is a local `--no-ff` merge: it never pushes, opens a PR or tags."
```

### factory.land

The rules for landing a **bay** (a work lane inside a paddock, on its own branch) into the paddock's base. They are read from the `collie-work.json` committed at the **paddock's** `HEAD`, never from the bay: a rule loosened inside a bay only counts once that bay has landed. `collie bay land <name>` runs the pre-check and never lands; the owner's click does, unless the auto rule below lets it.

| Key | Type | Default | What it does |
|---|---|---|---|
| `tests` | `"smoke"`, `"areas"` or `{"command": "…"}` | `"smoke"` | The pre-check on the result of the merge. `"areas"` runs the areas of the changed files plus `smoke`; the object runs one command on its own, not chained. `smoke` and `areas` need a top-level `smoke` ("factory.land.tests is 'smoke' but the file defines no smoke"). |
| `areas` | list of area names | none | Only with `tests: "areas"`: which areas, instead of the ones of the changed files. Up to 20, each must exist in `areas`. |
| `mode` | `"merge"`, `"squash"` or `"rebase"` | `"merge"` | How the bay joins the base. `"pr"` is refused: it is the "Open PR" button, not a landing mode. |
| `base` | `"open"` or `"protected"` | `"open"` | With `"protected"` the base takes no direct landing: the bay is blocked with "this base requires a PR". |
| `auto` | object | none | The owner's limits for a landing without a click. Absent, every landing asks. |
| `curator` | boolean | `false` | A reviewer agent that can only ask. Has no effect without `auto`. |

A bay is also blocked if the paddock's harness, evaluating `collie bay land <name>`, answers `block` or `ask` (a landing cannot ask).

#### auto

```json
"land": {
  "tests": "areas",
  "auto": {
    "maxFiles": 20,
    "maxLines": 800,
    "allowPaths": ["docs/**", "*.md"],
    "denyPaths": ["docs/legal/**"]
  },
  "curator": true
}
```

`maxFiles` (1–500) and `maxLines` (1–20000) are required: an empty `auto` is never "unlimited". The diff counted is the pre-check's tree against the base's tree, without rename detection, so it is what really comes in.

| Key | Limits |
|---|---|
| `allowPaths` | Up to 40 globs. **A bay lands on its own only if every path of its diff matches one.** Empty, it always asks. The first part of the glob needs a literal character and no `**`: never `**`, `*`, `*/**`, `.collie`, `.git` or `collie-work.json`. `docs/**` and `*.md` are fine. |
| `denyPaths` | Up to 40 globs. A path that matches always asks. |

Globs are relative to the repository, at most 200 characters, with no leading `/`, `~` or `$`, no `..` component, no backslash and no repeats; `**` crosses `/`, `*` and `?` do not; case is ignored. Do not list tests, scripts, `Package.swift` or build files in `allowPaths`: the pre-check runs the bay's own copy of them, so that accepts a bay rewriting its own check.

It always asks, whatever the lists say, for `collie-work.json` or anything under `.collie/`, a symlink, a submodule (or `.gitmodules`) and a binary file (which counts as past `maxLines`).

The rule only counts after **you pin it**: Preferences › Loops, "Bays that land on their own", "Pin the rule shown". The pin is a hash of everything the landing reads: all of `factory.land`, `smoke` and `areas`. Change any of them and the bays ask again, with "the collie-work.json auto rule changed after the owner pinned it", until you pin again. An unpinned or changed rule never reaches the curator.

With `curator: true` and a pinned, passing rule, one agent reads the diff (a read-only copy, 300 s) for secrets, release or CI changes, mass deletion, sandbox or harness changes, new dependencies and migrations. It can raise an `auto` into an ask with one line per concern; it can never lower one. Any failure of the curator is an ask.

## Which value wins

For `work run`, an explicit flag wins over the profile, and the profile over the built-in default. `collie work status` says where each value came from: "flag", "profile" or "default".

| Setting | Order |
|---|---|
| Gate, pre-check | `--gate` / `--precheck`, then `gate` / `precheck` |
| Tries | `--tries`, then `guardrails.maxTries`, then 3 |
| Budget | `--budget`, then `guardrails.budgetSeconds` (capped at 43200), then 14400 |
| Review | `--review` or `--no-review`, then `factory.review` |

## How the loop reads it

```steps
items:
  - title: From the commit
    result: "`work run` reads `collie-work.json` from `HEAD`. The file must be a regular file (not a link) of at most 16 KB."
  - title: Uncommitted changes
    result: "\"warning: collie-work.json has uncommitted changes; the loop uses the committed version (HEAD), without them\""
  - title: Invalid outside factory
    result: "A warning, and the loop runs with built-in defaults."
  - title: Invalid factory block
    result: "`work run` refuses."
  - title: An attempt edits the file
    result: "The attempt is not judged (\"alterou collie-work.json\"), unless the task's spec names the file."
```

## collie work config

`collie work config` shows what the file in the working tree resolves to and runs nothing. It prints the path, the `gate`, `precheck`, `smoke` and `full` commands ("(not set)" when absent), each area as the full check it becomes, and the warnings; then "Read only: no command from the file was run." It also lists the harness in force (the base, with the commit it came from, not the working tree's), the `bays.maxChecks` line and "machine check limit in force: N at once". It does not show `fields` or `factory`. With `--json` the keys are `output`, `exists`, `source`, `path`, `warnings`, `areas`, `gate`, `precheck`, `smoke`, `full`, `harness` and `maxChecks`. Without a file: "no collie-work.json in this project".

## Errors

| Case | Message |
|---|---|
| Over 16 KB | `collie-work.json is N bytes; the limit is 16 KB` |
| Not JSON | `collie-work.json is not valid JSON` |
| Not an object | `collie-work.json must be a JSON object ({ ... })` |
| Wrong version | `collie-work.json has version V; only version 1 is accepted` |
| Command too long | `the command 'k' has N characters; the limit is 1000` |
| Control character | `the command 'k' has a control character (line break, tab, NUL...)` |
| Empty command | `the command 'k' is empty` |
| `;`, `\|\|`, `#`, `&` in smoke or an area | `the command 'k' has 'T', which changes the meaning of the assembled check (area && smoke); put that in a project script and call the script` |
| Bad area name | `invalid area name 'n': use a-z, 0-9 and '-', 1 to 40 characters` |
| Unknown area | `area 'n' does not exist in collie-work.json; available: …` |
| `bays.maxChecks` out of range | `'bays.maxChecks' in collie-work.json is N; use 1 to 8` |
| `factory.land` with no `smoke` | `factory.land.tests is 'smoke' but the file defines no smoke` |
| Wrong `allowPaths` entry | `'g' in 'factory.land.auto.allowPaths[i]' cannot be an allowPaths entry: …` |
| `fields.max` out of range | `'fields.max' in collie-work.json is N; use 1 to 8` |
| A link | `collie-work.json is a symbolic link; only a regular file is read` |

## Starting points

`docs/fabrica/modelos/` in the Collie repository has profiles for Swift, Node and Python, each with a `gate` script, a `precheck`, a `smoke`, one area and a factory block. The `factory-init` Shepherd skill picks one for your stack.

## Related

- [Loop](/docs/features/loop): what the gate and the check judge.
- [Factory](/docs/features/factory): the doctor, review and auto-land.
- [Harness](/docs/features/harness): the layers and modes behind the `harness` key.
- [CLI reference](/docs/reference/cli): `work run`, `work task add`, `work config`.
