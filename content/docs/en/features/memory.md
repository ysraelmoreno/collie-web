---
title: "Memory"
description: "Decisions, maps and pitfalls the daemon keeps per project and lot, injected into each agent's prompt and kept honest by use."
---

Collie's memory is what the daemon keeps between sessions: **decisions**, **map** entries (what a file or folder is
for) and **pitfalls**, per project and per lot. Agents save to it, the curator distils conversations into it, and the
daemon injects the relevant part into every Claude prompt, so a new session starts knowing what the last one learned.

Use it so agents stop re-reading the same code and repeating the same mistakes. Search it before reading code; save a
memory when you decide something the code does not say. For the pitch, see [/features/memory](/features/memory).

## How it connects

- **Scopes follow lots, not leashes.** A [lot](/docs/concepts/shepherd-and-terminals) groups terminals working on one
  effort; its memory and its board are visible only to its members. Who talks to whom is still only the leash.
- **The [work log](/docs/features/work-log)** feeds it: when a work closes, its summary is saved as an unreviewed
  decision.
- **Claude hooks** do the injection at session start, at each prompt and after compaction (see
  [agent hooks](/docs/internals/agent-hooks)).
- **The [curator](/docs/internals/curator)** reads conversations, checks contested memories and consolidates
  duplicates.
- **The [factory](/docs/features/factory)** can turn a named pitfall into a check (`factory.prose.traps`).

## Scopes

| Scope | Who sees it |
|---|---|
| `global` | Everywhere. |
| `project` | The terminal's repository. Old memories with no lot are project memories. |
| `paddock` | One paddock of the project. |
| `lot` | Only the lot's members. |

An agent reads its lot, its project and the global scope, never another lot's, even in the same pasture. Only the app
and a Shepherd that reaches every member of a lot can search or enter it (`--lot`, `--all`). `collie memory save`
defaults to the lot when you are in one, else the project.

## Save and search

```sh
collie memory search fields land patch             # before re-reading code
collie memory save --kind decision --subject auth-tokens \
  --title "Tokens live in the Keychain, not in files" \
  "The daemon reads them on start; tests use a fake store."
collie memory save --kind map --subject work-store --path Sources/Work \
  --title "Work registry: tasks, jobs, notes, commits"
```

A new save on the same `--subject` replaces the old one. `search` returns 10 results by default, at most 50.

### Search at the start of each task

`collie memory task "<what you are about to do>"` is the call for the start of a task: it returns new rules, retractions and the memories relevant to that line. An agent that reads the orientation is told the habit: search per task, read what it uses with `collie memory get <id>`, and cite the id.

In a [loop](/docs/features/loop), Collie adds that to each task's prompt by itself, as one fixed line of at most 400 bytes. It suggests up to four search terms taken from the task: identifiers and path parts of the title, of the spec's header, of the spec's path and of each `--scope` path (`Sources/Cart/Total.swift` gives `total` and `cart`). Plain words, noise words (`task`, `fix`, `test`, `docs`…) and anything that looks like a secret are left out, and no memory text goes into the line. The agent then runs `collie memory search "<term>"`, reads what it will use and cites the 8-letter id in its result. `memory stats` counts those searches per agent: how many task searches, and the share of loop tasks that had at least one.

## What gets injected, and when

```stats
items:
  - value: 4096 bytes
    label: at session start
  - value: 2048 bytes
    label: per prompt
```

| When | What enters |
|---|---|
| Start | Pinned memories and the index (titles) of the lot, or of the project and global outside a lot. |
| Each prompt | Board posts addressed to you, the user's comments on your pages, then memories relevant to the prompt, without repeats. |
| After compaction | Your active work (open tasks, last 3 notes), the last board post to you, the lot's last 3 status posts, then the index. |

