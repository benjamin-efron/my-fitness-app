## Why

The roadmap's next feature, My Gym: "Record what equipment is available, and use it to narrow exercise lists to what can actually be done." The exercise database has 856 exercises across 14 kinds of equipment, and today the only way to hide what can't be done is the Equipment filter, which has to be set again every time a list opens.

## What Changes

- A new "My Gym" link on the home screen, last in the list, opens `/gym`.
- `/gym` lists every kind of equipment in the exercise database as a row to tick, except the two that need no gear ("Bodyweight" and "No equipment"), which are always included and say so. "Select all" and "Clear all" make a full gym or an empty one in one tap. "Save my gym" saves the ticked equipment on the phone and goes back.
- Once a gym is saved, the `/calibrate` list and the Program Builder's exercise picker show a "My gym only" switch under the search field, on by default, which narrows the list to exercises the gym can do. Turning it off shows everything. The Equipment filter still works within it.
- Until a gym is saved, nothing changes: no switch, no narrowing.
- The gym only narrows what lists offer. The program, its days, workouts, calibrations and the coverage summary are never changed or narrowed by it.

## Capabilities

### New Capabilities

- `my-gym`: the home screen link, the `/gym` screen, the saved gym, and the "My gym only" narrowing of the exercise lists.

### Modified Capabilities

- `exercise-calibration`: "My gym only" joins the filters that combine on `/calibrate`, and showing a group from the coverage sheet leaves it as it was. The out-of-scope line about My Gym is replaced.
- `program-builder`: the exercise picker gets the "My gym only" switch.
- `history`: the home screen's links now end with "My Gym".

## Impact

Adds `src/data/gym.ts`, `src/data/gymStorage.ts` and `src/app/gym/index.tsx`, with tests. Small changes to `src/data/exerciseFilters.ts` (a `gymOnly` filter and an optional set of available equipment), `src/data/exerciseOptions.ts`, `ExerciseFilterControls`, `ExercisePicker`, `/calibrate` and the home screen. Adds one new storage key, `gym`; no existing key changes. Adds My Gym screens and sample data to `e2e/`. No new packages.
