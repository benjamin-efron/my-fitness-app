# Backlog: Program Builder

## Workout Tracker: reconcile actual performance back into the program

Once Workout Tracker exists, it needs a way to feed what a member
actually does in a session back into the standing program, not just
record it as history. Two directions, both needed:

- **Progression.** When a member consistently completes (or exceeds)
  their programmed reps/weight for an exercise, the program should be
  able to update that exercise's programmed reps/weight automatically,
  rather than requiring a trip back to Program Builder every time.
- **Tolerance for one-off good days.** A single session where the
  member does more than programmed (extra reps, extra weight) shouldn't
  by itself trigger a program change — only a sustained pattern should.
  Getting this wrong in the "too eager" direction would make the
  program feel like it's chasing every good day instead of reflecting
  real, repeatable improvement.

Out of scope for Program Builder itself — this lives on the Workout
Tracker screen once it's built. Noted here since it surfaced while
scoping Program Builder's data model (calibration → program targets
→, eventually, logged performance feeding back in).

## Draft/in-progress save, separate from a fully-reconciled program

This pass blocks the *only* save action on full Weekly Plan/Day Plan
reconciliation (spec.md's "Reconciling Weekly Plan and Day Plan"), so
leaving the editor mid-build with any exercise mismatched loses that
work. That's an accepted gap for now — the priority is making sure
nothing downstream (Workout Tracker, once it exists) can ever read an
incomplete/mismatched program as if it were real, and a single save
action that only ever produces a fully-reconciled `Program` is the
simplest way to guarantee that.

The future improvement is a separate **draft** save — persisting
in-progress edits (including mismatched ones) so a member doesn't lose
work between sessions building their program — *without* changing what
counts as the active, usable program. That likely means two distinct
things in storage eventually (a draft and a committed program), not
just relaxing the current save's validation. Worth designing
deliberately when it comes up, rather than bolted on.

## Day Plan will need a storage migration to add `days`

Task 1 originally persisted the full future `Program` shape (`days`,
`ProgramDay`, `ProgramDayExercise`) unpopulated, specifically to spare
Day Plan a migration. This feature's `architecture` review flagged that
as a premature commitment — nothing consumes `days` yet, so locking in
its shape now risks guessing wrong before Day Plan's own design exists,
turning "avoid a migration" into "did one anyway, on real user data."
Reverted via `chore/defer-program-day-shape`: the stored `Program`
shape this feature actually ships omits `days`/`ProgramDay`/
`ProgramDayExercise` entirely.

Whoever writes Day Plan's own spec/plan should expect to add a small
migration step to `src/data/programStorage.ts`'s `getProgram()` (an
existing stored `Program` from this feature has no `days` key at all;
Day Plan's `getProgram()` needs to default it to `[]` for any program
saved before Day Plan existed) alongside adding the `days` field and
its types.

## Tier-crossing proposal hatch may need a way to show how far past the boundary a delta lands

`TierBar`'s hatch (task 7) fills to 100% in the destination tier's color
for any delta that crosses a tier boundary, with no signal for how far
past the boundary the hypothetical actually lands — a delta that just
barely crosses and one that blows well past the destination tier's own
threshold render pixel-identical. Flagged by `architecture` as an open
question ahead of task 10 (the live per-keystroke preview where this
matters most, per `spec.md`'s "am I under/over-building" framing).
Human decision, 2026-07-28: leave as-is for this pass — the color
change alone may be enough, and only using the live preview in the
running app will actually reveal whether finer-grained feedback (a
numeric readout, a second visual cue, scale-correct proportional width)
is worth adding. Revisit after using task 10's add flow for real,
not before.

## Tier-up animation: fill to 100%, toast, recolor, shrink

Raised while correcting the tier-progression model (task 3): once a
member is actually adding sets and watching a bar cross a tier
boundary live (rather than just viewing a static computed state), the
visually correct-but-static "bar sits at a lower percentage in the new
tier" jump (per `spec.md` section 3's corrected Tier calculation) will
likely feel abrupt without motion to explain it. Candidate design,
explicitly not for this pass: animate the bar filling to 100% in its
old tier, a toast or similar acknowledgment of the tier-up, then a
recolor and shrink down to its actual (usually lower, per the
corrected model) position in the new tier's scale. Tier 5 has no
"next" to animate into, so whatever this ends up being needs its own
answer for what a tier-5 crossing (or a tier-5 bar reaching its own
cap) looks like — not designed at all yet. Belongs to a future
interaction-design pass once the static tier visualization (tasks 4-6)
is built and there's something real to animate.

## `edit.tsx` refactor: `WeeklyPlanEditor` is doing too much, and its add/edit handlers already near-duplicate each other

Flagged by `architecture` starting at task 11 and re-checked at every
task through landing (`specs/20260720-program-builder-weekly-plan/architecture/findings.md`,
resolved-by-deferral entry). `src/app/program/edit.tsx` grew from 117
lines (task 8) to 306 (task 13) and now owns four distinct concerns in
one component: render/remove the confirmed pool, the add-exercise flow,
the edit-exercise flow, and warmup selection + Save. The add/edit flows
are structurally parallel state machines side by side:
`handleCancelAdd`/`handleCancelEdit` are byte-for-byte identical
two-liners; `handleConfirmAdd`/`handleConfirmEdit` differ only in
append vs. `.map`-replace against the pool. `architecture` checked
repeatedly whether a genuine third near-identical handler would
materialize (the human's own stated trigger for treating this as a
strong refactor signal) and confirmed it never did through Task 13 (the
`Save` action, the other candidate, turned out structurally distinct —
async, persists to storage, navigates away, doesn't reset/transition
`EditorView` state the way the other four handlers do).

Human decision, 2026-08-02: defer any refactor here to a dedicated
post-landing cleanup pass rather than doing it inside this feature's
task loop. This is a personal learning-project prototype at an early
stage — landing working, reviewed, tested code now and revisiting
structure in a followup loop is an acceptable trade, not technical debt
being silently ignored. Whoever picks this up should start from
`architecture/findings.md`'s resolved entry, which has the concrete
before/after evidence (line counts, the specific duplicated/
near-duplicated handler pairs, and the reasoning for why `Save` isn't a
third instance) already gathered — no need to re-derive it.

Two other Program Builder architecture non-findings are related context
for whoever does this pass, though neither was opened as its own
entry: `src/app/program/index.tsx` (task 14) has a byte-for-byte copy
of `edit.tsx`'s `resolveTargets` helper (small, currently harmless, but
worth reconsidering if a shared extraction happens here anyway), and
the QA-loop `keyboard-covers-confirm-button` bugfix deliberately left
`edit.tsx`'s layout untouched (no `ScrollView`/`KeyboardAvoidingView`),
so that gap and this refactor both land in the same future pass rather
than two separate ones.
