# The app

An Expo + React Native app for iOS, tried on a phone through Expo Go during prototyping. Paths here start from `mobile/`.

## Commands

Run these in `mobile/`.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Starts the app for Expo Go | To try the app on a phone |
| `make test` | Runs the tests | While working. For one file, use `npx jest <file>` |
| `make lint` | Checks the code against the lint rules, including our own in `lint/` | While working, or after adding a rule. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make secrets` | Looks for secrets, account details and emails in what changed since main in the whole repo, including work not committed yet. It says where they are without printing them | After writing code that uses keys, tokens, addresses or settings, and when reviewing. Git hooks run it on every commit and push |
| `make audit` | Lists the packages added or changed since main in the whole repo, and their known security holes. It says which run a script when they're installed | After adding or updating a package, and when reviewing. Not every hole matters here |
| `make screenshots` | Saves a picture of each screen to `screenshots/` | After changing how anything looks. Open the pictures and check them |
| `make prototype <names>` | Opens today's app in a web browser, with a phone beside it for each HTML file or folder named, from `prototypes/`. With no names, just the app | To compare ideas before changing the app. `prototypes/CLAUDE.md` says how |
| `make copy` | Makes a throwaway copy of the whole repo, including work not committed yet, and says how to run tests in it and delete it | To try a code change without touching the project |
| `make check-map` | Checks that every map in `design/` compiles | After changing a map, when you don't need the pictures. `make check` runs it |
| `make build-map` | Checks that every map in `design/` compiles, and draws each one as an SVG and a PNG beside it | After changing a map. Open the PNGs and check them |
| `make render-map` | Draws one map and opens it in the browser. Name it with `MAP=program`, or leave that out for the app map | To show the user a map |
| `make check` | Checks types, lint, tests, specs, maps and the iOS build | While working. Before a PR, run it at the top of the repo, which covers every project |
| `make update` | Moves to the newest Expo and OpenSpec, then checks everything | When Expo Go stops supporting this version, or OpenSpec is out of date |

## Working on the app

- **Start from the maps.** Before planning, building or reviewing any change, follow the `maps` skill, even if the change seems to have nothing to do with screens.
- **Try code out** in a copy from `make copy`, which leaves the project alone.
- **What tends to go wrong,** because it has before:
  - tapping twice quickly, including when the first tap moves another button under the finger
  - leaving a screen while it's still saving, or opening it from a link with nothing behind it
  - typing a value, then doing something else before confirming it
  - a timer or another action still running when the user saves
  - saved data that's damaged, or from an older version of the app
  - a save that fails without the user finding out
- **Before merging:** if a screen changed, run `make screenshots` and look at the pictures. Add new screens to `e2e/screens.spec.ts`. Check that the maps still match the app, even if you didn't mean to change how screens connect. In the PR, say what needs a real iPhone to check.

## Tech Stack

Exact versions are in `package.json`.

- **Expo** with Expo Router (file-based routing, `src/app/` directory)
- **React Native** and **React**
- **TypeScript**
- **expo-sqlite** for everything the user records, with plain SQL and no ORM
- **expo-secure-store** for the sign-in, and **amazon-cognito-identity-js** to sign in with Cognito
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
  signIn/        # Signing in, and the only code that uses the network
  testing/       # Helpers for tests, and for giving the app sample data
__mocks__/       # Stand-ins for packages Jest can't run, used by every test
data/            # Static JSON data (exercise database lives here)
e2e/             # The screens to take pictures of, and sample data for them
openspec/        # Specs and the roadmap
design/          # Maps of the app, in D2
prototypes/      # Throwaway HTML sketches of ideas, which Git ignores. See its CLAUDE.md
scripts/         # Python scripts, run through the Makefile
lint/            # Our own lint rules, which `make check` runs. `index.js` says how to add one
```

## Data & Storage

- **Exercise database**: static JSON file at `data/exercises.json`. Read-only reference data, so it isn't in the SQLite database. Don't edit it by hand: it's written by the newest `scripts/convert_repdb_*.py` in `db_fetch_notebook/`, a folder beside this repo, which also keeps the original download. From a worktree, look beside the main checkout.
- **Everything the user records** (gym, calibrations, program, workouts) is in SQLite tables on the phone, defined in `src/data/schema.ts`.
- **All of that goes through `src/data/database.ts`**, which keeps saves complete and in order. Read its comment before writing a query. SQL stays in `src/data/`, and has to work on Postgres too, since the data may move there later.
- **There are no migrations.** Changing a table does nothing for a phone that already has it: what's saved in it stops being read, and nothing new of that kind can be saved. So a pull request that changes a table has to tell the user to use "Clear everything" in the debug tools.
- **The sign-in** is only in the iPhone's secure storage, never in SQLite. Never log a token, a password, or an error that might quote one.

## Signing in

The app only uses the network to sign in, and only once Account is opened: it calls Cognito, and our backend to ask who's signed in. Nothing the user records is sent. All of it is in `src/signIn/`.

Builds get these from the environment, or from `.env`, which Git ignores. They end up inside the app, so none can be a secret. Without the first three, the app doesn't offer signing in.

| Setting | What it is |
|---|---|
| `EXPO_PUBLIC_API_URL` | The backend's address |
| `EXPO_PUBLIC_COGNITO_USER_POOL_ID` | The user pool |
| `EXPO_PUBLIC_COGNITO_CLIENT_ID` | The app client |
| `EXPO_PUBLIC_COGNITO_ENDPOINT` | A stand-in for Cognito on this computer, for testing in a browser. Never set it in a build for a phone, which refuses it |

**To try it,** use a browser, since only the user can try the real user pool, on their iPhone:

1. Run `make local` in `backend/`. It prints the user pool, the app client and made-up people.
2. Put the four settings in `.env`, with `http://127.0.0.1:3000` as the backend and `http://127.0.0.1:3002` as the stand-in.
3. Run `npx expo export --platform web --output-dir dist`, then `npx expo serve`, and open `/account`.
4. Delete `.env` afterwards, because every build reads it, and run `make down` in `backend/`. Never copy the IDs into a file that's committed.

**Never on a phone:** `USER_PASSWORD_AUTH`, which sends the password, is only for the stand-in. A phone always uses SRP, which doesn't. `tokenStorage.web.ts` keeps tokens where any script on the page can read them, so only the bundler may pick it, for a browser.
