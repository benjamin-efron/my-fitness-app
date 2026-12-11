# Chore spec: correct-tier-progression-model

Driver-authored — same role as `driver/qa-findings.md`: a concrete
change-spec so `coder`/`reviewer`/`architecture` share a written
reference instead of a prompt. Corrects `src/data/muscleGroupTiers.ts`
(Task 3, already landed and reviewed at
`program-builder-weekly-plan/task/3-done`) to match the tier-
progression model `spec.md` section 3 now describes, after a design
conversation surfaced that the originally-implemented model — while a
faithful, correctly-reviewed implementation of what `spec.md` said at
the time — didn't match what the human actually intended. This is
Stage 1's "spec was wrong" off-ramp, discovered unusually late: after
a full coder/reviewer/architecture pass already approved the original
implementation against the (then-incorrect) written spec. Read
`spec.md` section 3 in full (already corrected) before starting —
it is the actual source of truth here, not this doc's summary of it.

## What was wrong

Original model ("Model A", what Task 3 implemented): `currentTier` =
the *highest* tier T, checked independently for every T = 1..5, where
`effective(T) ≥ threshold(T)`. This allowed a group to clear a lower
tier's threshold comfortably but fail to clear a higher tier's own
(stricter) recomputed threshold — displayed as "stuck," capped at
100% at the lower tier.

Corrected model ("Model B", now in `spec.md`): sequential advancement.
A group advances out of a tier the instant *that tier's own* check
passes, using only that tier's own multiplier — never checks ahead at
the next tier's stricter multiplier before advancing. It settles in
the first tier whose own threshold it fails to clear. There is no
"stuck" state. A direct consequence, load-bearing for tests: **a group
is never displayed at a capped (100%) bar below Tier 5** — clearing a
tier's own threshold is exactly the condition that advances a group
past it, so by construction `effective(currentTier) < threshold(currentTier)`
for every `currentTier` from 1-4. Only Tier 5 (no next tier to advance
into) can ever show a capped bar — and can also sit partway in,
uncapped, if it hasn't cleared its own threshold either.

## Change 1 — rewrite `currentTierFor`

Current implementation scans all 5 tiers independently and keeps the
highest that qualifies (Model A). Replace with sequential advancement
(Model B) — this naturally short-circuits, unlike the original:

```ts
function currentTierFor(direct: number, indirect: number): Tier {
  let tier: Tier = 1;
  while (tier < 5 && effectiveSetsAt(direct, indirect, tier) >= TIER_THRESHOLD[tier]) {
    tier = (tier + 1) as Tier;
  }
  return tier;
}
```

(Exact shape/typing is the coder's call — this is the algorithm, not
prescribed code. `effectiveSetsAt` and `TIER_THRESHOLD` are unchanged
from Task 3.)

## Change 2 — correct the existing tests' expected values

Both of Task 3's original worked-example tests assert Model A's
results and need updating to Model B's:

| Test case | direct/indirect | Old (Model A) expected | New (Model B) expected |
|---|---|---|---|
| `spec.md` §8 example | 3 / 4 | tier 3, effectiveSets 6, fillFraction 1 | **tier 4, effectiveSets 6, fillFraction 0.75** |
| Former "stuck at tier 2" example | 1 / 6 | tier 2, effectiveSets 7, fillFraction 1 (capped) | **tier 3, effectiveSets 5.5, fillFraction ≈0.9167** |

The empty-`exercises`-list test (tier 1, 0 effective sets) is
unaffected — verify it still passes, don't just assume.

## Change 3 — replace the "tier 5 always fillFraction === 1" test

This was Task 3's original acceptance criterion and is now **wrong**:
Tier 5 can be entered without clearing its own threshold (advancing
into Tier 5 only requires clearing Tier 4's threshold), so it can show
a genuinely partial bar. Replace the single old test with two:

- A group that clears Tier 5's own threshold too (e.g. `direct=12,
  indirect=0`: `effective(5) = 12 ≥ threshold(5) = 12`) → tier 5,
  fillFraction capped at 1.
- A group that reaches Tier 5 but doesn't clear its own threshold
  (e.g. `direct=8, indirect=0`: clears tier 4's threshold of 8 exactly,
  advances to tier 5, `effective(5) = 8 < threshold(5) = 12`) → tier 5,
  fillFraction = 8/12 ≈ 0.667, **not capped**.

## Change 4 — readability findings from `readability/task-3.md`

- **Finding 1 (still valid):** add a named `type Tier =
  (typeof TIERS)[number]` alias, replacing the five repeated
  `(typeof TIERS)[number]` occurrences (`INDIRECT_MULTIPLIER`,
  `TIER_THRESHOLD`, `effectiveSetsAt`'s param, `currentTierFor`'s
  return type and local). Widen `MuscleGroupTier.currentTier` from
  `number` to `Tier` while touching this.
- **Finding 2 (now moot):** the original finding asked for a docstring
  explaining why the old scan-all-5-without-short-circuiting approach
  was safe. The corrected algorithm (Change 1) short-circuits
  naturally — there's no non-obvious "why doesn't this break early"
  behavior left to explain. Don't carry the old finding's specific ask
  forward; just give `currentTierFor`'s new docstring a plain
  description of what it does (per `comment-guidelines`), same as any
  other function.

## Explicitly out of scope

**`remainingToNextTier` is not part of this chore.** Under the
corrected model its formula is trivial —
`threshold(currentTier) − effectiveSets`, both already public fields
on `MuscleGroupTier` — so it no longer requires exposing any private
tier math the way it did under Model A. Whether Task 5 gets a new
field for this or just computes the subtraction inline is an open call
deliberately left for Task 5's own coder invocation, per explicit human
decision — don't add it here.

## Downstream plan.md updates

Already made by the driver, in the same docs commit as this file:
Task 3's acceptance criteria rewritten in place to describe the
corrected model directly (not left as stale-then-amended text, since
the original was actually wrong, not just incomplete); Task 5's
section updated to drop the stale reference to the (superseded)
`chore/tier-remaining-and-readability-task-3` and note the simplified
formula instead.

## Handoff

`program-builder-weekly-plan/chore/correct-tier-progression-model-review`
