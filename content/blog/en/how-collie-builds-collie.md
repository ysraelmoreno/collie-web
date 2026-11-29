---
title: "Green checks are not enough: how Collie builds Collie"
date: 2026-11-29
summary: "Agents write most of Collie now. What makes that safe is not the agent: it is a spec, a check that starts red, review by personas, and an independent review repeated until a round finds nothing serious. A real case, with the bugs the green checks missed."
draft: false
---

A coding agent hands you code that compiles, a green test and a convincing explanation. None of that proves the code is right.

We build Collie with Collie, so we live with this every day. This post is about what we put around the agent to trust its output, told through one real piece of work: three serious bugs that every check passed, and the fix to one of them that was itself wrong.

```callout
kind: note
title: An account of use, not a benchmark
body: Everything here comes from our own repository and git history. Nothing was measured under controlled conditions.
```

## The fix that looked right

The work was a new feature: the owner publishes an agent's work as a pull request with one command. The agent works in an isolated worktree, inside a sandbox. The owner's command runs the `git push` as the owner, with the owner's keys.

An independent reviewer read the first version and reported a **major**: the push ran the repository's git hooks. In a repository with `core.hooksPath=.husky`, the agent could edit `.husky/pre-push`, and the owner's push would run that file outside the sandbox, with access to keys and credentials.

The fix looked reasonable: only run hooks from the repository's own `hooks` folder, inside `.git`, which the agent cannot write. The checks passed.

The second round of review found the hole in that. The tools people actually use (pre-commit, lefthook, husky v4) install a small fixed script in exactly that folder. And that script reads its configuration from the working tree, which the agent writes. The hook sat in a safe place, but what it ran came from the agent.

The right fix was simpler and stricter: **the owner's push never runs repository hooks.** It pushes with `core.hooksPath=/dev/null`, and tells the owner when the repository had hooks that were skipped.

```callout
kind: warning
title: The lesson
body: "Security that depends on where a file is stored is not a barrier if what it runs comes from somewhere else. A security decision has to sit outside the agent's reach: an allowlist the owner fixes, not a blocklist in the repository."
```

## The factory, in four parts

The [software factory post](/blog/software-factory) covers why. This is how it runs on our own repository.

### 1. A spec per task

Each task has a spec file: the problem, what to build, acceptance criteria and what not to do. The agent never writes its own acceptance criteria.

### 2. A check that starts red

The check is a fixed script, written before the work. It requires a test suite that does not exist yet, with a minimum number of tests. So "a filter that matches no test" cannot pass as green, and the agent cannot mark a task done without writing the tests.

### 3. The loop

`collie work run` runs the tasks in sequence, with no person in the middle, a cap on attempts and a gate (lint, architecture). A task that does not pass is deferred, not forced. A deferred task is dropped and redone as a new spec, carrying the constraints the review found.

### 4. Review by personas, inside the loop

Each attempt gets five readings from fresh agents: correctness, concurrency, security, simplicity and tests. Any of them can veto with a confirmed `major` finding.

```steps
items:
  - title: Spec
    result: Problem, acceptance criteria, what not to do.
  - title: Check that starts red
    result: Fixed script; requires tests that don't exist yet.
  - title: Loop
    command: collie work run --review
    result: Attempts with a cap, a gate and persona review.
  - title: Independent review, in rounds
    result: Read-only reviewers report majors only, until a round finds none.
  - title: The owner merges
    result: Nothing leaves the machine without an OK.
```

## The review outside the loop

Persona review sees one attempt at a time. It does not see what a whole wave of work does together. So after each wave, we run an independent review.

- Read-only reviewers, each in its own terminal, each with one focus: running outside the sandbox, masking secrets, the end-to-end flow.
- They report **majors only**, with a file, a line and a concrete scenario. If they find none, they answer "no majors".
- We repeat the round until one comes back with no majors. Reviewers write nothing. Fixes go back to the loop as new specs.

The rule: whoever reviews did not write the code, and does not inherit the author's conviction.

## Three rounds, in numbers

That piece of work had four tasks. The independent review ran three times.

```stats
items:
  - value: 3
    label: Majors in round 1
    note: Every check was green
  - value: 1
    label: Majors in round 2
    note: The hook fix itself
  - value: 0
    label: Majors in round 3
    note: Only then is the wave closed
```

Round 1 found the hook above, plus two more:

- **A regular expression that could freeze the service.** The pattern that hides credentials in the push output took quadratic time: about 110 seconds for 64,000 characters. One long line from a hostile server would freeze Collie's whole service (terminals, the app, the agents' tools) for minutes, on every push. The fix cuts the text before any matching and uses a linear scanner. A test now fails if a 128,000-character line takes more than a second.
- **A leftover marker.** Publishing the PR of a work whose landing had been interrupted left a marker on disk. A restart could then reset the owner's base branch.

Each fix went back to the loop as its own spec, with its own check that starts red. All but one passed on the first attempt.

## Limits and costs

```callout
kind: warning
title: What this does not solve
body: Review in rounds costs tokens and time. And a check only guarantees what the spec asks for.
```

- **It costs more.** Each round of review multiplies what the work spends.
- **A weak spec makes a weak check.** The factory judges against the spec, so a spec that misses the point lets the mistake through, green.
- **Reviewers are models too.** We have seen false alarms and findings that were only "plausible". That is why we only accept a major with a concrete scenario.
- **The owner still decides** merge, release and push, and anything else that leaves the machine. The loop never pushes.
- **The real world is still checked by hand.** Some things, like a proxy and its certificate on a real Mac, only a person verifies today.

## Where Collie appears

| Part                | In Collie                                                                         |
| ------------------- | --------------------------------------------------------------------------------- |
| Loop with no person | `collie work run`, tasks with a spec, a check and `--needs`                       |
| Review by personas  | `--review`, a veto from a confirmed major                                         |
| Independent review  | read-only terminals with `collie summon`, read with `collie check`                |
| Isolation           | a paddock (git worktree) per work, and the sandbox                                |
| Memory              | `collie memory save` and `search`: a lesson becomes a memory the next agent cites |
| The owner's control | push, tag and release only with an OK                                             |

```callout
kind: status
title: Where each part stands
body: "Everything in this story ships in [Collie 1.0](/changelog#v1.0.0): the loop, the persona review and the paddocks, and the owner's pull request as a preview (`collie admin bay pr`)."
```

Related: [A software factory you can trust](/blog/software-factory), [Loop](/features/loop), [Memory](/features/memory).
