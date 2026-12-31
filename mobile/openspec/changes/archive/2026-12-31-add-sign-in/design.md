# Design

## Context

See `proposal.md` for why. What shapes the approach:

- **The app has no networking today.** The user approved it for this change: **calls to Cognito and to our backend, and nothing else.** They also approved **one package from outside Expo, `amazon-cognito-identity-js`, for SRP, as long as it works in Expo Go.** If it turns out not to, stop and ask the user before using anything else. No other package from outside Expo may be added, including `react-native-get-random-values`, which the library's README suggests.
- **SRP** proves that someone knows their password without sending it. The real user pool allows nothing else, and replaces the refresh token each time it's used.
- **Nobody can try this on an iPhone while building.** The change stays in a draft pull request until the user has.
- The repo is public, so the user pool, app client and addresses come from environment variables. They end up inside the app, so none is a secret. The user agreed on the four names in `proposal.md`: don't change them.

### What was tried while planning

In a throwaway copy, with `amazon-cognito-identity-js` 10.1.0, `make local` in `backend/`, Node and a browser:

- The app exports for iOS and for the web with the three packages added, and Jest loads the library with no extra settings.
- In a browser, the exported app signed in as Sam with `USER_PASSWORD_AUTH`, got an ID from the backend, and was still signed in after a reload.
- In Node, with the storage in decision 3: wrong password, unknown email, a new password (too weak, then accepted), a forced refresh, a refused refresh, and signing out all worked. After signing out, nothing was left in storage.
- When saving fails partway through signing in, the library leaves part of the sign-in behind, and in one case someone is signed in although `signIn` threw. `signOut()` cleans up all of these.
- With no connection, `signIn` fails after about a second with `NetworkError`.
- The library accepts any `https://` address as `endpoint`, so the app has to refuse those itself.

Checked before this change: the library's SRP sign-in, refresh with a replaced token and sign-out ran on Hermes 0.12 against a separate SRP server. The maths took about 5 seconds there, and stopped everything for up to 2 at a time.

**Not tried:** an iPhone, Expo Go, the real user pool, and SRP with `expo-crypto`'s own random numbers.

## Goals / Non-Goals

**Goals:** one small module that the rest of the app can later ask who's signed in, and that's easy to test without a network.

**Non-Goals:** sending or syncing anything the user records, signing up, emailed codes, forgotten passwords, Apple or passkeys, using the sign-in anywhere but the Account screen, and an authenticator app as a second step.

## Decisions

### 1. One screen, Account, opened from Home

`src/app/account/index.tsx`, titled "Account": sign in, and see who I'm signed in as. Choosing a new password is a state of this screen, not a screen of its own, because it only makes sense halfway through signing in, and a screen could be opened from a link with nothing behind it.

Home links to it just before Debug tools, since it's rarely needed. The link shows unless the settings are missing. With wrong settings it shows, and the screen says what's wrong. Opened by address without settings, the screen says that signing in isn't set up in this build.

*Ruled out:* a sign-in screen at launch, because the app has to work without it. Putting it in Debug tools, because it isn't one.

### 2. A module, `src/signIn/`, with an `index.ts`

Code outside uses only what the index exports, which a lint rule checks. Suggested files:

| File | Job |
|---|---|
| `settings.ts` | Reads the settings, and says they're missing, wrong or usable |
| `tokenStorage.ts`, `tokenStorage.web.ts` | Secure storage, and its stand-in for a browser |
| `storage.ts` | What storage looks like, and its one error, `StorageFailed` |
| `keptSignIn.ts` | The sign-in as it's saved, and tidying up when saving or removing fails partway |
| `problems.ts` | What the user reads (decision 10) |
| `secureRandom.ts` | Gives the library secure random numbers |
| `backend.ts` | Asks the backend who's signed in |
| `session.ts` | Everything that can happen, as one state with actions |
| `useSignIn.ts` | The state, for a screen |

`session.ts` is a function that makes a session from its settings, storage and `fetch`, so tests can pass their own. The app makes one, the first time it's needed, and never a second: the library shares one refresh between callers only within one `CognitoAuth`, and with refresh tokens that are replaced, two at once could sign the user out. Nothing may touch storage or the network when the module is imported, since the web build runs every screen in Node, and because the app contacts nobody until Account is opened.

The state lives in the module, read with React's `useSyncExternalStore`, not in the screen. So leaving while signing in and coming back shows what's really happening, and a second tap is ignored even before the screen redraws.

*Ruled out:* state in the screen, which is lost when it's left. A provider around the whole app, since only one screen uses it.

### 3. Tokens go in `expo-secure-store`, under fixed names

