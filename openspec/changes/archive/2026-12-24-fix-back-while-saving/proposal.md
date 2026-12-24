# Proposal

## Why

Issue #71: tap Save in the calibration form, then leave with Back before the save finishes. When it finishes, the form goes back again, so the user ends up two screens back.

## What Changes

- When the user has already left the calibration form, finishing the save no longer moves them. The calibration is still saved.
- When they're still on the form, it goes back once after saving, as it does today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exercise-calibration`: adds that the user can leave while a calibration is being saved.

## Impact

`src/app/calibrate/[id].tsx`, with tests in `src/app/calibrate/index.test.tsx` and a change to the router mock in `src/app/calibrate/[id].test.tsx`. Nothing looks different, no tables change, and there are no new packages.
