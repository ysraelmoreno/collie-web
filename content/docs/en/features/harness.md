---
title: "Harness"
description: "Checks and guardrails for the agents that work outside a loop, set in collie-work.json and enforced by Claude, Cursor and git hooks."
---

The [loop](/docs/features/loop) has its own gate. The harness is the same idea for everything outside a loop: a Claude or Cursor agent you talk to, a worker a Shepherd summoned, or you in a terminal of the paddock. You write the rules once, in the `harness` key of [`collie-work.json`](/docs/reference/collie-work-json), and Collie applies them where the agent acts: before a tool call, at the end of a turn, at `git commit` and at `git push`.

It is a guardrail for a cooperative agent, not a prison. The honest limits are at the end of this page.

## An example

```json collie-work.json
{
  "version": 1,
  "gate": "scripts/ci/lint.sh",
  "smoke": "scripts/ci/smoke.sh",
  "areas": { "api": "scripts/ci/api.sh" },
  "harness": {
    "precheck": "scripts/harness-precheck.sh",
    "edit": [{ "paths": ["src/**/*.ts"], "run": "scripts/ci/lint.sh", "mode": "advisory" }],
    "turnEnd": { "run": "areas", "mode": "ask" },
    "commit": { "run": "gate", "mode": "block" },
    "guardrails": {
      "deny": [{ "match": "git push --force*", "mode": "block", "message": "force-push is the owner's" }],
      "protect": ["scripts/ci/**", "collie-work.json"],
      "requireBefore": [{ "match": "git push*", "check": "gate" }]
    }
  }
}
```

Without the key nothing changes. With it, every field is optional and every mode starts at `advisory`.

## The layers

| Key | Runs | What it does |
|---|---|---|
| `precheck` | On the session's first prompt, and again when `HEAD` or the loop state changes | A command (5 s, output cut to 1 KB) whose output goes into the agent's context. A failure becomes a short warning, never a block. |
| `edit` | Before a write to a file that matches `paths` | Only reminds the agent: "after this edit run `<run>`". Collie does not run it. Up to 10 rules, 10 globs each, `timeout` 1–600 s (default 5). |
| `turnEnd` | When the agent's turn ends with files changed | Runs `run`: a command, or `"areas"` for the areas whose name is a folder in the changed paths, plus `smoke`. Default 120 s. |
| `commit` | In git's `pre-commit` | Runs `run`: a command or `"gate"`. Default and top timeout 600 s. |
| `guardrails.deny` | Before a shell command | A glob on the command (`git push*`) with an optional `message`. Up to 40. |
| `guardrails.protect` | Before a write, and at the end of the turn | Paths the agent may not change. Up to 40. |
| `guardrails.requireBefore` | Before a shell command | The command only passes after `collie harness check <gate\|smoke\|area>` passed on this exact tree. Up to 40. |

A changed file in a turn is whatever differs in the tree (`git status` plus a content hash), not only what the write tools reported: a turn that edited with `sed -i` still runs `turnEnd`. Above 500 files `"areas"` runs `smoke` instead of picking areas.

## Modes

Each rule has a `mode`: `advisory`, `ask` or `block`. It means different things per layer.

```tabs
tabs:
  - label: advisory
    body: "The agent is told and goes on. A `deny` hit becomes context (\"harness: …\"); a failing `turnEnd` becomes a notice; a failing `commit` prints the output and the commit proceeds."
  - label: ask
    body: "A confirmation is owed. **In this version the app has no card for it, so an `ask` is refused** (the message says the confirmation did not arrive). A failing `turnEnd` in `ask` blocks the turn like `block` does."
  - label: block
    body: "Refused. A tool call gets a refusal with the rule's message; a failing `turnEnd` blocks the Stop (at most 3 in a row, the 4th turn end passes); a failing `commit` or push exits 1."
```

`guardrails.protectMode` sets what a hit of `protect` is: `block` by default. Below `block`, a protected file that differs from the base at the end of the turn is a warning with the file names.

## Built-in rules

Always on, outside the file, `block`. They exist so an agent cannot switch the git hooks off:

- `--no-verify` (any unambiguous abbreviation), and `-n` on `git commit`.
- `git -c core.hooksPath=…`, `git config core.hooksPath` (set or unset), `include.path` / `includeIf`.
- Writing `GIT_CONFIG_*`, `GIT_DIR`, `GIT_WORK_TREE`, `GIT_EXEC_PATH`, `GIT_INDEX_FILE` or `GIT_OBJECT_DIRECTORY` in any shell form (assignment, `export`, `read`, `printf -v`, `let`, `for`, `((…))`, namerefs), or clearing them (`unset`, `env -i`).
- `git commit-tree` (a commit without hooks), a git alias definition, `git update-index --skip-worktree` / `--assume-unchanged`, and `git config` of `filter.*`, `core.attributesFile`, `core.fsmonitor`.
- `collie-work.json` and `.collie/**` are always protected.

## How a command is read

A shell command is split into segments (`&&`, `;`, `|`, `$(…)`, `sh -c`, `eval`, wrappers like `env`, `sudo`, `xargs`), each normalized (`git -C x push` → `git push`, `/usr/bin/git` → `git`) and matched with the glob. The most severe verdict wins; on a tie the first. What it cannot read (open quotes, a dynamic command word, too deep or too long, control characters) fails closed: with a `block` rule in the file the command is refused naming it, without one it is an `ask`.

`protect` follows the real target: relative, `~`, `../`, `cd` and symlinks, in any case, and also looks at the result: at the end of the turn it compares the protected files by content with the base, whoever wrote them.

## Where it is enforced

