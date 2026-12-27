## Context

Every feature saves its own AsyncStorage keys: `calibration:<exerciseId>` per exercise, `program`, `week`, `currentWorkout`, `workouts` and `gym`. Ben tries features on his phone in Expo Go and wants to start one over without losing the rest. The roadmap item replaced an older idea of a single clear-everything button.

## Goals / Non-Goals

**Goals:** clear one kind of saved data at a time; see what each kind holds before and after; never clear by a single mistaken tap.

**Non-Goals:** editing saved data, exporting it, or seeding sample data. Clearing parts of a kind, such as one exercise's calibration or one finished workout.

## Decisions

### Six kinds, one per feature's saved data

The rows follow the storage keys, grouped the way a user thinks about them, in home screen order: Unfinished workout (`currentWorkout`), Workout history (`workouts`), This week (`week`), Calibration (every `calibration:` key), Program (`program`) and My Gym (`gym`). The unfinished workout and the history are separate rows because they're separate keys and starting a workout over shouldn't cost the history. Clearing one never touches another, even where one feeds another: clearing the program leaves this week's light or big week and the workouts as they are, since those already stand on their own when the program changes.

### Each row says what's saved, read the way the app reads it

A row's summary ("2 exercises calibrated", "Day 2, not finished", "Light week, for this week") comes from the same readers the screens use, so it reflects what the app will actually see. When a key exists but its reader can't use it, the row says "Saved, but can't be read" (or, for a week saved for an earlier week, "Saved, but not in use this week") rather than "Nothing saved", because that's exactly the leftover data a debug tool is for. Summaries never throw. Clear is disabled when nothing is saved, so the screen also shows at a glance which features hold data.

### Ask inside the row, not in an alert

Clearing can't be undone, so each Clear asks first. The question shows inside the row with "Cancel" and "Yes, clear", rather than in an `Alert`, because react-native-web's `Alert` does nothing, so an alert couldn't be shown in the PR screenshots or driven by the screenshot steps. Only one question is open at a time: starting another clear replaces it, so "Yes, clear" always refers to the row it sits in.

### Clear everything removes every key

"Clear everything" calls `AsyncStorage.clear()`, so keys from older builds that no kind covers go too. That's the point of a reset. It asks the same way the rows do.

### Shown in every build

The link isn't hidden behind `__DEV__`. The app only runs in Expo Go during prototyping, where `__DEV__` is always true, and the screenshot workflow runs a web export where it's false, which would hide the screen from the PR pictures. If a release build ever ships, hiding the link there is a one-line change.

### Clears go through each feature's own storage where it has one

The unfinished workout and the history are cleared through `workoutStorage`, whose writes are queued so a slow save can't land after a clear. The week uses `clearWeek`. Calibration has no clear of its own, so `debugData` finds every `calibration:` key and removes them together.
