# Design

## Context

See proposal.md for why, and "Saved data in SQLite" in `openspec/roadmap.md` for the user's constraints, which this design follows as written.

Today four modules in `src/data/` save JSON under AsyncStorage keys: `gymStorage.ts` (`gym`), `calibrationStorage.ts` (`calibration:<exerciseId>`, one key each), `programStorage.ts` (`program`) and `workoutStorage.ts` (`currentWorkout`, and `workouts`, a list). Each read checks what it got and turns anything that doesn't fit into "nothing saved" or leaves it out, so damaged data never crashes a screen. `debugData.ts` lists and clears keys. Screens and hooks only call these modules' exported functions. `workoutStorage.ts` already runs its reads and writes one at a time, because the workout screen saves after every tap without waiting, and `useProgram` saves the program the same way.

Tests mock AsyncStorage per file with the package's in-memory mock and write JSON straight into keys, both to set up data and to make damaged data. Screenshots (`e2e/screens.spec.ts`) and prototypes (`prototypes/compare.html`) also write JSON straight into the browser's `localStorage`, which is where AsyncStorage keeps it on web.

`expo-sqlite` ~58.0.19 is installed, listed as a plugin in `app.json`, and Metro already bundles its WebAssembly file for web. `node_modules` wasn't installed while planning, so the API below comes from Expo's SDK 58 docs (https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/), not the package's types. Check them once installed.

## Goals / Non-Goals

**Goals:**

- Every kind of saved data lives in tables, and the app no longer touches AsyncStorage.
- Every screen behaves exactly as today. The current specs and tests are the measure.
- Tests, screenshots and prototypes keep working, with sample data still typed by the app's own types.

**Non-Goals:**

- Carrying over anything saved in AsyncStorage.
- Migrations, backups, export, a backend or security.
- Reorganizing the data or the storage modules' functions ("Cleaner saved data" on the roadmap), or new sample data ("More comprehensive seed data").

## Decisions

### Storage modules keep their exported functions

`getGym`, `saveGym`, `getCalibration(s)`, `saveCalibration`, `readCalibration`, `getProgram`, `saveProgram`, the workout functions, and `debugData.ts`'s functions keep their names, arguments and results. Only their insides change, so no screen or hook changes, and the screen tests prove nothing broke. Ruled out: a `SQLiteProvider` with `useSQLiteContext` in every screen. It would touch every screen and hook, and storage functions must also work outside React.

### One database, opened on first use, with one queue for everything

A new `src/data/database.ts` opens `openDatabaseAsync('app.db')` the first time anything asks, runs `PRAGMA foreign_keys = ON` (outside any transaction, where the docs say it works), then creates the tables. It never opens at import time, because the web build is rendered ahead of time in Node (`app.json` has `"output": "static"`), where no database exists. If importing `expo-sqlite` itself breaks that static export, load it inside the open function instead.

Every read and write in the app goes through one queue in this module, such as `withDatabase(task: (db) => Promise<T>)`, which runs tasks one at a time in the order they were asked for. This replaces the queue in `workoutStorage.ts` and covers the program too. It's needed because `withTransactionAsync` isn't exclusive: on one connection, a save that starts while another's transaction is open would land inside it or fail. Only the exported functions queue. Helpers they share take the `db` and never queue, or the queue would wait on itself. Ruled out: `withExclusiveTransactionAsync`, which web doesn't support.

### The tables

Plain SQL that Postgres also accepts: `TEXT`, `INTEGER`, `DOUBLE PRECISION` and `BOOLEAN` columns, primary and foreign keys with `ON DELETE CASCADE`, and `CHECK`. Times are ISO 8601 text. Whole numbers are `INTEGER`. Weights and calibration seconds are `DOUBLE PRECISION`, because their fields take decimals. Lists keep their order with a `position` column counted from 0. Column names are today's field names in snake_case, including `effort` for enjoyment, as the type still calls it.

