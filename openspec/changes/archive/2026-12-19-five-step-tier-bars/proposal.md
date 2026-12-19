# Proposal

## Why

Tiers mark how much benefit a muscle group gets from a week's sets, but the app never says what each tier gives you. The bars also mislead at a glance: each one only fills toward the next tier, so hamstrings at tier 1 can have a longer bar than chest at tier 4.

## What Changes

- Every bar shows all five tiers as five steps, so a longer bar always means a higher tier, or more of the way to the next one.
- Tiers get names: Health, Maintain, Baseline, Build and Grow. Program shows them with the tier, such as "Tier 3 · Baseline", and a muscle group's page says what its tier gives you.
- "What tiers mean" explains all five. It slides up from a "?" on Program's Muscle groups tab and where an exercise's weekly sets are set.
- While setting an exercise's weekly sets, its share of each group's bar is striped across as many steps as it covers.
- Exact numbers say what they count toward, such as "3.75 of 6 effective sets toward Baseline".
- This week loses its unnamed bars and the details that slide up from them. Nothing else on it changes, including its "Tier 3 → 4" wording.

The rules for reaching tiers stay the same.

Not included: choosing a tier to aim for, listing muscle groups in a fixed order, fitting all 12 on one screen, and dropping or reworking light and big weeks. The last three are on the roadmap.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `muscle-group-tiers`: tiers have names and meanings, bars have five steps, exact numbers say what they count toward, and the details behind unnamed bars go
- `program-builder`: a muscle group says what its tier gives the user
- `flexible-weeks`: light and big weeks no longer show muscle group bars

## Impact

- `src/muscleGroupTiers/`: the bar and the tier names. The unnamed bars and their details are deleted
- Program's Muscle groups tab, a muscle group's page, and the weekly target
- `src/app/week/index.tsx`: the bars go
- `design/map.d2` and `design/program.d2`: the Muscle groups sheet goes, and What tiers mean is added
- `e2e/`: the pictures of these screens
- Saved data stays as it is
