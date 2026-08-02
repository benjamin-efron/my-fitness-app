# Review: task/8

**Verdict:** approve

## Notes (non-blocking)

1. Design decision — building the real `/program/edit` route now
   (owning pool state directly), rather than a prop-driven component
   wrapped by a later task — is a reasonable reading of plan.md, not a
   foreclosure. Tasks 9-13's acceptance criteria repeatedly describe
   wiring "into task 8's pool" and "task 8's `onEditRequest`" (task 10:
   "wired into task 8's pool"; task 11: "Task 8's `onEditRequest` opens
   task 10's form"; task 13: "tasks 8-12's pool, warmup selection"),
   and the scope note's route convention fixes a single `/program/edit`
   route for the whole feature (with Day Plan later adding a
   tab/toggle inside it, not a second route). There's only ever one
   instance of this screen — a prop-driven wrapper would add an
   indirection layer with no caller that needs it. Task 14 (Program
   overview) doesn't depend on reusing `WeeklyPlanEditor` itself; it
   already gets the reusable piece it needs (`ProgramExerciseRow`,
   extracted this task specifically because task 14's own acceptance
   criteria calls for "same row shape as task 8"). I don't see anything
   this choice forecloses for tasks 9-13, which will just keep adding
   state/handlers to `edit.tsx` in place — normal growth for a
   prototyping-phase screen component per `CLAUDE.md`'s stated
   priorities. Logged here because the coder flagged it, not because
   it needs re-litigating.

## Verification performed

- `npx tsc --noEmit`: clean.
- `npm run lint`: clean.
- `npx jest`: 14 suites / 89 tests pass, including the 4 new tests in
  `src/app/program/edit.test.tsx`.
- Task-scratch history (`1d45a66` → `a4ab0db` → `52d26aa`) shows a
  genuine red commit (test added referencing `./edit`, which doesn't
  exist yet — "currently failing") followed by a green implementation
  commit, per `testing`'s red-before-green discipline.
- Traced each acceptance criterion against code:
  - Tier visualization: `computeMuscleGroupTiers(pool, exercises)` feeds
    `MuscleGroupTierSummary` — matches task 4/3's pipeline exactly.
  - Row rendering: `resolveTargets` pairs pool entries with
    `loadExercises()`-resolved `Exercise`s (dropping unresolved ids,
    consistent with how `computeMuscleGroupTiers` already excludes
    them — commented and reasonable, not silently wrong); each row
    goes through `ProgramExerciseRow`, which shows name, weekly sets,
    reps, weight, rest.
  - Remove: `removeTarget` filters the in-memory `pool` by
    `exerciseId`; `Program.exercises` is documented as "one entry per
    exercise in the program" (`src/data/programStorage.ts`), so keying
    rows/removal on `exerciseId` is safe, not a collision risk.
  - `onEditRequest` stub: present, invoked on row press, does nothing
    yet — matches "a no-op/stub is fine here."
  - Component tests cover exactly the four scenarios plan.md lists:
    empty pool → 0 rows + all-tier-1/0% bars; seeded pool → matching
    rows + correctly computed tier fill (75% chest, matching task 3's
    worked example); remove updates both render and tier bars; row
    press is a no-op that doesn't crash or mutate the pool.
