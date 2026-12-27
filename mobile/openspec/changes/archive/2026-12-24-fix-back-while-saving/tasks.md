# Tasks

Read Risks in `design.md` first. It says how to tap Save while a save is held without the test hanging.

## 1. Go back only once

- [x] 1.1 In `src/app/calibrate/index.test.tsx`, write this test and see it fail because the user is at `/calibrate`:
  - "goes back only once when the user goes back before the save finishes": from the chest exercises, fill in Bench Press at 15 reps and 95 lbs, hold the save, tap Save, go back, then let the save finish. The user is at `/calibrate/group/chest`, Bench Press is saved with those values, and the screen says "Calibrated (1)"
- [x] 1.2 Change `handleSave` as decision 1 in `design.md` says, and add `useNavigation` to the router mock in `src/app/calibrate/[id].test.tsx`. Verify that the new test and every test already in `src/app/calibrate/` pass, including the ones that check the form goes back once after saving.

## 2. Check the whole app

- [x] 2.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then run `make check` and see it pass.
