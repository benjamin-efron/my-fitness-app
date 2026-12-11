# Review: task/5

**Verdict:** approve

## Summary

`MuscleGroupTierDetail` lets the user multi-select any of the 12
muscle groups (chip toggles, `Set<MuscleGroup>` state, starts empty)
and renders one track/fill bar per *selected* group only — verified
by filtering `tiers` on `selected.has(muscleGroup)` and asserting
`shown.length` in tests. When the selection is "narrow" (`<= 3`, a
module-level `NARROW_SELECTION_LIMIT` constant with a comment
explaining the choice, per the task's "pick one and note it in a
comment" instruction), each shown bar additionally renders
`effectiveSets` and, for tiers 1-4, `threshold - effectiveSets`
computed inline — exactly spec.md section 3's corrected rule 5 — with
no remaining-to-next text at all for tier 5 (`tier.currentTier !== 5`
guard).

Checked against plan.md's Task 5 acceptance criteria and spec.md
section 3's "Filtered detail view" bullet + Tier calculation rule 5:

- Multi-select down to a subset of the 12 groups: implemented via chip
  toggles backed by a `Set`, each independently addable/removable —
  confirmed non-selected groups render no bar.
- Narrow-selection numeric detail: `effectiveSets` and
  `threshold - effectiveSets` render as text only when
  `1 <= shown.length <= 3`; a 4-group selection test confirms numbers
  disappear once past the cutoff.
- Tier-5 exclusion: confirmed by a dedicated test (`currentTier: 5`)
  asserting no "next tier" text renders, matching the `!== 5` guard in
  the component.
- Both required implementation-discretion points are documented,
  reasonably chosen, and match what the task explicitly leaves open:
  - Narrow cutoff = 3, documented inline in the component file's own
    comment (not just the engineering log).
  - `remainingToNextTier` computed inline from `threshold` and
    `effectiveSets` rather than added as a new `MuscleGroupTier`
    field — consistent with the chore doc's "Explicitly out of scope"
    note that this no longer needs any of task 3's private tier math
    exposed, since both inputs are already public fields on
    `MuscleGroupTier`.

Gate re-run independently: `npx tsc --noEmit` clean, `npm run lint`
clean, full `npm test` — 73/73 passing across all 12 suites (task 5's
own suite: 4/4). The only console noise is a pre-existing, unrelated
`VirtualizedList`/`act()` warning from another suite, not a failure.

Task-scratch history shows a proper red/green pair, confirmed by
actually reverting to the red commit and re-running: `db4bea1` (test
only, added — fails with "Cannot find module './MuscleGroupTierDetail'"
when run standalone against a checkout with no implementation file) →
`d3b917a` (impl added, test passes) → `45956e4` (gate green,
engineering-log entry) → `1f98b1f` (plan.md handoff pointer). No
production code snuck into the non-impl commits.

No blocking issues found.

## Notes (non-blocking)

1. `MuscleGroupTierDetail`'s track/fill bar rendering
   (`src/components/MuscleGroupTierDetail.tsx:88-101`) duplicates
   `MuscleGroupTierSummary`'s track/fill JSX and styles
   (`src/components/MuscleGroupTierSummary.tsx`) rather than sharing a
   bar sub-component between them — same style values, same
   `testID` naming convention with a different prefix. Not a defect in
   this task (plan.md's "reusing task 4's bar styling" reads as
   "match the visual style," which it does, not "extract a shared
   component"), but Task 6 is specced to layer the dashed/hatched
   proposal overlay onto *both* `MuscleGroupTierSummary` and
   `MuscleGroupTierDetail` — worth the architecture pass considering
   whether that overlay logic should be factored into one shared bar
   primitive before task 6 duplicates it a second time, rather than
   after.
