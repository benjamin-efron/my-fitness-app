# The backend

A TypeScript backend for the app. It uses Hono, and so far only has a health check. The app doesn't use it. The plan, and the constraints on everything here, are in `openspec/roadmap.md`: **read it before planning or changing anything.** Paths here start from `backend/`.

## Commands

Run these in `backend/`.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Runs the backend at http://127.0.0.1:3000, and restarts it when the code changes. `PORT` and `HOST` change where | To try it on this computer, such as with `curl http://127.0.0.1:3000/health` |
| `make up` | Builds the backend's Docker image, runs it at http://127.0.0.1:3000 and waits until it's healthy. `PORT` changes the port. For its logs, use `docker compose logs` | After changing `Dockerfile`, `compose.yaml` or the packages it runs on, since `make check` doesn't cover Docker |
| `make down` | Stops what `make up` started | When you're done with it |
| `make test` | Runs the tests | While working. For one file, use `npx vitest run <file>` |
| `make lint` | Checks the code against the lint rules | While working. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make types` | Checks types | While working. `make check` runs it |
| `make specs` | Checks that the specs are valid OpenSpec | After changing a spec. `make check` runs it |
| `make check` | Checks types, lint, tests and specs | While working. Before a PR, run it at the top of the repo, which covers every project |

## Rules

- Node runs the TypeScript files directly, with no build step. So imports name the whole file, such as `./user.ts`, and TypeScript that needs compiling, such as enums, fails the type check.
- Test routes with `app.request('/health')`, which needs no server.
- Put a test beside the file it covers: `src/user.ts` and `src/user.test.ts`. Import `test` and `expect` from `vitest`.
- Fix what a lint rule finds rather than turning the rule off.

## Structure

```
src/
  app.ts         # The routes
  index.ts       # Starts the server
Dockerfile       # Builds from the top of the repo. Dockerfile.dockerignore lists what it can use
compose.yaml     # What `make up` runs
scripts/         # Python scripts, run through the Makefile
openspec/        # Specs and the roadmap
```
