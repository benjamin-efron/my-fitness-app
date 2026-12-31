# Proposal

## Why

A review of signing in, which is built but not merged, found that one lost answer from Cognito can leave someone thinking they're locked out. Their new password was accepted, but the app tells them to use the temporary one, which no longer works, and it can't reset passwords. The review also found two smaller cases where the app gives the wrong reason for a failure.

## What Changes

- When the app can't tell whether a new password was set, it says so: sign in with the new one first, and with the temporary one only if that's refused. This stays there after a failed try, and after leaving Account and coming back, until the app is closed or that person gets in.
- The new password form only stays open when Cognito refused the password itself, such as for being too short. That works as it does now. After anything else, the user goes back to signing in.
- An answer that never fully arrives is shown as a connection problem, not as an account that needs a step the app doesn't have. Only a step that Cognito named says that.
- When Cognito asks for another step after accepting a new password, the message adds that the new password is the one to use from now on.
- Each time the app asks the backend who's signed in, or checks whether Cognito can be reached, it uses a different address, so an answer the iPhone saved earlier can't stand in for a new one.
- The made-up servers for tests can do what was asked and then lose the answer, or lose only its body.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sign-in`: what someone is told when a new password may or may not have been set, which wrongly sends them to the temporary one today. Also what counts as no connection, when an account is said to need another step, and that saved answers don't count.

## Impact

- `mobile/src/signIn/` (`session.ts`, `problems.ts`, `backend.ts`), the Account screen, their tests, `mobile/src/testing/servers.ts` and `mobile/e2e/screens.spec.ts`.
- One design note in the archived change `add-sign-in`.
- No new packages, settings, permissions or addresses to contact. Nothing in `backend/` changes: it already accepts the changed address.
