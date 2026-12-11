# Review: task/14

**Verdict:** approve

## Notes (non-blocking)

1. `resolveTargets` (pairing pool entries with their `Exercise` record,
   dropping unresolved ids) is duplicated verbatim between
   `src/app/program/index.tsx` and `src/app/program/edit.tsx`. Harmless
   today and the doc comment in `index.tsx` is honest about it being
   "the same helper shape `edit.tsx` uses," but worth a shared-util
   extraction if a third call site shows up. Leaving this for
   `readability`/`architecture` to weigh in on since it's a
   duplication/reuse call, not a correctness issue.

## Verification performed

- Read `plan.md` Task 14 and `spec.md` section 1 plus the plan's
  top-of-file Scope note (pool listing vs. per-day listing).
- Read the full diff `task/13-done..task/14-review` (`index.tsx`,
  `index.test.tsx`, `edit.tsx`'s `Href` cast removal, `plan.md`
  handoff-line update, `engineering-log.md`).
- Empty state: `getProgram()` resolving `null` renders only the
  "Build your program" CTA (accessibilityLabel matches), no tier
  summary, no rows — matches spec's "No program exists yet" bullet.
  Confirmed via test 1 (`queryAllByTestId(/^program-exercise-row-/)`
  is empty) and by reading the early-return branch in `index.tsx`.
- Populated state: `MuscleGroupTierSummary` fed
  `computeMuscleGroupTiers(program.exercises, exercises)`, one
  `ProgramExerciseRow` per pool entry with no `onPress`/`onRemove`
  (confirmed `ProgramExerciseRow.tsx` only renders the Pressable
  wrapper/remove button when those props are passed — so this is
  genuinely read-only, not just visually similar), and warmup rows
  built from `loadWarmupExercises().filter(id ∈
  program.warmupExerciseIds)` — test 3 asserts the selected warmup
  (`Cat-Cow`) renders and an unselected one (`Arm Circles`) does not,
  which is the real check for "selected ids only, not the full six."
- Both CTAs (`Build your program`, `Edit program`) call
  `router.push('/program/edit')` with no params. Confirmed
  `edit.tsx`'s own `useEffect` (pre-existing, not touched by this
  diff except the `Href` cast) calls `getProgram()` on mount and seeds
  `pool`/`warmupExerciseIds` only if a program exists, otherwise
  leaves the initial `[]` state — so "empty starting pool" for the
  empty-state CTA and "loads the saved pool" for Edit program both
  fall out of the same pre-existing effect correctly, nothing new is
  being relied on incorrectly.
- `Href` cast removal: `git diff` shows only the cast and the now-dead
  `import type { Href }` removed, nothing else in `edit.tsx` touched.
  `npx tsc --noEmit` passes clean at the review tag. Confirmed
  `.expo/types/router.d.ts` (gitignored, per-worktree) already lists
  `/program` in its literal union, which is why the plain string
  typechecks — corroborates the coder's claim about needing to boot
  the dev server once to regenerate it. No `dist/` or other stray
  build artifact present (`git status --porcelain=v1 --ignored` shows
  only the pre-existing gitignored `.expo/`, `expo-env.d.ts`,
  `node_modules/`).
- `npx tsc --noEmit`, `npm run lint`, and the full `npx jest` suite
  (18 suites / 126 tests) all pass at the review tag.
- Task-scratch history (`db8a61d` → `2fe6fed` → `0f9f9ce`) shows a
  genuine red/green pair: checked out `db8a61d`'s test files in place
  and reran — 4 tests fail with "Unable to find an element with text:
  Bench Press" (empty `<View />`, i.e. the render function wasn't
  implemented yet), confirming the "currently failing" label was
  accurate before the impl commit. Working tree restored to the
  review tag afterward; confirmed clean.
- Diff doesn't touch `edit.tsx`'s open architecture finding (add/edit
  handlers piling into one component, logged in the engineering log
  after Task 13) beyond the `Href` cast line — no add/edit/save logic
  in `edit.tsx` changed here.