Pass our own storage as `CognitoAuth`'s **second argument**, not as `tokenStorage`. Then the library uses short fixed names (`accessToken`, `refreshToken`, `signInState` and so on). With `tokenStorage` they contain the username, and secure storage refuses an email's `@`. Wrap it in the library's `createNamespacedStorage` as `signIn.<client ID>`, so a build for another user pool doesn't pick up these tokens. The third argument is `false`: no syncing between tabs.

- Save with `keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY`, so they can't be read while the phone is locked and aren't restored onto another phone. *Ruled out:* `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, which would let a refresh finish just after the phone locks, but leaves tokens readable on a locked phone.
- Turn every error from storage into one kind of our own, such as `StorageFailed`, so it can be told from Cognito's. The library passes it through unchanged.
- `tokenStorage.web.ts` uses the browser's `sessionStorage`, which survives a reload and is gone when the tab closes. Metro only picks `.web.ts` for a browser, so an iPhone build never contains it. It's how `openDatabase.web.ts` works too. Never choose between them with a condition while running.
- **What the library keeps halfway through signing in** (`signInState`) stays in memory, since leaving halfway starts over anyway. So it can't be left behind, and failing to remove it can't spoil a sign-in that worked.
- **A sign-in only counts if `signInDetails` is there as well as `accessToken`.** The library saves it last, so if storage stops working partway and nothing can be removed either, nobody is signed in after a restart.
- In `app.json`, the `expo-secure-store` plugin gets `faceIDPermission: false`, since Face ID isn't used.

Tokens never go in the SQLite database, and neither tokens, passwords nor errors that might quote them are ever logged.

### 4. SRP on a phone, and `USER_PASSWORD_AUTH` only with the stand-in

`USER_PASSWORD_AUTH` sends the password, and Moto can't do SRP. So `session.ts` uses it only when the settings have an endpoint, and `settings.ts` only lets one through when both are true:

- the app runs in a browser (`Platform.OS === 'web'`)
- its host is `localhost`, `127.0.0.1` or `[::1]`, compared exactly after parsing it with `URL`, so `http://127.0.0.1.example.com` and `http://127.0.0.1@example.com` are refused

There's no other setting for it. On a phone any endpoint is refused, because "this computer" would be the phone. The roadmap says it's never set there, so this only stops a mistake.

### 5. Other settings

Empty counts as missing. If any of the three is missing, signing in is off, even if another is wrong. Otherwise they're wrong unless the backend's address is `https://`, or `http://` on this computer, and the user pool looks like `<region>_<letters and numbers>`. The app client has to be letters, numbers and `_`, since it's part of a name in secure storage. Moto's pool IDs are much longer than real ones, so don't check the length. The message names the setting, not its value. Remove a `/` from the end of the backend's address.

Expo puts these in the app only where the code says `process.env.EXPO_PUBLIC_…` in full, so write out all four names. Read them inside a function, which tests can call after changing `process.env`, or with values passed in.

### 6. Secure random numbers come from `expo-crypto`

`secureRandom.ts` sets `globalThis.crypto.getRandomValues` to `expo-crypto`'s `getRandomValues`, only if there isn't one, and keeps anything else already on `crypto`. **Never use its `getRandomBytes`,** which can fall back to `Math.random` in development. If there's still none, the library throws `MissingPolyfill` before sending anything. Don't catch that and carry on.

### 7. The states, and what moves between them

| State | Shows |
|---|---|
| Checking | That it's looking |
| Storage failed | That the phone's secure storage couldn't be read, or that what's left of a sign-in couldn't be removed, and Try again |
| Signed out | Email, password and Sign in, with what went wrong last time, if anything |
| Signing in | The same form, disabled, and an `ActivityIndicator` |
| New password | New password, the same again and Save, with what went wrong |
| Signed in | The ID, that it's asking, or what went wrong with Try again. Always Sign out |

Try again moves Sign out up under the finger, so Sign out does nothing for `DOUBLE_TAP` after it. Otherwise a double tap would sign the user out.

- **Opening the screen** checks again, unless an action is running. That also ends a half-finished new password, which is how leaving starts over.
- **Signing in:** change the state, then wait until the screen has been drawn before calling the library, such as with `requestAnimationFrame` and then `setTimeout`. The maths blocks JavaScript, so otherwise nothing changes for seconds. `ActivityIndicator` keeps moving meanwhile, because iOS draws it.
- **Trim the email,** never the password.
- **After `signIn` or `confirmSignIn`:** `DONE` means signed in. `CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED` means a new password, unless `missingAttributes` isn't empty, which the app can't answer. Everything else is a step the app doesn't have, including `RESET_PASSWORD`.
- **If saving fails while signing in** (`StorageFailed`), call `signOut()` to remove what was saved, then say that it couldn't be saved.
- **Before `signIn`, remove whatever is left** of a sign-in that failed. Nobody is signed in then, and otherwise the library could say that someone already is.
- **Signing out:** the library removes the tokens, sends its `signedOut` event, and only then asks Cognito to cancel, which can take 30 seconds. Move to signed out at the event. If it fails before that, say so and stay signed in: put back what was already removed, so that trying again can still ask Cognito to cancel. If that can't be saved either, it's kept in memory, and after a restart opening the screen finishes removing it. It never says that nobody is signed in while something is left. Don't ask for confirmation, since signing in again undoes it.
- **The email and what went wrong** are kept in memory with the state, so they're still there after choosing a password took too long, or after leaving while signing in. Signing in forgets the email.
- **Every answer from the backend** is ignored if the user signed out, or asked again, since it was asked for. A counter does it.

