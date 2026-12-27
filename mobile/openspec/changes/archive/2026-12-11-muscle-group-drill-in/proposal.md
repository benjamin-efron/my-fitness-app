## Why

The roadmap's next feature, Muscle group drill-in. The muscle group bars give a good overall picture, but nothing about them can be tapped, so there's no way to see which groups the program is missing, what tier each one is at, or what would move it up. The user also wants the bars, and anything built around them, to be easy to reuse on other screens.

## What Changes

- Tapping the muscle group bars, in the Weekly Plan editor (in all of its views) or on the program overview, slides up a sheet over the screen. "Done" at its top, or a swipe down, closes it and returns to the screen exactly as it was, unsaved edits and half-typed forms included.
- The sheet says how many groups have no sets, then lists all 12 groups with the missing and low ones first. Each row shows the group's tier and bar, its effective sets (with the direct and indirect split), how many more effective sets reach the next tier, and which program exercises give it sets, marking the indirect ones. A group with nothing says so.
- In the editor, the sheet shows the program as it stands in the editor: everything confirmed, not what's typed into an open form.
- The tier math and every tier view move into one folder, `src/muscleGroupTiers/`, with a single entry file that the rest of the app imports from.
- Not in this change: which Day Plan day a group's sets fall on.

## Capabilities

### Modified Capabilities

- `muscle-group-tiers`: adds opening the drill-in and its rows, and says where the module lives.
- `program-builder`: the overview and the Weekly Plan editor open the drill-in from their tier summary.

## Impact

Moves `src/data/muscleGroupTiers.ts` to `src/muscleGroupTiers/tiers.ts` and `TierBar`, `MuscleGroupTierSummary` and `MuscleGroupTierDetail` from `src/components/` into `src/muscleGroupTiers/`, with their tests. Adds `src/muscleGroupTiers/index.ts`, `drillIn.ts`, `MuscleGroupDrillIn.tsx` and `TappableTierSummary.tsx`. Changes the imports in `src/app/program/edit.tsx`, `src/app/program/index.tsx`, `src/data/dayPlan.ts` and `src/data/exerciseOptions.ts`. Nothing saved changes. No new packages.
