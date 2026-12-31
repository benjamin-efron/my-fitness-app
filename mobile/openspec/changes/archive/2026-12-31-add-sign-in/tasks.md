# Tasks

`design.md` has the decisions these refer to, and what the user approved. Paths start from `mobile/`.

## 1. Packages

- [x] 1.1 In `mobile/`, run `npx expo install expo-secure-store expo-crypto amazon-cognito-identity-js@10.1.0`, and pin the last one to exactly 10.1.0. Give the `expo-secure-store` plugin in `app.json` `faceIDPermission: false`. Verify that `package.json` has these three and nothing else new, that `make audit` shows no hole that matters here, and that `npx expo export --platform ios --output-dir dist` works.

## 2. Settings, storage and random numbers

- [x] 2.1 In `src/signIn/settings.test.ts`, write these and see them fail, then write `settings.ts` (decisions 4 and 5) until they pass:
  - "is off when any of the three is missing or empty", for each, even with a wrong value in another
  - "is usable with an https backend and a user pool", with a `/` at the end of the address removed
  - "refuses a backend over http, except on this computer"
  - "refuses a backend's address that isn't one", and "refuses a user pool that isn't one"
  - "accepts a user pool as long as Moto's"
  - "accepts a stand-in on this computer in a browser", for `localhost`, `127.0.0.1` and `[::1]`
  - "refuses any stand-in on a phone", including `http://127.0.0.1:3002`
  - "refuses a stand-in elsewhere", for `https://example.com`, `http://127.0.0.1.example.com`, `http://127.0.0.1@example.com` and `http://192.168.1.5:3002`
  - "names the wrong setting, without its value"
- [x] 2.2 Add `__mocks__/expo-secure-store.ts` (decision 13). In `src/signIn/tokenStorage.test.ts`, write "keeps what's saved, only on this phone and only while it's unlocked", "gives nothing for what isn't there" and "says that storage failed, whatever the reason". Then write `tokenStorage.ts` and `tokenStorage.web.ts` until they pass.
- [x] 2.3 In `src/signIn/secureRandom.test.ts`, write "uses expo-crypto when there's nothing", "leaves the one that's there alone" and "keeps the rest of crypto". Then write `secureRandom.ts` until they pass.

## 3. The session

- [x] 3.1 Add a made-up Cognito and backend for tests in `src/testing/` (decision 13). It can answer with tokens, each kind of refusal, a new password step, another step, a replaced refresh token, nothing at all, or only when told to. Verify it by using it in the next task.
- [x] 3.2 In `src/signIn/backend.test.ts`, write these and see them fail, then write `backend.ts` (decision 9) until they pass:
  - "gives the ID the backend answers with", having sent the access token
  - "isn't working when it answers with an error, a 503, a page or no ID"
  - "is refused with a 401"
  - "isn't running when it doesn't answer and Cognito does, even with an error", and the token isn't sent to Cognito
  - "has no connection when neither answers"
  - "gives up on an answer that never comes", with fake timers
- [x] 3.3 In `src/signIn/session.test.ts`, write these about signing in, and see them fail:
  - "signs in and shows the ID from the backend", with the email trimmed and the password not
  - "starts with SRP, and never sends or saves the password", with no endpoint
  - "sends nothing when there are no secure random numbers"
  - "says it's signing in before the library starts"
  - "signs in once when asked twice at once"
  - "says the email or password is wrong", for a wrong password and an unknown email
  - "says what Cognito said when it refuses for another reason", with "User is disabled."
  - "says when there have been too many tries", "when there's no connection" and "when Cognito isn't working"
  - "says when the account needs a step the app doesn't have", for an emailed code, a required reset, and a new password that needs more details
  - "removes everything and says so when the sign-in can't be saved", failing at each thing that's saved, and signing in works afterwards
- [x] 3.4 In the same file, write these about a new password, and see them fail:
  - "asks for a new password, and signs in with it"
  - "says why a new password was refused, and accepts another"
  - "goes back to signing in when it took too long"
  - "starts over when the screen is opened again"
  - "never saves either password"
  - "sets the new password once when asked twice at once", with no error, since the second would look like taking too long
  - "keeps asking for a new password when there's no connection", and accepts one once there is
  - "removes everything and says so when the sign-in can't be saved after choosing a password", and signing in with the new password works afterwards