Keep the form in place from Signed out to Signing in and back, so the email isn't lost. The passwords are only in the form's own state, and go when the form does.

### 8. Telling whether the sign-in has ended

`fetchAuthSession()` renews tokens and saves the replaced refresh token by itself. It reports an ended sign-in in two ways: some errors give no tokens, others throw. Rather than list their names, look at storage: if there was an access token before the call and there's none after it, the sign-in ended. If it threw and the token is still there, the user is still signed in, and the error says why it couldn't be renewed, usually no connection.

If the new tokens can't be saved, such as when the phone was just locked, the old refresh token is already used up. So keep the new ones in memory, use them, and save them the next time they're read. The user stays signed in, and is told if the renewal didn't finish. They're only lost if the app closes before that. A locked phone can't be read either, and the library reads the refresh token again before it saves the new one, so the last one read or saved is kept in memory too, and used when storage can't be read.

After a sign-out, ignore the result altogether: a renewal that was running then gives no tokens, which looks the same as an ended sign-in.

### 9. Asking the backend

`GET /me` with `Authorization: Bearer <access token>` answers `{ "id": "…" }`. Send the access token, not the ID token. The address is different each time, because Expo's `fetch` on an iPhone ignores `no-store`, which is kept for browsers. Give up after 15 seconds. Hosted, it runs on AWS Lambda, so the first request can be slow.

- **200 with an `id` that's text and not empty:** show it. Anything else in a 200 counts as not working.
- **401:** renew once with `forceRefresh`, then ask once more, which fixes a phone whose clock changed. If it's still refused, say that the backend doesn't accept this sign-in, and suggest signing out and in again. Stay signed in.
- **503 or anything else:** the backend isn't working right now. A 503 from ours means it can't check, and isn't a reason to sign in again.
- **No answer:** ask Cognito for the user pool's public keys, `<Cognito's address>/<user pool>/.well-known/jwks.json`, with no token and a 5 second limit. Any answer, even an error, means there's a connection, so the backend isn't running. No answer means there's no connection.

*Ruled out:* `expo-network`, which only says whether the phone has a network, not whether it reaches anything, and is one more package. Asking any other address, because only Cognito and our backend are approved.

The backend only knows an ID, which is a long string of letters and numbers. Show it as it is, and make it selectable. The email would be friendlier, but it would come from Cognito, and the item asks for what the backend says.

### 10. What the user reads

Decide by the error's `name` and `statusCode`:

| Error | Meaning |
|---|---|
| `NotAuthorizedException` with "Incorrect username or password", or `UserNotFoundException` | The email or password is wrong |
| `NotAuthorizedException` while choosing a new password | It took too long: sign in again with the temporary password |
| `InvalidPasswordException`, `PasswordHistoryPolicyViolationException` | Cognito's own message, which says which rule it broke |
| `TooManyRequestsException`, `LimitExceededException`, `TooManyFailedAttemptsException` | Too many tries, so wait a while |
| `NetworkError`, `RequestTimeoutError` | No connection |
| `statusCode` 500 or more | Cognito isn't working right now |
| `SignInException` | A step the app doesn't have |
| `MissingPolyfill`, or `expo-crypto` failing | Can't sign in securely on this phone |
| `StorageFailed` while signing in | It couldn't be saved, so they're not signed in |
| `StorageFailed` while renewing | Reading: the Storage failed state. Saving: it couldn't be saved, and they're still signed in |
| Any other with a `statusCode` | Cognito refused, and its message. This covers a disabled account, an expired temporary password, and "Password attempts exceeded" |
| Anything else | Something went wrong, so try again |

`SignInException` is also what the library throws when no sign-in is in progress. While choosing a new password, treat that one like `NotAuthorizedException`.

### 11. "Clear everything" doesn't sign out

The debug tools promise to clear everything the app has saved, and tokens are now something it saves. The user needs Clear everything whenever a table changes, and wants to sign in only once per phone, so it leaves the sign-in alone. Nothing in `src/data/` changes. The question becomes "Clear everything you've recorded in the app? This can't be undone.", so that it stays true.

*Ruled out:* signing out too, which would make clearing half succeed when one of the two storages fails.

### 12. The form

Email: `keyboardType="email-address"`, `autoCapitalize="none"`, `autoCorrect={false}`, `textContentType="username"`. Password: `secureTextEntry` with `textContentType="password"`, or `"newPassword"` for new ones. The button is disabled until every field has something. Use `keyboardShouldPersistTaps="handled"` and `automaticallyAdjustKeyboardInsets` on the scroll view, as the other forms do, and colors from the theme.

### 13. Tests and pictures

- `__mocks__/expo-secure-store.ts` keeps things in memory, can be made to fail, and refuses the names the real one refuses (anything but letters, numbers, `.`, `-` and `_`). Without it, Jest gives back `undefined`. Jest's stand-in for `expo-crypto` gives zeros, which is enough for tests that never finish SRP.
- A made-up Cognito and backend for tests goes in `src/testing/`, as a `fetch` that's passed in and records every request. Its tokens are made as the tests run, and only need to be decodable, since the app doesn't check signatures. Use `us-east-1_example`, `example` and `@example.com`, which `make secrets` allows.
- A real SRP sign-in can't finish against it. Jest can't load the library's maths either, since it's loaded with `import()`. Test that signing in starts with `USER_SRP_AUTH`, and that the password isn't in any request. Use an endpoint and `platform: 'web'` to test what comes after signing in.
- `make screenshots` builds with made-up settings on this computer, so Account can be opened, and the pictures' browser answers for Cognito and the backend with Playwright's `page.route`. Pass the settings only from there, so `make prototype`, which shares `build`, stays the same.

### 14. Trying it with `make local`

`make local` in `backend/` prints the user pool, the app, the addresses and made-up people. Put them in `mobile/.env`, which Git ignores, with `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000` and `EXPO_PUBLIC_COGNITO_ENDPOINT=http://127.0.0.1:3002`. Then run `npx expo export --platform web --output-dir dist` and `npx expo serve`, and open `/account`. Delete `.env` afterwards, because every build reads it, including the ones `make check` makes. Never copy those IDs into a file that's committed: `make secrets` refuses them.

