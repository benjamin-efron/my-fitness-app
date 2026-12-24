# Design

## Context

Four files in `src/data/` save to AsyncStorage, one JSON blob per key (`gym`, `program`, `currentWorkout`, `workouts`) plus one per calibration (`calibration:<id>`). Each checks what it reads, because a blob can hold anything. `debugData.ts` works on the keys directly. Only `workoutStorage.ts` runs its reads and writes in order, with a queue.

The roadmap item fixes the tables, plain SQL that Postgres would also accept, no migrations, and nothing carried over.

`expo-sqlite` 58 is installed, but nothing uses it yet. While planning, a throwaway copy of the app answered the open questions:

| Question | What happened |
|---|---|
| Does it run in a browser? | Yes. `npx expo export --platform web` bundles its worker and WebAssembly file, and the async API works in Chromium from `npx expo serve`. |
| Does it need COOP and COEP headers? | No, not for the async API. Only the `...Sync` functions need them, so never use those. |
| Can two pages of one origin use it at once? | No. The second fails with "Access Handles cannot be created", even with an in-memory database. Reloading works, and so does replacing an iframe, as the prototype page's "Start over" does (8 times out of 8). Playwright gives each test its own context, so tests don't clash. |
| Do Postgres's `$1`, `$2` placeholders work? | Yes, in the browser and in Node. On iOS, by reading its source, arrays are bound by position, which gives the same result when the numbers first appear in order. |
| Can `node:sqlite` stand in for it in Jest? | Yes. A file at `__mocks__/expo-sqlite.ts` is used by every test on its own, with no `jest.mock`, and works with fake timers. |
| Are foreign keys enforced? | Not in the browser. They are in `node:sqlite`, by default. Not checked on iOS. |

## Goals / Non-Goals

**Goals:**
- The functions the screens call keep their names, arguments and results, so screens hardly change.
- All SQL sits in `src/data/`, and would run on Postgres as it is.
- Tests run the real SQL, not a fake of our own functions.

**Non-Goals:**
- Migrations, backups, or reading the old AsyncStorage data.
- More or better sample data, which is the roadmap's next item. Here it only changes format.
- "Cleaner saved data" in the roadmap, beyond what this rewrite needs.
- Telling the user when a save fails in the background. See Risks.

## Decisions

### 1. Tables

In `src/data/schema.ts`, as one string of `CREATE TABLE IF NOT EXISTS` statements. They run every time the database is opened.

```sql
CREATE TABLE IF NOT EXISTS gym (
  id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gym_equipment (
  equipment TEXT NOT NULL PRIMARY KEY,
  position INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS calibration (
  exercise_id TEXT NOT NULL PRIMARY KEY,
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
    OR (time_kind = 'approximate' AND time_seconds IS NULL AND time_bucket IS NOT NULL)
  )
);
CREATE TABLE IF NOT EXISTS program (
  id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS program_exercise (
  exercise_id TEXT NOT NULL PRIMARY KEY,
  position INTEGER NOT NULL,
  weekly_sets INTEGER NOT NULL,
  reps INTEGER,
  weight DOUBLE PRECISION,
  rest_seconds INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS program_day (
  day_number INTEGER NOT NULL PRIMARY KEY
);
CREATE TABLE IF NOT EXISTS program_day_exercise (
  day_number INTEGER NOT NULL REFERENCES program_day (day_number),
  exercise_id TEXT NOT NULL REFERENCES program_exercise (exercise_id),
  position INTEGER NOT NULL,
  sets INTEGER NOT NULL,
  PRIMARY KEY (day_number, exercise_id)
);
CREATE TABLE IF NOT EXISTS program_warmup (
  exercise_id TEXT NOT NULL PRIMARY KEY,
  position INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS workout (
  id INTEGER NOT NULL PRIMARY KEY,
  day_number INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE TABLE IF NOT EXISTS workout_exercise (
  workout_id INTEGER NOT NULL REFERENCES workout (id),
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
  done INTEGER NOT NULL CHECK (done IN (0, 1)),
  PRIMARY KEY (workout_id, exercise_position, position),
  FOREIGN KEY (workout_id, exercise_position) REFERENCES workout_exercise (workout_id, position)
);
```

