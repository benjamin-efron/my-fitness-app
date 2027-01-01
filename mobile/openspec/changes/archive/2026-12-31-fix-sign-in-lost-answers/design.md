# Design

## Context

See `proposal.md` for why. Signing in is built and committed on this branch, in `mobile/src/signIn/`, and isn't merged. The archived `add-sign-in` change explains it, and has its approvals, which still hold: **calls to Cognito and our backend only, and `amazon-cognito-identity-js` as the only package from outside Expo.** Add no packages.

How the library (version 10.1.0) behaves, from its code:

- One request is sent up to 4 times, after a network error, a 5xx or `TooManyRequestsException`, within 30 seconds in all. Only the last failure is reported, so **the error says nothing about what happened to the earlier sends.**
- A session can set a password once. If the first send worked and its answer was lost, the next gets `NotAuthorizedException`, the same as when the user took too long.
- For an answer with a good status, `response.json()` failing gives `{}`. That isn't resent. Signing in and choosing a password then both throw `SignInException` with the message `Unsupported challenge: undefined`. A step it doesn't know throws the same with the step's name.
- For a refusal whose body fails, the error has the status, the message `Unknown error`, and a name only if a header had it.

Expo's `fetch` on an iPhone returns when the headers arrive, so the body can still fail. It also drops `cache`, and its native request uses iOS's default, which can answer from a saved copy.

### What was tried while planning

The approach below, in a throwaway copy, with the library and made-up servers that lose answers. One lost answer, every answer lost and a lost body all ended with the advice to try the new password first. It was still there after secure storage failed and recovered, and after the temporary password was refused, and the new password then signed in. A lost body while signing in said no connection. The only tests that failed were the ones listed in `tasks.md` as pinning today's behaviour.

The backend's test `claiming to be someone else changes nothing` already asks for `/me` with a query and gets the right ID, and `nothing private is recorded` shows that telemetry leaves queries out. Both pass, so the backend needs no change.

**Not tried:** an iPhone, the real user pool, or the hosted backend.

## Goals / Non-Goals

**Goals:** never tell someone to use a password that may not work without saying which to try first.

**Non-Goals:** resetting passwords, changing how often the library resends, remembering the advice after the app is closed, and renewing a sign-in, which stays as it is.

## Decisions

### 1. Only a refusal of the password itself keeps the form open

In `choosePassword`, sort a failure in this order:

| Failure | What happens |
|---|---|
| `StorageFailed` | As now: the new password works, but the sign-in couldn't be saved |
| `InvalidPasswordException`, `PasswordHistoryPolicyViolationException` or `InvalidParameterException`, with a body that arrived | As now: the form stays, with the reason |
| `SignInException` naming a step | Signed out: needs a step, and the new password works from now on (decision 4) |
| **Anything else** | Signed out, in doubt (decision 2) |

"Anything else" covers what the review listed: `NotAuthorizedException`, `NetworkError`, `RequestTimeoutError`, a 5xx and an answer that couldn't be read. It also covers too many tries and errors nobody thought of. Being in doubt by default is safe, because the advice is true whether or not the password was set, and too many tries can follow a send that worked.

`InvalidParameterException` is what Cognito gives for a password it can't take at all, such as one that's too long. The form stays for it today too.

This replaces `tookTooLong` and `TOOK_TOO_LONG`. The library's `No pending…` and `No sign-in…` errors also count as in doubt, so they need no message of their own.

*Ruled out:* keeping the form open with no connection, as today. Its session may be used up, so saving again can only fail, and leaving loses the message. *Ruled out:* listing the errors that cause doubt, where one that's missed locks someone out. *Ruled out:* wrapping `fetch` to notice lost answers, which is more code, has to ignore requests that belong to an earlier sign-out, and only tells apart cases that get the same advice.

### 2. The advice is kept apart from what went wrong last

`session.ts` remembers every email whose new password is in doubt, beside `email`, in memory only, and in lower case, since capitals don't matter in an email. The `signed out` state gets a second optional text, such as `advice`, whenever the current email is one of them. Every place that sets `signed out` goes through one function, so none forgets it: `giveUp`, and the end of `open`.

- It can't be part of `problem`, because the next failed try replaces that, and `open` drops it if storage couldn't be read in between. Someone who tries the new password, is told it's wrong, and no longer sees the rest is stuck again.
- Forget it when Cognito accepts a password for that email, which is at the start of `next`, before `email` is cleared. If the temporary password worked, the new one wasn't set. Cognito has also accepted one in two cases where `auth.signIn` throws: the sign-in couldn't be saved, or the step is one the library doesn't know. Storage failing before anything is sent isn't one of them.
- It's tied to the email so that someone else who mistypes their password isn't told about it. If they sign in, it's still there for the first person.
- Never save it, or either password.