To see a backend that isn't running, set its address to a port nothing uses. Stopping `make local` stops Cognito's stand-in too, which looks like no connection.

## Risks / Trade-offs

- **It may not work in Expo Go.** → The user tries it before it merges, and is asked before anything else replaces the library.
- **A refresh whose answer is lost signs the user out,** because Cognito may have replaced the token already. → Nothing the app can do fully prevents it. They sign in again, and nothing else is affected.
- **The access token still works after signing out,** until it expires, usually an hour. → The backend's design accepts that for now, and the app removes its copy.
- **iOS keeps secure storage when an app is deleted,** so reinstalling may leave the user signed in. → Signing out first avoids it, and the pull request should say so.
- **`NotAuthorizedException` covers several problems,** told apart by Cognito's wording. → If the wording changes, the user sees Cognito's own message instead of ours, which is still true.

## Where to look

A starting point. Look further than this.

- `src/app/index.tsx` and its test: where the link goes. The comment explains the order.
- `src/app/gym/index.tsx`, `src/app/calibrate/[id].tsx` and `src/app/debug/index.tsx`: how screens here are written, including forms, titles and showing problems.
- `src/exerciseFilters/index.ts` and `lint/rules/modules-through-index.js`: how a module looks.
- `src/data/openDatabase.web.ts`: a stand-in that only a browser gets.
- `src/data/` otherwise, and `src/data/debugData.ts`: shouldn't change. Tokens don't belong in the database.
- `src/app/debug/index.tsx` and its test: `EVERYTHING_WHAT`, and the test that has its words.
- `src/testing/press.ts` and `src/testing/navigation.tsx`: helpers for double taps, and for leaving a screen.
- `__mocks__/expo-sqlite.ts`: what a stand-in for a package looks like.
- `app.json`: `expo install` may add plugins to it.
- `e2e/screens.spec.ts`, `scripts/screenshots.py`, `scripts/prototype.py` and `scripts/pr_screenshots.py`: how pictures are taken, and who else uses `build`. A picture fails if the browser logs an error, which it does for every 4xx answer.
- `design/map.d2`: Account is one box, with an arrow from Home.
- `../backend/openspec/specs/sign-in/spec.md`, `../backend/src/app.ts` and `../backend/local/`: what the backend answers, and what Moto can't do. Nothing there changes.
- `../.gitleaks.toml`: which made-up IDs are allowed.
- In `node_modules/amazon-cognito-identity-js`, `dist/*.d.ts` and the README: version 10 is a rewrite, so examples for version 6 on the web don't apply.