- **`position` counts from 0, and `day_number` from 1.** A list's order has to be stored, since a table has none. `day_number` matches "Day 1", as `Workout.dayNumber` already does.
- **`DOUBLE PRECISION` for weights and seconds,** since both can be typed with a decimal. SQLite's `REAL` means something less exact in Postgres.
- **`done` is an integer, 0 or 1.** SQLite has no boolean type, so a `BOOLEAN` column would read back as a number here and as true or false in Postgres.
- **No `gym_id` or `program_id`.** There's only one of each, so the column would always be 1. "Program drafts" can add it, since saved data can still be wiped.
- **Few `CHECK`s.** A rule that's stricter than what the screens allow would make a save fail that works today, such as the 0 seconds or 0 reps a calibration accepts. Readers check the rest, as they do now.

### 2. Rules for SQL

Only what both databases accept. In particular:

- Placeholders are `$1`, `$2` and so on, numbered in the order they first appear, with values passed as an array. Don't use `?`, which Postgres doesn't have.
- No `PRAGMA`, `sqlite_master`, `INSERT OR REPLACE`, `AUTOINCREMENT`, `rowid`, or double quotes around text.
- **Workout ids** come from `SELECT COALESCE(MAX(id), 0) + 1 AS id FROM workout`, inside the save. Letting the database choose is written differently in each one, and random ids would need another package. It's safe because of the queue.
- **Replace by deleting, then inserting,** in one transaction. Delete children before parents, and insert parents before children, so it works whether or not foreign keys are enforced. Don't rely on `ON DELETE CASCADE`, or on foreign keys to reject anything.

Ruled out: an ORM, by the user. An upsert (`ON CONFLICT`) works in both databases, but leaves the child rows to clean up anyway.

### 3. One database module that everything goes through

`src/data/database.ts` holds the only connection and one queue. The storage files use only this:

```ts
/** Runs `task` after everything asked for before it. */
export function read<T>(task: (db: Database) => Promise<T>): Promise<T>;
/** The same, in a transaction: if `task` throws, nothing it did is kept. */
export function write<T>(task: (db: Database) => Promise<T>): Promise<T>;
/** Inserts every row with one statement. Does nothing with no rows. */
export function insertRows<Column extends string>(db: Database, table: string, columns: readonly Column[], rows: Record<Column, string | number | null>[]): Promise<void>;
/** Whether a query failed because a table is from an older version. */
export function isOutdated(error: unknown): boolean;
/** Deletes the database. The next `read` or `write` starts a new one. */
export function deleteEverything(): Promise<void>;
```

- **Why a queue for everything:** `withTransactionAsync` lets any other query on the connection slip into the middle of its transaction, and `withExclusiveTransactionAsync` doesn't work on the web. One queue makes the first one safe, and keeps today's guarantee that a slow save can't bring back a discarded workout. The data is tiny, so waiting costs nothing. It's `inOrder` from `workoutStorage.ts`, moved.
- **Never call `read` or `write` inside a task.** It would wait for itself forever. That includes calling something like `getProgram()` in a task. Put this in the module's comment.
- **It opens on first use** and keeps the promise. If opening fails, forget it, so the next call tries again. If creating the tables fails, close the connection before throwing, or the file can't be deleted.
- **`deleteEverything` goes through the queue too.** It forgets the connection as soon as it's closed, before deleting, so a delete that fails doesn't leave a closed connection in use.
- **`insertRows`** is told the columns. With no rows, it still selects them from the table, so saving over an outdated table always fails: otherwise a program with no days would save, remove the old one, and read as none. With rows, it builds `VALUES ($1, $2), ($3, $4)`. The unfinished workout is saved again after every tap, so one statement per table matters. Table and column names only ever come from our code.

Ruled out: `SQLiteProvider` and `useSQLiteContext`, because storage functions aren't hooks. Saving only the set that changed would be faster, but `saveCurrentWorkout(workout)` takes the whole workout, and changing that changes the screens.

### 4. Storage files keep their functions

Each `*Storage.ts` keeps its exported functions and types. `updatedAt` and `calibratedAt` are still stamped on save.

Each also exports a function that writes a complete value as it is, given a `db`, without stamping it: `writeGym`, `writeCalibration`, `writeProgram` and `writeWorkout(db, workout, finishedAt: string | null)`. The save functions stamp and then call these, and sample data uses them directly, because it needs its own dates.

