# The backend

A TypeScript backend for the app. It does nothing yet, and the app doesn't use it. The plan, and the constraints on everything here, are in `openspec/roadmap.md`: **read it before planning or changing anything.** Paths here start from `backend/`.

## Commands

Run these in `backend/`.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Runs the backend | To try it on this computer |
| `make test` | Runs the tests | While working. For one file, use `npx vitest run <file>` |
| `make lint` | Checks the code against the lint rules | While working. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make types` | Checks types | While working. `make check` runs it |
| `make specs` | Checks that the specs are valid OpenSpec | After changing a spec. `make check` runs it |
| `make check` | Checks types, lint, tests and specs | While working. Before a PR, run it at the top of the repo, which covers every project |

## Rules

- Node runs the TypeScript files directly, with no build step. So imports name the whole file, such as `./user.ts`, and TypeScript that needs compiling, such as enums, fails the type check.
- Put a test beside the file it covers: `src/user.ts` and `src/user.test.ts`. Import `test` and `expect` from `vitest`.
- Fix what a lint rule finds rather than turning the rule off.

## Structure

```
src/             # The code. index.ts is where it starts
scripts/         # Python scripts, run through the Makefile
openspec/        # Specs and the roadmap
```
