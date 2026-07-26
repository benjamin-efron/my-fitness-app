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