- **Reading:** query with `SELECT *` (except `program_day_exercise`, which names its columns so that a missing `sets` counts as outdated, rather than as damaged entries), map each row to today's shape, and check it with today's checks. SQLite can hold text in a number column, so checks still matter.
- **Gym:** `null` if there's no row in `gym`, whatever `gym_equipment` holds.
- **Calibrations:** `getCalibrations` reads the table once instead of once per exercise. A weight of 0 is saved as no weight. Today that's done when reading, for old data.
- **Program:** `null` if `updated_at` or any weekly target doesn't fit. Targets aren't checked today. Keep `cleanDays`. An empty day is a row in `program_day` with no exercises, and a program never split has no rows there.
- **Unfinished workout:** the row with no `finished_at`. Saving one deletes any before it. It still counts as none with no exercises, or fewer sets than planned.
- **Finished workouts:** `ORDER BY finished_at, id`. Read workouts, exercises and sets with one query each, and group them in JavaScript. A workout that doesn't fit is left out on its own.
- **`finishWorkout`:** one `write` that deletes the unfinished workout and inserts the finished one, with only its logged sets.

### 5. When reading fails

| What happened | Program, workouts | Gym, calibrations |
|---|---|---|
| Rows don't fit | `null`, or left out of the list | `null`, or left out |
| Table is from an older version (`isOutdated`) | `null`, or an empty list | `null`, or none |
| Anything else, such as the disk | Throws | `null`, or none |

This is what the functions do today, plus the middle row. It matters because `CREATE TABLE IF NOT EXISTS` leaves an old table alone, so queries naming a missing column fail. Without the middle row, the Program and Workout screens would stay blank forever.

`isOutdated` looks for "no such column", "has no column named" or "no such table" in the error's message. The browser and `node:sqlite` both give SQLite's own words, and iOS adds its own around them, so search the whole message, and `cause` if there is one. Don't check `instanceof Error`: in Jest, an error from `node:sqlite` isn't one of the test's own. Ruled out: a version number that wipes the database when it changes. The user chose to wipe it by hand, and wiping without asking could lose real workouts.

### 6. Debug tools

- **Summary:** for each kind, count its rows, then describe it using the function its screens use. Rows with nothing readable show "Saved, but can't be read". The wording stays the same. Count with one `read` and call the storage functions after it, never inside it.
- **An outdated `workout` table with no `finished_at`** can't say which kind its rows are. Show both kinds as unreadable if it has any rows. Clearing one of them then fails with the message there is today, and clearing everything works.
- If the database can't be opened, `summarizeSavedData` throws, and the screen says so, as today.
- **Clearing one kind** deletes its rows, children first. Add `clearGym`, `clearCalibrations` and `clearProgram` beside the workout ones, without naming columns, so they work on outdated tables.
- **Clearing everything** closes the connection and deletes the file. That removes leftover tables, and works on tables or a file the app can't read. Dropping each table would miss leftovers, or need SQLite's own list of tables. On iOS, deleting a file that doesn't exist throws, so try to open it first, and ignore a failure to open.

### 7. A separate way to open it on the web

`src/data/openDatabase.ts` exports `openDatabase()`, which opens `fitness.db` and creates the tables, and `deleteDatabase()`. `src/data/openDatabase.web.ts` replaces it in browsers, which only screenshots and prototypes use:

- It opens `:memory:`, so every page load starts fresh and nothing is left behind.
- It then fills the database from the JSON under `sampleData` in `localStorage`, if there is any. It does that only once per page load, or "Clear everything" would bring the sample data back.
- It loads the code that fills it with `await import('@/testing/savedData')`. A normal import would make a circle: that file uses the storage files, which use `database.ts`, which uses this one.

`src/testing/savedData.ts` has the shared format and `fillDatabase(db, data)`, which uses the `write...` functions:

```ts
export type SavedData = {
  gym?: Gym;
  calibrations?: CalibrationResult[];
  program?: Program;
  currentWorkout?: Workout;
  workouts?: FinishedWorkout[];
};
```

It also has `saveData(data)` for tests, which is `write((db) => fillDatabase(db, data))`. None of this is in the iOS app, because Metro only uses `.web.ts` files for the web.

Ruled out: keeping AsyncStorage on the web, since screenshots would stop testing the real code. Also a sample-data screen or button, since nobody asked for one.

### 8. Tests

`__mocks__/expo-sqlite.ts`, beside `node_modules`, implements only what the app uses on top of `node:sqlite`: `openDatabaseAsync`, `deleteDatabaseAsync`, and a `SQLiteDatabase` class with `execAsync`, `runAsync`, `getAllAsync`, `withTransactionAsync` and `closeAsync`.

