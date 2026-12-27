# Proposal

## Why

Two bugs can move the user after they save in My Gym:

- **Issue #72:** two taps on Save that are close enough together save the gym twice and go back twice.
- **Issue #81:** the user taps Save and then leaves with Back before the save finishes. When it finishes, the app goes back again. If they've opened Program from Home by then, Program closes.

## What Changes

- Once the gym is being saved, another tap on Save does nothing.
- When the user has already left My Gym, finishing the save no longer moves them. The gym is still saved.
- When they're still in My Gym, it goes back once after saving, or home with nothing to go back to, as it does today.
- If the save fails, My Gym stays open and Save works again, as it does today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `my-gym`: adds that saving twice in a row counts once, that a failed save can be tried again, and that the user can leave while the gym is being saved.

## Impact

`src/app/gym/index.tsx`, with tests in `src/app/gym/index.test.tsx`. A new test helper in `src/testing/press.ts` is also used by one test in `src/app/calibrate/index.test.tsx`. Nothing looks different, no tables change, and there are no new packages.
