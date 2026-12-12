## Why

From the user's app review (roadmap, Later): the workout tracker should make finished sets clear at a glance. Today a set is logged the moment a rep button is tapped, so a slip of the finger logs a set, and only the last set can be taken back.

## What Changes

- Each set still to be done gets its own set card, "Set 1", "Set 2" and so on, with its own weight controls, rep buttons and a "Complete" button.
- Tapping a rep button now picks that card's reps instead of logging a set. Reps and weight on a card can be changed freely until "Complete" is tapped.
- "Complete" logs the set and turns the card into a green done card, "Set 1 · 10 × 135 lbs", with an "Undo" button that puts that set back as a card. Any set can be taken back, not only the last.
- Changing a card's weight also changes the cards after it, since the next sets are usually done at the new weight.
- "Add set" adds another card for going past the plan.
- The unfinished workout saves its set cards, so a half-set-up set survives closing the app. An unfinished workout saved by the old version gets its cards rebuilt from the plan instead of being thrown away.
- Finished workouts are saved as before, minus the old "weight for the next set" field, so History is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workout-tracker`: set cards replace tap-to-log, any logged set can be taken back, and the unfinished workout stores its set cards.

## Impact

Rewrites `src/components/WorkoutExerciseLogger.tsx` and the logging functions in `src/data/workout.ts`, and changes the stored unfinished workout in `src/data/workoutStorage.ts`. Small type changes in History and Week test fixtures and in `e2e/sample-data.ts`. Adds one color to the placeholder theme. No new packages, no networking, no workflow changes.
