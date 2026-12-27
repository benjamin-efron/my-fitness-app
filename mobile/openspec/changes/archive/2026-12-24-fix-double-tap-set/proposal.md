# Proposal

## Why

Issue #67: on a set still to do, type reps in Other's field and double-tap its Set button. Closing the field moves Complete to where Set was, so the second tap logs a set the user hasn't completed.

## What Changes

- When Set or the keyboard's Done key closes the weight or reps field, a tap right after it does nothing. The workout's other taps that move the buttons already work this way.
- For the weight field, this also stops a double tap on Set from opening the field again.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `workout-tracker` already promises this in "Nothing is logged until the user completes it", and the app breaks that promise. The change rewrites one function in `src/components/WorkoutExerciseLogger.tsx`, and everything that spec says about typed values stays true. So `.openspec.yaml` sets `skip_specs`.

## Impact

`src/components/WorkoutExerciseLogger.tsx`, with tests in `src/app/workout/index.test.tsx`. Nothing looks different, no tables change, and there are no new packages.
