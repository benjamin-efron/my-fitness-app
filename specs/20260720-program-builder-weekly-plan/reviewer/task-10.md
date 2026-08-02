# Review: task/10

**Verdict:** approve

## Notes (non-blocking)

1. **Confirm is a silent no-op on an invalid/blank weekly-sets value** —
   `src/components/WeeklyTargetForm.tsx:69-73` (`handleConfirm` returns
   early with no visible feedback when `weeklySets` is `null` or `<= 0`).
   `plan.md`'s Task 10 acceptance criteria don't specify validation
   behavior at all, so a no-op is a defensible minimal interpretation
   given `weeklySets` has no sensible zero/blank default (unlike
   reps/weight, which persist as `null`). The coder logged this
   transparently (`engineering-log.md`, "Task 10 — coder
   (judgment-call)"). It's a real UX gap — a member tapping Confirm with
   an empty field gets no feedback at all — but it's not a spec
   violation, doesn't corrupt state, and is cheap to revisit once a
   real error-affordance convention exists elsewhere in the app. Not
   escalating to "Needs human decision" since there's no competing
   design fork here to arbitrate, just an omitted nicety.

2. **The exercise picker (task 9) has no way to back out once opened
   from `/program/edit`** — `src/app/program/edit.tsx:127`
   (`{view.kind === 'picker' && <ExercisePicker onSelect={...} />}`,
   no cancel/back handler wired). Neither task 9's nor task 10's
   acceptance criteria require this, and `ExercisePicker`'s own `Props`
   only exposes `onSelect` — so this is a pre-existing scope gap
   inherited from task 9, not something task 10 introduced or was
   asked to fix. Flagging for visibility only; not a task 10 defect.

## Verification

- `computeExerciseDelta` (`src/data/muscleGroupTiers.ts:38-67`) mirrors
  `computeMuscleGroupTiers`' own per-target direct/indirect summing
  (`:172-176`) exactly — `direct` from `primaryMuscles`, `indirect`
  from `secondaryMuscles`, both keyed only to the 12 tracked
  `MUSCLE_GROUPS` via the same filter logic. No divergent math; it's
  correctly scoped to one exercise's contribution rather than a pool
  recomputation, matching its own doc comment.
- Pre-fill formula matches `plan.md` exactly: reps =
  `round(repsCompleted * 0.725)`, weight = `weightUsed`, rest always
  90 regardless of calibration (`WeeklyTargetForm.tsx:46-62`); blank
  (not zero) for reps/weight when uncalibrated, confirmed by test and
  by `parseOptionalNumber`'s `null`-on-blank semantics.
- `EditorView` discriminated union (`edit.tsx:24`) plus conditional
  rendering (only one of `pool`/`picker`/`addForm` renders at a time)
  guarantees `ExercisePicker` and `WeeklyTargetForm` are genuinely
  unmounted/remounted on every transition, never toggled via a
  visibility prop on a live instance — satisfies the mount-effect
  constraint documented on `ExercisePicker` and inherited by
  `WeeklyTargetForm`. Every path into `addForm` passes through `pool`
  or `picker` first, so there's no way to reach a second `addForm`
  instance without an intervening unmount.
- Confirmed the tier-crossing hatch fill-to-100% behavior was left
  untouched per the 2026-07-28 human decision
  (`architecture/findings.md`'s resolved entry): `TierBar.tsx` and
  `MuscleGroupTierSummary.tsx` have zero diff in this range. Task 10
  only consumes the existing `proposedDelta` prop via
  `computeExerciseDelta`'s `Partial<Record<MuscleGroup, ProposedDelta>>`
  return, which matches `MuscleGroupTierSummary`'s prop type exactly —
  no new crossing-case precision was added.
- Task-scratch log shows red/green pairs for each behavior added:
  `computeExerciseDelta` (de4d0ef → da94718), `WeeklyTargetForm`
  (9c12e5e → 273096e), and the add-flow wiring into `edit.tsx`
  (8a64847 → f8bd23e), followed by a final green-gate commit
  (b9b3837).
- Gate run clean: `npx tsc --noEmit` (no output), `npm run lint` (no
  output), `npm test` (16 suites / 109 tests passed).
- All five of Task 10's stated component-test cases are present and
  passing: calibrated pre-fill, uncalibrated blank + rest-90,
  proposal overlay before Confirm, Confirm adds to pool at entered
  values, Cancel leaves pool unchanged and clears the overlay
  (`WeeklyTargetForm.test.tsx`, `edit.test.tsx`).
