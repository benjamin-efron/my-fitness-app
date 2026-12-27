# Proposal

## Why

Calibration opens on a list of hundreds of exercises, with odd ones at the top and a stack of filters above them. But there are two reasons to come here: covering every muscle group when first starting, and later adding an exercise or two, often to work a group directly that's only been worked indirectly. Both start from a muscle group.

## What Changes

- Calibration opens on the 12 muscle groups, each with how many calibrated exercises work it directly and indirectly. Coverage no longer has a screen of its own.
- Indirect work counts as covering a group. Only groups that nothing works are set apart.
- A muscle group has two tabs: exercises not calibrated yet, and calibrated ones with their last result.
- New filters, built so any list of exercises can use them. The gym's equipment shows as labels the user can remove or add back, and several muscle groups now means exercises that work all of them.
- The rating is called Enjoyment, and says what it means.
- Exercises done without weights can be calibrated without one.
- Saving while the stopwatch runs saves its time (#27).
- The last result shows on exercises in Program's picker too.

Not included: moving Program's picker to the new filters, which is on the roadmap, and a better order for exercises. Until the first is done, "My gym" works differently in the two places.

## Capabilities

### New Capabilities

- `exercise-filters`: narrowing a list of exercises by name, muscle group and equipment

### Modified Capabilities

- `exercise-calibration`: starts from muscle groups, counts indirect work as coverage, shows last results, and needs no weight for some exercises. Its filters move to `exercise-filters`
- `my-gym`: "My gym only" is now only in Program's picker
- `program-builder`: the picker's filters are described there, since they no longer match Calibration's, and a calibration with no weight leaves the target's weight blank

## Impact

- `src/app/calibrate/`: the first screen is rebuilt, a muscle group's screen is added, and the form changes
- `src/exerciseFilters/`: new
- `src/muscleGroupTiers/`: the coverage summary and sheet are deleted
- Exercise cards and Program's day summary
- Saved calibrations: weight can be missing. Existing ones still work, and their ratings stay as they are
- `design/map.d2` and the pictures in `e2e/`
- `openspec/roadmap.md`: adds "Shared filters in Program's exercise picker" and removes "Partly covered muscle groups"
