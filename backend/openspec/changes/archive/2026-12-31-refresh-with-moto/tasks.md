# Tasks

## 1. Refreshing through the proxy

- [x] 1.1 In `local/proxy.test.ts`, have the stand-in for Moto answer a `REFRESH_TOKEN_AUTH` request as Moto does: a 200 with an `AuthenticationResult` that has `AccessToken`, `IdToken`, `ExpiresIn` and `TokenType` but no `RefreshToken`, or for a token it refuses, a 400 with `{"__type":"NotAuthorizedException","message":"Refresh Token has been revoked"}`. Then write these tests, and see them fail with `npx vitest run local/proxy.test.ts`:
  - `GetTokensFromRefreshToken` reaches Moto as `InitiateAuth`, with exactly the body in `design.md`, even when the request also has `ClientMetadata`. The answer is a 200 with all of Moto's tokens and the refresh token that was sent, and a page on this computer can read it.
  - A refresh token that Moto refuses gives back Moto's 400 and body unchanged, with no `AuthenticationResult`, and a page on this computer can read it.
  - A 200 from Moto without an access token isn't passed on as a success.
  - These are refused with a 400 and `InvalidParameterException`, and Moto receives nothing: a body that isn't JSON, `null`, no `RefreshToken`, an empty `RefreshToken`, a `RefreshToken` that isn't text, and no `ClientId`.
- [x] 1.2 Translate the request and its answer in `local/proxy.ts`, as `design.md` says, and see the tests from 1.1 pass. The tests that were there before still pass without changing what they expect, which shows that other requests are passed on as they were.
- [x] 1.3 Update the comment on `createProxy` to say what it does about refreshing and why, that it's for Moto 5.2.6, and that the refresh token isn't replaced as the real pool does. In `CLAUDE.md`, change "a proxy for web pages" in Structure so it covers this too. Check by reading both against the code.

## 2. Checking it for real

- [x] 2.1 Run `make local` and send requests to `http://127.0.0.1:3002`. Sign in as Sam, refresh with `GetTokensFromRefreshToken`, and check that `GET /me` gives the same ID with the new access token as with the first. Then check that a made-up refresh token gets a 400 with `NotAuthorizedException`, and so does Sam's after `GlobalSignOut`. Stop the program, then run `make down`.
- [x] 2.2 Run `make coverage` and test what matters among the lines it lists. Then `make check` passes, and `git status` shows no changes in `src/` or `../mobile/`.
