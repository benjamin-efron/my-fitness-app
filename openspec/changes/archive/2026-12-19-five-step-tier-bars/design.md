# Design

## Context

See proposal.md for why. `TierBar` in `src/muscleGroupTiers/` draws every bar, from numbers worked out in `tiers.ts`. Program shows it with names. This week shows it without, through three components nothing else uses: `MuscleGroupTierSummary`, `TappableTierSummary` and `MuscleGroupDrillIn`.

## Goals / Non-Goals

**Goals:** one bar that works at any size and in any screen that shows tiers later, for planned or finished sets.

**Non-Goals:**

- Changing how tiers are reached
- Improving This week. It's waiting for the user to decide whether to keep it

## Decisions

**`tiers.ts` works out how full each step is, and `TierBar` only draws them.** This replaces the single fill it works out now. A step is measured with its own tier's multiplier, and never goes below empty.

**The striped part is the difference between two whole results,** the program without the exercise and with it. The bar no longer needs its own rules for moving up a tier, because stripes can cover several steps. The solid part takes the new tier's color too, so the bar reads as one thing.

**Names and benefits live in one list in `tiers.ts`,** since they're temporary and should be easy to change. The list, the muscle group's page and the explanation all read from it.

**How tiers are written.** "Tier 3 · Baseline" where a group is listed or opened. Where a target is being set, only the names, such as "Maintain → Baseline", because there's little room.

**What tiers mean slides up over the screen,** like the calibration coverage sheet, so a half-typed target stays as it was. It lists the five tiers with their color, sets and benefit. It also says that any tier is a fine place to be, that indirect sets count for less at higher tiers, and that these are rough guides, especially tiers 3 and 4. The existing "?" button (`InfoButton`) opens it.

**A muscle group's page has no "?".** It already says what its own tier gives, and fewer ways in keep the map simple.

**This week's three components are deleted,** not kept for later. The rows that `drillIn.ts` works out stay, because Program uses them, but the file is renamed since there's no drill-in any more.

## Risks / Trade-offs

- [For a group worked mostly indirectly, an added set, direct or indirect, may not move the bar. Going from 4 to 5 indirect sets shows no progress, since they count for less toward tier 3] → Accepted. The bar never goes backwards, and the sets listed under it still change.
- [Light and big weeks no longer show where each muscle group ends up, including groups a big week lifts without being picked] → Accepted by the user, who leans toward dropping them.
- [Five steps may be hard to read on a small phone] → Look at the pictures at 375 points wide too, and the user tries it on their iPhone.
