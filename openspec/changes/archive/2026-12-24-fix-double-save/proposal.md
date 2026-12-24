# Proposal

## Why

Issue #28: two quick taps on Save in the calibration form save the calibration twice and go back twice, which may skip past the screen the user came from.

## What Changes

- Once a calibration is being saved, or has been, another tap on Save does nothing.
- If the save fails, the form stays open as it was and Save works again, as it does today.

The issue also names the weekly plan editor. That screen is gone, and the one that replaced it already ignores a second tap.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exercise-calibration`: adds that finishing a calibration saves it once, and that a failed save can be tried again.

## Impact

`src/app/calibrate/[id].tsx`, with tests in `src/app/calibrate/[id].test.tsx`. Nothing looks different, no tables change, and there are no new packages.
