# Proposal

## Why

Issue #82: when the calibration form is opened from a link, with no screen behind it, Save saves but leaves the user on the form, as if nothing happened. Changing something and tapping Save again does nothing, so that change is lost.

## What Changes

- With no screen to go back to, saving a calibration goes to Calibration.
- With a screen to go back to, or once the user has already left the form, everything is as it is today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The lines it rewrites, in `handleSave`, belong to `exercise-calibration`, and every requirement there stays true. Which screen comes after another isn't something our specs say: `program-builder` and `my-gym` don't mention where their forms go in the same case either. So `.openspec.yaml` sets `skip_specs`.

## Impact

`src/app/calibrate/[id].tsx`, with a test in `src/app/calibrate/index.test.tsx` and a change to the router mock in `src/app/calibrate/[id].test.tsx`. No tables change, and there are no new packages.
