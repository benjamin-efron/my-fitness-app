## Why

Issue #24: on the workout screen, a weight or reps typed into an open field were dropped without a word when the user tapped Complete, Undo or Add set instead of Set. Typing 145 over a planned 135 and tapping Complete logged 135.

## What Changes

- Every other tap on the exercise (Complete, Undo, Add set, −/+, a rep button, or opening another field) uses what is typed in the open field, as Set would, then closes it before doing its own thing. So typed text is never dropped, and never put back over a later tap. Typed weight still carries forward to the later sets.
- Only text the user changed counts: an untouched weight field still showing the card's weight is nothing typed.
- Text that isn't a value (a weight below 0 or not a number, reps that aren't a whole number of 1 or more) stops the action, keeps the field open and shows a short message saying what to type. Set shows the same message, where before it did nothing.
- An empty reps field is nothing typed, so Complete logs the reps picked. An empty weight field means no weight, as with Set.
- Complete is enabled on a set with no reps picked once reps are typed.

## Capabilities

### Modified Capabilities

- `workout-tracker`: typed values are used by Complete, Undo and Add set, and a value that isn't valid is explained.

## Impact

`src/components/WorkoutExerciseLogger.tsx` and `src/app/workout/index.tsx`, with tests in `src/app/workout/index.test.tsx`. Nothing saved changes. No new packages.
