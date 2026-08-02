# Loop Design Notes

Started 2026-07-26, mid Program Builder — Weekly Plan. A running log of
design *discussions* about the Ralph loop's own architecture — the
reasoning behind a process decision, alternatives considered, why
something landed where it did, questions deliberately left open. Not
the same job as either sibling doc:

- `GIT-FLOW-ISSUES.md` traces concrete git/harness-mechanics
  *incidents* that already happened (a command failed, a tag went
  stale) — evidence, not discussion.
- `BACKLOG.md` holds discrete, actionable follow-up items — the
  decision, not the reasoning behind it.

This doc is where the reasoning lives before (and sometimes instead
of) it becomes a backlog item. Expected to keep growing across the
rest of this loop, and probably beyond it — check here for the "why,"
`BACKLOG.md` for the "what's next."

## 1. Reframing the loop as a flow library + bounded driver discretion

**Trigger.** Pressure-testing `chore/defer-program-day-shape` (Program
Builder — Weekly Plan): the feature's own `architecture` subagent
flagged Task 1's `days`/`ProgramDay`/`ProgramDayExercise` data-model
commitment as premature; the human agreed and asked for an immediate
reversal. Running that off-schedule change required the driver to
improvise two judgment calls that `ralph-loop`/`ralph-git` don't name
explicitly: treating an architecture finding + human sign-off as its
own out-of-schedule "spec was wrong" off-ramp instead of waiting for
Stage 4, and deciding this particular chore needed a reviewer pass even
though `ralph-git`'s chore-commit convention skips review by default.
It went well, but per the human, this shouldn't require re-deriving a
judgment call each time it recurs.

**The proposal.** Split `ralph-loop`'s single ordered state machine
(today's Stages 1-5) into two layers instead:

- **Flows** — named, fixed procedures with explicit variant tables,
  not adjustable by the driver without a human override. E.g. one
  "development flow" (coder -> reviewer -> [readability + architecture
  in parallel] -> compact) used identically for a `task/N`,
  `bugfix/<slug>`, or `chore/<slug>`, with a variant table spelling out
  what's mandatory per kind — concrete ask from this session: the
  `chore` variant should *always* require the reviewer pass, not "skip
  by default, run if not confident."
- **Driver discretion** — everything about *when* to invoke a flow,
  which variant, and how to sequence between invocations, bounded by
  an explicit allow-list (git plumbing, triage, spec/plan/backlog doc
  edits, invoking a flow) rather than open-ended judgment, and an
  explicit not-allowed list (touching app/test code outside a flow,
  skipping or weakening a flow's fixed steps).

**Assessment: right direction, not sufficient on its own.** The split
genuinely fixes the symptom — no more inventing a bespoke off-ramp
every time a new situation shows up, and no more silent per-instance
judgment calls for things that should just be a documented lookup. But
it doesn't touch the bigger gap: **the loop has no model of failure or
recovery inside a flow.** Everything about the split still assumes a
flow runs to completion. `GIT-FLOW-ISSUES.md` already has three
concrete incidents that are this exact gap wearing different clothes,
not "which flow to invoke" problems: #1 (`EnterWorktree` failing
intermittently mid-subagent), #3 (compaction mistakes caught only by
the driver happening to check `git status` after each step), #4 (the
reviewer running a destructive git command with no harness-level
guard). A flow library without a recovery/compensation model for its
own steps is organized differently but not meaningfully more robust in
exactly the place it's broken today.

**Refinement: discretion vs. driver-judgment isn't binary.** Some of
what currently reads as "driver discretion" has a repeatable shape
that could be its own small flow instead of fresh judgment every time.
"Given a finding, decide: act now / defer to backlog / needs human"
happened three times in different clothes — QA-loop triage (already a
defined flow, just scoped to bugs), Stage 4's architecture-findings
resolution, and this session's off-schedule chore. Generalizing that
into one reusable triage flow, itself invoked by driver discretion but
internally fixed, would shrink the discretion surface further than the
two-layer model alone does. Worth watching for more of these as the
loop continues.

