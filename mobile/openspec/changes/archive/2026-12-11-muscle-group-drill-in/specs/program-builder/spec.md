## MODIFIED Requirements

### Requirement: Program overview

`/program` SHALL read the stored program, and the calibrations of its exercises, each time the screen comes into view, including when the user returns to it from the Weekly Plan editor or the Day Plan, and show one of two states.

- **No program stored**: an empty state with the message "No program yet — build one to get started." and a "Build your program" action that opens `/program/edit`.
- **A program is stored**: a scrollable, read-only summary consisting of the muscle-group tier summary view computed from the program's weekly targets, which opens the muscle group drill-in (see `muscle-group-tiers`) for the stored program when tapped, a "Set counts" section with the muscle-group filtered detail view (see `muscle-group-tiers`) for checking exact set counts, a "Days" section, a "Weekly targets" list with one row per programmed exercise, a "Warmup" section listing each selected warmup exercise's name and instructions in warmup-menu order, and an "Edit program" action that opens `/program/edit`.

The "Days" section SHALL show, when any day has sets, one card per stored day in order, titled "Day N", with that day's total sets and estimated time (see "Day summary") and one line per exercise on the day reading `<name> · <sets> sets` ("1 set" for one), or "Nothing on this day yet." for a day with no sets. When no day has sets it SHALL read "Not split into days yet." When any day has sets and some exercise's sets across days differ from its weekly target, the section SHALL list each such exercise under "These don't add up to their weekly target:" as `<name>: <placed> of <weeklySets> sets placed`. The section SHALL end with a "Plan days" action that opens `/program/days`.

Each exercise row SHALL show the exercise name and the line `<weeklySets> sets/wk · <reps> reps · <weight> lbs · <restSeconds>s rest`, with `—` in place of reps or weight when that value is `null`. Rows on the overview SHALL offer no edit or remove action. Pool and day entries whose `exerciseId` is not in the exercise database SHALL be omitted, so a program whose days hold only such entries reads as not split. A stored program with an empty exercise list still counts as a stored program.

#### Scenario: No program yet

- **WHEN** the user opens `/program` with nothing stored under the program key
- **THEN** the empty state and "Build your program" are shown

#### Scenario: Starting a new program

- **WHEN** the user taps "Build your program"
- **THEN** the app pushes `/program/edit`, which starts with an empty pool

#### Scenario: Existing program

- **WHEN** the user opens `/program` with a stored program of two exercises and two selected warmups
- **THEN** the tier summary, two exercise rows, the two warmup entries, and "Edit program" are shown

#### Scenario: Returning after a save

- **WHEN** the user opens the editor from the overview, changes the program, and saves
- **THEN** the overview shows the saved program, not the one from before the edit

#### Scenario: Checking exact set counts

- **WHEN** the user selects `chest` in the "Set counts" section and chest is at tier 4 with 6 effective sets
- **THEN** a chest bar is shown with "6 effective sets" and "2 to next tier"

#### Scenario: Exercise without reps or weight

- **WHEN** a programmed exercise has `weeklySets` 6, `reps` null, `weight` null, and `restSeconds` 90
- **THEN** its row reads `6 sets/wk · — reps · — lbs · 90s rest`

#### Scenario: Program not split into days

- **WHEN** the stored program has no day with sets
- **THEN** the Days section reads "Not split into days yet." and shows no day cards, and tapping "Plan days" pushes `/program/days`

#### Scenario: Program split into days

- **WHEN** an uncalibrated Bench Press with `weeklySets` 6, `reps` 10, and `restSeconds` 90 has 4 sets on Day 1 and 2 on Day 2
- **THEN** the Day 1 card reads "4 sets · about 10 min" and "Bench Press · 4 sets", the Day 2 card lists "Bench Press · 2 sets", and no mismatch is listed

#### Scenario: Days that don't add up

- **WHEN** Bench Press has `weeklySets` 6 and 4 sets placed across all days
- **THEN** the Days section lists "Bench Press: 4 of 6 sets placed" under "These don't add up to their weekly target:"

#### Scenario: Opening the drill-in from the overview

- **WHEN** the stored program has Bench Press at 6 weekly sets and the user taps the tier summary
- **THEN** the muscle group drill-in opens, and its `chest` row lists "Bench Press · 6 sets/wk"

### Requirement: Weekly Plan editor

`/program/edit` SHALL load the stored program, if any, into an in-memory pool of exercise targets and an in-memory warmup selection; with nothing stored it SHALL start with an empty pool and no warmups selected. The muscle-group tier summary view SHALL stay visible at the top of the editor in every state. Below it, the editor SHALL show exactly one of four views at a time:

- **Pool** (the initial view): an "Add exercise" action, the list of programmed exercises (or "No exercises in your program yet." when empty), the warmup selector, and the Save action.
- **Picker**: the exercise picker.
- **Add form**: the weekly target form for a newly picked exercise.
- **Edit form**: the weekly target form for an exercise already in the pool.

Nothing SHALL be written to storage until Save. Leaving the editor without saving discards all changes.

Tapping the tier summary in any of the four views SHALL open the muscle group drill-in (see `muscle-group-tiers`) for the program as it stands in the editor: the whole in-memory pool, with an entry that is being edited at its last confirmed value, and without the weekly sets typed into an open add or edit form, which are not confirmed yet. The drill-in opens over the editor, so closing it SHALL return to the same view with everything in progress unchanged, including values typed into an open form.

#### Scenario: Editing an existing program

- **WHEN** the editor opens with a stored program
- **THEN** the pool lists that program's exercises with their targets, the warmup selector shows the stored selection, and the tier summary reflects the pool

#### Scenario: New program

- **WHEN** the editor opens with nothing stored
- **THEN** the pool is empty and every muscle group's bar is at tier 1 with no fill

#### Scenario: Checking the program while adding an exercise

- **WHEN** the pool is empty, the add form for Bench Press is open with `4` typed into weekly sets, and the user taps the tier summary
- **THEN** the drill-in's `chest` row reads "Nothing in your program works this yet.", and after Done the add form is still open with `4` in weekly sets and its preview still on the bars

#### Scenario: Checking the program while editing an exercise

- **WHEN** the edit form is open for Bench Press, stored at 6 weekly sets, the user changes weekly sets to `2`, and taps the tier summary
- **THEN** the drill-in's `chest` row lists "Bench Press · 6 sets/wk"

#### Scenario: Checking the program from the picker

- **WHEN** the picker is open and the user taps the tier summary, then Done
- **THEN** the drill-in opened, and after Done the picker is still shown
