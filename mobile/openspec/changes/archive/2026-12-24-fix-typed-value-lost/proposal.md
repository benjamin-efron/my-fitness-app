# Proposal

## Why

Issue #42: a weight or reps typed into an open field in a workout is only used by the next tap inside that exercise. Finishing the workout, opening another exercise, closing the open one or closing the app drops it without a word. Correct a logged set from 135 to 125 lbs, tap Finish, and the workout is saved at 135.

## What Changes

- What's typed is used and saved as it's typed, on logged sets and sets still to do. Set and Done stay, and now only close the field.
- Text that isn't a value never changes the set, which goes back to what it had before typing.
- Finishing the workout, opening another exercise or closing the open one with such text in the field stops, and says what to type. Until now only taps inside the exercise did.
- Discarding the workout is never held up.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workout-tracker`: "A typed value counts without being set" covers everything the user can do next, not only changing something else in the exercise.

## Impact

`src/components/WorkoutExerciseLogger.tsx`, `src/components/WorkoutLog.tsx` and `src/components/WorkoutSetControls.tsx`, with tests in `src/app/workout/index.test.tsx`. No tables change, so nobody has to clear their data. No new packages.