- [x] 3.5 In the same file, write these about staying signed in and signing out, and see them fail. Make a new session with the same storage to act as a restart:
  - "is still signed in after a restart, without the password"
  - "asks nobody anything until it's opened"
  - "renews with the replaced refresh token the second time"
  - "stays signed in when it can't renew because there's no connection", and works once there is one
  - "stays signed in when it can't renew because Cognito isn't working", with a 500, and works once it does
  - "says it was signed out when Cognito refuses to renew", for `NotAuthorizedException` and `RefreshTokenReuseException`
  - "says it can't read, not that nobody is signed in, when storage can't be read", and is signed in once it can
  - "renews once and asks again when the backend refuses", and "stays signed in when it still refuses"
  - "says it was signed out when the backend refuses and Cognito won't renew"
  - "signs out with no connection, leaving nothing in storage"
  - "is signed out before Cognito has answered", and "asks Cognito to cancel the sign-in"
  - "someone else can sign in while Cognito hasn't answered the sign-out", and is still signed in after it answers or fails
  - "stays signed out when a renewal finishes after signing out", with nothing in storage, and without saying that Cognito ended the sign-in
  - "stays signed in and says so when it can't be removed", and signing out again works
  - "leaves nothing behind when signing out works the second time", with the first try failing at each thing that's removed, such as the refresh token after the access token is gone
  - "ignores an answer about someone who signed out", with someone else signed in since
- [x] 3.6 Write `session.ts`, `useSignIn.ts` and `index.ts` (decisions 2, 3, 7, 8 and 10). Verify that every test from 3.3 to 3.5 passes, and that `make lint` does.

## 4. The screen

- [x] 4.1 In `src/app/account/index.test.tsx`, write these and see them fail:
  - "signs in and shows the ID", with "Account" as the title
  - "can't sign in until both fields have something"
  - "keeps the email after a wrong password"
  - "signs in once on a double tap"
  - "asks for the new password twice, and says when they differ", with nothing sent
  - "shows what's happening after leaving while signing in and coming back"
  - "signs out"
  - "says what went wrong with the backend, and asks again"
  - "says when secure storage can't be read, and tries again", with no form until it can
  - "says which setting is wrong", with no form, and "says that signing in isn't set up" without settings

  Then write `src/app/account/index.tsx` (decisions 1, 7 and 12) until they pass.
- [x] 4.2 In `src/app/index.test.tsx`, add "links to Account, before Debug tools, when signing in is set up" and "links to it when a setting is wrong". Add "contacts nobody and doesn't read the sign-in", with settings and someone signed in. The existing tests cover it being absent without settings. Then add the link and update the comment in `src/app/index.tsx`. Verify that the tests pass.
- [x] 4.3 In `src/app/debug/index.test.tsx`, change the question to "Clear everything you've recorded in the app? This can't be undone.", and add "doesn't sign out when everything is cleared", with something in the stand-in for secure storage that's still there afterwards. Then change `EVERYTHING_WHAT`. Verify that the tests pass, and that the message after clearing still reads well.

## 5. Maps, pictures and docs

- [x] 5.1 Compare the app with the maps in `design/`, following `.claude/skills/maps/SKILL.md`. End with the maps updated or confirmed to still match. Verify with `make build-map`, and look at the PNGs.
- [x] 5.2 Make `scripts/screenshots.py` build with made-up settings, and `scripts/pr_screenshots.py` too (decision 13). In `e2e/screens.spec.ts`, add `account-signed-out`, `account-wrong-password`, `account-new-password`, `account-signed-in` and `account-backend-down`, with answers made by the browser. Let a screen name the browser errors it expects, so a refused sign-in doesn't fail its picture, and any other error still does. Verify with `make screenshots`, and look at these, `home` and the debug ones. If the browser for pictures can't be downloaded, say so.
- [x] 5.3 Update what the docs say, and verify by searching them for "network", "no auth" and "doesn't use it":
  - `../CLAUDE.md`: the app now signs in, and the rest is still local. What needs approval becomes networking beyond signing in, which is only calls to Cognito and our backend.
  - `CLAUDE.md`: the same in "Data & Storage", with tokens in secure storage and everything else in SQLite. Add `src/signIn/` to the structure, the four settings and what they're for, how to try it with `make local` (decision 14), and that `USER_PASSWORD_AUTH` and the browser's storage must never be used on a phone.
  - `../README.md`, the first paragraph of `../backend/CLAUDE.md`, and the context in `openspec/config.yaml`, which says all data stays on the device.

  Leave the roadmaps alone.

## 6. Trying all of it

- [x] 6.1 With `make local` in `backend/` and the app in a browser (decision 14), check each of these, then delete `mobile/.env` and run `make down`: a wrong password, Sam signing in and seeing the ID that `/me` gives him, a reload, signing out, Alex choosing a new password after one that's too weak, a backend that isn't running, and no connection. Look at the requests, and check that nothing is sent before Account is opened, and that only the two local addresses are contacted.
- [x] 6.2 Without any settings, check in a browser that Home has no Account link and the app works as before.
- [x] 6.3 Run `make secrets`, then `make check` at the top of the repo. Verify that both pass.
- [x] 6.4 Report what only the user can check on their iPhone, in Expo Go with the hosted backend, for whoever opens the pull request. Include SRP with the real user pool, how long signing in takes and whether the screen shows it, choosing a password with a temporary one, a wrong password, airplane mode both before and after signing in, still being signed in after closing Expo Go and again after more than an hour, twice, so the replaced refresh token is used, and signing out. Say that none of these were tried.
