# Proposal

## Why

The same helpers and setup are written again in many test files: seven files have the same `press`, three start the app with the real router in their own way, and one test file repeats the same three lines of setup more than 50 times. That makes the tests longer to read, and a new one likely to copy them again.

## What Changes

- Helpers that work for any screen live in `src/testing/`: pressing a button by name, waiting for a save, starting the app at an address, opening a screen, going back, reading the address, and making a calibration.
- The stand-in for Expo Router that the Workout and History tests both wrote out is shared.
- The Workout tests start a day with one line instead of three, and with one helper instead of three copies of it.
- One line in the testing skill says to look in `src/testing/` before writing a helper.

Every test keeps its name and everything it checks.

## Capabilities

### New Capabilities

None. Only tests and the code that serves them change, which don't have specs, so the change sets `skip_specs`.

### Modified Capabilities

None. No app code, and nothing in `data/` or `design/`, changes.

## Impact

- New in `src/testing/`: `navigation.tsx`, `mockRouter.tsx` and `calibration.ts`. Changed there: `press.ts` and `program.tsx`.
- 17 test files, mostly losing lines. Tried in a copy, it came to about 210 lines added and 510 removed.
- `.claude/skills/testing/SKILL.md`: one line.
- No new packages.
