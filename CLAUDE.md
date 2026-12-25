# SimpleFitnessApp

A personal workout tracking app for iOS built with Expo + React Native. Targets iOS only via Expo Go during prototyping. No networking — everything is local.

## Tech Stack

Exact versions are in `package.json`.

- **Expo** with Expo Router (file-based routing, `src/app/` directory)
- **React Native** and **React**
- **TypeScript**
- **expo-sqlite** for everything the app saves, with plain SQL and no ORM
- **react-native-reanimated** and **react-native-gesture-handler** already installed

## Commands

Use these rather than the tools behind them. They install packages first if needed, so they work in a fresh checkout.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Starts the app for Expo Go | To try the app on a phone |
| `make test` | Runs the tests | While working. For one file, use `npx jest <file>` |
| `make lint` | Checks the code against the lint rules, including our own in `lint/` | While working, or after adding a rule. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make copy` | Makes a throwaway copy of the project, including work not committed yet, and says how to run tests in it and delete it | To try a code change without touching the project |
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
  testing/       # Helpers for tests, and for giving the app sample data
__mocks__/       # Stand-ins for packages Jest can't run, used by every test
e2e/             # The screens to take pictures of, and sample data for them
design/          # Maps of the app, in D2
lint/            # Our own lint rules, which `make check` runs. `index.js` says how to add one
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

- **Exercise database**: static JSON file at `data/exercises.json`. Read-only reference data, so it isn't in the SQLite database. Don't edit it by hand: it's written by the newest `scripts/convert_repdb_*.py` in `../db_fetch_notebook/`, which also keeps the original download. That path is from the main checkout, not a worktree.
- **Everything the app saves** (gym, calibrations, program, workouts) is in SQLite tables on the phone, defined in `src/data/schema.ts`.
- **Everything goes through `src/data/database.ts`**, which keeps saves complete and in order. Read its comment before writing a query. SQL stays in `src/data/`, and has to work on Postgres too, since the data may move there later.
- **There are no migrations.** Changing a table does nothing for a phone that already has it: what's saved in it stops being read, and nothing new of that kind can be saved. So a pull request that changes a table has to tell the user to use "Clear everything" in the debug tools.
- No backend, no networking, no auth.

## How Development Works

Before planning, building or fixing anything, read `.claude/skills/development/SKILL.md`. The exception is an agent started from a file in `.claude/agents/`: that file says how to do its part, so it follows that instead.

**Wait for the user's approval** before adding networking, credentials or a package from outside Expo, or changing a GitHub workflow.

- `openspec/roadmap.md`: what the user wants and the app doesn't do yet. Read the skill's Roadmap section before changing it
- `openspec/specs/`: what the app does today, with a spec for every capability in its code, including ones with nothing on screen. Tooling doesn't have specs
- `design/map.d2`: the app's screens and how they connect today. `design/program.d2` and `design/workout.d2` show inside those areas. Look at them before any change to the app, so you don't change how it's organized by accident
- GitHub issues labelled `bug`: what's broken. Log bugs there, not in the roadmap. Don't pick up one that's also labelled `not-ready`

## Development Approach

- **Vibe-coded prototyping phase** — prioritize shipping working UI over perfect architecture
- iOS only — do not add Android-specific code or workarounds
- Use Expo Go for development; no native build needed yet
- Avoid over-abstracting — keep data flow simple and co-located until patterns emerge naturally
- Use `src/constants/theme.ts` for colors and typography — currently a minimal placeholder stub, not a finished design system; see the file's header comment
