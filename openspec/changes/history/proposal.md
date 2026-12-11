## Why

The roadmap's next feature, History. Finished workouts are saved by the Workout Tracker, but nothing shows them, so there's no way to see how often workouts happen or how much each muscle group got in a week.

## What Changes

- A new "History" link on the home screen, below "Start workout", opens `/history`.
- `/history` lists weeks, newest first, from the first finished workout to this week. A week runs Monday to Sunday in the phone's local time.
- Each week with workouts is a card: "Week of Dec 7", how many workouts and sets, seven day markers with the days worked out filled in, and the muscle group tier bars for the sets actually logged that week.
- Tapping a week's bars opens the existing muscle group drill-in for that week, showing each group's tier and which logged exercises gave it sets.
- Weeks with no workouts in a row collapse into one line, "No workouts for 2 weeks", with their dates.
- A line at the top counts workouts and weeks: "6 workouts in 4 weeks".
- With nothing finished, the screen says so and offers "Start workout".
- The muscle group tier code takes any list of exercises with weekly sets, not only a program's, and the drill-in can be given its own button label, title and "nothing works this" line.
- History only reads; it never changes saved data.

## Capabilities

### New Capabilities

- `history`: the home screen link, the weeks, the week cards with days worked out and muscle group tiers from logged sets, the empty-week lines, and the empty state.

### Modified Capabilities

- `muscle-group-tiers`: the drill-in and tappable summary accept a screen's own label, title and empty-group line, and a pool of any exercises with weekly sets.

## Impact

Adds `src/data/history.ts`, `src/data/clock.ts` and `src/app/history/index.tsx`, with tests, and a link in `src/app/index.tsx`. Small changes to `src/muscleGroupTiers/` (a `WeeklySets` input type and three optional props). Adds History screens and sample finished workouts to `e2e/`, and lets a screenshot fix the clock. No new storage keys, no change to saved data, no new packages.