```sql
CREATE TABLE IF NOT EXISTS gym (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gym_equipment (
  gym_id INTEGER NOT NULL REFERENCES gym (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  equipment TEXT NOT NULL,
  PRIMARY KEY (gym_id, equipment)
);
CREATE TABLE IF NOT EXISTS calibration (
  exercise_id TEXT PRIMARY KEY,
  reps_completed INTEGER NOT NULL,
  weight_used DOUBLE PRECISION,
  time_kind TEXT NOT NULL,
  time_seconds DOUBLE PRECISION,
  time_bucket TEXT,
  effort INTEGER NOT NULL,
  notes TEXT NOT NULL,
  calibrated_at TEXT NOT NULL,
  CHECK (
    (time_kind = 'precise' AND time_seconds IS NOT NULL AND time_bucket IS NULL)
    OR (time_kind = 'approximate' AND time_bucket IS NOT NULL AND time_seconds IS NULL)
  )
);
CREATE TABLE IF NOT EXISTS program (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS program_exercise (
  program_id INTEGER NOT NULL REFERENCES program (id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  weekly_sets INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  rest_seconds INTEGER NOT NULL,
  PRIMARY KEY (program_id, exercise_id)
);
CREATE TABLE IF NOT EXISTS program_day (
  program_id INTEGER NOT NULL REFERENCES program (id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  PRIMARY KEY (program_id, day_number)
);
CREATE TABLE IF NOT EXISTS program_day_exercise (
  program_id INTEGER NOT NULL,
  day_number INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  sets INTEGER NOT NULL,
  PRIMARY KEY (program_id, day_number, exercise_id),
  FOREIGN KEY (program_id, day_number) REFERENCES program_day (program_id, day_number) ON DELETE CASCADE,
  FOREIGN KEY (program_id, exercise_id) REFERENCES program_exercise (program_id, exercise_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS program_warmup (
  program_id INTEGER NOT NULL REFERENCES program (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  PRIMARY KEY (program_id, position)
);
CREATE TABLE IF NOT EXISTS workout (
  id INTEGER PRIMARY KEY,
  day_number INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE TABLE IF NOT EXISTS workout_exercise (
  workout_id INTEGER NOT NULL REFERENCES workout (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  name TEXT NOT NULL,
  planned_sets INTEGER NOT NULL,
  planned_reps INTEGER,
  planned_weight DOUBLE PRECISION,
  PRIMARY KEY (workout_id, position)
);
CREATE TABLE IF NOT EXISTS workout_set (
  workout_id INTEGER NOT NULL,
  exercise_position INTEGER NOT NULL,
  position INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  done BOOLEAN NOT NULL,
  PRIMARY KEY (workout_id, exercise_position, position),
  FOREIGN KEY (workout_id, exercise_position) REFERENCES workout_exercise (workout_id, position) ON DELETE CASCADE
);
```

Why these choices:

- **`gym` and `program` hold one row each,** with `id` fixed at 1, as the roadmap asks. No row means nothing saved. A row with no equipment is a gym with only what needs no gear, as today.
- **Constraints hold structure only:** keys, references, the single rows, and the roadmap's rule that time is either seconds or a bucket, never both. Value rules, such as effort from 1 to 5 or sets above 0, stay in the app's readers, as today. A `CHECK` on a value the app accepted before would turn a save that works today into one that fails.
- **Reps and rest are `INTEGER`.** Their fields use the number pad, which has no decimal point, so they're whole. Weight and calibration seconds use the decimal pad.
- **Unfinished and finished workouts share `workout`,** as the roadmap asks. `finished_at` is null until it's finished. The app assigns `id` itself, as one more than the highest, inside the queue, because leaving it to SQLite would rely on SQLite's rowid, which Postgres doesn't have. Finished workouts are read in `id` order, which is the order they were finished in, as today's list was.
- **`done` is `BOOLEAN`,** which both databases accept. SQLite stores it as 1 or 0, so bind `done ? 1 : 0` and read `=== 1`. Node's `node:sqlite` refuses JavaScript booleans.
- **A finished workout's sets are saved with `done` true.** Its type has no `done`, and it only keeps logged sets.

Ruled out: JSON columns, `AUTOINCREMENT`, `WITHOUT ROWID`, `STRICT` tables and `INSERT OR REPLACE`, which are SQLite's own. Replacing is a `DELETE` then an `INSERT` in one transaction. Housekeeping queries that will never move to a server, such as `PRAGMA` and listing tables from `sqlite_master`, are fine.

