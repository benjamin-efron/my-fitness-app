# Proposal

## Why

The backend can tell who's signed in, but the app has no way to sign in, so nothing can be built on it yet. This adds the app's half: signing in on the phone with an email and a password, and seeing that the backend knows who it is.

## What Changes

- A new Account screen, opened from Home, to sign in, see who's signed in, and sign out.
- Someone signing in with a temporary password chooses their own.
- They stay signed in on that phone until they sign out or Cognito ends it.
- When something fails, the screen says what: a wrong email or password, no connection, a backend that isn't running, or a step the app doesn't have.
- The app's first networking: only to Cognito and our backend, and only for this. The user approved it.
- Without its settings, the app works as it does today and doesn't offer signing in.
- "Clear everything" in the debug tools leaves the user signed in, and its question says what it clears.

There's no signing up, emailed codes or resetting a forgotten password.

## Capabilities

### New Capabilities

- `sign-in`: signing in with an email and a password, staying signed in, seeing who the backend says it is, and signing out. It includes what's behind the screen: how the sign-in is kept and renewed, what's sent and to whom, and which settings are refused.

### Modified Capabilities

- `debug-tools`: clearing everything clears all that's recorded, and doesn't sign anyone out.

## Impact

- **Code:** a new module, `mobile/src/signIn/`, and a new screen, `mobile/src/app/account/`. Home gets a link, and the debug tools' question gets new words.
- **Packages:** `amazon-cognito-identity-js` 10.1.0, the one package from outside Expo that the user approved, and `expo-secure-store` and `expo-crypto` from Expo.
- **Settings:** `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_COGNITO_USER_POOL_ID`, `EXPO_PUBLIC_COGNITO_CLIENT_ID`, and `EXPO_PUBLIC_COGNITO_ENDPOINT` for testing only.
- **Docs, map and pictures:** the `CLAUDE.md` files, `README.md`, `mobile/design/map.d2`, and the screenshots.
- **Backend:** no code changes.
- **Merging:** it stays a draft pull request until the user has tried it on their iPhone.
