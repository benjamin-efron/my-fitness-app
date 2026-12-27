# Tasks

These tasks change tests, so there's no failing test to write first. What shows they're right is the same tests passing under the same names, and failing when the app is broken.

## 1. Before changing anything

- [x] 1.1 Save the list of tests with `npx jest --json --outputFile=<a file outside the project>`. Verify it has every test passing (661 in 46 files when this was planned)

## 2. The shared helpers

- [x] 2.1 Add `press` and `afterSaving` to `src/testing/press.ts`, and use them as design.md says, removing the files' own copies. Workout keeps its own `press`. Verify those test files pass, and that no file but Workout defines `press`
- [x] 2.2 Add `src/testing/navigation.tsx` with `startAt`, `openOnTop`, `goBack` and `address`, taking the last two out of `program.tsx`. Use it in Calibration, My Gym and Program's tests. Verify they pass, and that only `navigation.tsx` calls `renderRouter`
- [x] 2.3 Add `src/testing/mockRouter.tsx`, and use it in the Workout and History tests, each keeping its own `router`. Verify both pass
- [x] 2.4 Add `src/testing/calibration.ts`, and use it in the six files design.md lists, passing the values in its table. Compare each with the file's old maker in Git. Verify they pass

## 3. Repetition inside one file

- [x] 3.1 In the Workout tests, add `openDay` and a single `startWithLogged`, and use them everywhere the same steps are written out. Verify the file passes
- [x] 3.2 In `src/app/calibrate/[id].test.tsx`, have `fillValidForm` call `fillNonTimeFields`. Verify the file passes

## 4. Docs

- [x] 4.1 Add the one line about `src/testing/` to `.claude/skills/testing/SKILL.md`. Verify nothing else in it became wrong
- [x] 4.2 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Verify they're either updated or confirmed to still match

## 5. Check nothing was lost

- [x] 5.1 Save the list of tests again. Verify the files, names and results are the same as in 1.1
- [x] 5.2 Go through every line with `expect` that `git diff HEAD` removes. Verify each one is still checked, by a shared helper or a line that replaced it
- [x] 5.3 Make two copies with `make copy`, and put the test files and `src/testing/` from `HEAD` back in one. Make at least the first five breaks in design.md's table in both. Verify each break fails the same tests in both, then delete both copies
- [x] 5.4 Verify with `git status` that nothing changed outside `src/testing/`, test files, the testing skill and this change
- [x] 5.5 Run `make check` and verify it passes, with no new lint warnings
