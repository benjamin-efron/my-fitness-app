# Proposal

## Why

Once a workout is finished, there's no way to see what was done in it. History shows each week's muscle groups instead, which isn't what the user opens it for: how many workouts they've done this week, how regularly they've been training, and what they did.

## What Changes

- History becomes a calendar, one month at a time, with the days worked out marked. It replaces the list of weeks.
- This week's number of workouts is at the top, whichever month is showing.
- Beside each week are its workouts and sets. A week split between two months is shown whole in both.
- Under the calendar is the latest workout, with every set and anything skipped. Tapping another marked day shows that day's workouts instead.
- "Workout saved", shown after finishing, lists the workout the same way.
- The muscle group bars leave History. No other screen shows them for past weeks.
- The header says "History" instead of "history/index".

Not included: this week's count on the home screen, comparing a week to the plan, and changing or deleting a past workout.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `history`: this week's count comes first, past workouts can be looked back on, weeks off show as weeks with no workouts, and the muscle group bars go

## Impact

- `src/app/history/index.tsx` and `src/data/history.ts`, with their tests
- `src/app/workout/index.tsx`, for "Workout saved", and a new component it shares with History
- `src/data/flexibleWeek.ts`, which uses History's code to count this week's sets. What it does stays the same
- `e2e/`: the sample workouts and the History pictures
- `design/map.d2`: History no longer leads to Muscle groups
- Saved data stays as it is