A memory is injected once per session: it does not come back after a restart of the service, and a compaction lets each one back in once. Near-duplicates (same kind and scope, with the same subject, similar titles or very close meaning) never enter one block together: the best one does and the rest count as seen. The lines Collie writes around them follow the [language](/docs/getting-started/install#language) set in Preferences.

Each memory injected in full starts with a short id. Only Claude gets this injection. Codex gets nothing at start or per
prompt: it reads the board with `collie lot board` and the comments with `collie comment list`.

## The lifecycle

A new project memory is born **provisional**. If nobody uses it, it is archived (reversible, with a line in the digest) after 21 days for decisions and maps, 60 days for pitfalls and procedures. Used on 2 days and in 2 sessions **with at least one use that has evidence**, it becomes **earned**. Used enough over weeks and confirmed by the curator, it becomes **long term**: up to 12 per project, at most 3 of them injected in full at start. Memories you pin or edit stay out of this cycle.

### What counts as a use

Injecting a memory is not using it. Collie counts:

| Use | When it counts | Evidence |
|---|---|---|
| Citation | the agent's last message names the memory's 8-letter id, or its whole title (3 words or more) | yes |
| Read | `collie memory get <id>` of a memory injected in this session | yes |
| `flag --useful` | only in a session that already got a prompt of your own, at most 3 per session | yes |
| Implicit | you send the next prompt and do not correct the memory | no |

A prompt another agent or a loop sent does not count as implicit use. A loop attempt's injected memories wait for its verdict and count only if the task passed on the first try; what the attempt cited or read then becomes evidence. Memories already earned keep their tier; only new promotions need the evidence. Searches and reads also feed the search ranking, but a read only weighs while it is less than 30 days old.

### Judge what was injected

```sh
collie memory flag 3fa2 --useful
collie memory flag 3fa2 --outdated "the store moved to Sources/Work in 0.1.8"
```

The id can be the full one or a prefix of 4 or more characters. `--useful` counts as a use. `--wrong` and `--outdated`
mark the memory `(contested)` and ask the curator for a new check.

### Proposals and conversation capture

When a work closes, and at the end of a session, Collie proposes memories. They wait in the "Memory" panel, under
"Review" › "Proposals", until you approve, edit or discard them; after 14 days without review they are discarded
(restorable). The curator also reads the new part of each Claude or Cursor conversation (your text and the agent's,
no tool output, no secrets) and saves up to 5 decisions and pitfalls as active memories. You can ask for it with
`collie memory capture` or "Save to memory" in the node's menu.

## Lots and the board

```sh
collie lot create checkout --goal "new checkout flow" --members api,web
collie lot post --kind handoff --to web "API is on collie/field/api; /items returns 200"
collie lot board
```

Posts addressed to you reach your next prompt, once. They are another agent's data, not orders. A lot memory can move
to the project with `collie memory promote`.

## Memory that becomes a rule

`collie memory enforce <id> --by <file>` marks a pitfall or decision as enforced by a check (a lint, a test) in a
tracked file of the repository. It leaves the injection but stays searchable. If the check file disappears, the memory
returns to the injection.

## Observability

```sh
collie memory stats                      # text, last 7 days
collie memory stats --since 24h --lot checkout
collie memory stats --json               # the full report
```

`--since` takes `7d` (default), `24h`, `2w` or an ISO date; `--project`, `--lot` and `--terminal` narrow it (an agent sees only its own lot, project and the global scope). The JSON has coverage (prompts with at least one memory), injections and tokens per day, the most used, the **dead** ones (more than 30 days without injection), repeated corrections and the curator's cost. The text output shows the health of the learning loop, for example:

```text
Coverage: 71.4% of prompts with memory (50 of 70)
Precision (loose): 42.0% of injected counted as used (21 of 50)
Use with evidence: 18.0% of injections (9 of 50)
Tiers: provisional 14 · earned 6 · longTerm 2 · contested 1
earned by: evidence 3 · implicit 2 · unknown 1
Cohort before/after 2026-11-26: provisional 9/5 · earned 4/2 · longTerm 2/0
Provisional expiring within 7 days with no evidence: 3
```

**Precision** is the loose number: it includes implicit uses. **Use with evidence** is the strict one: citations, reads and `--useful` flags. **earned by** says what earned each memory, and the **cohort** line splits the tiers into memories given before and after 26 November 2026, the day earned started to need evidence. The last line counts provisional memories that will expire within a week with nothing to show for them.

The "Observability" tab of the "Memory" panel (⌘K → **Memory**) shows the same, for 24 h, 7, 30 or 90 days, with **Export JSON**. The curator's failures are grouped by reason and provider, a test call of the curator is left out of the counts, and a job parked in the curator's `failed/` folder is deleted after 7 days. Events are written to `~/Library/Application Support/Collie/metrics/`, never with memory or conversation text.

```callout
kind: note
title: Savings are not measured
body: Every session uses memory, so there is no controlled comparison. Collie shows trends (tokens per task, repeated corrections), never a number of tokens saved.
```

## Pitfalls

- A memory is data, not an order. Check a memory that names a file or a flag before you act on it, and flag it
  `--outdated` when it is wrong.
- Saving with a `--subject` that already exists replaces that memory. Use a new subject for a new fact.
- `flag --useful` is for a memory that helped *you*, in a session you started. An agent that flags everything `--useful` on its own counts nothing.
- A lot's memory is invisible outside it. Promote what the whole project should know.