| Layer | Claude | Cursor |
|---|---|---|
| `precheck` | Context at `UserPromptSubmit` | Context at `sessionStart` |
| `edit`, `protect`, `deny`, `requireBefore` | Refusal or context at `PreToolUse` | Refusal at `preToolUse`; advisory text is not shown |
| `turnEnd` | Blocks the `Stop` (up to 3 in a row) | No end-of-turn hook: after ~2 s idle the failure is typed as the next message, up to 3 per session. `block` acts as `advisory`. |
| `commit`, `requireBefore` on push | Git hooks | Git hooks |

The git hooks cover every terminal of the paddock, agent or shell: the daemon gives each terminal a read-only folder with `pre-commit` and `pre-push` through `GIT_CONFIG_*` environment variables, never in `.git/config`. `pre-commit` runs `commit`; `pre-push` demands the `requireBefore` check on the commit that goes out (deleting a remote branch owes none). After they pass, the repository's own hook runs. Terminals that a running loop runs are left alone: the loop has its own gate. The Shepherd, summoned workers and your own terminals stay under the harness. Details in [Agent hooks](/docs/internals/agent-hooks).

## The base

A paddock's agent can move `HEAD` and edit the file, so "what `HEAD` says now" is not the rule. Each paddock keeps a **base**: the first readable harness seen there and the commit it came from, in the daemon's folder, outside the worktree.

```steps
items:
  - title: HEAD at least as strict
    result: "Every rule kept at the same or a stricter mode, every `protect`, `deny` and `requireBefore` still there, commands unchanged. It replaces the base by itself."
  - title: HEAD looser
    result: "Rule gone, mode lowered, command changed, no harness, no file or unreadable. Ignored: the base applies, with a warning."
  - title: Only the owner loosens it
    command: collie harness adopt --paddock <id>
    result: "Admin token, refused inside a Collie terminal. `--clear` drops the base (the repository's too); the next read pins `HEAD`'s."
```

Inheritance: a new paddock starts from the repository's base (the first harness read anywhere in it), never from the branch its creator is on; a paddock created from a clone takes its creator's base, and the warning says "inherited from" it. A bay (a work lane inside a paddock) gets a frozen copy of its paddock's base when it is created and keeps its own.

For `protect`, the base also holds the protected files' content. A file that differs is `protectMode`'s case; one that equals the tip of the base branch or its merge-base with `HEAD` only warns "the base moved", so the owner merging a change never blocks the agent.

## Commands

```sh
collie harness explain "git push origin main"
```

Reads the committed harness (the base) and says what the command would hit, without running it. Any terminal may ask; the MCP tool is `harness_explain`. The text lines are in Portuguese:

```text
comando: git push origin main
modo: block
regra: guardrails.requireBefore 'git push*'
mensagem: rode `collie harness check gate` antes
requireBefore exige: gate
```

| Command | What it does |
|---|---|
| `collie harness explain "<command>"` | The rule, mode, message and checks a command hits; plus the per-layer table of what can block in Claude and in Cursor. Also in `--json`: `command`, `mode`, `rule`, `message`, `requires`. |
| `collie harness check <gate\|smoke\|area>` | Runs the check from the committed file in the terminal's sandbox and records the result for this terminal, this tree and this `HEAD`. Exits 1 if it fails or if the tree changed while it ran. Also a MCP tool. |
| `collie harness doctor` | Checks the terminal's git-hooks folder: present, readable, not writable, both scripts executable. Missing, git runs without them. Exits 1 on a problem. |
| `collie harness init [--preset <name>] [--print]` | Writes a ready-made `harness` section. |
| `collie work config` | Also lists the harness in force, with the commit it came from. |

### Presets

`harness init` is the owner's: it refuses inside a Collie terminal, and when the file already has a `harness` key (even `{}`). It inserts the section as text, leaves the rest of the file byte for byte and refuses a result over 16 KB. Commit the file afterwards. The default is `minimo`; `--print` shows the file and writes nothing.

| Preset | Adds |
|---|---|
| `minimo` | `deny` for `git push*`, `*--no-verify*` and `rm -rf*` (all `block`); `protect` for `collie-work.json` and `scripts/ci/**`. |
| `estrito` | `minimo`, plus `commit` running the `gate` in `block`, `turnEnd` `"areas"` in `ask` (only if the file defines areas) and `requireBefore` the `gate` on `git push*`. Needs a `gate`. |
| `semgrep` | `minimo`, plus `commit` running `semgrep --error` in `block`. Warns if there is no `.semgrep.yml`. |

The `message` texts the presets write are in Portuguese; edit them.

## What it does not stop

```callout
kind: warning
title: A cooperative agent
body: "A git hook holds an agent that follows the rules. The built-in rules refuse the ways around it in Claude and Cursor, and the folder's read-only mode holds only under the Collie sandbox. A push is really stopped by branch protection on the remote."
```

- Interpreters (`python -c`, `node -e`) and scripts run by path are not looked into.
- Cursor's `preToolUse` shows only refusals: an `advisory` hit and the `edit` reminders do not reach a Cursor agent.
- Codex has no harness hooks. Git hooks still apply to it.
- Cursor has no end-of-turn hook, so `turnEnd` there is a follow-up message.
- A key that is wrong is an error with its path, never a warning, so a typo cannot silently disable a guardrail. The text is Portuguese: `campo desconhecido 'harness.commit.retries' na harness`.

## Related

- [collie-work.json](/docs/reference/collie-work-json): every key of the file.
- [Agent hooks](/docs/internals/agent-hooks): what Collie writes for each terminal.
- [Loop](/docs/features/loop): the gate the harness steps aside for.
- [Sandbox](/docs/features/sandbox): what holds the hooks folder read-only.
