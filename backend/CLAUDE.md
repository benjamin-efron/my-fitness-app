# The backend

A TypeScript backend for the app. It uses Hono, and so far it checks who's signed in, and tells them their ID. People sign in with Amazon Cognito, which the backend only gets public keys from. The app only uses it to show who's signed in. The plan, and the constraints on everything here, are in `openspec/roadmap.md`: **read it before planning or changing anything.** Paths here start from `backend/`.

## Commands

Run these in `backend/`.

| Command | What it does | When to use it |
|---|---|---|
| `make local` | Runs the backend at http://127.0.0.1:3000 with Moto, a stand-in for AWS, and restarts it when the code changes. It prints made-up people, and how to sign in as one with `curl`. `PORT` changes the backend's port, and only this computer can reach it. Docker has to be running | To try anything that needs someone signed in. **Agents use this one**, since it needs no settings and nothing from AWS. Docs of every route are at `/docs`, and at `/llms.txt` as Markdown, which is the one for agents to read |
| `make start` | Runs the backend at http://127.0.0.1:3000 with a real user pool, and restarts it when the code changes. The backend doesn't run until `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` are set, in the environment or in `backend/.env`. Without them the command says so, but stays open and waits for a file to change. `PORT` and `HOST` change where. It has the docs too | For the user, to try it with their own user pool. Never send it a token from `make local` |
| `make up` | Builds the backend's Docker image, runs it at http://127.0.0.1:3000 and waits until it's healthy. It trusts a made-up user pool, so it refuses everyone. `PORT` changes the port. For its logs, use `docker compose logs` | After changing `Dockerfile`, `compose.yaml` or the packages it runs on, since `make check` doesn't cover Docker |
| `make apm` | Starts Grafana at http://127.0.0.1:3001, which records what the backend does while it runs. Docker has to be running | Before trying something you want to look into, such as an error or a slow request |
| `make traces` | Prints the latest requests from Grafana, with their status, time and error. `make traces ID=<id>` prints everything about one, including where an error happened | To see what the backend did. A request takes about 10 seconds to show up |
| `make down` | Stops what `make up` and `make apm` started, and the Moto that `make local` started. Grafana's recordings and Moto's people go with it | When you're done with them |
| `make test` | Runs the tests | While working. For one file, use `npx vitest run <file>` |
| `make lint` | Checks the code against the lint rules | While working. `make check` runs it |
| `make coverage` | Shows the lines changed since main that no test runs, including work not committed yet | After writing code and its tests, to find what isn't tested. Not every line needs a test, and nothing has to reach a number. For other code, `scripts/coverage.py` explains its other modes |
| `make secrets` | Looks for secrets, account details and emails in what changed since main in the whole repo, including work not committed yet. It says where they are without printing them | After writing code that uses keys, tokens, addresses or settings, and when reviewing. Git hooks run it on every commit and push |
| `make audit` | Lists the packages added or changed since main in the whole repo, and their known security holes. It says which run a script when they're installed | After adding or updating a package, and when reviewing. Not every hole matters here |
| `make copy` | Makes a throwaway copy of the whole repo, including work not committed yet, and says how to delete it | To try a code change without touching the project |
| `make types` | Checks types | While working. `make check` runs it |
| `make specs` | Checks that the specs are valid OpenSpec | After changing a spec. `make check` runs it |
| `make check` | Checks types, lint, tests and specs | While working. Before a PR, run it at the top of the repo, which covers every project |

## Working on the backend

- **Try code out** in a copy from `make copy`, which leaves the project alone. Make commands don't work in it, so run `npx vitest run <file>` in its `backend/`.
- **What tends to go wrong** in a backend, so look for it:
  - someone reading or changing data that isn't theirs, or a route that forgets to check who's asking
  - a request with something missing, wrong or far too big in it
  - the same request arriving twice, or two that change the same thing at once
  - failing halfway, with only part of it saved
  - an error that's hidden from whoever sent the request, or that tells them something private
  - anything private ending up in the backend's output or its traces
- **Before merging:** if a route changed, run `make local` and send it real requests, including ones it should refuse. If `Dockerfile`, `compose.yaml` or the packages the backend runs on changed, run `make up` too. Stop what you started.

## Rules

- Node runs the TypeScript files directly, with no build step. So imports name the whole file, such as `./user.ts`, and TypeScript that needs compiling, such as enums, fails the type check.
- Every route needs someone signed in, unless it's in the `OPEN` list in `src/app.ts`. Adding to that list needs the user's approval. In a route, `c.get('userId')` is who's asking: never take that from anything else in the request.
- Nothing in `src/` can import from `local/`, and no setting can choose where the public keys come from. Moto's signing keys are public, so whatever trusts them lets anyone sign in as anyone. A test fails if `src/` imports from outside itself.
- Never print or pass on an error from checking a token, because it quotes what was in it.
- Describe every route with `createRoute`, including what it takes and returns, and add it with `app.openapi`. One that needs someone signed in includes what's in `signedIn`, so the docs say so. That checks requests against the description and puts the route in the docs. A test fails if a route is missing from them.
- Give every request body `required: true`. Without it, a request with no body skips the check. A test fails if one is missing.
- The docs are only for this computer: they need `DOCS=on`, which `make start` sets, or `make local`, and the Docker image doesn't have them.
- `src/telemetry.ts` lists the only details that are recorded about a request. Never put anything private in a span's name, which isn't filtered. Error messages are left out too, but the backend's own output has them.
- Anything about our infrastructure comes from environment variables, even if it isn't secret, such as a Cognito user pool's ID or a server's address. Git ignores `.env` files.
- Tests make their own keys and tokens as they run, rather than keeping them in a file.
- Before writing a test, read the `testing` skill.
- Fix what a lint rule finds rather than turning the rule off.

## Structure

```
src/
  app.ts         # The routes, and the list of what's open to anyone
  docs.ts        # The docs of the routes, generated from app.ts
  index.ts       # Where the backend starts: reads its settings
  server.ts      # Serves requests and shuts down cleanly, for index.ts and local/
  sign-in.ts     # Checks access tokens, and refuses requests without one
  telemetry.ts   # Records requests with OpenTelemetry
  testing/       # Helpers for tests, such as made-up tokens
local/           # What `make local` runs: Moto's people, a proxy that does what Moto can't, and the backend
Dockerfile       # Builds from the top of the repo. Dockerfile.dockerignore lists what it can use
compose.yaml     # What `make up`, `make apm` and `make local` run in Docker
scripts/         # Python scripts, run through the Makefile
openspec/        # Specs and the roadmap
```
