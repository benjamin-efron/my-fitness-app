# Tasks

## 1. Close the form when there's nothing to go back to

- [x] 1.1 In `src/app/calibrate/index.test.tsx`, write this test and see it fail because the user is still at `/calibrate/bench-press`:
  - "goes to Calibration after saving when there is no screen to go back to": start at `/calibrate/bench-press` with nothing behind it, and save 15 reps at 95 lbs. Bench Press is saved with those values, the user is at `/calibrate`, and chest shows 1 direct exercise
- [x] 1.2 Change `handleSave` as decision 1 in `design.md` says, and add `canGoBack` to the router mock in `src/app/calibrate/[id].test.tsx`. Verify that the new test and every test already in `src/app/calibrate/` pass, including the ones that check the form goes back once after saving, and "goes back only once when the user goes back before the save finishes".

## 2. Check the whole app

- [x] 2.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.
