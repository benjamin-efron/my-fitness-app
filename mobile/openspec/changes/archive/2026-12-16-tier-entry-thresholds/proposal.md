## Why

GitHub issue #25: the app shows each muscle group one tier higher than the research it's based on. `research/00-summary.md` §6 and §7 give 2, 4, 6, 8 and 12 effective sets as the amount needed to **enter** tiers 1 to 5, but the app used them as the amount needed to **leave** a tier, so 8 direct sets showed as tier 5. The user said the difference isn't intentional, and decided:

- A group's tier is the one it has **reached**, using the research's entry thresholds. Below 2 effective sets it has no tier yet, shown as "No tier yet" with a gray bar.
- The bar's color shows the tier reached, and its fill shows progress to the next one. Tier 5 is always a full bar.
- Light weeks, big weeks, history and the program all follow from this.

## What Changes

- Tiers run from 0 (no tier yet) to 5. A group enters each tier when its effective sets, at that tier's multiplier, reach that tier's threshold.
- The bar is colored by the tier reached and measures progress to the next tier, at the next tier's multiplier, so entering a tier changes its color without emptying it. Tier 5 is full.
- A new gray color for "no tier yet"; tiers 1 to 5 get their own colors.
- The details say "No tier yet" for tier 0 and drop "to fill tier 5", since tier 5 is always full.
- Light weeks keep 12 sets at tier 5 instead of trimming to 8. Big weeks can push a group from 8 sets to 12, and push a group with no tier yet to tier 1.

## Capabilities

### Modified Capabilities

- `muscle-group-tiers`: tiers are the ones reached, from no tier to 5.
- `flexible-weeks`: scenarios renumbered to the reached tiers.
- `history`: scenario renumbered to the reached tier.

## Impact

`src/muscleGroupTiers/tiers.ts`, the drill-in, `src/constants/theme.ts`, `src/data/flexibleWeek.ts` and the big week rows on `src/app/week/index.tsx`, with their tests. Nothing saved changes. No new packages.