### Writing replaces, in a transaction

Each save replaces what it saves, as today: the gym, a calibration, the whole program, or the unfinished workout. It deletes the old rows (the cascade takes their children) and inserts the new ones inside `withTransactionAsync`, so a failure leaves the old version whole. The workout screen saves after every tap, which rewrites a few dozen rows at most.

- **`saveProgram` cleans before it writes,** with the same rules `getProgram` applies when reading today: repeated exercises dropped, keeping the first; days past the seventh dropped; day entries dropped if their exercise isn't in the program, repeats one already on that day, or their sets aren't a whole number above 0. Without this, the foreign keys and primary keys would refuse a program the app saves today.
- **`saveCurrentWorkout`** keeps the unfinished workout's `id` if there is one. **`finishWorkout`** deletes the unfinished workout and inserts the finished one, with only its logged sets, in one transaction.
- **Writers that store exactly what they're given,** without stamping the time, sit under each save, such as `insertProgram(db, program)`. The saves stamp the time and call them. Loading sample data uses them too (below).
- **Bind `null`, never `undefined`,** and use the array form of parameters, such as `runAsync(sql, [a, b])`. That's all the test stand-in needs to support.

### Reading reuses today's checks

Each read selects its rows, builds the same nested object today's JSON had, and passes it through the module's existing checks (`readGym`, `readCalibration`, `readWorkout` and so on). Every rule about what can't be read stays as it is and stays tested. For example, a `done` that isn't 1 or 0 is left as it is, so the check rejects it.

Each read keeps today's choice between reading as "nothing" and throwing when a query fails, which is what happens when the tables were made by an older version (below): `getGym` and `getCalibration(s)` read as nothing saved, the workout reads read as none, and `getProgram` throws, as it does when storage can't be read today, so a program that's still there isn't replaced by an empty one.

`getCalibrations(ids)` selects every calibration and keeps the ones asked for, rather than building a query with hundreds of parameters.

### Older tables and the debug tools

There are no migrations. On opening, each `CREATE TABLE IF NOT EXISTS` runs on its own, and one that fails is skipped, so the app still opens. A table an older version made with other columns stays as it is. Queries on it fail, so that kind reads as can't-be-read, and the debug tools clear it.

- **Saved or not** is whether the kind's main table has rows: `SELECT COUNT(*)` works on any columns. For the two workout kinds it's rows with and without `finished_at`. If that column can't be queried, both workout kinds show as saved but unreadable when `workout` has rows.
- **The summary** uses each kind's real reader, as today, and anything that throws reads as "Saved, but can't be read". Calibration counts readable and unreadable rows, as it counted keys.
- **Clearing a kind** drops its tables, children first, and creates them again, so a table of an older shape is replaced. Clearing the program takes its days and warmups. The two workout kinds share tables, so clearing one deletes only its rows. If that fails because the tables are an older shape, it drops and recreates all three, which clears both. That only happens to data that couldn't be read anyway.
- **Clearing everything** drops every table in the database, including ones no kind owns, and creates them again. Drop with `PRAGMA foreign_keys = OFF` and turn it back on afterwards, or drop children first, since SQLite checks references while dropping a parent.

The spec's new scenario is tested by replacing a table with one of another shape through the database module, and then saving a program after clearing it.

### Nothing in AsyncStorage is carried over

The roadmap says so. The AsyncStorage package is removed with `npm uninstall @react-native-async-storage/async-storage`. Removing a package needs no approval. Whatever an old install left in AsyncStorage is never read again.

### Sample data for tests, screenshots and prototypes

A new `src/data/seed.ts` exports `SeedData` and `seedSavedData(data)`:

```ts
export type SeedData = {
  gym?: Gym;
  calibrations?: CalibrationResult[];
  program?: Program;
  currentWorkout?: Workout;
  workouts?: FinishedWorkout[];
};
```

`seedSavedData` replaces everything saved with exactly this, through the writers that don't stamp the time, in one queued task. History screenshots need their own finish times, so stamping would break them.

