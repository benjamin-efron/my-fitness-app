## 1. Fix

- [x] 1.1 `getCalibration` reads anything unreadable or misshapen as `null`
- [x] 1.2 The debug screen uses the same check to count damaged calibrations

## 2. Checks

- [x] 2.1 Unit tests for each kind of damage, for reading several at once, and for calibrating again
- [x] 2.2 The calibration list and the exercise picker each list every exercise with one damaged calibration saved
