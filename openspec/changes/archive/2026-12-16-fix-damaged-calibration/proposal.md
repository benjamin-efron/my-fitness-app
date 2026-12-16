## Why

Issue #26: if one saved calibration can't be read, the calibration list and the Program Builder's exercise picker show no exercises at all. Reading the damaged save throws, and both lists wait on every exercise's calibration before showing anything.

## What Changes

- A saved calibration that can't be read, or is missing something the app needs, reads as not calibrated. The exercise stays listed without a Calibrated badge, and calibrating it again replaces the damaged save.
- The debug screen counts the same calibrations as damaged that the rest of the app ignores.

## Capabilities

### Modified Capabilities

- `exercise-calibration`: damaged calibrations are ignored instead of emptying the lists.

## Impact

`src/data/calibrationStorage.ts` and `src/data/debugData.ts`. No new packages and no change to what's saved.
