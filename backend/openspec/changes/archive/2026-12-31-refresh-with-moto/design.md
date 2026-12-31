# Design

Paths start from `backend/` unless they say otherwise.

## Context

`make local` runs Moto in Docker, and a small proxy (`local/proxy.ts`) at `http://127.0.0.1:3002` that passes requests for Cognito on to it. The app will use that address as Cognito's.

All of this was tried against Moto 5.2.6 with `make local`:

| Sent to Moto | Answer |
|---|---|
| `GetTokensFromRefreshToken` | 500, with an HTML page. Moto hasn't implemented it |
| `InitiateAuth` with `REFRESH_TOKEN_AUTH` and a good token | 200, with `AuthenticationResult` holding `AccessToken`, `IdToken`, `ExpiresIn` and `TokenType`. **No `RefreshToken`** |
| The same token again | 200 again. Moto never replaces a refresh token |
| An unknown token, or one from before `GlobalSignOut` | 400, `{"__type":"NotAuthorizedException","message":"Refresh Token has been revoked"}` |
| A client ID it doesn't know | 400, `ResourceNotFoundException` |

A version of the proxy with the decisions below was then tried in a throwaway copy, with `curl`-like requests and with the library itself, using `USER_PASSWORD_AUTH`:

- Through today's proxy, the library's forced refresh fails with a 500, after retrying.
- Through the changed one it gets a new access token, and `GET /me` accepted a token refreshed this way.
- With a refresh token Moto refuses, the library clears the session and returns no tokens, as it's meant to.

## Goals / Non-Goals

**Goals:** refreshing works through the proxy, and a refusal arrives as a refusal.

**Non-Goals:**
- Imitating how the real pool replaces refresh tokens. See the decision below.
- Anything else Moto lacks, such as `RevokeToken`, which it also answers with a 500. The library ignores that when signing out, so signing out still works on this computer.
- Any change in `src/`, or in `mobile/`.

## Decisions

**Translate in the proxy, for this one action only.** When `X-Amz-Target` is exactly `AWSCognitoIdentityProviderService.GetTokensFromRefreshToken`, the proxy sends Moto `InitiateAuth` with:

```json
{ "AuthFlow": "REFRESH_TOKEN_AUTH", "ClientId": "...", "AuthParameters": { "REFRESH_TOKEN": "..." } }
```

Every other action is passed on exactly as it is today, with its body untouched.
*Ruled out:* having the app send `REFRESH_TOKEN_AUTH` when testing (the app would be tested doing something it never does with the real pool, which refuses that); patching Moto or building our own image of it (more to maintain); a newer Moto (the version is fixed, and wasn't part of the request).

**Only `ClientId` and `RefreshToken` are used.** The library can also send `ClientMetadata`, `DeviceKey` and `ClientSecret`. Moto has no use for them here: the app has no secret, and no devices are remembered. They're dropped rather than refused.

**The answer includes the refresh token that was sent.** Moto's answer has none. The real pool always sends one, because it replaces the token each time, so an answer without one wouldn't have the right shape, and code that saves it would fail only here. So a success is Moto's `AuthenticationResult` with `RefreshToken` set to the one that was sent.
*Ruled out:* leaving it out (the library copes, but it isn't what the real pool does); making up a new token each time and remembering which of Moto's it stands for (closer to the real pool, but it's state that's lost whenever `--watch` restarts the program, and more than this needs).

**A refusal is passed back unchanged.** If Moto's status isn't a success, its status, body and content type go back as they are, as for any other request. The library reads `__type`, and `NotAuthorizedException` is what makes it sign the person out.

**Success is only reported when there are tokens.** Check Moto's answer with Zod, as `local/moto.ts` does: it needs an `AuthenticationResult` with an `AccessToken`, and other fields are kept. If the check fails, let it throw. Hono then answers with a 500, which is right for something that should never happen, and is never mistaken for a success.

**A request without a usable `ClientId` and `RefreshToken` is refused by the proxy.** That covers a body that isn't JSON, isn't an object, or has either one missing, empty or not text. It gets a 400 with `{"__type":"InvalidParameterException","message":"..."}`, and Moto isn't asked. The message is fixed and doesn't quote the request, so it can't contain a token. Without this, a body that isn't JSON would become a 500, which the library retries.
*Ruled out:* passing it on for Moto to refuse (Moto would get a request built from nothing, and its error would be about something the sender never sent).

**No spec changes, so `skip_specs` is set.** `local/` is tooling, which "What needs a spec" leaves out, and no promise in the `sign-in` spec changes.

## Who can reach it

Only this computer can reach the proxy, because `local/index.ts` serves it on `127.0.0.1` and no setting changes that. Only web pages from this computer can use it, through `letLocalPagesIn`. Neither changes. Someone who can reach it could already send Moto the same `REFRESH_TOKEN_AUTH` request through it, so they gain nothing new. It still only sends requests to Moto, and only made-up people are in there. It prints nothing, so tokens don't end up in the output.

## Risks / Trade-offs

- **It can't show that the app saves a replaced refresh token.** Here the "new" one is the same as the old one, and the old one keeps working. That has to be tried with the real pool. The comment in `local/proxy.ts` says so.
- **Moto isn't as strict as Cognito.** For example, the real pool refuses `REFRESH_TOKEN_AUTH`, and Moto doesn't. Working here doesn't prove that it works there.
- **A later Moto may support `GetTokensFromRefreshToken`.** Then this translation can go. The comment names the version it's for.

## Where to look

This is a starting point. Whoever builds the change should look further.

- `local/proxy.ts`: the only code that changes. Its comment says what the proxy is for, which is no longer only web pages.
- `local/proxy.test.ts`: the tests. Its stand-in for Moto repeats the body it got, so it needs an answer shaped like Moto's for a refresh.
- `local/moto.ts`: shouldn't change. It shows how Moto's answers are checked with Zod, and that the app client allows `ALLOW_REFRESH_TOKEN_AUTH`.
- `local/index.ts` and `local/pages.ts`: shouldn't change. They decide who can reach the proxy.
- `CLAUDE.md`: its Structure section calls this "a proxy for web pages".
- `src/`: must not change, and can't import from `local/`. `local/separate.test.ts` checks that.
- `../mobile/openspec/roadmap.md`: "Signing in" says that Moto's 500 is still a problem. It's in the other project, so don't change it here.
