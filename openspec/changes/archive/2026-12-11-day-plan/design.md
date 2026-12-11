## Context

The roadmap marks Day Plan "Delegate" and points at the archived design (`.archive/specs/20260720-program-builder-weekly-plan/spec.md`, section 2b and "Reconciling Weekly Plan and Day Plan") as a strong starting point, not a contract. That design keeps the weekly target as the one authoritative number and stores days as a separate list that places sets against it. This change follows it on storage, the time model and the effort breakdown, and departs from it where noted below.

## Goals / Non-Goals

**Goals:** place weekly sets on numbered days by hand; show and fix mismatches with the weekly target; size up each day; show the days on the overview.

**Non-Goals:** automatic splitting, tying days to weekdays, naming or reordering days, per-day tier bars, and anything the Workout Tracker will do.

## Decisions

### A separate screen, not a tab inside the Weekly Plan editor

The Weekly Plan editor already switches between four views under a pinned tier summary, and its forms use the keyboard. Day Plan is a different job with no typing, so it gets its own route, `/program/days`, opened from the overview. Each screen has its own Save. Alternative considered: one editor with a Weekly / Days toggle and one Save. Rejected because it would grow the most complex screen in the app, and the user rarely changes both at once.

### Steppers on a selected day, not a grid

Pick a day from a row of buttons, then + and − per exercise. A grid of exercises × days would show everything at once but is too wide for a phone past three days. Steppers keep the keyboard away entirely, which the roadmap asks for ("Prefer a tap over typing").

### Show mismatches, never block Save

The archived design blocked Save until every exercise's days matched its weekly target. The roadmap only asks to show where they don't add up, with a quick way to change the target. Blocking would also trap the Weekly Plan editor: raising a target would make the program unsaveable until the user went to place the new sets. So a mismatch is shown in the Day Plan row, and on the overview, and either side can be saved at any time. "Make weekly target N" is the archived "sync to weekly" shortcut. There is still no shortcut the other way, since placing sets is the user's call.

### Weekly Plan edits leave days alone, except removals

Changing a target in the Weekly Plan editor doesn't touch any day; the difference shows up as a mismatch. Removing an exercise takes it off every day, as the archived design says, since sets of an exercise that isn't in the program can't be reconciled.

### Days stored only once something is placed

A program never split opens with 3 empty days to start from. Saving without placing anything stores `days: []`, so "not split yet" stays an honest state on the overview instead of three empty cards.

### No stable day id

The archived shape gave each day an `id` for reordering. There is no reordering here, so days are keyed by position. Adding an id later is a compatible change.

### Time and effort

Time mostly follows the archived model: reps × 3/4/5 seconds by bucket (4 with no calibration), 10 reps when the target has none, plus rest. One change: the archived design used a precise calibration time as the time per set, but that time is for the calibration set, which ran to failure at more reps than a working set (targets are about 72% of them). So a precise time is turned into seconds per rep and scaled to the target's reps. It's flagged as a rough guess unless it comes from a precise time and the target has reps. Rounded to 5 minutes, since the inputs are rough. Effort is a count per thumbs rating, with uncalibrated exercises counted separately, as archived. The per-muscle-group "fraction of the weekly total" from the archived design is left out to keep the card short: the direct and indirect counts already tell where a muscle's sets land.

### Old saved programs

`days` is new and required in the type. `getProgram()` reads a program without it as not split, and drops day entries that can't be right (unknown exercise, repeat within a day, non-positive sets), so bad data can't crash a screen.

## Risks / Trade-offs

- Two Saves (Weekly Plan and Day Plan) mean edits on one screen are lost if the user leaves without saving, same as the Weekly Plan editor today.
- The time estimate is only as good as calibration. It's labelled "about" and names the exercises that are rough guesses.
- The effort scale's meaning comes from the calibration form's thumbs (1 is two thumbs down, 5 two thumbs up). The day summary shows those same labels rather than reinterpreting them.
