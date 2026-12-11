# Review: task/3 (Muscle-group tier calculation)

**Verdict:** approve

## Summary of verification

- Read `plan.md` Task 3 acceptance criteria and `spec.md` section 3 in full
  (both the prose description and the "Tier calculation" subsection with its
  §8 worked example and "stuck at tier 2" example).
- Reviewed `git diff program-builder-weekly-plan/task/2-done..program-builder-weekly-plan/task/3-review`
  (`src/data/muscleGroupTiers.ts` + `.test.ts`, 125 + 107 lines, plus an
  engineering-log append).
- Confirmed task-scratch history has a real red/green pair:
  `dfeda0f` (test, failing) → `5b8aa63` (impl, passing) → `2341016`
  (ready-for-review). Ran `dfeda0f`'s test file conceptually against the
  spec worked examples — matches.
- Ran the gate myself: `npx tsc --noEmit` clean, `npm run lint` clean,
  `npx jest` — 10 suites / 62 tests pass (one pre-existing unrelated
  `act(...)` console warning from an RNTL VirtualizedList test elsewhere,
  not from this diff, not a failure).
- Brute-forced the tier-qualification loop (`d`, `i` from 0-15) against the
  multiplier/threshold tables to confirm "highest T where effective(T) >=
  threshold(T)" has no non-contiguous qualification pattern that the
  ascending-loop-with-overwrite implementation (`currentTierFor`) could get
  wrong — it doesn't stop early, it walks all 5 tiers and keeps the last
  one that qualifies, which is correct regardless of monotonicity.
- Hand-verified both spec examples against the code's actual multiplier/
  threshold constants:
  - 3 direct + 4 indirect: effective(3) = 3 + 4×0.75 = 6 = threshold(3),
    effective(4) = 3+3=6 < 8, effective(5) = 3+2=5 < 12 → tier 3,
    fillFraction 1. Matches `spec.md` §8 and the test.
  - 1 direct + 6 indirect: effective(2) = 7 ≥ 4, effective(3) = 1+4.5=5.5 <
    6 → stuck at tier 2, effectiveSets 7, threshold 4, fillFraction
    min(1, 7/4) = 1. Matches spec's "stuck at tier 2" example and the test.
- Confirmed `MUSCLE_GROUPS` (12 entries) matches exactly the set of
  `primaryMuscles`/`secondaryMuscles` values actually present in
  `data/exercises.json` (cross-checked via a one-off script) — not just
  copied from the spec prose without checking against real data.
- Confirmed types are reused, not redefined: `Exercise` from
  `src/data/exercises.ts` and `ProgramExerciseTarget` from
  `src/data/programStorage.ts` (task 1's output) are imported, not
  duplicated.
- Test coverage matches every acceptance-criteria example: empty pool → all
  tier 1 / 0 effective sets; §8 worked example; "stuck at tier 2" example;
  tier 5 always `fillFraction === 1`; plus one extra (unlisted but
  reasonable) case — an `exerciseId` absent from `exerciseDb` is excluded
  from the sums, exercising the "resolves via exerciseDb" acceptance
  criterion directly.
- The uncommitted one-line `plan.md` handoff diff (`git status` shows it
  modified, not committed) matches the described expected pattern — folded
  in at compaction, not a defect.

No blocking issues found. No open tradeoffs requiring a human decision. No
architecture concerns beyond this task's scope — the function is a clean,
pure, well-isolated core exactly as tasks 4-6 will need to consume it.