- `node:sqlite` binds `$1` by name, so pass `{ $1: first, $2: second }`.
- Keep each database in memory by name, so closing and opening it again finds the same data, as a file would. Deleting it forgets it.
- Leave foreign keys enforced, as Postgres would. It catches rows written in the wrong order.
- Match the real `withTransactionAsync`: `BEGIN`, the task, `COMMIT`, and on any error `ROLLBACK` and throw the original error.
- To make storage fail or hang, tests use `jest.spyOn(SQLiteDatabase.prototype, 'withTransactionAsync')` for saves and `'getAllAsync'` for reads. This replaces the spies on `setItem` and `getItem`.
- To damage data, tests run SQL through `runSql` in `src/testing/database.ts`, outside a transaction so that `PRAGMA foreign_keys = OFF` works, which lets them add a row the tables would reject. For an older version, they drop a column from a table. That file also has helpers to hold or fail a save.

## Risks / Trade-offs

- **iOS can't be tested here** → The builder can only check the iOS bundle, tests and browser. The pull request should ask the user to try saving, closing and reopening, and "Clear everything" on their phone.
- **Failed background saves are silent.** `useProgram` and the workout screen don't wait for their saves or report failures. That's how it is today, but with outdated tables every save of that kind fails until the user clears everything → `CLAUDE.md` tells agents to say so in the pull request whenever tables change.
- **Saving takes longer than one blob** → Four or five statements in one transaction, in the background. If tapping sets feels slow on the phone, save only what changed.
- **Fast Refresh can leave a second connection open** after editing `database.ts`, so "Clear everything" fails until the app is reloaded. Only happens while developing.
- **Old AsyncStorage files stay on the phone,** since the app can no longer reach them. They're small, and deleting the app removes them.
- **`node:sqlite` prints an experimental warning** in tests, and Expo's SQLite version differs from Node's → The SQL is plain enough not to matter.

## Migration Plan

None: the app starts empty after updating. Going back to the old version brings back what AsyncStorage still has.

## Where to look

A starting point, not the whole list. Search for `AsyncStorage`, `async-storage` and `localStorage` before finishing.

**Rewritten**
- `src/data/gymStorage.ts`, `calibrationStorage.ts`, `programStorage.ts`, `workoutStorage.ts`: the saving and reading, with the checks and comments to keep
- `src/data/debugData.ts`: works on AsyncStorage keys directly

**Uses them, and should hardly change**
- `src/hooks/useProgram.ts`: ignores changes until the program is read, and saves without waiting
- `src/app/program/exercise/[id].tsx`: reads the program again just before saving, and relies on a failed read throwing
- `src/app/workout/index.tsx`: ignores taps while finishing or discarding
- `src/app/history/index.tsx`, `src/hooks/useCalibrations.ts`, `src/exerciseFilters/useExerciseFilters.ts`, `src/components/ExercisePicker.tsx`, `src/components/WeeklyTargetForm.tsx`, `src/app/gym/index.tsx`, `src/app/debug/index.tsx`
- `src/app/calibrate/[id].tsx`, `src/data/exercises.ts`, `src/data/warmupExercises.ts`: only their comments mention AsyncStorage

**Tests and sample data**
- `src/testing/program.tsx`: helpers for all the Program tests. `openProgram` takes data by storage key
- `src/app/workout/index.test.tsx`, `src/app/debug/index.test.tsx` and `src/app/program/exercise/[id].test.tsx`: hold or fail single AsyncStorage calls, so they need the most care
- `e2e/sample-data.ts`, `e2e/screens.spec.ts`: sample data by storage key, put in `localStorage`. Some screens combine two sets with `{ ...a, ...b }`. With `calibrations` as one list, the later set's list replaces the earlier one's, so `{ ...coverageSampleData, ...gymSampleData }` would lose three calibrations. Combine them so each screen starts with what it has today
- `prototypes/compare.html`, `prototypes/sample-data.json`: the same for `make prototype`

**Looks relevant, but shouldn't change**
- `metro.config.js`, `app.json`: already set up for `expo-sqlite`
- `playwright.config.ts`, `scripts/screenshots.py`, `scripts/prototype.py`: no headers are needed
- `src/data/workout.ts`, `gym.ts`, `programChanges.ts`, `dayPlan.ts`, `history.ts`: work on values, not storage
- `.archive/`, `openspec/changes/archive/`: old, and still mention AsyncStorage