*Ruled out:* saving it, so that it's there after a restart. It isn't asked for, and it'd be one more thing to remove from secure storage.

### 3. What the user reads

All of it stays in `problems.ts`. The advice:

> The app couldn't tell whether your new password was set, so it may already work. Sign in with the new password first, and with the temporary one only if that's refused.

The Account screen shows it under the problem, in the same style, while signed out. In doubt, `problem` is what `explain` says, such as no connection or Cognito not working, since that's still useful. It's left out for `NotAuthorizedException` and `SignInException`, where Cognito's words, like "session can only be used once", would only confuse. If the answer was cut off, `explain` says no connection whatever the error's name is, so that's shown.

### 4. Telling a named step from half an answer

One function in `problems.ts` says whether an answer couldn't be read: a `SignInException` whose message ends in `undefined`, or any error whose message is exactly `Unknown error`. `explain` gives no connection for those. Check it after a wrong password and too many tries, whose names already say enough, and before the errors that show Cognito's own message.

A step is named when it's a `SignInException` that isn't one of those, nor `No pending…` or `No sign-in…`, or when the library returns a step that the app doesn't have. After choosing a password, both add:

> Your new password works from now on, so use that one, not the temporary one.

This depends on the library's wording, as `problems.ts` already does. Test it through the real library, not with made-up errors, so an update that changes the wording fails a test.

*Ruled out:* a `fetch` that throws when the body fails. The library would send the request again, and with SRP the second send of a proof is refused, so the user would see Cognito's refusal instead of a connection problem.

### 5. A different address each time

A small function in `backend.ts` adds a query to the address, such as `?fresh=<time>-<count>`. The time makes it differ after a restart, since iOS keeps its cache, and the count makes it differ within a millisecond. Use it for `/me`, including when it's asked again after a refusal, and for the public keys. Put nothing about the user in it. Keep `cache: 'no-store'` for browsers, and say in a comment why both are there.

Any answer about the public keys counts, even an error, so it doesn't matter what Cognito makes of the query.

*Ruled out:* a `Cache-Control` request header. A browser would then ask Cognito for permission first, and iOS doesn't promise to skip its cache for it.

The one design note that relies on `no-store` alone is "Use no cache" in decision 9 of the archived `add-sign-in/design.md`. Correct only that sentence. No code comment does.

### 6. Made-up servers that lose the answer

`Answer` in `servers.ts` gets two more kinds. Both do what the server usually does first, so the password really changes:

- `'lost answer'`: then throws, as `'no answer'` does.
- `'lost body'`: then gives the usual status, with `json()` and `text()` failing.

Leave `'no answer'` and `connected` as they are: nothing reaches the server. The servers tell `me` and `keys` apart by how the address ends, which has to ignore the query.

To lose the body of a refusal, let the usual answer be the refusal, such as for a wrong password.

## Risks / Trade-offs

- **With no connection at all, the user has to sign in again before choosing a password,** where they could just save again today. → The app can't tell that nothing arrived, and the advice covers it.
- **The advice is gone once the app is closed.** → Asked for only while it's open. Trying both passwords still works.
- **A reset that Cognito demands while a password is being chosen** also says that the new password works, which might not be true. → A temporary password has nothing to reset, so it isn't handled apart.

## Where to look

A starting point. Look further than this.

- `mobile/src/signIn/session.ts`: `choosePassword`, `next`, `giveUp`, `open` and `SignInState`.
- `mobile/src/signIn/problems.ts`: every message, `explain` and `tookTooLong`.
- `mobile/src/signIn/backend.ts`: both requests.
- `mobile/src/app/account/index.tsx`: `SignInForm` shows the problem. The new password form doesn't change.
- `mobile/src/testing/servers.ts`: the made-up servers, also used by the Account screen's tests.
- `mobile/src/signIn/session.test.ts`, `backend.test.ts` and `mobile/src/app/account/index.test.tsx`: some tests pin today's behaviour. `tasks.md` names them.
- `mobile/e2e/screens.spec.ts`: `answerSignIn` gives the browser its answers, and the `account-…` pictures. Its addresses end in `/**`, which matches a query too.
- `mobile/src/signIn/keptSignIn.ts`, `useSignIn.ts`, `settings.ts` and the storage files: shouldn't change.
- `backend/`: shouldn't change.
- `dist/*.map` in `node_modules/amazon-cognito-identity-js` has its source: `src/transport.ts` for resending, and `handleChallenge` in `src/auth.ts`.
