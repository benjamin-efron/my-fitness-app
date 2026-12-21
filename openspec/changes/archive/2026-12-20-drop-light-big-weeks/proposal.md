# Proposal

## Why

Light and big weeks add a screen, a kind of saved data and special cases on Home and in Workout, but the app isn't in a position to make much use of them yet. Adding extra sets during a workout is enough for now. Flexibility comes back later, in the roadmap's "Adjust the week as it goes".

## What Changes

- **BREAKING** Remove light and big weeks and the This week screen. Home no longer links to it.
- Workout always offers the program's days.
- Home's "what's next" always uses the program's days, and every workout finished this week counts toward a day being done.
- Debug tools no longer list "This week" as a kind of saved data.
- A week already saved stays in storage, unread. There's no live data, so nothing is migrated; "Clear All" in the debug tools removes it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `flexible-weeks`: every requirement is removed, and the spec is deleted.
- `home-screen`: "When a day is done" loses its light-week exception and scenario, and becomes "A day is done once a workout of it is finished this week".
- `workout-tracker`: "Any day with exercises can be started" loses its light or big week scenario, and becomes "Any of the program's days with exercises can be started".
- `debug-tools`: "Each kind of data shows what's saved" loses the week and its scenario, and becomes "What's saved can be seen for each kind of data".
- `muscle-group-tiers`: its purpose no longer mentions light and big weeks or the bar, edited in the spec directly since purposes aren't part of a delta. Two requirements that described how the bars are drawn become "How far each group is through the tiers can be seen and compared" and "An exercise's share of a group's progress can be told apart", saying what the user can tell instead. The second leaves the tier preview to `program-builder`, which already promises it.

OpenSpec won't drop a scenario from a modified requirement, so each of these is removed and added again under a new title.

## Impact

- Deleted: `src/app/week/`, `src/data/flexibleWeek.ts`, `src/data/weekStorage.ts` and their tests.
- Changed: `src/app/index.tsx`, `src/app/workout/index.tsx`, `src/data/whatsNext.ts`, `src/data/debugData.ts`, and their tests.
- Screenshots: `week-choose`, `week-light`, `week-big` and `workout-pick-light-week` are removed, with `weekSampleData`. Home's and the debug screen's pictures change.
- Map: the This week box and its three arrows go from `design/map.d2`.
- `openspec/roadmap.md`: "Drop light and big weeks" is done, so it's removed, with This week from the list in "Tidy each area".
