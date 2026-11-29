---
title: "Bays"
description: "A long-lived worktree inside a paddock, with its own tab, loop and validated landing; a PR only when you push it (preview)."
---

A bay is a second worktree inside a [paddock](/docs/concepts/paddocks-and-worktrees), for work that lasts: a feature, a
bug, a report. It has its own branch (`collie/bay/<name>`), its own agents, its own tab on the canvas and its own loop.
The work comes back to the paddock's branch through a **landing** that tests the exact result before it moves anything.

Use a bay when two efforts must go on side by side in one paddock and each needs more than a quick agent. For one agent's
short-lived worktree, see [fields](/docs/features/fields); for isolation between efforts that never share a base, use one
paddock each.

## Bay, field or plain agent

| | Plain agent | [Field](/docs/features/fields) | Bay |
|---|---|---|---|
| Worktree | the paddock's | one terminal's, `field-<name>` | a long one, `bay-<name>` |
| Agents in it | any | one | several, and a Shepherd |
| Loop | the paddock's | none of its own | its own, one per bay |
| Comes back by | nothing to land | `field land` / `ask --check` | validated landing, or a PR |
| Made by | `summon` | `summon --field` | `bay new` |

The "New bay" sheet in the app puts the same three side by side.

## How it connects

A bay is a worktree of the paddock's repository at `<repo>/.collie/paddocks/bay-<name>`, cut from the paddock's HEAD (or
from `--from <ref>`). It needs a git paddock, not a folder paddock. Its terminals run in the strict
[sandbox](/docs/features/sandbox) of the bay: they write the bay's tree and `collie/bay/<name>`, and the paddock and
the other bays stay closed. The bay shares the paddock's [memory](/docs/features/memory). Its loop is the
[loop](/docs/features/loop#in-a-bay) running in the bay's worktree, and its landing reads a rule from the
[factory](/docs/features/factory) block of [`collie-work.json`](/docs/reference/collie-work-json).

## Make one and work in it

```steps
items:
  - title: Create the bay
    command: collie bay new relatorio --from main
    result: "A worktree `.collie/paddocks/bay-relatorio`, branch `collie/bay/relatorio`, state active. In the app: \"New bay…\" in ⌘K or the sheet."
  - title: Summon an agent into it
    command: collie summon writer --bay relatorio "write the monthly report"
    result: The agent's terminal is born in the bay's worktree, sandboxed, and shares it with the bay's other terminals.
  - title: See where it is
    command: collie bay list
    result: Each bay with branch, state, commits past the base and open terminals.
```

The name is `a-z`, `0-9` and `-`, up to 40 characters, one per repository, and never one a field or a lane already
holds. `bay new`, `list`, `get`, `drop`, `ready`, `land` and `cancel` are CLI commands of the paddock's Shepherd; they
are not offered over MCP. Only a Shepherd makes a bay in its own paddock; you make one in the app.

`--bay` is refused with `--field` or `--no-field`, `--paddock`, `--cwd` or `--shepherd`, without the terminal sandbox, for
a bay of another paddock, for one that does not exist (`summon` never makes a bay), and for one being dropped or whose
folder is no longer its own worktree. A paddock with bays cannot be deleted: drop them first.

## Tabs and canvas per bay

As soon as a paddock has a bay, its canvas gets a tab bar: **All**, **Paddock · base** and one tab per bay. A bay's tab
shows only that bay's terminals and the panels they opened; **Paddock · base** shows the Shepherd, its agents and the
paddock's loop; **All** shows everything. A tab says "2 agents", or the bay's state when it is not active. A dot marks a
tab where something waits for you (a card, a request, an agent that needs you). The sidebar has the same bays, each with
its own agent tree, and ⌘K goes to a bay.

Under the tabs a bar shows the bay's name, state chip, branch, commits ahead, agent count and four buttons:
**Land…**, **Open PR**, **New agent in this bay** and **Discard bay** (a second click on "Confirm discard"; a patch of
the work is kept).

```callout
kind: note
title: Land… and Open PR in this build
body: "In the app the **Land…** and **Open PR** buttons are shown but disabled (the hint says \"arrives in the next wave\"). The daemon side is there: you reach it with `collie admin bay …` from a normal terminal, outside Collie. Both are described below."
```

## The states

| State (chip) | In the CLI | Meaning |
|---|---|---|
| active | `ativo` | Agents are working; nothing asked yet. |
| ready | `pronto` | Marked ready to land. A kept pre-check and, if it asked, a card wait here. |
| checking | `verificando` | A pre-check or a landing is running. |
| blocked | `bloqueado` | The last try stopped for a reason shown on the bar, with what to do. |
| awaiting PR | `aguardandoPR` | The branch was pushed; waiting for the PR to be merged. |
| landed | `aterrissado` | In the paddock's branch. Final. |
| discarded | `descartado` | Final. |

The CLI prints the state names as the daemon stores them, in Portuguese. An unknown state from a newer build reads as
active; the bay stays.

## Land a bay

A landing integrates the bay into the **paddock's branch**, locally. It never pushes. Turn it on by adding `factory.land`
to the `collie-work.json` committed at the paddock's HEAD; without it a landing answers "validated landing is off". The
rule is always read from that commit, never from the bay: a rule loosened inside a bay counts only after it has landed.

```json collie-work.json
{
  "version": 1,
  "smoke": "npm test",
  "factory": {
    "version": 1,
    "land": {
      "tests": "smoke",
      "mode": "merge",
      "base": "open",
      "auto": { "maxFiles": 10, "maxLines": 300, "allowPaths": ["docs/**", "src/content/**"], "denyPaths": ["src/auth/**"] },
      "curator": true
    }
  }
}
```

`tests` is `"smoke"` (the base's `smoke`, the default), `"areas"` (the areas the changed files touch, plus `smoke`) or
`{"command": "…"}`. `mode` is `merge` (the default), `squash` or `rebase`; `pr` is refused, because it is the "Open PR"
button. `base: "protected"` says the base takes no direct landing.

```steps
items:
  - title: Mark it ready (Shepherd)
    command: collie bay ready relatorio
    result: From active or blocked to ready.
  - title: Verify it (Shepherd)
    command: collie bay land relatorio
    result: "A pre-check in a temporary worktree. Green: the bay lands on its own only if the rule allows it, else it waits for you with a card."
  - title: Land it (you)
    command: collie admin bay land relatorio --paddock <paddock-id>
    result: Uses the kept pre-check if it still holds for the same base and head, else runs a new one, then lands. No risk rule, no curator.
```

### The pre-check

It runs in a detached worktree of the daemon at the paddock's HEAD commit, and always removes it: your tree and the bay's
are never touched. It applies the same `mode` as the landing (a conflict blocks with the files), runs the tests (up to
1800 s) and, if they pass, records the pair: base commit, bay head, the result's tree hash, mode and command. Changes
not committed in the bay are not in the result. With no commit over the base, nothing lands and the bay goes back to
ready. Tests take one of the machine's check slots, `bays.maxChecks` in `collie-work.json` (1 to 8, default 1), shared
with the loop's checks.

Before the pre-check, two gates: the paddock's [harness](/docs/features/harness) may refuse the command
`collie bay land <name>` (blocked `harness`), and a `protected` base blocks with "this base requires a PR".

### When it lands on its own

After a green pre-check the Shepherd's `bay land` decides with a fixed rule; anything unsure asks you. It lands without
you only when **all** of these hold:

- `factory.land.auto` exists with `maxFiles` (1 to 500) and `maxLines` (1 to 20000), both required.
- Every path the result brings in matches `allowPaths`; with none listed, every landing asks.
- The result is within the limits, measured as the pre-check's tree against the base's tree, the same in every mode.
- No path matches `denyPaths`, and none is Collie's own (`collie-work.json` at the root, anything under `.collie/`), a
  symlink, a submodule (or `.gitmodules`) or a binary: these always ask.
- You **pinned** the rule: Preferences › "Loops" › "Bays that land on their own" › "Pin the rule shown". If the file's
  rule changes after that, every bay asks again until you pin again. The pin covers everything the landing reads from
  the file, not only `auto`.
- With `curator: true`, the curator also approves.

`allowPaths` entries need a literal character in the first part and no `**` there; never `**`, `*`, the whole root,
`.collie`, `.git` or `collie-work.json`. A `*` or `?` does not cross `/`, `**` does, and `dir/**` also matches `dir`
itself. The pre-check runs the bay's own scripts and tests, so list only content paths (`docs/**`): listing
`Package.swift`, `Tests/**` or `scripts/**` accepts that a bay rewrites its own check.

The **curator** is one fresh agent that reads the landing's diff in a read-only copy, with no repository and no command,
under a 300 s limit. It can only ask: any failure, an empty or invalid answer, or a reject asks you. It is only called
when the rule alone said "auto".

When it asks, the bay stays ready and the app and `collie admin bay cards` show a card with up to 12 reasons, strongest
first (a symlink, then a submodule, a Collie path, a denied or not allowed path, limits, binaries, the curator). The card
is bound to one head: answer with `collie admin bay answer relatorio --paddock <id> --card <id> --allow` to land exactly
that pair, or `--deny` to drop the card. A commit made after the card voids it.

### The landing

Your land waits up to 10 minutes for the paddock to be free: a clean tree, nobody else working in it, and the paddock's
integrator, the same one [fields](/docs/features/fields#land-drop-and-dismiss) and the loop use. Then it re-applies the
merge and keeps it **only if the tree is the one the pre-check tested**; the gate is not run again, the hash is the
proof. If the base moved meanwhile it runs the pre-check again, up to twice more, then blocks `base-mudou`. The bay's
branch and worktree stay; dropping them is yours.

| Block | What happened | What to do |
|---|---|---|
| `conflito` | The merge conflicts in these files. | Merge the base into the bay and ask again; Collie does not resolve conflicts. |
| `testes` | The landing's tests failed or timed out. | Fix it in the bay. |
| `base-mudou` | The base moved several times. | Ask again. |
| `integrador-ocupado` | The paddock was busy past 10 minutes. | Ask again when it is done. |
| `base-suja` | The paddock's tree has uncommitted changes. | Commit or discard; Collie never touches them. |
| `base-protegida` | `base: protected`, or the server refused the push. | Use Open PR. |
| `harness` | The paddock's harness refuses the land. | Change the rule or land by hand. |
| `land-interrompido` | A landing was cut off with its commit already on the base and could not be undone. | See `git log` in the paddock, undo or keep it, then mark the bay ready. |

If the daemon dies mid-landing, a marker lets the next start undo it; the paddock's tree is left as it is when it
cannot.

## Open a PR (preview)

```steps
items:
  - title: Push the branch (you)
    command: collie admin bay pr relatorio --paddock <paddock-id>
    result: "Only `collie/bay/relatorio` goes to the remote; the bay becomes `awaiting PR` and the result shows where the PR is opened."
  - title: Merge it on the host
    result: With a merge or a rebase-merge. A squash does not leave the commit on the base.
  - title: Tell Collie
    command: collie admin bay pr-check relatorio --paddock <paddock-id>
    result: Marks the bay landed when the base now holds the pushed commit; otherwise it says so and keeps waiting.
```

The push is one command: `git push <remote> refs/heads/<branch>:refs/heads/<branch>`, by the daemon's own git in the
paddock's folder. The remote is `origin`, else the only one; never one you name. No other refspec, no `-u`, no
`--force`, no `--tags`, no `--no-verify`, and `push.followTags` and submodules are off. **No hook runs**, not even
`<repo>/.git/hooks`: those shims run what the project's tree says, which an agent can edit, and this push runs outside
the sandbox with your credentials. If the repository has a `pre-push` or `reference-transaction` hook, or a
`core.hooksPath`, the result says its hooks were not run, so run them yourself before publishing. It uses no `gh` and runs with your own git credentials. The host's own URL for opening a pull request is shown for GitHub, GitLab and Azure DevOps, the
repository's page for another host. A server that refuses a protected branch makes the bay `blocked` with
`base-protegida`, and a credential in the remote's output is redacted.

It needs a ready, blocked or awaiting-PR bay with at least one commit past its base, and refuses an active, checking, landed or
dropped bay, or one with an interrupted landing. `pr-check` fetches the PR's target into a private ref
(`refs/collie/pr-base/…`, deleted afterwards) and accepts the pushed commit as an ancestor or, for a rebase-merge, as
commits equivalent by `git cherry`. For a squash use `collie admin bay merged <name> --paddock <id>`: your word, no
network. Nothing watches in the background, and commits made after the push are never counted as merged.

## Loop in a bay

A Shepherd that stands in a bay runs `collie work run` in the bay's worktree. The loop and its work belong to that
context, so a loop of the paddock and one per bay run side by side. See [the loop](/docs/features/loop#in-a-bay).

## Drop a bay

`collie bay drop <name> [--keep-branch]` (or "Discard bay") dismisses the bay's terminals and what they summoned, saves
what is not committed to `<root>/bays/<name>-wip.patch`, then, without `--keep-branch`, the commits to
`<root>/bays/<name>-<n>.patch`, and removes the worktree and the branch. If a patch cannot be written the drop is refused
and nothing is lost. A running pre-check is cancelled first; a drop is refused while a push or a summon into the bay is
in flight.

## Pitfalls

- A `ready` bay with a card is not landed. The owner's click, or `--allow`, is what lands it.
- Two bays that touch the same files conflict at the second landing. Split by area, or land the first and merge the base
  into the second.
- A bay's first build is cold: the worktree has no build folder.
- Tests that read the bay's own scripts judge themselves: keep `allowPaths` to content.
