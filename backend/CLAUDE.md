# The backend

A TypeScript backend for the app. It does nothing yet, and the app doesn't use it. The plan, and the constraints on everything here, are in `openspec/roadmap.md`: **read it before planning or changing anything.** Paths here start from `backend/`.

## Commands

Run these in `backend/`.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Runs the backend | To try it on this computer |
| `make types` | Checks types | While working. `make check` runs it |
| `make specs` | Checks that the specs are valid OpenSpec | After changing a spec. `make check` runs it |
| `make check` | Checks types and specs | While working. Before a PR, run it at the top of the repo, which covers every project |

## Rules

- Node runs the TypeScript files directly, with no build step. So imports name the whole file, such as `./user.ts`, and TypeScript that needs compiling, such as enums, fails the type check.

## Structure

```
src/             # The code. index.ts is where it starts
openspec/        # Specs and the roadmap
```
