# Proposal

## Why

Issue #68: on a set with no weight, or 0 lbs, type a weight that isn't valid, such as 1.2.3, and tap −. Nothing happens and nothing says why. Every other button beside it that can be tapped says what to type.

## What Changes

- While the text in the open weight or reps field isn't valid, − can be tapped, and tapping it says what to type. This is already so on a set above 0 lbs.
- Otherwise − is as it is now: disabled on a set with no weight or 0 lbs, including when that's what is typed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `workout-tracker` already promises this in "A typed value counts without being set": until text that isn't valid is fixed, trying to change anything else in the exercise tells the user what to type. The app breaks that promise, and the change makes it keep it. The code it touches, in `src/components/WorkoutExerciseLogger.tsx` and `src/components/WorkoutSetControls.tsx`, is all covered by that spec, which stays true. So `.openspec.yaml` sets `skip_specs`.

## Impact

The two components above, with tests in `src/app/workout/index.test.tsx`. No tables change, and there are no new packages.
