# Design

## Context

See proposal.md for why. The user settled the layout with a prototype: Calibration lists the 12 muscle groups, and a muscle group has "Not calibrated" and "Calibrated" tabs like Program's, opening on the first.

Calibration and Program's picker share `ExerciseFilterControls` and `src/data/exerciseFilters.ts` today, and each loads the gym and calibrations itself.

## Goals / Non-Goals

**Goals:** filters any list of exercises can use without copying how they're loaded, matched or drawn.

**Non-Goals:**

- Moving Program's picker to them. The old filters stay, used only by the picker, until that roadmap item is done
- Ordering exercises better
- Renaming saved data

## Decisions

**The filters are one module, `src/exerciseFilters/`,** which other code imports only through its index, as with `src/muscleGroupTiers/`. It holds the matching rules, the loading of the gym, the labels, and the Filters sheet. A screen gives it exercises and gets back the ones left. The muscle group a screen is about is passed in, and is never shown as a removable label.

**The gym is just equipment that's chosen to begin with,** not a filter of its own. "+ My gym" adds whatever is missing, and shows only when something is. This works because every exercise in the data uses exactly one kind of equipment.

**Chosen equipment is kept in memory while Calibration is open,** outside any one screen, since each muscle group is a new screen. Opening Calibration resets it to the gym. Other muscle groups are kept by the muscle group's own screen.

**Changing a filter goes back to the top of the list.** A list that shrinks while scrolled far down may be why #18 showed no exercises. That's a guess, so the issue stays open until the user has used this for a while.

**A muscle group is its own route,** `src/app/calibrate/group/[group].tsx`, as in Program. The form is opened from there or from search, and Save returns to whichever it was.

**After saving, the muscle group stays on "Not calibrated",** so the user can do several in a row. The count on the other tab goes up.

**Saved weight can be `null`.** Older calibrations have 0 where the user had nothing to enter, so 0 is read as no weight. The saved rating keeps its old name, `effort`, since renaming it would mean converting what's saved. Only what the user sees changes.

**The exercise card shows the last result in place of its "Calibrated" badge,** so Calibration and Program's picker both get it. One function writes results as text, such as "12 reps at 135 lbs 👍".

**The three Calibration screens get real titles:** "Calibration", the muscle group's name, and "Calibrate". Other screens wait for the roadmap's "Screen titles".

## Risks / Trade-offs

- [Two sets of filters in the app for now, with "My gym" working differently] → The next change on the roadmap removes the old ones, and the specs describe both until then.
- [A gym with a lot of equipment fills several rows with labels] → Accepted for now. The fix would be a single "My gym" label that opens the filters.
- [It may not be clear that a calibration was saved, since the exercise leaves the list] → The user checks this on their iPhone.
- [Few exercises list forearms or core as indirect, so those groups may stay uncovered longer than they should] → The data is #48.
