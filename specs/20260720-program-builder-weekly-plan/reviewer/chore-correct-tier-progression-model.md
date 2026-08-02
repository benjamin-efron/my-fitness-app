# Review: chore/correct-tier-progression-model

**Verdict:** approve

## Verification notes

- **Change 1 (`currentTierFor` rewrite):** `src/data/muscleGroupTiers.ts`
  now implements sequential advancement exactly per the chore doc's
  algorithm and `spec.md` section 3 rule 2 — `while (tier < 5 &&
  effectiveSetsAt(...) >= TIER_THRESHOLD[tier]) tier++`. Confirmed by
  hand-tracing both worked examples (3/4 → tier 4, effectiveSets 6,
  fillFraction 0.75; 1/6 → tier 3, effectiveSets 5.5, fillFraction
  ≈0.9167) — matches spec.md's own worked examples (lines 324-332)
  and the chore doc's table verbatim.
- **Change 2 (existing test corrections):** Both worked-example tests'
  expected values updated to exactly the doc's table. The unaffected
  empty-list test (tier 1, 0 sets) is untouched and still passes.
- **Change 3 (tier-5 tests):** Old blanket "always fillFraction===1"
  test replaced with two, using the doc's exact inputs
  (direct=12/indirect=0 → capped at 1; direct=8/indirect=0 → tier 5,
  fillFraction 8/12≈0.667, uncapped). Numbers match.
- **Change 4 (`Tier` alias + docstring):** `type Tier =
  (typeof TIERS)[number]` added and threaded through
  `INDIRECT_MULTIPLIER`, `TIER_THRESHOLD`, `effectiveSetsAt`,
  `currentTierFor`, and `MuscleGroupTier.currentTier` (widened from
  `number`). `currentTierFor`'s docstring now plainly describes the
  new algorithm instead of carrying forward the old
  non-short-circuiting justification — matches the doc's "moot" call.
- **Third test fix (`ignores unknown exerciseId`, currentTier 1→2),
  not in the chore doc's table:** Verified by hand — direct=3,
  indirect=0. Model A: effective(1)=3≥2 qualifies, effective(2)=3<4
  doesn't → highest qualifying is tier 1 (old expectation). Model B:
  starts tier 1, effective(1)=3≥2 advances to tier 2, effective(2)=3<4
  stops → settles at tier 2 (new expectation, matches the diff).
  This is a genuine, correct, necessary consequence of the model
  switch, not scope creep — confirmed present in the red commit
  (507dcc1, test updated and expected to fail against the
  pre-change implementation) and fixed by the green commit (6e63a43).
  The coder's engineering-log entry flags it explicitly as an
  untabulated fallout rather than silently expanding scope, which is
  the right call given the chore doc only enumerated two tests by
  name and separately said "verify [the unaffected test] still
  passes, don't just assume" — implying the doc's author didn't
  exhaustively audit every existing test's sensitivity to the model
  change.
- **Out-of-scope check (`remainingToNextTier`):** Confirmed absent
  from every `.ts`/`.tsx` file in the diff. It appears only in
  Markdown (backlog/driver docs discussing the now-superseded
  original chore and Task 5's deferred work), never in source.
- **plan.md downstream updates:** Task 3's acceptance criteria
  rewritten in place to the corrected model (not left stale-then-
  amended); Task 5's section updated to reference the simplified
  `threshold − effectiveSets` formula and drop the reference to the
  superseded chore, leaving the field-vs-inline decision explicitly
  open for Task 5 — matches the chore doc's "Downstream plan.md
  updates" section.
- **Gate:** `npx tsc --noEmit` clean; `npm run lint` clean; `npm test`
  — all 10 suites / 63 tests pass, including the 6
  `muscleGroupTiers.test.ts` cases individually verified above.
- **Red/green discipline:** task-scratch history shows a clean
  red→green pair (507dcc1 test-only commit updating all affected
  expectations against the still-old implementation, 6e63a43
  implementing Model B to turn them green, e88c659 final gate-green
  commit) — consistent with the `testing` skill's discipline.

No blocking issues found. No open tradeoffs surfaced by this diff.
