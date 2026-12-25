# Proposal

## Why

The user is close to using the app for real, and the exercise data is poor. Barbell Back Squat works quads only indirectly, 59 exercises have no direct muscle group, and shin exercises count as calves. That makes tiers wrong. RepDB's free dataset gets the common lifts right.

## What Changes

- The 856 exercises are replaced by 538 from RepDB, in the same format.
- Lower back work counts as indirect core work, instead of direct upper back.
- Exercise ids change, so calibrations and programs saved before no longer match. The user is fine with starting fresh.
- The README credits RepDB, as its license requires.
- The roadmap gets two items: timed holds, and taking RepDB's data out of the public repo.

## Capabilities

### New Capabilities

- `exercise-list`: what the rest of the app can count on about the built-in exercises. The data never had a spec.

### Modified Capabilities

None.

## Impact

- `data/exercises.json`, and tests for it.
- Sample data for the screenshots and prototypes, which names exercises by id.
- `README.md` and `openspec/roadmap.md`.
- No new packages.
