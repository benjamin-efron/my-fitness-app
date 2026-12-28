# Tasks

Run `make` commands in `backend/`. `design.md` has the reasons, and what was already tried with Moto and the libraries.

## 1. Setup

- [x] 1.1 Add `aws-jwt-verify` with `npm install aws-jwt-verify -w backend` at the top of the repo, as an ordinary dependency. Verify with `make audit` that it's AWS's package and has no known holes
- [x] 1.2 Add `src/testing/tokens.ts`: a made-up pool (`us-east-1_example`) and app, a signing key made as the tests run with `node:crypto`, a function that signs a token with any claim, header or key changed, and a `fetcher` that gives that pool's public keys and throws for any other address, so no test uses the network. Leave `backend/src/testing` out of the image in `Dockerfile.dockerignore`. Verify with `make types` and `make lint`

## 2. Checking tokens

- [x] 2.1 In `src/sign-in.test.ts`, write tests for `cognitoTokens` and see them fail, then write it in `src/sign-in.ts`. Cases:
  - a valid access token gives the person's ID
  - refused: signed with another key that uses the real key's name; signed with another key named `dummy`, as Moto's is, with every other detail right; an unknown key name, twice in a row; the ID changed after signing; `alg: none` with no signature; HS256 signed with the public key as its secret; expired a minute ago; an ID token; another app; another user pool; an empty ID; an empty string; and text that isn't a token
  - a token from another user pool is refused without fetching anything
  - if fetching the keys fails, or gives something that isn't keys, the error is the one that means "can't check", and the next try works once the keys can be fetched
  - once the keys are known, a valid token is accepted even if fetching now fails
- [x] 2.2 Write tests for `trustedUserPool` and see them fail, then write it. Cases: both given; each one missing; each one empty; a user pool ID that isn't a possible one. Each error names the setting to fix

## 3. Requiring someone signed in

- [x] 3.1 Move `src/app.test.ts` to `createApp` and write these tests, see them fail, then write `requireSignIn`, `createApp` and `GET /me`. Cases:
  - `/me` with a valid token gives that person's ID, and two people each get their own
  - `/me` with someone else's ID in the query and in a header still gives the token's
  - `/me` is a 401 with no `Authorization`, with an empty one, with `Basic ...`, and with `Bearer` and no token
  - missing, unreadable, forged and expired tokens get exactly the same status, body and headers
  - `/me` is a 503 when the keys can't be fetched, and a 200 once they can be
  - `/me` is a 503, not a 401, when the address for the keys answers with something that isn't keys, such as a web page or JSON with no keys in it
  - with a `checkToken` that throws an ordinary `Error` with the token in its message, `/me` is the same 401 as any other refusal, not a 500, and nothing printed contains the token
  - a route added in the test that says nothing about signing in is a 401, and its code doesn't run
  - a path that doesn't exist is a 401 without a token and a 404 with one
  - `GET /health` works with no token, and with a bad one. `POST /health` and `/health/` are refused
  - every route in `app.routes` except `GET /health` is a 401 without a token
  - neither a preflight request nor a request with an `Origin` gets any `Access-Control-*` header
  - when a token is refused, and when the keys can't be fetched, nothing printed contains the token or anything in it
- [x] 3.2 Describe `/me`'s 200, 401 and 503 and that it needs a token, so it shows in the docs. Verify with a test in `src/docs.test.ts` that every route except `GET /health` says it needs a token
- [x] 3.3 In `src/docs.ts`, add the docs before the app. Update `src/docs.test.ts` and see it fail first: the docs open without a token, and `/me` is still a 401 with the docs added
- [x] 3.4 Update `src/telemetry.test.ts` to use a valid token where it needs to reach its test route. Add cases: a refused request is recorded with its route and a 401; and neither an accepted nor a refused token is anywhere in what's recorded. `src/telemetry.ts` shouldn't need to change

## 4. Starting the backend

- [x] 4.1 In `src/index.test.ts`, pass the made-up settings to every backend it starts, and write new cases and see them fail: with either setting missing or empty, or an impossible user pool ID, it exits with code 1, names the setting and never says it's running; it refuses `/me` without a token; with `DOCS` off, the docs are a 401. Then move telemetry, serving and shutting down into `src/server.ts`, and use it with the settings in `src/index.ts`. The tests for shutting down and traces should pass otherwise unchanged
- [x] 4.2 `make start` reads `.env` if there is one, and `compose.yaml` gives `make up` the made-up `us-east-1_example` and `example`. Verify that `make start` without settings says what to do, that it starts with made-up ones, and that `make up` becomes healthy and answers `/health` with 200 and `/me` with 401. Check that its image has no `src/testing` or `local`. Then run `make down`

## 5. Signing in on this computer

- [x] 5.1 Add `local` to `tsconfig.json` and `vitest.config.ts`. In `local/`, write tests for the proxy and for letting pages in, see them fail, then write them. Use a small stand-in server for Moto, so no test needs Docker. Cases:
  - the proxy answers a preflight from `http://localhost:8081` itself, and allows `x-amz-target` and `content-type`
  - it passes on a Cognito request, and returns Moto's status and body, including a refusal, with one `Access-Control-Allow-Origin`
  - it refuses a target that isn't Cognito's, and one that's missing, without passing it on
  - neither the proxy nor the backend lets in `https://example.com`, `http://localhost.example.com` or `null`
  - the backend answers a preflight from `http://localhost:8081` for `/me` with a token, and its 401 can be read from there
- [x] 5.2 Add Moto to `compose.yaml` as `design.md` describes, and write `local/index.ts`, which sets up the pool, app and two people, serves the backend and the proxy, always on `127.0.0.1`, and prints how to use them. Add `make local`, and make `make down` stop Moto. Verify with 5.4
- [x] 5.3 Add a test that no file in `src/` imports anything from `local/`. Verify that it fails with such an import added, then take the import out
- [x] 5.4 With `make local` running, try all of it with `curl` through the proxy, and fix what's wrong: Sam signs in and `/me` gives his ID; a wrong password is refused; Alex has to choose a new password, does, and gets a different ID; a refreshed token works; Sam's ID token and a changed access token are a 401; a preflight works on both ports. Save a file in `src/` so it restarts, and check that Alex's new password still works. Start it with `HOST=0.0.0.0` and check that it still only listens on `127.0.0.1`. Don't send Moto's token to `make start` or `make up`, because they'd look for its pool in the real AWS: 2.1 covers that with a key of its own. Run `make traces` or read the output to check that no token is in it. Then stop it, and run `make down`

## 6. Documentation and final checks

- [x] 6.1 Update `CLAUDE.md`: the introduction; `make local` in the table, and what `make start`, `make up` and `make down` now do; that every route needs someone signed in unless it's in the list in `app.ts`, and that `c.get('userId')` is who's asking; that `local/` is never imported from `src/`, because Moto's keys are public; and the new files in the structure. Verify that each command it describes works as written
- [x] 6.2 Run `make coverage` and test what matters among the lines it lists. Then `make check` and `make secrets` pass
