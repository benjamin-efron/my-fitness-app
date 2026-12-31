# Proposal

## Why

The backend can't tell who is asking, and everything planned after this needs to know whose data it is. This is the backend's half of signing in with a password: checking the proof that someone signed in, and refusing everyone else.

## What Changes

- A new route says who's signed in. All it knows about them is their ID.
- **BREAKING** Every other route needs someone signed in, except the check that the backend is up. That includes paths that don't exist, which used to be a 404. Nothing uses the backend yet, so nothing breaks in practice. The docs stay open when they're on.
- **BREAKING** The backend doesn't start until it's told which Cognito user pool and app to trust, in `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID`. `make start` can read them from `backend/.env`, which Git ignores.
- A new command, `make local`, runs the backend with Moto, a stand-in for AWS, so all of signing in can be tried on this computer with made-up people and no AWS account.

The app's screens for signing in are the app's own change, after this one.

## Capabilities

### New Capabilities

- `sign-in`: who the backend answers. It covers which proof of signing in it accepts, what everyone else gets, what's open to anyone, and finding out who's signed in.

### Modified Capabilities

None. The backend has no specs yet.

`make local`, its proxy and its made-up people only serve whoever is developing, so they have no spec. Neither do the docs pages.

## Impact

- **Code:** `src/app.ts`, `src/index.ts` and `src/docs.ts` change. New: `src/sign-in.ts`, `src/server.ts`, `src/testing/` and `local/`.
- **Packages:** adds `aws-jwt-verify`, which the roadmap's stack names. It has no dependencies of its own.
- **Network:** the backend fetches the user pool's public keys from Cognito. It sends nothing about anyone.
- **Tools:** `Makefile`, `compose.yaml`, `Dockerfile.dockerignore`, `tsconfig.json`, `vitest.config.ts` and `CLAUDE.md`. Moto runs in Docker for `make local` only. `make check` still needs neither Docker nor AWS.
