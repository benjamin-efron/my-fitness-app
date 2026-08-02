# Chore spec: tier-remaining-and-readability-task-3

**Superseded, never executed.** While working through this doc's own
`remainingToNextTier` math against `spec.md`'s worked examples, the
human caught that the *underlying tier-progression model* this doc
(and Task 3's already-landed code) was built against doesn't match
what was actually intended — see
`driver/chore-correct-tier-progression-model.md` for the corrected
model and the chore that fixes it. No `coder` was ever spawned against
this doc — caught during the design conversation, before any
implementation — so nothing here needs a revert, only a redirect. Left
in place rather than deleted, same reasoning as everything else in
this feature's `specs/` directory: a faithful record of what was
proposed and why it changed. `readability/task-3.md` finding 1 (the
`Tier` type alias) is still valid and is carried into the new doc;
finding 2 (justifying `currentTierFor`'s non-short-circuiting scan) is
moot under the corrected model, which naturally short-circuits — also
explained in the new doc.

---

Driver-authored — not a subagent's own output, same role as
`driver/qa-findings.md`: a concrete change-spec so `coder` and
`reviewer` share a written reference instead of the driver re-deriving
and re-explaining three bundled change requests fresh in every prompt.
Bundles three separately-sourced, human-approved changes against
`src/data/muscleGroupTiers.ts` (Task 3, already landed at
`program-builder-weekly-plan/task/3-done`) into one chore:
`chore/tier-remaining-and-readability-task-3`.

## Origin

- **Architecture finding** — `architecture/findings.md`'s entry on
  `computeMuscleGroupTiers`'s exported surface not giving task 5 what
  it needs.
- **Readability findings 1 & 2** — `readability/task-3.md`.
- **Human sign-off** — given in conversation, 2026-07-26. Human
  directed handling all three now, as one chore, specifically to
  practice bundling multiple change requests through the coding loop
  rather than deferring to task 5 (which would have been the lower-risk
  default).

## Change 1 — expose `remainingToNextTier` (architecture finding)

Add a field to `MuscleGroupTier` in `src/data/muscleGroupTiers.ts`:

```ts
export type MuscleGroupTier = {
  muscleGroup: MuscleGroup;
  direct: number;
  indirect: number;
  currentTier: Tier;            // widened from `number` — see Change 2
  effectiveSets: number;
  threshold: number;
  fillFraction: number;
  remainingToNextTier: number | null;   // NEW
};
```

**Computation rule**, per `spec.md` section 3's "Tier calculation" —
verify directly against the "stuck at tier 2" example, not just
task 3's original test cases:

- If `currentTier < 5`: let `nextTier = currentTier + 1`;
  `remainingToNextTier = TIER_THRESHOLD[nextTier] -
  effectiveSetsAt(direct, indirect, nextTier)`.
- If `currentTier === 5`: `remainingToNextTier = null` — no next tier
  to advance into, per `spec.md`'s explicit note on tier 5.

**Why this is always non-negative when a next tier exists** (worth a
short code comment, since it's not obvious on first read): `currentTier`
is defined as the *highest* tier that qualifies, so by construction
`effective(nextTier) < threshold(nextTier)` — if it weren't, `nextTier`
would already have been `currentTier`. No clamping needed; the
subtraction can't go negative.

**Worked examples — authoritative test cases, not the coder's own
invented numbers:**

| Case | direct | indirect | currentTier | nextTier | `remainingToNextTier` |
|---|---|---|---|---|---|
| Empty pool | 0 | 0 | 1 | 2 | `4 - effectiveSetsAt(0,0,2)` = `4 - 0` = **4** |
| `spec.md` §8 example | 3 | 4 | 3 | 4 | `8 - effectiveSetsAt(3,4,4)` = `8 - (3+4×0.75)` = `8 - 6` = **2** |
| "Stuck at tier 2" example | 1 | 6 | 2 | 3 | `6 - effectiveSetsAt(1,6,3)` = `6 - (1+6×0.75)` = `6 - 5.5` = **0.5** |
| Tier-5 group (e.g.) | 12 | 0 | 5 | — | **`null`** |

All four must be explicit test cases in `muscleGroupTiers.test.ts`, in
addition to task 3's existing coverage (which must still pass
unchanged for every other field).

## Change 2 — `Tier` type alias (readability finding 1)

```ts
type Tier = (typeof TIERS)[number];
```

Replace every repeated `(typeof TIERS)[number]` with `Tier`:
`INDIRECT_MULTIPLIER`, `TIER_THRESHOLD`, `effectiveSetsAt`'s `tier`
param, `currentTierFor`'s return type and its `current` local. Also
widen `MuscleGroupTier.currentTier` from `number` to `Tier` while
touching this file — `currentTierFor` already returns `Tier`; the field
should reflect that instead of the wider `number` it currently has.

## Change 3 — fix `currentTierFor`'s docstring (readability finding 2)

Current docstring's closing sentence doesn't explain why the function
safely scans all five tiers without breaking on the first one that
fails to qualify, and "that's intentional, not a bug in this search"
doesn't refer to anything actually named in the code. Replace with an
explanation covering: the per-tier margin `effective(T) - threshold(T)`
is monotonically decreasing as `T` rises (the multiplier is
non-increasing and the threshold is strictly increasing), so scanning
every tier and keeping the last one that qualifies is equivalent to
breaking on first failure — worth stating plainly rather than leaving a
fresh reader to re-derive it.

## Downstream plan.md updates

Already made by the driver, in the same docs commit as this file:
- Task 3's section gained a short "Amended by" note pointing here.
- Task 5's section now names `remainingToNextTier` directly, so task
  5's coder consumes the field instead of recomputing tier math.

## Handoff

(filled in once implemented — same one-line convention as a `plan.md`
task or `diagnosis/<slug>.md` bugfix.)
