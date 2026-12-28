# Design

## Context

See `proposal.md` for why. Today `src/app.ts` exports one `app` with one route, `GET /health`, and `src/index.ts` serves it. Nothing checks who's asking.

What the user has already settled, from the roadmap (the agent that builds this doesn't see it):

- Password only, with no emailed codes or other second step for now. That's fine while nothing is hosted.
- Nobody can sign themselves up: the user adds each person. The app talks to Cognito directly, so the backend never sees a password.
- `aws-jwt-verify`, AWS's own library, checks the tokens. It's part of the approved stack.
- **The user approved Moto**, an established stand-in for AWS, for testing on this computer. It runs in Docker at one fixed version, and only this computer can reach it.
- **Moto's signing keys are public, so anyone can forge a token that they accept.** Only a command for running the backend on this computer can trust them. No setting can make the ordinary backend, or its Docker image, do that.
- Only the commands for this computer let web pages from other addresses in. The ordinary backend and its image don't.
- Agents don't use the real user pool, or need anything from AWS. `make check` needs neither Docker nor AWS.
- The real pool is set up outside this repo. Its ID and the app's are never committed.

## Goals / Non-Goals

**Goals:** a new route is safe by default; one place decides who's let in; an agent can try everything from the password to the backend's answer on this computer.

**Non-Goals:** the app's screens, signing up, forgotten passwords, roles, a list of people, a database, and anything hosted.

## Decisions

### One middleware refuses everything that isn't on a list

`createApp` adds `requireSignIn` to every path, right after the tracing middleware and before any route. It lets a request through if its method and path are on a short list, `OPEN = new Set(['GET /health'])`, and otherwise needs a valid token. It compares `c.req.method` and `c.req.path` exactly, which is the same path Hono matches routes with. Tried with Hono 5.0.6: `POST /health`, `/health/`, `//health`, `OPTIONS` and unknown paths are all refused.

`HEAD /health` is refused too, though it worked before. Nothing uses it: Docker's health check sends a GET. Add it to the list if something ever needs it.

- *Ruled out: adding the check to each route.* Forgetting it would open the route.
- *Ruled out: registering open routes above the middleware.* It works, but then a route is open because of where it is in the file, which is easy to get wrong.
- *Ruled out: Hono's own `bearerAuth`.* It answers differently for a missing, unreadable and wrong token. The middleware is about ten lines without it.

### `src/sign-in.ts` has everything about tokens

- `CheckToken` is `(token: string) => Promise<string>`: it gives the person's ID, or throws.
- `cognitoTokens({ userPoolId, clientId }, fetcher?)` makes one, with `CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: 'access' }, { jwksCache })`. The cache is the library's `SimpleJwksCache` (from `aws-jwt-verify/jwk`), and its `fetcher` is where the public keys come from. By default that's the library's `SimpleFetcher` (from `aws-jwt-verify/https`), which goes to Cognito. The ID is the token's `sub`. Refuse an empty one.
- `requireSignIn(checkToken, open)` is the middleware. `open` is the list, which is in `app.ts` with the routes. It reads `Authorization: Bearer <token>`, with `Bearer` in any case, as HTTP says, and saves the ID with `c.set('userId', id)`, typed through Hono's `Variables`, so later routes use `c.get('userId')`.
- `trustedUserPool(env)` reads and checks the two settings.

**Only code can pass a `fetcher`, never a setting.** `index.ts` never passes one. Tests and `make local` do. That's also how tests avoid the network: with `cacheJwks` instead, a token with an unknown key name would still make the library go to AWS.

### `createApp(checkToken)` replaces the shared `app`

`app.ts` exports `createApp`, so the ordinary backend, `make local` and each test pass in what they trust. *Ruled out: keeping one `app` that reads settings when it's imported,* because tests couldn't choose the keys. `docs.ts` takes an `OpenAPIHono`, whose type now has `Variables`, so export the type from `app.ts`.

### Answers

- `GET /me` gives `200 { "id": "..." }`.
- A refusal is always `401 { "error": "Sign in first." }` with `WWW-Authenticate: Bearer` and nothing after it, since the standard's `error="invalid_token"` would say more.
- If the keys can't be fetched, it's `503 { "error": "Can't check who's signed in right now. Try again soon." }`. With a 401 the app would ask people to sign in again for no reason.
- Someone who's signed in still gets a 404 for a path that doesn't exist.

Describe the 401 and 503 on `GET /me`, and register a `bearer` security scheme, so the docs show that a token is needed.

### Telling "can't check" from "refused"

Wrap the fetcher so any failure throws an error class of our own, `KeysUnavailable`. The wrapper also checks what came back, with the library's `assertIsJwks`, so something that isn't keys, or an empty list of them, is the same error and never replaces keys that are already known. The middleware answers 503 for that one. **Everything else is a 401**, so an error nobody thought of is a refusal, not an open door.

Known detail: after a token names a key that doesn't exist, the library throws `WaitPeriodNotYetEndedJwkError` for 10 seconds for other unknown keys. That's a 401 as well. It only starts after the keys were fetched and kept, so nobody can use it to lock out people whose key is already known. A failed fetch doesn't start the wait, so the next request tries again.

### Nothing about a token is printed

Never print or rethrow an error from the library: its messages quote what was in the token. The middleware answers by itself instead of throwing, so nothing reaches Hono's error handler or the traces. For a 503, print one fixed line that says the keys couldn't be fetched and to check `COGNITO_USER_POOL_ID` and the connection, with no details. `src/telemetry.ts` doesn't change: it already drops headers.

### Settings

`COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` have no default in the code. Missing or empty stops the backend with exit code 1 and one line that names the setting and mentions `make local`, before it listens. The library refuses an impossible user pool ID when the verifier is made, so turn that into the same kind of line. **It accepts an empty client ID, so check that ourselves.**

`make start` runs Node with `--env-file-if-exists=.env`, so the user can keep the real values in `backend/.env`, which Git ignores. Tried with `--watch` on Node 22: it works, and settings from the shell win. `make up` passes `us-east-1_example` and `example` from `compose.yaml`. With those it's healthy and refuses everyone, which is all it's for.

### The docs are added before the app

`withDocs` mounts the app first and then adds the docs, so `requireSignIn` would refuse the docs too (tried). Add the docs' routes first and the app after them. The list in `app.ts` then never mentions the docs, and with `DOCS` off they're refused like any unknown path. The cost is that requests for the docs are no longer recorded, which doesn't matter.

### `make local` is a separate program, in `backend/local/`

`make local` starts Moto with Docker Compose and waits until it's healthy, then runs `local/index.ts` with `--watch`, the docs on, and tracing set as in `make start`. That one program:

1. Makes the pool, the app and two made-up people, unless they're there already. Sam's password is set each time, in case it was stopped halfway before.
2. Serves the backend at `http://127.0.0.1:3000` (`PORT` changes it), with the docs. It uses the same `createApp` and `cognitoTokens`, with a `fetcher` that gets the keys from Moto.
3. Serves a small proxy in front of Moto at `http://127.0.0.1:3002`.
4. Prints both addresses, the pool's and app's IDs, the people with their made-up passwords, and a `curl` for signing in and one for `/me`.

Why it can't weaken the ordinary backend:

- `src/` never imports from `local/`, which a test checks. Trusting Moto takes a different program, not a setting.
- `Dockerfile.dockerignore` only lets `backend/src` into the image, so `local/` can't get in.
- **It always listens on `127.0.0.1` and ignores `HOST`,** because anyone who could reach it could forge a token. A phone can't use it. The app is tried with it in a browser, as planned.

*Ruled out:* a setting such as `COGNITO_ENDPOINT` (the user forbids it, and one wrong value on a server would let anyone in); putting it in `src/` and leaving it out of the image by name (easy to undo by accident); and separate commands for Moto and the backend (the IDs would have to be copied between them).

**Moto.** Image `motoserver/moto:5.2.6`, in a Compose profile, `local`, published as `127.0.0.1:3003:5000`. The image has `curl` for its health check. `make down` has to include the profile. Everything in Moto is gone once it's stopped. All of this was tried by hand:

- Its API is a `POST` to `/` with `X-Amz-Target: AWSCognitoIdentityProviderService.<Action>` and `Content-Type: application/x-amz-json-1.1`. Admin calls need no credentials, so plain `fetch` is enough, with no AWS package.
- With `MOTO_COGNITO_IDP_USER_POOL_ID_STRATEGY=HASH` and `MOTO_COGNITO_IDP_USER_POOL_CLIENT_ID_STRATEGY=HASH`, the same requests give the same IDs each time, even after Moto restarts, so the app's settings keep working. The pool's ID is longer than a real one, and the library accepts it.
- `CreateUserPool` with `UsernameAttributes: ['email']` and `AdminCreateUserConfig: { AllowAdminCreateUserOnly: true }`. `CreateUserPoolClient` with `GenerateSecret: false` and `ALLOW_USER_PASSWORD_AUTH` and `ALLOW_REFRESH_TOKEN_AUTH`. `AdminCreateUser` with `MessageAction: 'SUPPRESS'`, and `AdminSetUserPassword` with `Permanent: true`. Adding someone twice gives a 400 with `UsernameExistsException`.
- `--watch` runs the setup again on every change to the code. So look for the pool with `ListUserPools` and its app with `ListUserPoolClients` first, and ignore `UsernameExistsException`. Then someone who chose a new password keeps it.
- Keys are at `/<pool id>/.well-known/jwks.json`, which is the path in the address the library asks the fetcher for. Tokens name `https://cognito-idp.us-east-1.amazonaws.com/<pool id>` as who gave them out, and the key is called `dummy`.
- `InitiateAuth` with `USER_PASSWORD_AUTH`, and `RespondToAuthChallenge` for `NEW_PASSWORD_REQUIRED`, both work, and `aws-jwt-verify` accepted the access token and refused the ID token.

**Two people.** `sam@example.com` has an ordinary password, for a one-step sign-in. `alex@example.com` has a temporary one, for choosing a password the first time, which the app has to support. Passwords are obviously made up, and are only ever in Moto.

**The proxy.** Moto 5.2.6 answers a browser's preflight request with a 500. The proxy is a small Hono app that answers it with `hono/cors` and passes on only a `POST` to `/` whose `X-Amz-Target` starts with `AWSCognitoIdentityProviderService.`. It sends on the body, target and content type, and returns Moto's status, body and content type, leaving out Moto's own CORS headers so they don't appear twice.

**Other addresses.** In `make local`, the backend and the proxy both let in pages from `http://localhost` and `http://127.0.0.1`, on any port, because Expo's can change. Nothing else gets in. For the backend, wrap it in an outer Hono with `cors` first, so a preflight, which never has a token, is answered before `requireSignIn` (tried).

### `src/server.ts` is shared by both programs

Starting telemetry, serving, and shutting down cleanly move out of `index.ts` into `src/server.ts`, so `local/index.ts` doesn't copy them. What they do stays the same.

## Who can reach it

| Who | What they could try | What stops them |
|---|---|---|
| Anyone who can reach the backend | Using a route without signing in, or finding out which exist | One middleware in front of everything, and the same 401 for all |
| The same | Forging or changing a token, or using one from another pool or app | The signature, pool, app, expiry and kind are all checked. Only keys from the pool's own address count |
| The same | Making the backend fetch from an address they choose | The address comes from the settings. A token from another pool is refused before any fetch |
| The same | Making it fetch again and again with unknown key names | The library waits 10 seconds between tries, and requests at the same time share one fetch |
| Someone signed in | Seeing who someone else is | `/me` only uses their own token |
| Someone reading this repo | Signing tokens with Moto's keys | Only `make local` trusts them, and only this computer can reach it |
| A web page open on this computer | Using `make local` | Only pages from this computer are let in, and there are only made-up people |

## Risks / Trade-offs

- **A token works until it expires, usually an hour, even if the person signed out or was removed.** Checking with Cognito each time would fix that, but would make every request slow and dependent on it. Worth reconsidering before hosting.
- **A password alone is weak.** The user knows, and wants a second step before real data goes in.
- **Moto isn't as strict as Cognito,** such as letting people sign themselves up. It can't show that the real pool is set up safely.
- **While Cognito can't be reached and the keys aren't known,** each request with a believable token tries again, for up to about 6 seconds. Requests at the same time share a try, so it's bounded.
- **`make start` no longer works in a fresh checkout** without settings. Its message points to `make local`.

## Where to look

A starting point. Look further than this.

- `src/app.ts`: becomes `createApp`, with the middleware and `/me`.
- `src/index.ts`: reads the settings, and hands the rest to `src/server.ts`.
- `src/docs.ts`: the order the docs are added in.
- `src/telemetry.ts`: shouldn't change. Read it to see what's recorded, and why nothing private may be in a span's name.
- `src/*.test.ts`: all four use the shared `app` or start the real server, so all need changes. `telemetry.test.ts` posts to its own test route, which now needs a token.
- `Dockerfile.dockerignore`: lets in all of `src` except tests, so `src/testing/` has to be left out by name.
- `Dockerfile`: shouldn't change. It has no settings for Cognito, so an image that's run without them stops.
- `compose.yaml` and `Makefile`: `up`, `down` and `local`. Port 3001 is Grafana's.
- `tsconfig.json` and `vitest.config.ts`: only include `src`, so add `local`. `scripts/coverage.py` only looks at `src/`, which is fine.
- `.gitleaks.toml` at the top: which made-up IDs and emails are allowed, such as `us-east-1_example` and `@example.com`.
- `CLAUDE.md`: its commands, rules and structure describe what's there now.
