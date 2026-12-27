# The app

An Expo + React Native app for iOS, tried on a phone through Expo Go during prototyping. Paths here start from `mobile/`.

## Commands

Run these in `mobile/`. The ones for the whole repo, such as `make copy`, are in the top `CLAUDE.md`.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Starts the app for Expo Go | To try the app on a phone |
| `make test` | Runs the tests | While working. For one file, use `npx jest <file>` |
| `make lint` | Checks the code against the lint rules, including our own in `lint/` | While working, or after adding a rule. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `../scripts/coverage.py` explains its other modes |
| `make screenshots` | Saves a picture of each screen to `screenshots/`, at the top of the repo | After changing how anything looks. Open the pictures and check them |
| `make prototype <names>` | Opens today's app in a web browser, with a phone beside it for each HTML file or folder named, from `../prototypes/`. With no names, just the app | To compare ideas before changing the app. `../prototypes/CLAUDE.md` says how |
| `make check` | Checks only the app: specs, types, lint, tests and the iOS build | While working. Before a PR, run it from the top instead, which checks everything |

## Tech Stack

Exact versions are in `package.json`.

- **Expo** with Expo Router (file-based routing, `src/app/` directory)
- **React Native** and **React**
- **TypeScript**
- **expo-sqlite** for everything the app saves, with plain SQL and no ORM
- **react-native-reanimated** and **react-native-gesture-handler** already installed

## Rules

- iOS only — do not add Android-specific code or workarounds
- Use Expo Go for development; no native build needed yet
- Use `src/constants/theme.ts` for colors and typography — currently a minimal placeholder stub, not a finished design system; see the file's header comment
- Expo changes a lot between versions, so before using an Expo API, check the docs for the version in `package.json`: `https://docs.expo.dev/versions/v<major>.0.0/`. Older versions redirect to the latest one, which is wrong for this app. If that happens, use the types in `node_modules` at the top of the repo, or the docs source on that version's branch, such as https://github.com/expo/expo/tree/sdk-54/docs/pages/versions/v54.0.0

## Structure

```
src/
  app/           # Expo Router pages and layouts (file = route)
  components/    # Shared UI components
  hooks/         # Custom hooks
  constants/     # Theme, colors, etc.
  testing/       # Helpers for tests, and for giving the app sample data
__mocks__/       # Stand-ins for packages Jest can't run, used by every test
data/            # Static JSON data (exercise database lives here)
e2e/             # The screens to take pictures of, and sample data for them
openspec/        # Specs and the roadmap
lint/            # Our own lint rules, which `make check` runs. `index.js` says how to add one
```

## Data & Storage

- **Exercise database**: static JSON file at `data/exercises.json`. Read-only reference data, so it isn't in the SQLite database. Don't edit it by hand: it's written by the newest `scripts/convert_repdb_*.py` in `db_fetch_notebook/`, a folder beside this repo, which also keeps the original download. From a worktree, look beside the main checkout.
- **Everything the app saves** (gym, calibrations, program, workouts) is in SQLite tables on the phone, defined in `src/data/schema.ts`.
- **Everything goes through `src/data/database.ts`**, which keeps saves complete and in order. Read its comment before writing a query. SQL stays in `src/data/`, and has to work on Postgres too, since the data may move there later.
- **There are no migrations.** Changing a table does nothing for a phone that already has it: what's saved in it stops being read, and nothing new of that kind can be saved. So a pull request that changes a table has to tell the user to use "Clear everything" in the debug tools.
- No backend, no networking, no auth.
