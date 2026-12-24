# Tasks

`design.md` has the tables, the rules for SQL, and the shape of each new file. Tests stay failing in files a later group converts, so run single files with `npx jest <file>` until group 5.

## 1. The database

- [x] 1.1 Add the stand-in for tests, `__mocks__/expo-sqlite.ts`, as decision 8 describes. Verify with a short test in `src/data/database.test.ts` that opens a database, creates a table, and reads back a row inserted with `$1` and `$2`.
- [x] 1.2 In `src/data/database.test.ts`, write these tests and see them fail:
  - "keeps nothing from a write that fails partway"
  - "gives a failed write's error to whoever asked for it"
  - "runs reads and writes in the order they're asked for, when an earlier one is slow"
  - "carries on after one fails"
  - "tries to open the database again after it couldn't be opened"
  - "inserts several rows in one statement, and does nothing with none"
  - "still has what was saved after the database is closed and opened again", using `jest.isolateModules` or similar to load the app's code again
  - "deletes everything, including a table the app doesn't know, and can save again straight away"
  - "deletes everything when the tables can't be created"
  - "deletes everything in turn: a slow save asked for before it can't bring data back, and one asked for straight after it is kept", waiting for none of them until the end
  - "still reads and saves after deleting everything fails", with what was saved before still there, since the connection was closed for the delete
  - "knows an outdated table from any other failure", with a missing column when reading, a missing column when inserting, and a disk error
- [x] 1.3 Write `src/data/schema.ts`, `src/data/openDatabase.ts` and `src/data/database.ts`. Verify that `npx jest src/data/database.test.ts` passes.

## 2. Saving and reading each kind

Move each test file to the database first, keeping every case that still means something. Drop only the cases about JSON, such as text that isn't JSON or a list that isn't a list, and replace each with a damaged row where one is possible.

- [x] 2.1 Gym. In `src/data/gymStorage.test.ts`, keep the round trip, repeats, order and "no equipment still counts as set up" cases. Add "reads as none when its table is from an older version", "reads as none when storage fails", "keeps the old gym when saving a new one fails", and "reads as none, never as part of a gym, when one of its equipment rows is damaged, and can be replaced", with a blob beside a good row, since a number would be turned into text. Then rewrite `src/data/gymStorage.ts`, with `writeGym` and `clearGym`. Verify that its tests pass.
- [x] 2.2 Calibrations. In `src/data/calibrationStorage.test.ts`, keep the round trips, replacing, and leaving out only the damaged one. Add "drops the seconds when a precise time is replaced by a rough one", "saves a weight of 0 as none", "keeps seconds and weights with a decimal", and "reads as not calibrated when its table is from an older version". Then rewrite `src/data/calibrationStorage.ts`, with `writeCalibration` and `clearCalibrations`. Verify that its tests pass.
- [x] 2.3 Program. In `src/data/programStorage.test.ts`, keep the round trip, stamping, replacing, seven days at most, and day entries that don't fit. Add:
  - "keeps the order of exercises, day exercises and warmups"
  - "keeps blank reps and weight blank, and a weight of 62.5"
  - "keeps an empty day between two others"
  - "tells a program with nothing in it from no program"
  - "reads as none when a weekly target doesn't fit, and can be replaced"
  - "reads as none when a table is from an older version"
  - "throws when storage fails"
  - "keeps the old program, days and warmup when saving fails partway"

  Then rewrite `src/data/programStorage.ts`, with `writeProgram` and `clearProgram`. Verify that its tests pass.
- [x] 2.4 Workouts. In `src/data/workoutStorage.test.ts`, keep the round trips, the damaged cases, both ordering cases, and the plan staying as it was finished with. Add:
  - "saving the unfinished workout again replaces its sets, and leaves finished ones alone"
  - "keeps the workout unfinished, with every set, when finishing fails partway"
  - "keeps an exercise with no logged sets in a finished workout"
  - "lists finished workouts oldest first"
  - "leaves out only the finished workout that's damaged"
  - "reads as none when its tables are from an older version"
  - "throws when storage fails"

  Then rewrite `src/data/workoutStorage.ts`, with `writeWorkout` and without its own queue. Verify that its tests pass.
- [x] 2.5 Write `src/testing/savedData.ts`, with a test beside it, "saves one of everything as given, dates included", that checks each kind through its normal function. Verify that the test passes.

## 3. Debug tools

- [x] 3.1 In `src/data/debugData.test.ts` and `src/app/debug/index.test.tsx`, move the existing cases to the database and see them fail. Add "says a program from an older version can't be read, still describes the rest, and can clear it", "counts a finished workout that's damaged as saved", "clearing the unfinished workout keeps finished ones, and the other way round", "after clearing everything, a program from an older version can be replaced by a new one", and "says both kinds of workout can't be read when the workout table has rows but no finished_at, and clearing everything fixes it", saving and reading back a workout at the end.
- [x] 3.2 Rewrite `src/data/debugData.ts` as decision 6 describes. Change `src/app/debug/index.tsx` only if it has to. Verify that both test files pass.

## 4. Screens

- [x] 4.1 Move `src/testing/program.tsx` and every other test that uses AsyncStorage to `saveData` and the storage functions, and remove their AsyncStorage mocks. Keep what each test checks, including the ones that hold or fail a save. Add "opens with no exercises when the program is from an older version" to `src/app/program/index.test.tsx`, and "offers the days when the unfinished workout is from an older version" to `src/app/workout/index.test.tsx`. Verify that `make test` passes and `grep -rn "AsyncStorage" src` finds only comments.
- [x] 4.2 Correct the comments that still mention AsyncStorage in `src/`. Verify that `grep -rni "async-\?storage" src` finds nothing.

## 5. Browser, for screenshots and prototypes

- [x] 5.1 Write `src/data/openDatabase.web.ts`. Change `e2e/sample-data.ts` to `SavedData`, and `e2e/screens.spec.ts` to put it under `sampleData` in `localStorage`, watching for the combined sets that `design.md` warns about. Before changing anything, run `make screenshots` and keep the pictures. Run it again after, and verify that every screen passes and looks the same as before.
- [x] 5.2 Change `prototypes/compare.html` and `prototypes/sample-data.json` the same way. Verify by running `python3 scripts/prototype.py --no-open` and opening the page in Playwright: the app shows the sample program, "Start over" brings it back after a change, and clearing everything in the debug tools leaves nothing.

## 6. Finishing

- [x] 6.1 Run `npm uninstall @react-native-async-storage/async-storage`. Verify that `grep async-storage package.json package-lock.json` finds nothing the app asks for, and that the tests still pass.
- [x] 6.2 Update `CLAUDE.md`: Tech Stack; Data & Storage, including the lines about the exercise database and installing AsyncStorage; and `__mocks__/` in Project Structure. Data & Storage should say that data is in SQLite tables defined in `src/data/schema.ts`, that everything goes through `src/data/database.ts`, that SQL has to work on Postgres too, and that there are no migrations, so a pull request that changes a table has to tell the user to clear everything in the debug tools. Verify that it no longer mentions AsyncStorage.
- [x] 6.3 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. Either update them, or confirm they still match.
- [x] 6.4 Run `make coverage` and test what matters among the lines it lists. `openDatabase.web.ts` is covered by the screenshots, not by Jest. Then run `make check`, and everything passes.
