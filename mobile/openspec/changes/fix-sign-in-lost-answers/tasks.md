# Tasks

Paths start from `mobile/`. For one test file, run `npx jest <file>`.

## 1. Made-up servers that lose answers

- [x] 1.1 In `src/testing/servers.ts`, add `'lost answer'` and `'lost body'`, and recognize `me` and `keys` whatever query follows (design decision 6). Verify that the tests in `src/signIn/` and `src/app/account/` still pass. The tests in groups 2 and 3 show that both do the work first

## 2. A new password that may already work

- [x] 2.1 In `src/signIn/session.test.ts`, write these and see them fail. Each checks that the state is signed out, with Alex's email and the advice to try the new password first:
  - one lost answer, so the resend is refused: the new password then signs in, and the message has neither Cognito's words nor "took too long"
  - every answer lost: it also says there's no connection, and the new password signs in once answers arrive
  - a 5xx every time
  - a lost body
  - too many tries
  - no connection at all, so nothing was set: the new password is refused with the advice still there, and the temporary one then asks for a new password
  - a password refused for being too short, with the body lost but Cognito's `x-amzn-errortype: InvalidPasswordException` header there, since the library takes the error's name from it: the form doesn't stay open with "Unknown error", and the temporary password still works. The made-up servers send no headers, so add that one for this test
- [x] 2.2 In the same file, write these about how long the advice lasts, and see them fail:
  - it's still there after opening the screen again, and after opening it while secure storage can't be read and then can
  - leaving while the password is being saved, and coming back after its answer was lost, shows it
  - it's still there after a wrong password and after a try with no connection
  - it isn't shown for Sam when he mistypes his password, and is there again for Alex after Sam signs in and out
  - it's gone once Alex has signed in and out, and once the temporary password has worked and Alex leaves without choosing
- [x] 2.3 Change the tests that pin today's behaviour: `goes back to signing in when it took too long` and `keeps asking for a new password when there's no connection` in `src/signIn/session.test.ts`, and `still has the email when choosing a password took too long` in `src/app/account/index.test.tsx`. Leave the ones about a weak password alone: they have to pass unchanged. Beside those, add `keeps the form when Cognito can't take the password`, for `InvalidParameterException` and `PasswordHistoryPolicyViolationException`: the form stays with Cognito's reason, and another password then signs in. No test covers either today. It passes before 2.4 too, and has to keep passing
- [x] 2.4 Build design decisions 1 to 3 in `src/signIn/problems.ts` and `src/signIn/session.ts`, and remove `tookTooLong` and `TOOK_TOO_LONG`. Verify that the tests from 2.1 to 2.3 in `session.test.ts` pass
- [x] 2.5 In `src/app/account/index.test.tsx`, test that after a lost answer the screen shows the advice, still shows it beside "The email or password is wrong." after the temporary password is refused, and shows it after leaving and coming back. See it fail, then show the advice in `src/app/account/index.tsx`, and verify that it passes
- [x] 2.6 Add a picture of the sign-in form with the advice to `e2e/screens.spec.ts`, by refusing the connection when a new password is saved. Verify with `make screenshots`, and look at the picture

## 3. Half an answer, and a step that Cognito named

- [x] 3.1 In `src/signIn/session.test.ts`, write these and see them fail:
  - a lost body while signing in with the right password says there's no connection, and signing in again works
  - a lost body of a refused sign-in says there's no connection, not "Unknown error"
  - a step nobody has heard of, after a new password was accepted, says that the account needs a step and that the new password is the one to use from now on, without the advice about being in doubt
  - the same for a step the library knows, such as an emailed code

  Also add one that passes already and has to keep passing, since `next` is shared: when signing in needs a step the app doesn't have, both for one the library knows and one it doesn't, the message says nothing about a new password
- [x] 3.2 Build design decision 4, and verify that those pass, along with the unchanged tests that say when an account needs a step

## 4. Addresses that no cache has an answer for

- [x] 4.1 In `src/signIn/backend.test.ts`, test that asking twice uses two different addresses for `me`, and also for the public keys, that both still go to the right host and path, and that `cache` is still `no-store`. Also test, with the clock set, that two requests in the same millisecond differ, and that the first request after a restart (`backend.ts` loaded afresh, a second later) differs from the first one before it, because the iPhone's saved answers outlast the app. Change the two tests there that compare the whole address. See them fail, build design decision 5 in `src/signIn/backend.ts`, and verify that they pass
- [x] 4.2 In `openspec/changes/archive/2026-12-31-add-sign-in/design.md`, decision 9, replace "Use no cache" with a sentence saying that the address is different each time, because Expo's `fetch` on an iPhone ignores `no-store`, which is kept for browsers. Verify that nothing else in `mobile/` relies on `no-store` alone by searching for it
- [x] 4.3 Run `npx vitest run src/app.test.ts src/telemetry.test.ts` in `backend/`, and verify that both pass with no change there. They show that `/me` works with a query and that queries aren't recorded

## 5. Checking the whole

- [x] 5.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md` at the top of the repo. Either update them, or confirm that they still match
- [x] 5.2 Run `make coverage` and test what matters among the lines it lists, then verify that `make check` passes
