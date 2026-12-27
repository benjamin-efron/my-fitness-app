# Proposal

## Why

The user wants to start logging real workouts, and wants them kept in a real database rather than in blobs of JSON. This is the start of a real data model, and a step toward a backend on Postgres later.

## What Changes

- Everything the app saves moves into tables in a SQLite database on the phone: the gym, calibrations, the program, and unfinished and finished workouts.
- Each save happens completely or not at all. Today, finishing a workout is two separate writes, so stopping between them can leave it both finished and unfinished.
- Every read and save happens in the order it was asked for. Today only workouts do.
- Clearing everything in the debug tools deletes the whole database, so it works even when what's saved can't be read.
- **BREAKING** Nothing saved before this change is carried over. The app starts empty.
- **BREAKING** Saved data is never converted when the tables change later. The user clears everything from the debug tools instead.
- The app no longer uses AsyncStorage, and its package is removed.
- Screens look and work as they do today.

## Capabilities

### New Capabilities

- `saved-data`: what every part of the app can rely on when it saves and reads: that saves are complete and in order, what's read back is what was saved, and what happens when saving fails or saved data is damaged or from an older version. No spec says this today.

### Modified Capabilities

- `debug-tools`: clearing everything also works on data the app can't read, and the app can save again straight away.

These rely on saved data too, but what their specs promise stays the same: `my-gym`, `exercise-calibration`, `program-builder`, `workout-tracker`, `history` and `exercise-filters`.

## Impact

- **App code:** the four `*Storage.ts` files and `debugData.ts` in `src/data/` are rewritten, and a shared database module is added beside them. The functions screens call keep their names and results.
- **Packages:** `@react-native-async-storage/async-storage` is removed. `expo-sqlite` is already installed, and nothing else is added.
- **Tests:** every test that puts data in AsyncStorage changes how it does that. A stand-in for `expo-sqlite` runs the real SQL in Jest.
- **Screenshots and prototypes:** both put sample data in the browser's storage today, and need a new way to fill the database.
- **Docs:** `CLAUDE.md`'s Tech Stack and Data & Storage sections.
