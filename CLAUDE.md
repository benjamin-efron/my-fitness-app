# SimpleFitnessApp

A personal workout tracking app for iOS built with Expo + React Native. Targets iOS only via Expo Go during prototyping. No networking — everything is local.

## Tech Stack

Exact versions are in `package.json`.

- **Expo** with Expo Router (file-based routing, `src/app/` directory)
- **React Native** and **React**
- **TypeScript**
- **SQLite** through `expo-sqlite` for everything the app saves
- **react-native-reanimated** and **react-native-gesture-handler** already installed

## Commands

Use these rather than the tools behind them. They install packages first if needed, so they work in a fresh checkout.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Starts the app for Expo Go | To try the app on a phone |
| `make test` | Runs the tests | While working. For one file, use `npx jest <file>` |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make screenshots` | Saves a picture of each screen to `screenshots/` | After changing how anything looks. Open the pictures and check them |
| `make prototype <names>` | Opens today's app in a web browser, with a phone beside it for each HTML file or folder named, from `prototypes/`. With no names, just the app | To compare ideas before changing the app. `prototypes/CLAUDE.md` says how |
| `make check-map` | Checks that every map in `design/` compiles | After changing a map, when you don't need the pictures. `make check` runs it |
| `make build-map` | Checks that every map in `design/` compiles, and draws each one as an SVG and a PNG beside it | After changing a map. Open the PNGs and check them |
| `make render-map` | Draws one map and opens it in the browser. Name it with `MAP=program`, or leave that out for the app map | To show the user a map |
| `make check` | Checks types, lint, tests, specs, maps and the iOS build | Before every PR. GitHub runs it too |
| `make update` | Moves to the newest Expo and OpenSpec, then checks everything | When Expo Go stops supporting this version, or OpenSpec is out of date |

When adding a tool, give it a one-word command and a row here. Anything complex goes in a Python script in `scripts/`, using only the standard library. Don't write Bash scripts.

## Project Structure

```
src/
  app/           # Expo Router pages and layouts (file = route)
  components/    # Shared UI components
  hooks/         # Custom hooks
  constants/     # Theme, colors, etc.
  testing/       # Helpers for tests that go through several screens
e2e/             # The screens to take pictures of, and sample data for them
design/          # Maps of the app, in D2
prototypes/      # Throwaway HTML sketches of ideas, which Git ignores. See its CLAUDE.md
scripts/         # Python scripts, run through the Makefile
.archive/        # Old files kept for reference: ignore unless pointed there
data/            # Static JSON data (exercise database lives here)
```

## OpenSpec

OpenSpec is one of this project's packages, not installed on the computer. Its skills say to run `openspec`, so run `npx openspec` instead. If the project's packages aren't installed yet, run `npm ci` first.

## Research

`spec.md` docs across this repo's features cite formulas/rationale from a `research/` directory that lives one level above this project's root (i.e. `../research/` relative to here, a sibling of `my-fitness-app/`, not inside this repo). Check citations there when a spec references a `research/NN-*.md` source.

## Data & Storage

- **Exercise database**: static JSON file at `data/exercises.json`. Read-only reference data, not saved in the database. The warmup list in `data/warmupExercises.json` is the same.
- **Everything the app saves** is in one SQLite database on the device, `app.db`, through `expo-sqlite`. `src/data/database.ts` has the tables, and runs every read and write one at a time through a single queue. The tables follow the saved data: `gym` and `gym_equipment`; `calibration`; `program`, `program_exercise`, `program_day`, `program_day_exercise` and `program_warmup`; and `workout`, `workout_exercise` and `workout_set`, which hold the unfinished workout and the finished ones (`finished_at` is null until it's finished).
- **Write SQL that Postgres would also accept**, so the tables can move to a server later: no JSON columns, `AUTOINCREMENT`, `STRICT` tables or `INSERT OR REPLACE`. Bind `null`, never `undefined`, and booleans as 1 or 0. `PRAGMA` and `sqlite_master` are fine for housekeeping.
- **There are no migrations.** A table an older version made with other columns is left as it is, and what's in it shows as saved but unreadable in the debug tools, which clear it. Nothing saved in AsyncStorage by older versions is read.
- **Tests** run the real SQL against Node's built-in `node:sqlite`, through `src/testing/expoSqlite.ts`, which Jest uses in place of `expo-sqlite`. Set up saved data with `seedSavedData` from `src/data/seed.ts`, and damaged rows with raw SQL from `src/testing/database.ts`.
- **On web** (screenshots and prototypes), `expo-sqlite` needs the cross-origin isolation headers `scripts/serve.py` and `metro.config.js` send. Sample data is left in the browser's `localStorage` under `seed`, and the app loads it when it starts.
- No backend, no networking, no auth.

## How Development Works

Before planning, building or fixing anything, read `.claude/skills/development/SKILL.md`. The exception is an agent started from a file in `.claude/agents/`: that file says how to do its part, so it follows that instead.

**Wait for the user's approval** before adding networking, credentials or a package from outside Expo, or changing a GitHub workflow.

- `openspec/roadmap.md`: what the user wants and the app doesn't do yet. Read the skill's Roadmap section before changing it
- `openspec/specs/`: what the app does today
- `design/map.d2`: the app's screens and how they connect today. `design/program.d2` and `design/workout.d2` show inside those areas. Look at them before any change to the app, so you don't change how it's organized by accident
- GitHub issues labelled `bug`: what's broken. Log bugs there, not in the roadmap

## Development Approach

- **Vibe-coded prototyping phase** — prioritize shipping working UI over perfect architecture
- iOS only — do not add Android-specific code or workarounds
- Use Expo Go for development; no native build needed yet
- Avoid over-abstracting — keep data flow simple and co-located until patterns emerge naturally
- Use `src/constants/theme.ts` for colors and typography — currently a minimal placeholder stub, not a finished design system; see the file's header comment
