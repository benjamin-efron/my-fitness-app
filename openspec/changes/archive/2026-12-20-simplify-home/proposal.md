# Proposal

## Why

Home's "what's next" card is visual clutter, and it isn't useful enough to keep. Tapping it went to the same place as "Start workout" right below it. Home should only lead to the rest of the app: no information of its own, and no behavior beyond its links. A hint like this may come back later if it turns out to be useful.

## What Changes

- **BREAKING** Remove the "what's next" card from Home, with everything that works it out.
- Home becomes a list of links to the rest of the app, in today's order. It reads nothing saved.
- Home's header says "Home". Today it says "index", because the screen never set a title.
- The "Start Exercise Calibration" link becomes "Calibration", matching that screen's title and the other links.
- Delete the `home-screen` spec. Its only requirements were about the card, and Home's links and where they lead are in the map.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `home-screen`: both requirements are removed, and the spec is deleted.

## Impact

- Deleted: `src/data/whatsNext.ts` and its test.
- Changed: `src/app/index.tsx` and its test.
- Screenshots: `home-next-day` is removed, since it would look the same as `home`. `home-workout-in-progress` is removed too, since Home no longer shows anything different with an unfinished workout.
- Map: Home's purpose and its arrows into Workout, Program and Calibration change in `design/map.d2`.
- `openspec/roadmap.md`: Home was the last area in "Tidy each area", so that item is done and removed. "What's next on the home screen", waiting in "Ready for review", is removed too, since the user decided against the card.
