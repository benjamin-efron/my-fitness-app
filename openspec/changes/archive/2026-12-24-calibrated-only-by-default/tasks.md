# Tasks

## 1. Calibrated only starts on

- [x] 1.1 In `src/components/ExercisePicker.test.tsx`, write these and see them fail: it starts with "Calibrated only" on, listing the calibrated exercise and not the uncalibrated one; turning it off lists both, in database order; turning it on again hides the uncalibrated one. They replace the three tests about the switch. Then start it on, and correct the component's comment. Verify those tests pass
- [x] 1.2 Update the other tests that relied on it being off, as "Tests that change" in design.md says, without dropping anything they check. In `src/app/program/pick.test.tsx`, that includes: an exercise that was never calibrated can be added after turning the switch off; the switch stays off after going back from a target, and is on the next time the picker opens; from calves, only the calibrated exercises that work calves are listed, direct ones first. Verify the `ExercisePicker` tests and every test in `src/app/program/` pass

## 2. An empty list says why

- [x] 2.1 In `src/components/ExercisePicker.test.tsx`, write these and see the first two fail: with nothing calibrated, the message shows and turning the switch off replaces it with the exercises; with one exercise calibrated, choosing a muscle group that only the uncalibrated one works shows the message; a search that matches no exercise at all doesn't show it. Then add the message as design.md says. Verify the `ExercisePicker` and `ExerciseList` tests pass
  - Also write this one before adding the message: while calibrations are still being read (hold the read with `holdNext('getAllAsync')` from `src/testing/database.ts`), the message isn't shown, and once they're read the calibrated exercise is listed. It passes before the message exists, so check that it fails if the message ignores whether they've been read

## 3. Pictures and maps

- [x] 3.1 Change the five picker entries in `e2e/screens.spec.ts` as the table in design.md says. Verify with `EXPO_OFFLINE=1 make screenshots` that every screen is taken, and look at the five: the switch is on in each, `program-picker-group` shows the message, and the rest list exercises
- [x] 3.2 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Verify they're either updated or confirmed to still match

## 4. Final check

- [x] 4.1 Run `EXPO_OFFLINE=1 make check` and verify it passes

## 5. Put right what the review found

- [x] 5.1 In `src/components/ExercisePicker.test.tsx`, make "doesn't say nothing matches while calibrations are still being read" release the read it holds even when its first check fails, as "The test that holds the database read always releases it" in design.md says. Change nothing else in the file. In a copy from `make copy`, make the component show the message while still reading, and verify that this test fails with the message it found and the other tests in the file pass. Verify the whole file passes in the project
- [x] 5.2 Run `EXPO_OFFLINE=1 make check` and verify it passes