- **Tests** call it in place of writing JSON into AsyncStorage, and read back with the real getters. `beforeEach` clears with `clearAllData()`. `src/testing/program.tsx`'s `openProgram` takes `SeedData`, and `savedProgram` calls `getProgram`.
- **Damaged rows** for tests are made with raw SQL through the database module. SQLite keeps text in a number column, so a calibration with `weight_used = 'heavy'` is one that can't be read. Some damaged states can't happen any more, such as JSON that doesn't parse, or a calibration with seconds and a bucket. Their tests are replaced by tests of the same rule on a row SQLite allows, or of a table of an older shape. That isn't weakening a test. The case no longer exists.
- **On web,** `src/data/webSeed.ts` exports `applyWebSeed()`. When `Platform.OS === 'web'` and `localStorage` has a `seed` item, it removes the item and calls `seedSavedData` with it, and logs any failure with `console.error` so a screenshot fails. `src/app/_layout.tsx` calls it once when the module loads, in the browser only (`typeof window !== 'undefined'`). The call has to reach the queue before any screen's first read, so `seedSavedData` must add its task to the queue straight away, before any `await`. On iOS it does nothing. If screens still read first, render nothing in the root layout on web until it's done.
- **Screenshots:** `e2e/sample-data.ts` becomes `SeedData`, with calibrations in a list, and `e2e/screens.spec.ts`'s init script writes `localStorage.setItem('seed', JSON.stringify(data))` and nothing else. Each test has a fresh browser context, so its database starts empty.
- **Prototypes:** `prototypes/sample-data.json` takes the same shape, and "Start over" in `compare.html` sets `seed` before loading the app.

Ruled out: a Playwright step that drives the debug screen or the app's own screens to enter data (slow, and it would tie every picture to those screens), and raw SQL in the sample data, which could drift from the app's types.

### Tests use Node's `node:sqlite`

Jest can't load `expo-sqlite`'s native code. `src/testing/expoSqlite.ts` is a stand-in with the part of `expo-sqlite`'s API the app uses: `openDatabaseAsync` returning an object with `execAsync`, `runAsync`, `getFirstAsync`, `getAllAsync`, `withTransactionAsync` and `closeAsync`. It runs on `DatabaseSync` from Node 22's built-in `node:sqlite`, a fresh `:memory:` database for each open. `package.json`'s Jest config maps it with `"moduleNameMapper": { "^expo-sqlite$": "<rootDir>/src/testing/expoSqlite.ts" }`, so no test file has to mock it. It isn't imported by app code, so Metro never bundles it.

- Load it with `process.getBuiltinModule('node:sqlite')`, not `require` or `import`. `node:sqlite` exists only with its `node:` prefix and isn't in `module.builtinModules` in Node 22, so Jest's resolver may not find it.
- It needs Node 22.13 or later, where `node:sqlite` works without a flag. GitHub's check runs Node 22 (`.github/workflows/check.yml`), and the planning machine had 22.24. Node prints an `ExperimentalWarning` once per process. That's fine.
- Rows from `node:sqlite` have no prototype. Copy them into plain objects, so `toEqual` and spreading behave.
- `withTransactionAsync` runs `BEGIN`, the task, then `COMMIT`, or `ROLLBACK` if the task throws, and throws again.

Ruled out: a new package such as `better-sqlite3`, which would need the user's approval, and keeping a hand-written in-memory fake, which wouldn't check the SQL.

### Serving the web build with cross-origin isolation

