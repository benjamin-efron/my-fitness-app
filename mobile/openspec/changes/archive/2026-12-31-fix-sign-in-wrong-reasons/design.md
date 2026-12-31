# Design

## Context

See `proposal.md` for why. Signing in is built and committed on this branch, in `mobile/src/signIn/`, and isn't merged. The archived changes `add-sign-in` and `fix-sign-in-lost-answers` explain it. The approvals in the first still hold: **calls to Cognito and our backend only, and no more packages.**

How the library (`amazon-cognito-identity-js` 10.1.0) behaves, from its code:

- It sends one request up to 4 times, with the same body: after `fetch` throws, a status of 500 or more, or `TooManyRequestsException`. Only the last failure is reported.
- An error from Cognito has the answer's `statusCode`. Its message is `Unknown error` whenever the body has none. That's so for a body that was lost, but also for `{"__type":"InternalFailure"}` and for a web page.
- An answer with a good status whose body is lost isn't sent again. It becomes `Unsupported challenge: undefined`, which `wasCutOff` already recognizes. The same goes for a 4xx refusal whose body is lost, which gives `Unknown error`. So **a refusal can only follow a lost body if the status was 500 or more, or it was too many requests.**
- Signing in with SRP has two steps, `InitiateAuth` and then `RespondToAuthChallenge`, which proves the password. The operation is the end of the `X-Amz-Target` header. The stand-in only has the first step.
- From an answer it only uses `ok`, `status`, `headers` and `json()`.

**A guess:** that Cognito refuses a proof it has already accepted, and with `NotAuthorizedException`. Nobody has seen its reply. What the app says after such a refusal is reproduced.

### What was tried while planning

Both decisions below, in a throwaway copy. Both 5xx answers and a refusal after a lost answer gave the wrong message before and the right one after, and all the tests in `session.test.ts` and `src/app/account/index.test.tsx` still passed unchanged.

**Not tried:** an iPhone, the real user pool, and a lost answer in SRP's second step.

## Goals / Non-Goals

**Goals:** never say that the password is wrong, or that there's no connection, when the app has reason to know better.

**Non-Goals:**

- Changing how often the library resends, or trying again by itself after a refusal.
- What's said for a 4xx refusal whose whole body has no message. It says no connection today, and stays that way.
- Choosing a new password after a lost answer, which `fix-sign-in-lost-answers` covers, and renewing a sign-in.

## Decisions

### 1. The status is checked first

In `explain`, move the check for `statusCode >= 500` up to just after `StorageFailed`, so nothing else can claim such an answer. A 5xx whose body was lost now says that Cognito isn't working too, which is right, because its status arrived.

Leave `wasCutOff` as it is. `refusedPassword` and `explainDoubt` use it too, and both already treat a 5xx as leaving the new password in doubt. `explain` is also used when a sign-in is being renewed, so that gets the right message as well.

*Ruled out:* making `wasCutOff` ignore a 5xx. It would change what `refusedPassword` says about one, and the form could stay open when the password may have been set.

### 2. Notice lost answers in the `fetch` that the library gets

A new file, such as `lostAnswers.ts`, wraps `fetch`. `session.ts` gives the wrapped one to `CognitoAuth`, and keeps the plain one for `askWho`. The wrapper remembers the current step and whether one of its answers was lost:

- **Only `InitiateAuth` and `RespondToAuthChallenge` count.** Pass anything else straight through. After signing out, the library can still be cancelling or renewing the old sign-in while someone signs in, and that must neither count as a lost answer nor look like a new step.
- **A different operation from the last one is a new step,** so forget what was lost. If only the answer to `InitiateAuth` was lost, the proof that follows is new, and refusing it really means a wrong password.
- **It's lost if `fetch` throws, or if reading the body fails.** Throw the same error on, so that the library does what it does today.
- **A body that arrives but isn't JSON isn't lost.** `json()` fails for both, so read the body with `text()` and parse it apart. Otherwise a web page with a 503, followed by a refusal, would hide a wrong password.
- Give the library a new object with `ok`, `status`, `headers` and `json`. *Ruled out:* replacing `json` on the answer itself, since on an iPhone it's a native object of Expo's, and nobody can check there while building.
- Don't keep the request's body, which can have the password in it with the stand-in, or log anything.

In `signIn`, forget everything just before calling `auth.signIn`, because two tries in a row can both start with the same step. When it fails with `NotAuthorizedException` and an answer was lost in the last step, say, instead of what `explain` says:

> There was a connection problem while signing in. Try again.

Put the text in `problems.ts`. "There's no connection" would be wrong, because the refusal did arrive. All other failures go through `explain` as now, including `UserNotFoundException`, which a lost answer can't cause. `choosePassword` doesn't look at what was noticed.

A refusal whose own body was lost, but whose name arrived in a header, counts as a lost answer too. Leave that to `explain`, which says there's no connection, as the spec asks.

This isn't Cognito accepting a password, so the advice about a new password in doubt stays.

*Ruled out:*

- Recognizing Cognito's words for a used proof, since nobody knows them, and they may be the same as for a wrong password.
- Signing in again by itself after such a refusal. It hides the problem, but takes seconds more of maths, and counts as another wrong try if the password really is wrong.
- Stopping the library from sending again. It would make every short connection problem visible.
- Counting every 5xx as a lost answer. A wrong password has to be called wrong when every answer arrived.

## Risks / Trade-offs

- **A wrong password can be called a connection problem** if an answer was lost in the same step. → The next try says that it's wrong.
- **If Cognito refuses a used proof with another error than `NotAuthorizedException`,** the user sees Cognito's reason. → It still doesn't say that the password is wrong.
- **A proof that was accepted before a 5xx that fully arrived** can still be called a wrong password. → Accepted, because it can't be told from a wrong password.
- **It depends on the names of two operations and a header.** → They're Cognito's own API. The tests go through the real library, so a change in how it sends them fails a test.

## Where to look

A starting point. Look further than this.

- `mobile/src/signIn/problems.ts`: `explain`, `wasCutOff` and every message.
- `mobile/src/signIn/session.ts`: where `CognitoAuth` gets its `fetch`, and `signIn`. `choosePassword` shouldn't change.
- `mobile/src/signIn/session.test.ts`: tests for each kind of failure. The present ones for a 5xx have an empty message, which is why they missed this.
- `mobile/src/testing/servers.ts`: `'lost answer'`, `answerNext`, and answers whose body is text. It already does all these tests need.
- `mobile/src/signIn/backend.ts`: the `Fetch` type. Its requests shouldn't change.
- `mobile/src/signIn/keptSignIn.ts`, `useSignIn.ts`, `settings.ts`, the storage files and `mobile/src/app/account/`: shouldn't change.
- `dist/*.map` in `node_modules/amazon-cognito-identity-js` has its source: `src/transport.ts` for resending, and `signInWithSRP` in `src/auth.ts`.
