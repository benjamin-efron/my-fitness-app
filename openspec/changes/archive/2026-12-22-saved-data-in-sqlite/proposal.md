# Proposal

## Why

Everything the app saves is a JSON blob in AsyncStorage. The user wants to start logging real workouts, and wants that data in a real data model: tables in a database, written so they can move to Postgres on a server later. Postgres can't run on the phone, so this uses SQLite on the device, through `expo-sqlite`, which is already installed. See "Saved data in SQLite" in `openspec/roadmap.md`.

## What Changes

- The gym, calibrations, program and workouts are saved in tables in one SQLite database on the device, in plain SQL that Postgres would also accept. The tables follow today's saved data closely: `gym`, `gym_equipment`, `calibration`, `program`, `program_exercise`, `program_day`, `program_day_exercise`, `program_warmup`, `workout`, `workout_exercise` and `workout_set`.
- The app stops using AsyncStorage, and its package is removed. Nothing saved there is carried over: after updating, the app starts as if just installed. The user isn't logging real workouts yet, so nothing of value is lost.
- There are no migrations. If a later version changes the tables, what an older version saved shows in the debug tools as saved but unreadable, the app still opens, and the user clears it there.
- The debug tools read and clear the tables. Clearing everything empties the database.
- Every screen works as it does today. The existing specs are what this change has to keep true.
- Tests run against Node's built-in `node:sqlite` in place of `expo-sqlite`, whose native code Jest can't load.
- The web build, used for screenshots and prototypes, is served with the cross-origin isolation headers `expo-sqlite` needs in a browser. Screenshots and prototypes start the app with their sample data in a new way, since it can no longer be written straight into the browser's storage.
- `CLAUDE.md` says what the app saves and where.

Not included: a backend, security, backups, export or migrations, which the roadmap leaves for later; reorganizing the data, which "Cleaner saved data" covers; and "More comprehensive seed data", which is its own change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `debug-tools`: data an older version of the app saved in tables this version can't read shows as saved but unreadable, never stops the app from opening, and can be cleared

## Impact

- `src/data/`: the four storage modules (`gymStorage.ts`, `calibrationStorage.ts`, `programStorage.ts`, `workoutStorage.ts`) and `debugData.ts` move to SQL, keeping their exported functions. A new database module, its schema, and a way to load sample data are added
- `src/app/_layout.tsx`: on web only, loads sample data that screenshots and prototypes left for it
- Every test that sets up or checks saved data, and `src/testing/program.tsx`
- `package.json`: the AsyncStorage package goes, and Jest maps `expo-sqlite` to a stand-in in `src/testing/`
- `e2e/`, `playwright.config.ts`, `scripts/` (a new `serve.py`, and `prototype.py`), `metro.config.js`, `prototypes/compare.html` and `prototypes/sample-data.json`
- `CLAUDE.md`, and `prototypes/CLAUDE.md`
- No GitHub workflow changes. No screen or map changes
