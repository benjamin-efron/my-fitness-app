---
name: ralph-loop
description: The orchestrating driver's state machine for a feature end-to-end — spec, plan, the per-task coder/reviewer loop, the QA loop once code-complete (capture/triage/diagnose/fix), and landing. States, who acts in each (human/driver/coder/reviewer/diagnosis), and every off-ramp (spec wrong mid-task, missing shared infrastructure, a reviewer's non-blocking human-decision flag, docs landing on `main` mid-feature, a QA finding turning out to be a design change instead of a bug). Owns no capability itself — always points at the skill that does (`ralph-git` for git/tag mechanics, `testing` for the verification gate, `engineering-log` for logging, `qa-loop` for the QA sub-flow's detail, `bug-diagnosis` for the diagnosis method). Use to answer "what happens next" or "whose call is this" at any point in a feature's life, from a blank `specs/` directory through a squash-merge onto `main`.
---

# Ralph Loop

This is the map, not the territory: every state below names the skill
or agent doc that actually knows how to execute it. If a step here
ever disagrees with the skill it points at, the skill is right —
update this file rather than trusting stale prose. Nothing here is a
git command, a file format, or a tool call; those all live one level
down, in the skills this one references.

## Roles

| Role | Does |
|---|---|
| Human (you) | Agrees `spec.md` before task work starts; does manual QA testing; resolves anything flagged "Needs human decision"; signs off on `readability`'s judgment-call findings before any coder is spawned to address them (mechanical findings loop back automatically, no sign-off needed); resolves `architecture`'s accumulated findings at landing; runs the final `checkout main && merge --ff-only` |
| Driver (orchestrating session) | Runs from inside the feature's worktree for the feature's duration (`ralph-git`'s "Starting a feature's worktree"), not the main checkout. Everything else that isn't a subagent's job: creates the worktree, picks the next task/bug, spawns `coder`/`reviewer`/`diagnosis`/`readability`/`architecture`, checks for and compacts stray chore commits before each task, compacts tier 3 -> tier 2, triages QA findings, keeps the branch current with `main`, prepares the landing squash |
| `coder` subagent | Implements exactly one task or one bug fix, red-before-green, tags for review |
| `reviewer` subagent | Reviews exactly one task's or bug fix's diff, verdict: approve / request changes / (separately) needs human decision |
| `diagnosis` subagent | Investigates exactly one QA-triaged bug, writes the eight-section diagnosis doc, never fixes anything |
| `readability` subagent | Reviews exactly one unit of work's diff for comment/naming/organization clarity only — not correctness, not spec conformance. Advisory, non-blocking; classifies each finding **mechanical** (unambiguous rule violation, one clear fix — loops back to `coder` directly) or **judgment call** (a clarity/naming/abstraction opinion with more than one reasonable fix — waits on human sign-off) (`.claude/agents/readability.md`) |
| `architecture` subagent | Re-evaluates after every unit of work, maintaining one evolving findings doc across the whole feature; flags when accumulating decisions warrant a deliberate architectural call. Presented at Stage 4 landing, not a per-task gate (`.claude/agents/architecture.md`) |

## Stage 1 — Spec and plan

Write `spec.md` with the human, agreed before any task work starts;
then `plan.md`, the feature broken into sequential tasks (see
`specs/README.md` for what each must contain). Create the feature's
worktree (`ralph-git`'s "Starting a feature's worktree").

**Off-ramp:** if task work later reveals the spec was wrong or
incomplete, the coder stops and flags it rather than quietly
redefining scope (`coder.md`) — the spec gets updated deliberately, as
its own agent-docs commit (`ralph-git`'s escape hatch), before task
work resumes (`specs/README.md`, "Changing a spec mid-feature").

## Stage 2 — Task loop (per task, sequential)

For each `plan.md` task, in order:

1. **Before spawning `coder`:** pull `main` and check the gap since
   the previous boundary tag for any feature-local chore commits,
   compacting them into their own `chore/<slug>-done` tag first if
   found (`ralph-git`'s "Chore commits" and "Keeping the feature
   branch current with `main`"). Run both checks every task, not just
   when something's noticed.
2. Driver spawns `coder` with the task.
3. Coder implements it, tags `task/N-review` (`ralph-git`).
4. Driver spawns `reviewer` against that tag.
5. **Approve** ->
   a. Before compacting, driver spawns `readability` and `architecture`
      against the review tag's diff range (same range the reviewer
      just used: `task/(N-1)-done..task/N-review`) — both read-only,
      can run in parallel, each writes only to its own subdirectory
      (`.claude/agents/readability.md`, `.claude/agents/architecture.md`).
      Doing this before compacting, not after, means their output
      lands in the same tier-2 commit as everything else for this
      task — no separate ad-hoc commit to invent (`ralph-git`).
   b. **Mechanical `readability` findings loop back to `coder` directly,
      before compacting — no human sign-off needed.** `readability`
      classifies each finding it writes `mechanical` (an unambiguous
      rule violation, e.g. a banned pattern per `comment-guidelines`,
      with exactly one reasonable fix) or `judgment call` (a
      clarity/naming/abstraction opinion where more than one reasonable
      fix exists — `.claude/agents/readability.md`). For any mechanical
      finding: same review tag, same task-scratch cycle (more
      `wip(task-N): ...` commits, tag moved forward with
      `git tag -f`), verification gate must stay green, no fresh
      `reviewer` pass needed (a comment/naming-only change doesn't
      touch what `reviewer` checks). Re-run `readability` once more
      against the updated diff before compacting, to confirm the fix
      actually resolved the finding and introduced nothing new.
   c. Driver compacts tier 3 -> tier 2 (`ralph-git`: `reset --soft`,
      fold `engineering-log.md` plus the `reviewer`/`readability`/
      `architecture` output from this step, tag `task/N-done`) — now
      including any mechanical-finding fixes from step b.
   d. **Judgment-call `readability` findings are still a hard stop, not
      an FYI.** Present them to the human and wait for explicit
      sign-off before doing anything else with them — in particular,
      before spawning a `coder` to address any of them. This doesn't
      block this task's compaction (step c already happened without
      them); it carries forward the same way a "Needs human decision"
      item does below, resolved whenever the human gets to it.
      `architecture`'s findings carry no such stop — they accumulate
      silently and surface at Stage 4 instead.
   **Request changes** -> back to step 2, same coder invocation
   continues, same review tag moves forward, not a new one — don't run
   `readability`/`architecture` against a diff that's about to change;
   they only run once a review tag is actually approved.
   **Needs human decision** (can accompany either verdict) -> doesn't
   block this task's compaction; carries forward as an open item
   resolved at Stage 4's landing gate, not here (`reviewer.md`).
6. Repeat until every `plan.md` task is `task/N-done`. The feature is
   now **code-complete** — proceed to Stage 3.

**Off-ramps:**
- **Missing shared infrastructure** a task assumes exists — the coder
  builds the smallest placeholder, tags it `PLACEHOLDER`, notes it in
  this feature's `backlog.md` (or the repo-root `BACKLOG.md` if it's
  not feature-specific — `specs/README.md`), and continues; this
  doesn't stop the loop (`coder.md`).
- **A docs commit lands on `main` mid-feature** (via the escape hatch)
  — picked up automatically by step 1's per-task pull check above; no
  separate action needed unless it's noticed between checkpoints, in
  which case rebase and re-point tags immediately rather than waiting
  for the next task boundary (`ralph-git`, "Keeping the feature branch
  current with `main`").
- **An out-of-band bug found by manual validation mid-loop**, outside
  any task's acceptance criteria — no settled process yet; see
  `BACKLOG.md`'s "No strategy for 'out-of-band' bugs" item. Distinct
  from a QA-loop bug (Stage 3), which is specifically post-code-
  complete.

## Stage 3 — QA loop (after code-complete, before landing)

Full detail lives in `qa-loop`; the shape of it:

1. Human does manual/ad-hoc testing, reports findings.
2. Driver captures them into `specs/<feature>/driver/qa-findings.md`.
3. Driver triages each into **bug**, **design change**, or **already
   tracked**. Design changes and duplicates get cross-referenced
   directly into this feature's `backlog.md` — no subagent needed —
   or the repo-root `BACKLOG.md` if the item needs to land on `main`
   independently of this feature (`specs/README.md`).
4. For every finding triaged as a bug: driver spawns `diagnosis`, one
   at a time, sequentially — not in parallel — until every bug from
   this pass has a diagnosis doc. Only once all of them are diagnosed
   does fixing start, because a fix for one might change another's
   behavior; diagnosing everything first is today's (partial)
   mitigation for that, not a full solution — see `BACKLOG.md`'s
   "Surfacing interdependencies between bugs" item.
5. For every diagnosed bug, sequentially: run it through the same
   coder/reviewer cycle as Stage 2, tagged `bugfix/<slug>` instead of
   `task/N` (`ralph-git`) — including Stage 2 step 5's
   `readability`/`architecture` spawn and the readability sign-off
   stop. The diagnosis doc itself (`specs/<feature>/diagnosis/<slug>.md`) is
   currently the coder's and reviewer's spec — no separate change-spec
   or fix-plan doc yet (see `BACKLOG.md`'s "intermediate draft doc"
   item for where this might head next).

**Off-ramp:** a design change severe enough that shipping the feature
as-is undercuts it — no settled process for landing it before the
feature ships instead of deferring to `BACKLOG.md`; flag it to the
human explicitly in the moment rather than defaulting either way (see
`BACKLOG.md`'s "flow for landing design changes" item).

## Stage 4 — Landing (tier 2 -> tier 1, human-run)

Gate, before running `ralph-git`'s "Landing a feature":

1. Stage 3's QA loop has run and every bug it found is
   `bugfix/<slug>-done`.
2. Every `## Needs human decision` section across
   `specs/<feature>/reviewer/*.md` is resolved —
   `grep -l '## Needs human decision' specs/<feature>/reviewer/*.md`
   finds any still open. A landed feature shouldn't carry forward a
   decision nobody actually made.
3. `specs/<feature>/architecture/findings.md`, if it exists, is read by
   the human and every entry in it is either resolved or explicitly
   deferred (cross-referenced into `backlog.md`/`BACKLOG.md`, same
   discipline as a QA-loop design change) — not silently left open
   (`.claude/agents/architecture.md`).

Not yet part of this flow, tracked in `BACKLOG.md` rather than assumed
here: a whole-spec conformance pass re-reading `spec.md` end-to-end
before landing ("A whole-spec conformance pass before landing" item),
and a generated human testing plan distinct from ad hoc QA ("A human
testing plan, generated before landing" item).

Once the gate is clear, run `ralph-git`'s squash-and-merge sequence,
ending with the `main-landing/<spec-dir-name>` tag. Once that tag
exists, this feature's `specs/<feature>/` directory is sealed —
`specs/README.md`'s "Once a feature lands."

## Stage 5 — Cleanup

`ralph-git`'s worktree removal, once the human is done wanting the raw
scratch history around.
