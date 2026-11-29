---
title: "Your first paddock"
description: "An isolated branch in its own worktree, where agents work without touching your checkout."
---

A paddock is where one piece of work happens. In a git repository it is a worktree of its own, on its own branch, so the agents in it can edit, build and commit without touching the checkout you work in. When the work is done, you land the paddock back onto the branch it came from.

Make one paddock per effort: a feature, a bug, an experiment. Everything outside any paddock lives in the **Pasture**: terminals and panels you opened straight on the canvas. The [concepts page](/docs/concepts/paddocks-and-worktrees) explains the model; this page is the hands-on version.

## Create it in the app

```steps
items:
  - title: Open the new paddock sheet
    result: The **+** next to **Paddocks** in the sidebar, or ⌘K → **New paddock…**.
  - title: Name it
    result: Letters, digits and `-`, up to 40 characters. The sheet shows the name it will be created with.
  - title: Pick the folder
    result: "**Choose folder…** — your repository."
  - title: Keep the worktree switch on
    result: In a git folder, **Isolate on a branch (worktree)** is on by default. Click **Create**.
```

For a repository at `~/code/shop` and a paddock named `checkout`, Collie runs the equivalent of:

```sh
git worktree add -b collie/checkout ~/code/shop/.collie/paddocks/checkout <current branch>
```

So you get:

| | |
|---|---|
| Folder | `<repo>/.collie/paddocks/checkout` |
| Branch | `collie/checkout` |
| Base branch | the branch the repository was on when you created it |

The repository's HEAD must be on a branch: a detached HEAD is refused. The name must be new, and so must the branch `collie/<name>`.

Turn the switch off, or pick a folder that is not a git repository, and you get a **folder paddock**: agents work in that folder directly, with no branch. A folder paddock has no land and no PR, and deleting it removes only Collie's record, never the folder.

## Put a terminal in it

Click the paddock in the sidebar to make it the current one, then create a terminal: **＋ New agent › Plain terminal** in the sidebar, right-click on the canvas, or ⌘K → **New terminal**. The sheet's **Paddock** field shows the paddock; the terminal's folder is the paddock's worktree. Its sandbox follows: in strict mode, the terminal writes only inside that worktree.

Try it with a plain shell first:

```sh
pwd                      # …/.collie/paddocks/checkout
git branch --show-current  # collie/checkout
```

A Shepherd can also create paddocks for you, and its summoned agents land in its paddock by default. See [your first agent](/docs/getting-started/first-agent).

## Status

The sidebar shows each paddock with its activity in words, computed from its terminals: "waiting for you" (a card or an attention badge), "N working" or "idle". The current paddock opens as a tree: its name, its branch (`collie/checkout ← main`, or the folder's path for a folder paddock), its ⋯ menu, then each agent with the panels it opened. A click on an agent or panel centers it on the canvas; a double click on an agent opens its edit sheet.

Besides that, a paddock has a **status** you set: **Working**, **Blocked**, **In review**, **Idle** or **Done**. It is not computed: you choose it in the paddock's menu (⋯ on the current paddock, or right-click on its row), or an agent in the paddock sets it, and it holds until that changes. `collie paddock list` prints each paddock with its status.

```sh
collie paddock status checkout review
```

## Land it

When the work is committed, land the paddock from its menu, under **Land**. Four modes:

| Mode | What it does |
|---|---|
| **Merge** | `git merge --no-ff` of `collie/checkout` into the base branch (default) |
| **Squash** | one squashed commit on the base branch |
| **Rebase** | rebases the paddock onto the base, then fast-forwards |
| **Open PR** | pushes the branch to `origin` and runs `gh pr create`; needs a remote and the `gh` CLI |

Before merging, Collie checks that the paddock has no uncommitted changes, that your main checkout has none either, and that the main checkout is on the base branch. A conflict lists the conflicted files and aborts the merge, so nothing is left half-merged.

```callout
kind: note
title: Memory travels with the land
body: "If the paddock's `.collie/memory` changed, Collie commits only those files (`collie: memory`) before the merge, so what the agents learned lands with the code."
```

## Delete it

**Delete…** in the paddock's menu removes the worktree and the branch. Collie refuses while a terminal in the paddock is running, and refuses a branch that is not merged into the base unless you force it. A deleted paddock's panels move to the Pasture.

## From a Shepherd

The same actions as commands, for a Shepherd terminal:

```sh
collie paddock create checkout                 # worktree off the Shepherd's repository
collie paddock create notes --folder docs/notes  # folder paddock
collie paddock list
collie paddock land checkout --mode squash --message "Checkout flow"
collie paddock delete checkout
```

Who may do what:

- Any managed terminal can list paddocks.
- Only a Shepherd creates them, and only inside its own project (any existing folder, if its terminal started in the open sandbox mode).
- Only the Shepherd that created a paddock (or you, in the app) lands or deletes it.
- A `pr` land pushes to a remote, so it is yours alone: an agent is refused.

## Next

- [Paddocks and worktrees](/docs/concepts/paddocks-and-worktrees): base branch, Pasture, folder paddocks and fields.
- [Your first agent](/docs/getting-started/first-agent): put a Shepherd to work in the paddock.
