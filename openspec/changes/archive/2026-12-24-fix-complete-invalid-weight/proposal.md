# Proposal

## Why

Issue #79: on a set with no reps picked, type a weight that isn't valid, such as 1.2.3, and tap Complete. Nothing happens and nothing says why. Every other button in the exercise says what to type.

## What Changes

- On a set with no reps picked, Complete can be tapped while the typed weight isn't valid, and tapping it says what to type. This is already so on a set with reps, and for typed reps that aren't valid.
- Otherwise Complete is as it is now: disabled until the set has reps, including once the weight is fixed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `workout-tracker` already promises this in "A typed value counts without being set", whose scenario "A typed value that isn't valid logs nothing" is about completing a set with a weight that isn't a number. The app breaks that promise when the set has no reps, and the change makes it keep it. The one line it rewrites, in `src/components/WorkoutSetControls.tsx`, is covered by that spec, which stays true. So `.openspec.yaml` sets `skip_specs`.

## Impact

`src/components/WorkoutSetControls.tsx`, with tests in `src/app/workout/index.test.tsx`. No tables change, and there are no new packages.
