# Tasks

## 1. The database

- [x] 1.1 Write `src/testing/expoSqlite.test.ts` and see it fail, then add the stand-in `src/testing/expoSqlite.ts` over `node:sqlite` and map `expo-sqlite` to it in `package.json`'s Jest config. Cases: a table can be created, written and read back; `getFirstAsync` gives `null` with no rows; `null` parameters are stored as null; each open is a fresh empty database; `withTransactionAsync` keeps the writes when the task succeeds, and undoes them and throws again when it fails; rows come back as plain objects
- [x] 1.2 Write tests for `src/data/database.ts` and see them fail, then add it with the schema from `design.md`. Cases: opening creates every table; foreign keys are on, so deleting a program deletes its exercises; tasks run one at a time in the order they were asked for, and one that fails doesn't stop the next; a table of an older shape is left alone and doesn't stop the database opening; clearing everything drops a table no kind owns and leaves every table empty and usable

## 2. Each kind of data

- [x] 2.1 Change `src/data/gymStorage.test.ts` to set up and check data through the tables, and see it fail, then move `gymStorage.ts` to the `gym` and `gym_equipment` tables. Cases, beside the existing ones: a gym with no equipment reads back as a gym, not as none; saving twice keeps only the second; equipment keeps its order; a `gym` table of an older shape reads as no gym
- [x] 2.2 Do the same for `calibrationStorage.ts` and the `calibration` table. Cases: a precise and an approximate time each read back as saved; saving again replaces, with no history; a row with text in `weight_used` can't be read, and another exercise's calibration still can; 0 weight still reads as none; `getCalibrations` returns only the ids asked for; a `calibration` table of an older shape reads as not calibrated from both `getCalibration` and `getCalibrations`, without throwing
- [x] 2.3 Do the same for `programStorage.ts` and the five program tables. Cases: a program with days and warmups reads back the same, in order; a day with no exercises is kept; saving replaces the days and warmups too; saving a program with a repeated exercise, an eighth day, or a day entry for an exercise not in the program saves the cleaned program instead of failing; no program reads as `null`; a `program` table of an older shape makes `getProgram` throw; saving a program with the same exercise twice on one day saves it once, keeping the first, instead of failing; two saves started one after the other without waiting both succeed, and the second is what reads back
- [x] 2.4 Do the same for `workoutStorage.ts` and the three workout tables. Cases: an unfinished workout reads back with its sets done and not done; saving it again keeps one unfinished workout; finishing keeps only logged sets with the given times, clears the unfinished one, and adds to the end of the history; finished workouts read oldest first; one finished workout with no exercises is left out and the others still read; a save that starts before a finish but is slower can't bring the workout back; clearing history keeps the unfinished workout; a finished workout keeps an exercise that had no sets logged, with an empty list of sets, and a finished workout with no sets logged at all is still in the history; a `workout` table of an older shape reads as no unfinished workout and an empty history, without throwing

## 3. Debug tools and sample data

- [x] 3.1 Write tests for `src/data/seed.ts` and see them fail, then add `SeedData` and `seedSavedData`. Cases: everything given is saved exactly, times included; anything saved before is gone; a kind left out is saved as nothing; a read started straight after `seedSavedData`, without waiting for it, sees the seeded data; finishing a seeded unfinished workout adds it after the seeded history
- [x] 3.2 Change `src/data/debugData.test.ts` to the tables and see it fail, then move `debugData.ts`. Cases, beside the existing ones: with nothing saved every kind shows nothing; one calibration that can't be read shows beside the readable count; a program table of an older shape shows as saved but unreadable, and after clearing it a program can be saved and read; clearing the unfinished workout keeps the history and the other way round; clearing everything empties every table, including one no kind owns; a `workout` table of an older shape with rows shows both workout kinds as saved but unreadable, and clearing either one works and leaves a workout that can then be saved and read
- [x] 3.3 Add a test to `src/app/debug/index.test.tsx` for the spec's new scenario: with a program table of an older shape the debug screen opens and shows the program as saved but unreadable, and once cleared the Program screens can build and save a new program

## 4. Off AsyncStorage

- [x] 4.1 Move every other test that mocks AsyncStorage, and `src/testing/program.tsx`, to `seedSavedData` and the real getters, keeping what each test checks. A test of a state that can no longer exist is replaced by the same rule on a row SQLite allows, or a table of an older shape, as `design.md` says
- [x] 4.2 Remove `@react-native-async-storage/async-storage` with `npm uninstall`, and update the comments that mention AsyncStorage in `src/app/calibrate/[id].tsx`, `src/data/exercises.ts` and `src/data/warmupExercises.ts`. Verify `grep -ri async-storage src package.json` finds nothing and `make test` passes

## 5. The web build

- [x] 5.1 Add `scripts/serve.py`, serving a built `dist/` folder with the two cross-origin isolation headers, and have `scripts/prototype.py`'s handler reuse it. Point `playwright.config.ts`'s `webServer` at it, and add the headers to the dev server in `metro.config.js`. Verify by running it on a built app and checking a page's headers
- [x] 5.2 Add `src/data/webSeed.ts` and call it from `src/app/_layout.tsx`. Move `e2e/sample-data.ts` to `SeedData` and have `e2e/screens.spec.ts` leave it in `localStorage` under `seed`. Do the same for `prototypes/sample-data.json` and `prototypes/compare.html`. Verify with a unit test that the seed is applied and removed on web, and does nothing on iOS
- [ ] 5.3 Run `make screenshots`. Every screen passes with no console errors, and each picture shows the same data as before. Then run `make prototype`, press "Start over", and check the app shows the sample program

## 6. Docs, maps and the whole app

- [x] 6.1 Update `CLAUDE.md`'s Tech Stack and Data & Storage: what's saved, in which tables, in SQLite through `expo-sqlite`, in SQL Postgres would accept, with no migrations and clearing from the debug tools when tables change. Remove the AsyncStorage install note. Add the line about other sites to `prototypes/CLAUDE.md`
- [x] 6.2 Compare the app with the maps in `design/`, following the `maps` skill, and either update them or confirm they still match
- [x] 6.3 Run `make check`
