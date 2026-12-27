## Why

The roadmap's "Fixes to what exists" section lists problems with screens that already work: an exercise can be added to a program twice, the overview can show the old program after a save, the exercise picker has no cancel or search, muscle names show as raw ids, the keyboard covers the calibration notes field, and the tier detail view is built but never shown.

## What Changes

- The program pool holds at most one entry per exercise: the picker marks exercises already in the program, picking one opens its edit form, confirming replaces instead of appending, and stored programs with repeats are cleaned up on load.
- Saving the program goes back to the overview, which reloads every time it comes into view.
- The exercise picker gets a Cancel action and the calibration list's search, muscle group and equipment filters, through one shared component.
- Muscle and equipment ids are shown as readable names everywhere.
- The calibration form gets a "Done" keyboard toolbar and scrolls fields above the keyboard.
- The Program overview shows the muscle-group detail view in a "Set counts" section.

The roadmap item about replacing the sideways-scrolling filter pills is not part of this change.

## Capabilities

### Modified Capabilities

- `program-builder`: overview reloads and shows set counts; picker search, filters, cancel and no duplicates; save goes back; storage drops repeats.
- `exercise-calibration`: readable names; keyboard toolbar on the calibration form.
- `muscle-group-tiers`: detail view mounted on the overview, with readable labels.

## Impact

Code in `src/app/program`, `src/app/calibrate`, `src/components` and `src/data`; no new packages and no storage format change.
