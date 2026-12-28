# The backend

A TypeScript backend for the app. It uses Hono, and so far only has a health check. The app doesn't use it. The plan, and the constraints on everything here, are in `openspec/roadmap.md`: **read it before planning or changing anything.** Paths here start from `backend/`.

## Commands

Run these in `backend/`.

| Command | What it does | When to use it |
|---|---|---|
| `make start` | Runs the backend at http://127.0.0.1:3000, and restarts it when the code changes. `PORT` and `HOST` change where | To try it on this computer, such as with `curl http://127.0.0.1:3000/health`. Docs of every route are at `/docs`, and at `/llms.txt` as Markdown, which is the one for agents to read |
| `make up` | Builds the backend's Docker image, runs it at http://127.0.0.1:3000 and waits until it's healthy. `PORT` changes the port. For its logs, use `docker compose logs` | After changing `Dockerfile`, `compose.yaml` or the packages it runs on, since `make check` doesn't cover Docker |
| `make apm` | Starts Grafana at http://127.0.0.1:3001, which records what the backend does while it runs. Docker has to be running | Before trying something you want to look into, such as an error or a slow request |
| `make traces` | Prints the latest requests from Grafana, with their status, time and error. `make traces ID=<id>` prints everything about one, including where an error happened | To see what the backend did. A request takes about 10 seconds to show up |
| `make down` | Stops what `make up` and `make apm` started. Grafana's recordings go with it | When you're done with them |
| `make test` | Runs the tests | While working. For one file, use `npx vitest run <file>` |
| `make lint` | Checks the code against the lint rules | While working. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make types` | Checks types | While working. `make check` runs it |
| `make specs` | Checks that the specs are valid OpenSpec | After changing a spec. `make check` runs it |
| `make check` | Checks types, lint, tests and specs | While working. Before a PR, run it at the top of the repo, which covers every project |

## Rules

- Node runs the TypeScript files directly, with no build step. So imports name the whole file, such as `./user.ts`, and TypeScript that needs compiling, such as enums, fails the type check.
- Describe every route with `createRoute`, including what it takes and returns, and add it with `app.openapi`. That checks requests against the description and puts the route in the docs. A test fails if a route is missing from them.
- Give every request body `required: true`. Without it, a request with no body skips the check. A test fails if one is missing.
- The docs are only for this computer: they need `DOCS=on`, which `make start` sets, and the Docker image doesn't have them.
- `src/telemetry.ts` lists the only details that are recorded about a request. Never put anything private in a span's name, which isn't filtered. Error messages are left out too, but the backend's own output has them.
- Test routes with `app.request('/health')`, which needs no server.
- Put a test beside the file it covers: `src/user.ts` and `src/user.test.ts`. Import `test` and `expect` from `vitest`.
- Fix what a lint rule finds rather than turning the rule off.

## Structure

```
src/
  app.ts         # The routes
  docs.ts        # The docs of the routes, generated from app.ts
  index.ts       # Starts the server
  telemetry.ts   # Records requests with OpenTelemetry
Dockerfile       # Builds from the top of the repo. Dockerfile.dockerignore lists what it can use
compose.yaml     # What `make up` and `make apm` run
scripts/         # Python scripts, run through the Makefile
openspec/        # Specs and the roadmap
```
