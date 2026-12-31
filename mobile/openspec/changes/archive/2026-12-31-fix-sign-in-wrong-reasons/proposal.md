# Proposal

## Why

A review of signing in, which is built but not merged, found two failures where the app gives the wrong reason. When Cognito is broken, the app can say there's no connection. And when Cognito's answer to the right password is lost, the app can say that the password is wrong.

## What Changes

- When Cognito answers that it's broken, the app always says that Cognito isn't working right now, even if the answer has no message or is a web page. While choosing a new password, the advice to try the new one first is still shown with it.
- When an answer is lost while signing in, and Cognito then refuses the same request sent again, the app says that there was a connection problem and to try again. It no longer says that the password is wrong, or shows Cognito's words about a sign-in that can't be used.
- A wrong password still says it's wrong, straight away, when every answer arrived.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sign-in`: says when Cognito itself isn't working, which the spec left out, and what the user is told when a refusal comes after a lost answer.

## Impact

- `mobile/src/signIn/`: `problems.ts`, `session.ts`, a small new file, and tests.
- No new packages, settings, permissions or addresses to contact, and nothing more is sent. No screen changes except for which message is shown. Nothing in `backend/` changes.
