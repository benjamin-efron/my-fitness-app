# Proposal

## Why

The user mostly builds the program from exercises they've already calibrated, but the exercise picker opens on hundreds of exercises and "Calibrated only" has to be turned on every time.

This is one part of the roadmap item "Easier exercise picking".

## What Changes

- In the program's exercise picker, "Calibrated only" is on each time it opens. Turning it off lists every exercise, as today.
- When nothing calibrated matches but other exercises do, the picker says so and says to turn "Calibrated only" off. Today it would be a blank list, which the new default would make common: with nothing calibrated yet, or when adding from a muscle group with no calibrated exercise.

Not in this change: making exercises already in the program easier to spot, and sharing Calibration's filters with the picker. Both stay on the roadmap.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `program-builder`: a new requirement that adding an exercise starts with the calibrated ones, and says when that's why nothing is listed. "Any exercise can be added" no longer says that filter starts off.
- `my-gym`: "Adding to the program starts with what the gym can do" no longer implies that every exercise is listed when there's no gym, or when the user includes what the gym can't do. The gym itself works as before.
- `exercise-calibration`: the example in "A damaged calibration never gets in the way" no longer says an exercise with a damaged calibration is always listed. The rule is the same.

## Impact

- `src/components/ExercisePicker.tsx` and `src/components/ExerciseList.tsx`, which only the picker uses.
- Tests that expect uncalibrated exercises to be listed straight away.
- Five picker pictures in `e2e/screens.spec.ts`, whose sample data has one calibrated exercise.
- Nothing saved changes, and there are no new packages.
