## Why

The roadmap's next feature, Workout Tracker. The app can plan a program and split it into days, but there's no way to log a workout while doing it.

## What Changes

- A new "Start workout" link on the home screen opens `/workout`.
- `/workout` asks which of the program's days to do, showing each day's exercises and sets. A program that isn't split into days gets a "Plan days" button instead, and no program gets a "Program Builder" button.
- Starting a day saves an unfinished workout right away, holding a copy of that day's plan: each exercise's name, planned sets, reps and weight.
- The workout screen lists the day's exercises with how many sets of each are logged, and a line for the whole workout. One exercise is open at a time.
- An open exercise logs a set with one tap on its reps: the planned reps and two either side. "Other" types a different number. Sets aren't capped at the plan, and an exercise can be left short or skipped. "Undo last set" takes back a mistake.
- Weight starts at the program's weight, steps by 5 lbs with − and +, and can be typed when asked for. Each set keeps the weight it was logged at.
- Every tap is saved, so closing the app keeps the workout, and opening `/workout` again goes straight back to it.
- "Finish workout" asks once, then saves the workout to a list of finished workouts and shows what was saved. "Discard workout" throws it away after asking.
- Saved workouts hold their own copy of the plan, so editing the program later doesn't change them.

## Capabilities

### New Capabilities

- `workout-tracker`: the home screen link, choosing a day, logging sets, reps and weight, keeping an unfinished workout, finishing or discarding it, and the stored workouts.

## Impact

Adds `src/data/workout.ts`, `src/data/workoutStorage.ts`, `src/components/WorkoutExerciseLogger.tsx` and `src/app/workout/index.tsx`, with tests, and a link in `src/app/index.tsx`. Two new AsyncStorage keys, `currentWorkout` and `workouts`. Adds workout screens and sample data to `e2e/`. No new packages.
