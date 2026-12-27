# Proposal

## Why

Logging shows every control for every set still to do, though the user logs one set at a time. Sets also lose their place: undoing set 1 turns it into set 2. Fixing both now gives logging a clean base to build on before the user starts using it for real workouts.

## What Changes

- Only the set being done shows its controls. The exercise's other sets are short rows.
- Tapping a logged set corrects it, or marks it as not done. This replaces Undo.
- Sets keep their number and order, whatever order they're done in.
- After an exercise's last set, the next unfinished exercise opens by itself.
- Finish workout saves straight away, with no second step to confirm. It stands out only once every exercise is done.
- Discard workout becomes a small link below it, and still asks first.
- Tapping the weight types one, so there's no separate Type button.
- The header says which day it is, instead of "workout/index".

The page stays one list of exercises, with the same ways in and out. Not included: rest timers, what was lifted last time, reordering or swapping exercises, and visual polish.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workout-tracker`: correcting a logged set, sets keeping their place, moving on to the next exercise, and finishing without confirming

## Impact

- `src/app/workout/index.tsx`, `src/components/WorkoutExerciseLogger.tsx`, `src/data/workout.ts` and `src/data/workoutStorage.ts`, with their tests
- `e2e/`: the sample unfinished workout, and the steps for the workout pictures
- A workout left unfinished during the update is dropped. Finished workouts keep their format