`expo-sqlite` on web needs `SharedArrayBuffer`, which browsers only allow on pages sent with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy`. `npx expo serve` isn't known to send them, and the roadmap notes nothing has run the database in a browser yet. No GitHub workflow changes: both workflows call `make` or `scripts/`, which change instead.

- **`scripts/serve.py`,** standard library only, serves a built `dist/` folder given as an argument, with both headers on every response. Use the same page lookup as `prototype.py`'s handler (`program/pick` finds `program/pick.html`, unknown paths get `index.html`), and have `prototype.py`'s handler reuse it, so both send the headers.
- **`playwright.config.ts`'s `webServer`** runs `python3 <this copy's scripts/serve.py> <SCREENSHOT_APP>/dist --port 8090` in place of `npx expo serve`. Use this copy's script by absolute path, because `pr_screenshots.py` may serve main's build, which won't have it.
- **COEP is `require-corp`,** not `credentialless`, which Expo's docs show. Safari doesn't support `credentialless`, and `make prototype` opens the default browser, which may be Safari. Everything the app loads comes from the same server, so `require-corp` costs nothing. `prototypes/CLAUDE.md` gets one line: a prototype can't load files from other sites.
- **`metro.config.js`** adds the headers to the dev server with `config.server.enhanceMiddleware`, as Expo's docs show, so `npx expo start --web` works too. It doesn't affect iOS.

## Risks / Trade-offs

- [`expo-sqlite` may still not run in the browser: its worker, WebAssembly file or OPFS may fail in the static export or in headless Chromium] → `make screenshots` shows it straight away, since every screen reads saved data. If it can't be made to work without a new package or a workflow change, build the rest, leave screenshots failing, and report it. Don't swap in another storage for web.
- [Nothing checks the app on a real iPhone during the build] → The PR asks the user to open the app in Expo Go, build a program, log a set, close and reopen the app, and check it's all there.
- [Everything saved in AsyncStorage disappears after updating] → The roadmap accepts this. The PR says so.
- [Every read waits behind every write, including the workout screen's saves] → A save is a few dozen rows on the phone, so the wait is short. The order is what keeps a slow save from landing after a finish or a clear.
- [The stand-in only covers the API the app uses, and `node:sqlite` isn't the SQLite build in Expo Go] → Both run standard SQL. Screenshots run the real `expo-sqlite` (its web build), which catches what differs.
- [The web seed reads `localStorage` in app code] → Only on web, where the app only runs for screenshots and prototypes, and the item is removed once read.

## Where to look

A starting point. Search further before settling on an approach.

- `src/data/gymStorage.ts`, `calibrationStorage.ts`, `programStorage.ts`, `workoutStorage.ts`: the storage modules to move. Their reading checks stay and their exports stay the same. `workoutStorage.ts`'s queue moves to the database module
- `src/data/debugData.ts` and `src/app/debug/index.tsx`: the debug tools. The screen shouldn't need to change
- `src/data/workout.ts` (`Workout`, `FinishedWorkout`, `toFinishedWorkout`), `src/data/gym.ts` (`Gym`, `needsNoGear`), `src/data/dayPlan.ts` (`MAX_DAYS`): types and rules the storage modules use. Shouldn't change
- `src/hooks/useProgram.ts` and `src/hooks/useCalibrations.ts`: save without waiting, and read on focus. Shouldn't change, and show why one queue matters
- `src/app/_layout.tsx`: where the web seed starts
- `src/app/calibrate/[id].tsx`, `src/data/exercises.ts`, `src/data/warmupExercises.ts`: comments mention AsyncStorage
- `src/testing/program.tsx` and every `*.test.ts(x)` that mocks `@react-native-async-storage/async-storage` (`grep -rl async-storage src`): set up data through `seedSavedData` instead
- `package.json`: the dependency to remove and the Jest `moduleNameMapper`
- `e2e/sample-data.ts`, `e2e/screens.spec.ts`, `playwright.config.ts`, `scripts/screenshots.py`, `scripts/pr_screenshots.py`, `scripts/prototype.py`: screenshots and prototypes. `pr_screenshots.py` has screenshots turned off and shouldn't need changes
- `prototypes/compare.html`, `prototypes/sample-data.json`, `prototypes/CLAUDE.md`: the prototypes' sample data and the one new line
- `metro.config.js` and `app.json`: the WebAssembly asset is already bundled and the `expo-sqlite` plugin already listed
- `.github/workflows/`: must not change
- `CLAUDE.md`: Tech Stack and Data & Storage say everything is saved in AsyncStorage, and tell agents to install it
- `openspec/specs/`: the existing promises this change must keep, especially the damaged-data requirements in `exercise-calibration`, `workout-tracker` and `debug-tools`
