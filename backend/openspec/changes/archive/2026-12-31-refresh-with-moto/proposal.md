# Proposal

## Why

The app's sign-in will be tested on this computer with `make local`. The app will use `amazon-cognito-identity-js` 10.1.0, which refreshes tokens with Cognito's `GetTokensFromRefreshToken`. Moto 5.2.6 answers that with a 500, so staying signed in can't be tested. Moto does support the older way, `InitiateAuth` with `REFRESH_TOKEN_AUTH`.

## What Changes

- The proxy that `make local` puts in front of Moto turns `GetTokensFromRefreshToken` into the request Moto understands. It gives the answer back in the shape `GetTokensFromRefreshToken` has, including a refresh token.
- A refresh token that Moto refuses is still refused, with Moto's own error.
- Everything else the proxy passes on stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is only tooling for testing on this computer. Nothing in `backend/src/` changes, and everything the `sign-in` spec promises stays the same, so the change sets `skip_specs`.

## Impact

- `backend/local/proxy.ts` and its tests, and one line in `backend/CLAUDE.md`.
- No new packages. The hosted backend, `make start` and the Docker image are unaffected, because none of them uses `backend/local/`.