**Relationship to the built-in `Workflow` tool.** What `ralph-loop`/
`ralph-git` currently describe is, structurally, a workflow spec that a
driver interprets by hand — reading prose, making the corresponding
tool calls — rather than one encoded as an executable script. The
`Workflow` tool available in this harness (`phase()`/`pipeline()`/
`parallel()`/`agent()`) is the same fixed-mechanism/flexible-policy
shape, just executable. Not adopting it yet — the flows themselves
aren't stable enough to encode, and running them by hand is what keeps
every step inspectable and auditable while still learning what the
right flows even are. Concrete forward plan: once Day Plan (`spec.md`
section 2b, a separate future feature) also lands, trial encoding the
by-then-stable flows as an actual `Workflow` script instead of
continuing to hand-run them. Because it's a first-party Claude Code
tool rather than a third-party abstraction layered on top, the human is
more willing to adopt it early than an external framework.

**Comparison note — deliberately not chasing prior art yet.** The
human is about to trial `openspec` at work for spec-driven development
— feels adjacent to this loop's spec/plan discipline, but less
agent-driven. Explicit decision: not importing outside patterns now.
This whole exercise is partly about learning autonomous-agent-driven
development practices firsthand, and that requires actually hitting
the gaps before reading someone else's answer for them — the same way
the spec-lifecycle understanding got corrected through direct
experience (worktree-before-spec ordering, `specs/README.md`'s "Once a
feature lands" rule) rather than by importing a convention up front.
Trigger condition for revisiting external prior art seriously: once
two or three more instances of "driver improvised a recovery from a
half-failed flow step" show up (see the failure/recovery gap above) —
that's the signal it's a real, recurring problem class (sagas,
compensating transactions, workflow-engine retry semantics are all
well-studied answers to exactly this shape), not a one-off worth
re-solving from scratch each time.

**Backlog:** `Reframe the loop from one strict state machine into a
flow library plus bounded driver discretion` item, and the new item
pointing at this doc.

## 2. A bundled chore needs a written change-spec, not just a driver prompt

**Trigger.** Handling Task 3's readability findings + architecture
finding together (per §1's own suggestion that the human might grant
the driver more discretion over exactly this kind of decision): the
driver's first instinct was to hand all three change requests to the
`coder` as one prompt — three items, sourced and explained inline,
same shape as the `chore/defer-program-day-shape` chore that already
worked once. The human stopped this before the `coder` was spawned.

**The objection.** Not every bundled item is the same weight. Two of
the three (a named `Tier` type alias, a docstring fix) really are
"trim some words." The third — exposing a new `remainingToNextTier`
field, with real math (next-tier multiplier, a null case for tier 5)
that a *future* task (5) depends on getting right — is not. Handing a
change that size to a coder as one paragraph in an ephemeral prompt,
with no durable doc either the coder or the reviewer can check against
independently, repeats exactly the gap `bug-diagnosis`/`qa-loop`
already solved for bugs: a diagnosis doc exists specifically so a
coder isn't implementing off of a driver's paraphrase, and a reviewer
isn't reviewing against the coder's own account of what it was told.
Chores driven by findings (as opposed to a driver's own one-line
hygiene fix) had no equivalent doc.

**Resolution.** Wrote a driver-authored change-spec before spawning
any subagent:
`specs/20260720-program-builder-weekly-plan/driver/chore-tier-remaining-and-readability-task-3.md`
— exact type/field additions, the computation rule with a written
proof of why it can't go negative, four worked-example test cases
computed by hand (not left as "your call" to the coder), and which of
the three source findings each change closes. Filed under `driver/`,
not a new subdirectory: per `specs/README.md`'s scoping rule
(subdirectory = who *wrote* it), this is the driver's own output, the
same category as `driver/qa-findings.md`, not a subagent's. Worth
formalizing in `specs/README.md` itself if this pattern recurs enough
to stop being a one-off — not done now, same "don't redesign process
docs mid-feature" discipline as everything else in this doc.

**Also decided, same pass — how far the "spec change" question goes.**
The human separately asked whether this also justified changing
`plan.md` and/or `spec.md`, not just writing a one-off chore doc:
- **`plan.md`: yes, but only for the finding a downstream task actually
  depends on.** Task 5 (not yet started) needs to consume
  `remainingToNextTier` by name — so Task 3's section got a short
  "Amended by" note pointing at the new chore doc, and Task 5's section
  now names the field directly, so its future coder doesn't have to
  rediscover that task 3 was extended or re-derive the field name from
  the diff. The `Tier` alias did *not* get a `plan.md` mention — it's
  purely internal, no downstream task needs to know it exists to do its
  own job, unlike the field.
- **`spec.md`: no.** The "remaining sets to next tier" *behavior* was
  already fully specified — section 3's Filtered-detail-view bullet
  already says exactly this. What's new is only the internal data
  shape carrying it, which is implementation detail that belongs in
  `plan.md`/code, not the behavior-level spec. Mirrors the same
  distinction `specs/README.md` already draws between what `spec.md`
  must contain (user-facing behavior, data shape *the feature
  introduces or depends on*) versus what's an implementation choice
  left to `plan.md`/the coder.

**Open, not resolved here:** whether the same "does this need a
plan/spec touch" judgment call should itself become a small fixed step
in whatever a findings-triage flow eventually looks like (see §1), or
stay ad hoc per-instance. Revisit alongside §1's larger reframing.

## 3. A landed, reviewed task's core algorithm didn't match the human's actual intent — and nothing in the loop could have caught it

**What happened.** While designing §2's `remainingToNextTier` chore,
the driver derived its formula directly from `spec.md`'s literal
tier-advancement rule and presented worked-example math for
confirmation, per §2's own new discipline. The human's reply corrected
that formula — and in doing so revealed something bigger: `spec.md`'s
actual written rule for how a muscle group advances between tiers
(the highest tier T, checked independently for every T, where
`effective(T) ≥ threshold(T)` — "Model A") wasn't what the human had
actually meant the whole time. Their real intent ("Model B"): sequential
advancement, where a group advances out of a tier the instant *that
tier's own* check clears, never gated on the next tier's stricter
math, and can never get "stuck." These aren't a rewording of each
other — verified against `spec.md`'s own two worked examples, they
produce different tiers *and* different displayed fill percentages
(3 direct + 4 indirect: tier 3 at 100% under Model A, tier 4 at 75%
under Model B). Reconciling this took three full rounds: an initial
mathematical walkthrough, a confirmed-then-reopened tension (does a
recomputed effective-sets number ever visibly *drop* when crossing a
tier boundary — yes, exactly when the multiplier changes, e.g. tier
2→3, not when it doesn't, e.g. tier 3→4), and a final confirmation
against fully-written-out per-tier equations before anything was
touched a third time.

**Why nothing caught it earlier.** Task 3 was implemented, reviewed
(including the reviewer independently brute-forcing the tier-selection
logic across a range of inputs), and passed through both `architecture`
and `readability` — all correctly, all against what `spec.md` actually
said. Every one of those checks verifies *code against spec*; none of
them verify *spec against the human's actual intent*, because nothing
in this loop has ever had a step for that. This is different from
`chore/defer-program-day-shape` (§ before this one) — that was
`architecture` catching a premature commitment *relative to spec.md's
own stated design*, resolvable by re-reading the diff. This one was
invisible to every subagent because `spec.md` was internally
consistent (a clear rule, a matching worked example) and simply
described the wrong thing. A related, compounding factor, not the root
cause but real: `spec.md` cites `research/00-summary.md` repeatedly as
the authoritative source for this exact rule and worked example
("reproduces the worked example... exactly") — that document doesn't
exist anywhere in this repo (confirmed via `git log --all`), so no
transcription of it into `spec.md` was ever checkable against anything
but itself. See the `BACKLOG.md` item filed alongside this note (a
formal spec section for load-bearing formulas + a spec-writing skill)
for the concrete proposed fix to the *documentation* side of this gap.

**The meta-lesson, per the human, stated directly and worth keeping
verbatim:** *"This is something that is mitigatable but not avoidable.
We'll always have to deal with misunderstandings, sometimes deep into
the process."* Confirmed again on the second reconciliation round —
this wasn't the human changing their mind mid-conversation; it was the
same intent they'd held the whole time, surfaced late because nothing
forced an explicit, checkable statement of it any earlier. A formal
spec section for foundational formulas (§2's backlog item) mitigates
*when* this kind of drift gets caught, and makes it auditable instead
of accidental — it doesn't and can't eliminate the underlying risk.

**How it's being resolved.** Not a quick patch to already-landed code.
Sequenced deliberately, same discipline as everywhere else in this
doc: `spec.md` section 3 rewritten first and confirmed correct against
fully-worked equations (its own docs commit, before any code changes);
then a new chore, `chore/correct-tier-progression-model`, reworking
Task 3's already-reviewed `currentTierFor` and its tests to match —
written up as its own driver-authored change-spec (`driver/chore-
correct-tier-progression-model.md`), per §2's discipline, not a bare
prompt. The original `remainingToNextTier` chore doc from §2 is marked
superseded rather than deleted (nothing was ever implemented against
it — caught before any `coder` was spawned — so there's no revert to
perform, only a redirect) and its still-valid readability finding
carried forward into the new doc. One finding turned out to be free:
the corrected algorithm naturally short-circuits, which is exactly
what the old doc's other readability finding was asking someone to
explain — the question dissolved instead of needing an answer.

**Open, not resolved here:** whether "verify the spec matches actual
intent, not just internal consistency" should become its own explicit
step somewhere in the loop (Stage 1, before task work starts?
periodically, as tasks land?) — and whether that's even a step an
agent could meaningfully perform, given the gap is specifically
between the human's head and the written page. Revisit alongside §1's
larger reframing; this is the most concrete evidence yet for why a
failure/recovery model matters, but this specific failure mode (spec
correctly implemented, spec itself wrong) may not be one any amount of
in-loop process actually prevents — only catches sooner or later.

## 4. Mechanical readability findings loop back to the coder automatically; only judgment-call findings need human sign-off

**Trigger.** Task 5's `readability` pass flagged one finding:
`MuscleGroupTierDetail.tsx`'s doc comment referenced "task 4" by
number — a pattern `comment-guidelines` explicitly bans (stale once
renumbered, meaningless to an outside reader). Under the loop's prior
rule, every `readability` finding, regardless of how clear-cut, was a
hard stop requiring explicit human sign-off before any `coder` touched
it. The human's reaction: this specific finding has exactly one right
fix and nothing to actually decide — looping it back for sign-off
first is friction with no payoff for something this mechanical.

**The distinction.** Not every `readability` finding is the same
shape. Some name an unambiguous rule violation — a banned pattern, a
comment that flatly restates the code, a required doc comment that's
missing — with exactly one reasonable fix; nothing for a human to
weigh in on. Others are a genuine clarity/naming/abstraction opinion
where more than one reasonable fix exists (should this be renamed,
should this function split, does this abstraction actually map to the
business case) — there the human's judgment is load-bearing, not a
formality.

**Resolution.** `readability` now classifies every finding it writes
`mechanical` or `judgment call` (`.claude/agents/readability.md`).
`ralph-loop` Stage 2 step 5 changed to match: mechanical findings loop
back to the `coder` directly, before compaction, no sign-off needed —
same review tag, same task-scratch cycle, gate stays green, no fresh
`reviewer` pass (a comment/naming-only change doesn't touch what
`reviewer` checks), and `readability` re-checks the updated diff once
more before compaction. Judgment-call findings keep the original hard
stop, unaffected by this change.

**Not addressed here:** a pass with both classes mixed together —
reasonably obvious from the two rules combined (loop the mechanical
ones back now, hold the judgment-call ones for sign-off, same as
before), not written up as its own case.
