# Proposal

## Why

While setting an exercise's weekly sets, each muscle group's bar shows what those sets add. On the user's iPhone that part was "just a few small dots in the bar, barely noticeable". The bar also jumps to its new place with each tap, so moving up a tier is abrupt.

## What Changes

- The part an exercise adds is easy to notice on the iPhone, and easy to tell apart from the rest, in every tier's color and however small it is.
- While setting weekly sets, the bars move briefly to their new place, and change color along the way when the tier changes. Quick taps on plus and minus don't queue up or slow anything down.
- With iOS's Reduce Motion on, the bars change at once, as they do today.
- Bars on Program's muscle groups list and on a muscle group's page don't move, and no bar moves when its screen opens.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `muscle-group-tiers`: promises that even a small share is easy to notice, and adds how progress moves while the user sets weekly sets.

`program-builder` says that setting a target previews the result. That stays true as written.

## Impact

- `src/muscleGroupTiers/TierBar.tsx`, `src/components/TargetEffect.tsx`, and a new hook in `src/hooks/`.
- The app's own code uses `react-native-reanimated` for the first time. It's already installed and is part of Expo Go. Jest needs a one-line setting in `package.json` to load it.
- Nothing in `src/` uses `react-native-svg` any more. The package stays installed.
- No tables change, and nothing is added to the packages.
