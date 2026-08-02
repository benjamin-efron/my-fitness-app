# Review: task/11

**Verdict:** approve

## Summary

Verified all four acceptance criteria against `src/app/program/edit.tsx`
and `src/components/WeeklyTargetForm.tsx`:

- `onEditRequest` (edit.tsx:114-121) resolves the exercise and opens
  `editForm` with `initialTarget: target`, pre-filling
  `WeeklyTargetForm`'s state from `initialTarget` and skipping the
  calibration-lookup effect entirely (`WeeklyTargetForm.tsx:46-54`).
  Confirmed by RNTL test asserting `mockGetCalibration` is never called
  when `initialTarget` is present.
- The double-counting concern (the specific thing I was asked to trace
  carefully): `poolForTiers` (edit.tsx:98-102) filters the edited
  entry's `exerciseId` out of the pool entirely before computing
  baseline `tiers`, then `proposedDeltas` (edit.tsx:108-113) is
  `computeExerciseDelta(view.exercise, proposedWeeklySets)` — the
  exercise's *full* contribution at the new in-progress value, not an
  incremental diff from the old value. `computeExerciseDelta`
  (`muscleGroupTiers.ts:126-145`) computes an absolute per-exercise
  contribution from a bare `weeklySets` number, so baseline-without-entry
  + full-new-value-delta = pool-with-entry-at-new-value, exactly once.
  This is structurally identical to the add-flow's "baseline has
  nothing extra, delta is everything" shape, just with the exclusion
  applied to an existing entry instead of a not-yet-added one. No
  double- or under-counting for either the exercise's primary (direct)
  or secondary (indirect) muscle groups — the exclusion is on the whole
  pool entry, so it zeroes out this exercise's contribution to every
  group it touches, not just one.
  - There's a direct test for this exact scenario
    (`edit.test.tsx`, "computes the live proposal overlay against the
    pool excluding this entry's own current contribution, so it isn't
    double-counted"): with a 6-set confirmed entry (tier 2, 75% fill on
    chest) and the edit form freshly opened (no field changed yet), it
    asserts `tier-fill-chest` renders at 0% and `tier-proposed-chest` is
    present — proving the entry's own confirmed volume moved from solid
    fill to proposed overlay rather than appearing in both. I traced
    this by hand against `computeMuscleGroupTiers`/`computeExerciseDelta`
    and it matches.
- `handleConfirmEdit` (edit.tsx:143-147) replaces the pool entry via
  `.map` matched on `exerciseId` — in place, no duplicate, order
  preserved. `handleCancelEdit` discards the form state with no pool
  mutation. Both are covered by RNTL tests, plus a red-before-green
  pair per the `testing` skill's discipline (checked task-scratch log:
  `89a6b01`/`39c78be` and `d721d1b`/`2f9489b` are failing-test-then-impl
  pairs for the two changed files).
- Component tests cover exactly what the acceptance criteria list:
  pre-fill from an existing entry, confirming updates in place, and
  cancel leaves the original untouched.

Ran the gate myself: `npx tsc --noEmit` clean, `npm run lint` clean,
full `npm test` — 114/114 passing (16 suites), including the new/edited
tests in `edit.test.tsx` and `WeeklyTargetForm.test.tsx`.

No blocking issues found.
