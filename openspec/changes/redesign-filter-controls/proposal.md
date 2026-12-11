## Why

The roadmap's last "Fixes to what exists" item: the sideways-scrolling filter pills don't feel intuitive. Two unlabeled rows of 12 muscle groups and 14 equipment types run off the right edge of the screen, so most options are hidden, nothing says which row is which, and once a row is scrolled there's no way to see what's selected.

## What Changes

- The two chip rows are replaced by two buttons under the search field, "Muscles" and "Equipment", each showing what is selected ("Any", "Chest", "Chest, Lats", "Chest +2").
- Tapping a button opens a panel right below it with every option visible at once as chips that wrap onto new lines. One panel is open at a time. Each panel has "Clear" and "Done".
- Muscle groups are listed in the same order as the Program overview's Set counts chips; equipment is listed alphabetically.
- Filtering itself (what matches, the single-group sort and its toggle) is unchanged.

## Capabilities

### Modified Capabilities

- `exercise-calibration`: how the shared muscle group and equipment filters are laid out. The Program Builder picker uses the same component, so it changes with it.

## Impact

`src/components/ExerciseFilterControls.tsx` and its option ordering in `src/data/exerciseOptions.ts`, plus tests that now open a panel before tapping a chip. No storage change and no new packages.
