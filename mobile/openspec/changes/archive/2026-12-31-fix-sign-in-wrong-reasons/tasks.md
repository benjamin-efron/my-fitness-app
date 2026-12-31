# Tasks

Paths start from `mobile/`. For one test file, run `npx jest <file>`.

## 1. Cognito not working

- [x] 1.1 In `src/signIn/session.test.ts`, write these for two answers, a 500 with only `{ __type: 'InternalFailure' }` and a 503 with a web page as its body, given every time, and see them fail:
  - signing in says that Cognito isn't working, not that there's no connection
  - choosing a new password says so too, signed out, with the advice to try the new one first
  - renewing a sign-in says so too, and stays signed in (one of the two answers is enough)
  - besides those two answers, signing in when every answer is a 500 whose body is lost says that Cognito isn't working too. `'lost body'` only loses the usual answer, so replace `servers.fetch` in this test with one that gives a 500 whose `text()` and `json()` both throw
- [x] 1.2 Build design decision 1 in `src/signIn/problems.ts`, and verify that those pass, along with the unchanged tests about a lost body, which still say there's no connection

## 2. A refusal after a lost answer

- [x] 2.1 In `src/signIn/session.test.ts`, using the stand-in, write these and see the first two fail. The others pass already and have to keep passing:
  - the right password, with `'lost answer'` and then a refusal, once with "Incorrect username or password." and once with "Invalid session for the user.": it says there was a connection problem and to try again, with neither "wrong" nor Cognito's words. Straight after, a wrong password says it's wrong, and the right one signs in
  - a new password in doubt, then signing in with it, with `'lost answer'` and then a refusal: it says there was a connection problem, and the advice is still there
  - a wrong password after a 503 with a web page, so every answer arrived: it says the email or password is wrong
  - the right password with one `'lost answer'` and then the usual answer: it signs in
- [x] 2.2 Beside the new file, test the wrapper by itself with a made-up `fetch`, because Jest can't run SRP's second step, and see these fail:
  - an answer lost in `InitiateAuth` no longer counts once `RespondToAuthChallenge` is sent, and one lost in `RespondToAuthChallenge` counts after it's sent again and answered
  - `RevokeToken` and `GetTokensFromRefreshToken` in between, lost or answered, change nothing
  - a 500 whose body can't be read counts, and one whose body isn't JSON doesn't
  - starting over forgets it
  - the status, headers and JSON of an answer come through, and an error from `fetch` is thrown on unchanged
- [x] 2.3 Build design decision 2 in the new file, `src/signIn/session.ts` and `src/signIn/problems.ts`. Verify that the tests from 2.1 and 2.2 pass, and that every other test in `src/signIn/` and `src/app/account/` passes unchanged

## 3. Checking the whole

- [x] 3.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md` at the top of the repo. Either update them, or confirm that they still match
- [x] 3.2 Run `make coverage` and test what matters among the lines it lists, then verify that `make check` passes
