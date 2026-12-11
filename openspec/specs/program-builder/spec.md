# program-builder Specification

## Purpose

Turns exercises from the exercise database into one standing weekly program. Today this is the Weekly Plan: the user decides which exercises are in the program and how many sets per week each gets, with reps, weight, and rest per exercise, while the muscle-group tier visualization (see `muscle-group-tiers`) updates live. The program also carries a single warmup routine chosen from a fixed menu. Calibration (see `exercise-calibration`) is a data source, not a gate: a calibrated exercise gets its reps and weight pre-filled, and an uncalibrated one can still be added. The Day Plan then splits those weekly sets by hand across numbered days (Day 1, Day 2, and so on), shows where an exercise's days don't add up to its weekly target, and sums each day up: total sets, sets per muscle group, estimated time, and mental effort. This capability covers the overview at `/program`, the Weekly Plan editor at `/program/edit`, the Day Plan at `/program/days`, the stored program, and the warmup exercise data.

Out of scope, and constraining future changes until a change says otherwise:

- One active program only. No named, saved, or historical programs.
- No draft or in-progress save. Edits live in memory until Save.
- No movement pattern tracking (squat, hinge, push, pull, and so on). Muscle groups only.
- Days are numbered, not tied to days of the week, and have no names, types, or order beyond their number. Nothing places sets on days automatically.
- A mismatch between an exercise's days and its weekly target is shown, never blocked. Either side can be saved while they disagree.
- No supersets or other exercise grouping.
- No goal-driven auto-targeting or exercise recommendation. The user picks exercises and set counts directly.
- No low/standard/high effort week preview, and no set ranges (min/max, core/reach). A program is fixed weekly targets.
- No workout execution. Logging performed sets, reps and weight belongs to `workout-tracker`, which copies a day's plan when a workout starts.
- No weight re-suggestion from logged workouts. Weight is pre-filled only from calibration.
- Rest is editable at program-build time only.
- Warmup exercises are not calibrated, do not count toward muscle-group tiers, and are not selectable as program exercises.
- iOS only.

## Requirements

### Requirement: Home screen entry to Program Builder

The home screen (`/`) SHALL show a "Program Builder" link, alongside the Exercise Calibration link, that navigates to `/program`.

#### Scenario: Opening Program Builder

- **WHEN** the user taps "Program Builder" on the home screen
- **THEN** the app navigates to `/program`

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

`/program/edit` SHALL load the stored program, if any, into an in-memory pool of exercise targets and an in-memory warmup selection; with nothing stored it SHALL start with an empty pool and no warmups selected. The editor SHALL show exactly one of five views at a time:

- **Pool** (the initial view): an "Add exercise" action, the list of programmed exercises (or "No exercises in your program yet." when empty), the Warmup section (see "Warmup routine selection"), and the Save action.
- **Picker**: the exercise picker.
- **Add form**: the weekly target form for a newly picked exercise.
- **Edit form**: the weekly target form for an exercise already in the pool.
- **Warmups**: the warmup page (see "Warmup routine selection").

The muscle-group tier summary view SHALL stay visible at the top of the editor in every view except the warmup page, since warmups don't count toward tiers.

Nothing SHALL be written to storage until Save. Leaving the editor without saving discards all changes.

Tapping the tier summary in any view that shows it SHALL open the muscle group drill-in (see `muscle-group-tiers`) for the program as it stands in the editor: the whole in-memory pool, with an entry that is being edited at its last confirmed value, and without the weekly sets typed into an open add or edit form, which are not confirmed yet. The drill-in opens over the editor, so closing it SHALL return to the same view with everything in progress unchanged, including values typed into an open form.

#### Scenario: Editing an existing program

- **WHEN** the editor opens with a stored program
- **THEN** the pool lists that program's exercises with their targets, the Warmup section lists the stored warmups, and the tier summary reflects the pool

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

### Requirement: Exercise picker

Tapping "Add exercise" SHALL open a picker listing every exercise in the exercise database, in database order, using the same exercise cards as the calibration list including the "Calibrated" badge. The picker SHALL offer the same search field, muscle group filter (with its target muscle group sort), equipment filter and, while a gym is saved, "My gym only" switch (see `my-gym`) as the calibration list (see `exercise-calibration`), built from the same shared component and filtering code so the two stay alike; in the picker each half of the target sort keeps database order. It SHALL also offer a "Calibrated only" toggle, off by default, that narrows the list to exercises with a stored calibration result. All filters start cleared each time the picker opens, with "My gym only" on, and are never saved. Every listed exercise SHALL be selectable whether or not it is calibrated and whatever the filters' state.

The pool SHALL hold at most one entry per exercise. Exercises already in the pool SHALL show an "In program" badge on their card. Selecting an exercise that is not in the pool opens the add form for it; selecting one that is already in the pool opens the edit form for its existing entry instead.

A "Cancel" action SHALL close the picker and return to the pool view with the pool unchanged.

#### Scenario: Default list

- **WHEN** the picker opens
- **THEN** both calibrated and uncalibrated exercises are listed and "Calibrated only" is off

#### Scenario: Calibrated only

- **WHEN** the user turns "Calibrated only" on
- **THEN** only exercises with a stored calibration result remain listed

#### Scenario: Selecting an uncalibrated exercise

- **WHEN** the user taps an uncalibrated exercise
- **THEN** the add form opens for that exercise

#### Scenario: Searching and filtering

- **WHEN** the user types a name into the picker's search field, or selects a muscle group or equipment chip
- **THEN** the list narrows exactly as the calibration list would

#### Scenario: Selecting an exercise already in the program

- **WHEN** the pool has Bench Press at 6 weekly sets and the user picks Bench Press, which shows "In program", changes weekly sets to 3, and confirms
- **THEN** the edit form opened with `6`, and the pool still has one Bench Press entry, now at 3 weekly sets

#### Scenario: Cancelling the picker

- **WHEN** the user taps Cancel in the picker
- **THEN** the pool view is shown and the pool is unchanged

#### Scenario: Narrowed to my gym

- **WHEN** a gym is saved that lacks an exercise's equipment, and the picker opens
- **THEN** "My gym only" is on and that exercise is not listed until it is turned off

### Requirement: Weekly target form and pre-fill

The weekly target form SHALL show the exercise name and four numeric fields: **Weekly sets** (total sets per week for the exercise), **Reps**, **Weight (lbs)**, and **Rest (seconds)**, with Cancel and Confirm actions. When adding a new exercise the fields SHALL start as follows:

- **Weekly sets**: blank.
- **Reps**: `round(repsCompleted × 0.725)` from the exercise's stored calibration result if it has one (the midpoint of the 70 to 75 percent of max reps working target from `research/02-primitive-candidates.md`), otherwise blank.
- **Weight**: the calibration result's `weightUsed` if it has one, otherwise blank.
- **Rest**: `90`, regardless of calibration.

All four fields remain editable after pre-fill. Because the numeric keyboards have no return key, the form SHALL provide a "Done" keyboard toolbar that dismisses the keyboard.

#### Scenario: Calibrated exercise

- **WHEN** the add form opens for an exercise calibrated at 12 reps and 135 lbs
- **THEN** reps is pre-filled with `9`, weight with `135`, rest with `90`, and weekly sets is blank

#### Scenario: Uncalibrated exercise

- **WHEN** the add form opens for an exercise with no calibration result
- **THEN** reps and weight are blank and rest is `90`

#### Scenario: Dismissing the keyboard

- **WHEN** the user taps "Done" on the keyboard toolbar
- **THEN** the keyboard is dismissed

### Requirement: Editor scrolling and closing the keyboard

Below the tier summary, which stays pinned at the top, the editor's pool view, add form and edit form SHALL scroll as one page, so that Save at the bottom of a long pool can always be reached and the summary's live overlay stays in view while typing. The picker view SHALL NOT be inside that scrolling page, because its exercise list scrolls on its own.

While a field in the add or edit form has the keyboard open, the keyboard SHALL close when the user taps the Done keyboard toolbar, taps anywhere on the page that isn't a button or field, or drags the page. Closing the keyboard SHALL NOT depend on the toolbar alone. A tap on a button such as Confirm SHALL act on the first tap even while the keyboard is open. The keyboard's height SHALL be added to the scrollable area, so the form's Confirm and Cancel can be scrolled into view above the keyboard.

#### Scenario: Long program

- **WHEN** the pool and the chosen warmups are taller than the screen
- **THEN** the user can scroll down to Save

#### Scenario: Tapping outside the fields

- **WHEN** the keyboard is open for Weekly sets and the user taps the form's background
- **THEN** the keyboard closes

#### Scenario: Dragging the page

- **WHEN** the keyboard is open and the user drags the page
- **THEN** the keyboard closes

#### Scenario: Confirming with the keyboard open

- **WHEN** the keyboard is open and the user taps Confirm
- **THEN** the target is confirmed on that first tap

#### Scenario: Picker

- **WHEN** the picker is open
- **THEN** its exercise list scrolls on its own and is not inside the editor's scrolling page

### Requirement: Confirming a weekly target

Confirm SHALL commit the target only when weekly sets parses as a number greater than 0; otherwise pressing Confirm SHALL do nothing and the form stays open. On a successful confirm:

- Blank or non-numeric reps and weight SHALL be stored as `null`, not zero.
- Blank or non-numeric rest SHALL be stored as `90`.
- In the add form, the target SHALL be appended to the end of the pool, unless the pool already has an entry for that exercise, in which case that entry SHALL be replaced in place. A confirm SHALL never leave two entries with the same `exerciseId`.
- The editor returns to the pool view.

Cancel SHALL discard the form's values, leave the pool unchanged, and return to the pool view.

#### Scenario: Confirming an add

- **WHEN** the user enters 6 weekly sets, 8 reps, 100 lbs, keeps rest at 90, and taps Confirm
- **THEN** the pool gains `{ exerciseId, weeklySets: 6, reps: 8, weight: 100, restSeconds: 90 }` as its last entry and the pool view is shown

#### Scenario: No weekly sets entered

- **WHEN** the user taps Confirm with the weekly sets field blank
- **THEN** nothing is added and the form stays open

#### Scenario: Reps and weight left blank

- **WHEN** the user confirms with 4 weekly sets and blank reps and weight
- **THEN** the target is stored with `reps: null` and `weight: null`

#### Scenario: Cancelling an add

- **WHEN** the user taps Cancel in the add form
- **THEN** the pool is unchanged and the pool view is shown

### Requirement: Live tier preview while entering a target

While the add form or edit form is open, the tier summary SHALL show a proposal overlay (see `muscle-group-tiers`) on every muscle group the exercise works, primary and secondary, computed from the number currently in the weekly sets field and updated on every change to it. A blank or non-numeric field counts as 0. Reps, weight, and rest SHALL NOT affect the preview. The overlay SHALL disappear as soon as the form is confirmed or cancelled; after a confirm the solid bars reflect the new pool, and after a cancel they are as they were before.

#### Scenario: Typing a weekly set count

- **WHEN** the user types `4` into weekly sets for an exercise with primary muscle `chest` and secondary muscle `triceps`
- **THEN** the `chest` and `triceps` bars each show a hatched extension and no other bar does

#### Scenario: Clearing the field

- **WHEN** the user clears the weekly sets field
- **THEN** no hatched extension is shown

#### Scenario: Cancelling

- **WHEN** the user cancels the form
- **THEN** the overlay is removed and the bars match the pool as it was before the form opened

### Requirement: Editing a programmed exercise

Tapping an exercise row in the pool SHALL open the edit form with all four fields pre-filled from that pool entry's current values; calibration SHALL NOT be consulted. While the edit form is open, the solid tier bars SHALL be computed from the pool without that entry, and the proposal overlay SHALL represent the entry's full in-progress weekly sets (starting at its current value), so that its contribution is not counted twice. Confirm follows the same validity rule as adding and SHALL replace the entry in place, keeping its position, without creating a duplicate. The weekly target may be raised or lowered freely. Cancel SHALL leave the entry untouched.

#### Scenario: Opening an edit

- **WHEN** the user taps the row for an exercise stored with 6 weekly sets, 8 reps, 100 lbs, and 120 seconds rest
- **THEN** the form shows `6`, `8`, `100`, and `120`

#### Scenario: Preview while editing

- **WHEN** the edit form is open for an exercise at 6 weekly sets that is the only contributor to `chest`
- **THEN** the `chest` solid fill is empty and its hatched extension represents 6 sets

#### Scenario: Confirming a change

- **WHEN** the user changes weekly sets from 6 to 4 and taps Confirm
- **THEN** that pool entry has `weeklySets: 4`, its position is unchanged, and the pool has the same number of entries

#### Scenario: Cancelling an edit

- **WHEN** the user changes a value and taps Cancel
- **THEN** the pool entry keeps its original values

### Requirement: Removing a programmed exercise

Each exercise row in the pool SHALL have a "Remove" action that removes that exercise from the pool immediately, and the tier summary SHALL update to reflect the smaller pool.

#### Scenario: Removing an exercise

- **WHEN** the user taps Remove on an exercise's row
- **THEN** the row disappears and the tier bars no longer include its sets

### Requirement: Warmup routine selection

Warmups are chosen on their own page, kept apart from the program's exercises so it's clear which warmups are in the program.

The pool view SHALL include a "Warmup" section, below the programmed exercises, that lists only the chosen warmups by name in warmup-menu order, or reads "No warmup chosen yet." when none are chosen. The section SHALL end with an action that opens the warmup page, labeled "Choose warmups" when none are chosen and "Change warmups" otherwise. The pool view SHALL NOT show warmups that aren't chosen.

The warmup page SHALL be titled "Choose warmups" and list every warmup exercise from the warmup menu, each showing its name and its fixed instructions with an on/off toggle that starts at the current selection. The user may select any number of them. The program has a single warmup routine. Warmup exercises SHALL have no sets, reps, weight, or rest entry; their instructions are static copy. A "Done" action SHALL return to the pool view. The page SHALL scroll when it is taller than the screen.

Opening the warmup page, changing warmups and returning SHALL leave the pool, and any changes to it not yet saved, as they were. Warmup changes, like pool changes, are kept in memory until Save.

#### Scenario: Selecting warmups

- **WHEN** the user opens the warmup page and turns on "Cat-Cow" and "Arm Circles"
- **THEN** the in-memory warmup selection is `cat_cow` and `arm_circles`

#### Scenario: Deselecting a warmup

- **WHEN** the user turns a selected warmup back off
- **THEN** it is removed from the selection

#### Scenario: Stored selection restored

- **WHEN** the editor opens with a stored program whose warmups include `hip_circles`
- **THEN** the Warmup section lists "Hip Circles / Leg Swings", its action reads "Change warmups", and on the warmup page, which scrolls on its own without the muscle group bars, the "Hip Circles / Leg Swings" toggle is on

#### Scenario: No warmups chosen

- **WHEN** the editor opens with no warmups chosen
- **THEN** the Warmup section reads "No warmup chosen yet.", its action reads "Choose warmups", and no warmup toggle is shown in the pool view

#### Scenario: Chosen warmups in menu order

- **WHEN** the user turns on "Cat-Cow" and then "Arm Circles" and taps Done
- **THEN** the Warmup section lists "Arm Circles" before "Cat-Cow"

#### Scenario: Unsaved exercises kept

- **WHEN** the user adds Bench Press to the pool, then opens the warmup page, turns on "Cat-Cow", and taps Done
- **THEN** Bench Press is still in the pool, "Cat-Cow" is listed in the Warmup section, and Save stores both

### Requirement: Saving the program

The Save action SHALL always be enabled and SHALL apply no validation. Saving SHALL persist the current pool and warmup selection as the single stored program, replacing any previous one, and then return to the overview: by going back to the screen under the editor when there is one (normally the overview that opened it, which then reloads), or, when the editor was opened directly with nothing under it, by replacing the editor route with `/program`. Going back rather than replacing keeps a stale copy of the overview from being left in the navigation history. An empty pool with no warmups is a valid program to save.

The Weekly Plan editor SHALL keep the stored days as they are, except that an exercise no longer in the pool SHALL be taken off every day. Changing a weekly target does not change any day; the difference shows as a mismatch (see "Day Plan reconciliation").

#### Scenario: Saving a built program

- **WHEN** the user adds two exercises, selects one warmup, and taps Save
- **THEN** the stored program contains those two exercise targets and that warmup id, and the overview is shown

#### Scenario: Saving from the overview

- **WHEN** the user opened the editor from the overview and taps Save
- **THEN** the app goes back to that overview, which shows the saved program, and pressing Back from there goes to the home screen rather than to an older overview

#### Scenario: Saving an empty program

- **WHEN** the user taps Save with an empty pool and no warmups selected
- **THEN** a program with empty `exercises` and empty `warmupExerciseIds` is stored

#### Scenario: Removing an exercise that is on days

- **WHEN** Bench Press is on Day 1 and Day 2, Squat is on Day 1, and the user removes Bench Press in the editor and taps Save
- **THEN** the stored days keep Squat on Day 1 and have no Bench Press on any day, and both days are still stored

### Requirement: Program storage

The program SHALL be stored in AsyncStorage as a single JSON value under the key `program`, through `src/data/programStorage.ts`. There is one program, not a collection.

```ts
type ProgramExerciseTarget = {
  exerciseId: string;
  weeklySets: number;    // total target sets/week
  reps: number | null;   // null until filled in
  weight: number | null; // lbs; null until filled in
  restSeconds: number;   // defaults to 90
};

type ProgramDayExercise = {
  exerciseId: string; // one of the program's exercises
  sets: number;       // sets of it on this day, at least 1
};

type ProgramDay = {
  exercises: ProgramDayExercise[]; // in the order they were placed
};

type Program = {
  exercises: ProgramExerciseTarget[]; // the Weekly Plan pool, in order
  days: ProgramDay[];                 // Day 1, Day 2, …; empty when not split into days
  warmupExerciseIds: string[];        // ids into the warmup exercise list
  updatedAt: string;                  // ISO 8601, set on every save
};
```

The weekly target stays the one authoritative number per exercise; days hold how its sets are placed, and the two may disagree (see "Day Plan reconciliation").

`saveProgram` SHALL stamp `updatedAt` with the current time on every save, ignoring any caller-supplied value, and SHALL overwrite the previous program outright. `getProgram()` SHALL return the stored program or `null` if none has been saved. Because earlier builds could save an exercise twice, `getProgram()` SHALL drop any repeat of an `exerciseId`, keeping the first entry and the order. A program saved before days existed SHALL be read with `days` as an empty list. `getProgram()` SHALL keep the stored days in order, up to 7, but SHALL drop any day entry that names an exercise not in `exercises`, repeats an exercise already on that day, or has a `sets` value that isn't a whole number above 0; a day whose `exercises` isn't a list reads as an empty day.

#### Scenario: Round trip

- **WHEN** a program is saved and then read back
- **THEN** the same `exercises`, `days`, and `warmupExerciseIds` are returned, with `updatedAt` set to the time of the save

#### Scenario: Nothing saved

- **WHEN** `getProgram()` is called before any save
- **THEN** it returns `null`

#### Scenario: Stored program with a repeated exercise

- **WHEN** the stored program lists `squat`, `bench`, then `squat` again
- **THEN** `getProgram()` returns `squat` (the first entry's values) and `bench`

#### Scenario: Second save

- **WHEN** a second program is saved
- **THEN** only the second program is stored

#### Scenario: Program saved before days existed

- **WHEN** the stored program has no `days` field
- **THEN** `getProgram()` returns it with `days` as an empty list

#### Scenario: Day entries that don't fit

- **WHEN** a stored day lists `bench` twice, an exercise not in the program, an entry with 0 sets, and one with 1.5 sets
- **THEN** `getProgram()` keeps that day with only its first `bench` entry

#### Scenario: More than seven days

- **WHEN** the stored program has 9 days
- **THEN** `getProgram()` returns the first 7

### Requirement: Day Plan editor

`/program/days` SHALL load the stored program and the calibrations of its exercises. With no stored program, or none of its exercises in the exercise database, it SHALL show only "Add exercises to your program first, then split their weekly sets into days." Otherwise it SHALL show, in one scrolling page:

- A row of day buttons, "Day 1" to "Day N", with the selected day marked, and an "Add day" button while there are fewer than 7 days. Adding a day appends an empty day and selects it. The row SHALL stay pinned at the top while the rest scrolls.
- A card for the selected day: its title, a "Remove day" action shown only while there is more than one day, and the day summary (see "Day summary"). Removing an empty day SHALL happen at once; removing a day with sets SHALL first ask "Remove Day N?" with Cancel and Remove. Removing a day removes its sets with it; the days after it move up a number, and the day before it (or Day 1) becomes selected.
- "Sets on Day N", then one row per programmed exercise in pool order with its name, a − and + stepper for its sets on the selected day, and its reconciliation status (see "Day Plan reconciliation"). − is disabled at 0. Placing sets on a day an exercise wasn't on adds it to the end of that day; taking it to 0 removes it from the day.
- A Save action.

A program whose stored days have no sets SHALL open with 3 empty days and Day 1 selected; otherwise it opens with the stored days. The screen SHALL use only taps, with no text field, so the keyboard never opens. Nothing SHALL be written to storage until Save. Save SHALL store the program with the edited days and weekly targets, keeping its warmups, then return the way the Weekly Plan editor's Save does: back to the screen underneath when there is one, otherwise replacing the route with `/program`. When no day has any sets, Save SHALL store `days` as an empty list, so an untouched Day Plan doesn't count as a split. Save SHALL never be blocked by a mismatch.

#### Scenario: Program never split

- **WHEN** the user opens the Day Plan for a program whose days have no sets
- **THEN** Day 1, Day 2, and Day 3 are shown with Day 1 selected, and the day summary reads "0 sets · 0 min"

#### Scenario: Program split before

- **WHEN** the stored program has two days with 3 sets of Bench Press each
- **THEN** Day 1 and Day 2 are shown, there is no Day 3, and Bench Press shows 3 sets on Day 1

#### Scenario: Placing sets

- **WHEN** the user taps + twice on Bench Press on Day 1, selects Day 2, and taps + once
- **THEN** Day 1 has 2 sets of Bench Press, Day 2 has 1, and Bench Press's − on Day 2 takes it back to 0

#### Scenario: Adding a day

- **WHEN** the program has two days and the user taps "Add day"
- **THEN** Day 3 is added and selected, and "Add day" is no longer offered once there are 7 days

#### Scenario: Removing a day

- **WHEN** Squat has 2 sets on each of three days and the user removes Day 2 and confirms
- **THEN** two days are left, Day 1 is selected, and Squat's status counts 4 placed sets

#### Scenario: Removing an empty day

- **WHEN** the selected day has no sets and the user taps "Remove day"
- **THEN** the day is removed without asking

#### Scenario: The only day

- **WHEN** the program has one day
- **THEN** no "Remove day" action is shown

#### Scenario: Saving the days

- **WHEN** the user places 1 set of Squat on Day 1 and 1 set of Bench Press on Day 3 and taps Save
- **THEN** the stored program has three days, with Squat on Day 1, nothing on Day 2, and Bench Press on Day 3, and the same warmups as before

#### Scenario: Saving with nothing placed

- **WHEN** the user opens the Day Plan for a program never split and taps Save without placing any sets
- **THEN** the stored program's `days` is an empty list

#### Scenario: No program

- **WHEN** the user opens `/program/days` with no stored program
- **THEN** only the message asking to add exercises first is shown, with no Save

### Requirement: Day Plan reconciliation

Each exercise row in the Day Plan SHALL compare the exercise's sets across all days (placed) with its `weeklySets`: "`<placed>` of `<weeklySets>` weekly sets placed" when they match, followed by " · `<n>` left to place" when fewer are placed or " · `<n>` over" when more are, with a mismatch shown in the warning color. While they differ and at least one set is placed, the row SHALL offer "Make weekly target `<placed>`", which sets the exercise's weekly target to the placed count in the Day Plan's unsaved program, so it is stored on the Day Plan's Save. There is no shortcut the other way: sets are only ever placed by hand.

#### Scenario: Sets left to place

- **WHEN** Bench Press has `weeklySets` 6 and 3 sets placed across all days
- **THEN** its row reads "3 of 6 weekly sets placed · 3 left to place"

#### Scenario: Sets over the target

- **WHEN** Squat has `weeklySets` 4 and 5 sets placed
- **THEN** its row reads "5 of 4 weekly sets placed · 1 over" and offers "Make weekly target 5"

#### Scenario: Matching the weekly target

- **WHEN** the user taps "Make weekly target 5" on Squat
- **THEN** its row reads "5 of 5 weekly sets placed" and the action is no longer shown

#### Scenario: Nothing placed

- **WHEN** an exercise has no sets on any day
- **THEN** its row says all its weekly sets are left to place and no "Make weekly target" action is shown

### Requirement: Day summary

Each day SHALL be summed up, in the Day Plan's day card and on the overview's day cards, as "`<sets>` sets · `<time>`" ("1 set" for one). The Day Plan's card SHALL also show:

- "Sets per muscle group": one line per muscle group the day's exercises work, in the order of `MUSCLE_GROUPS`, with sets from exercises that work it as a primary muscle and sets from ones that work it as a secondary muscle, such as "Chest 4", "Triceps 4 indirect", or "Chest 4 + 2 indirect".
- "Mental effort": how many of the day's exercises sit at each calibration effort rating, using the calibration form's thumbs labels (👎👎 for 1 through 👍👍 for 5), only for ratings with at least one exercise, and how many have no calibration, such as "👍 ×1 · not calibrated ×1".
- When any exercise's time is a rough guess, "Time is a rough guess for `<names>`."

The estimated time SHALL be the sum over the day's exercises of sets × (seconds per set + `restSeconds`), not counting the warmup. Seconds per set SHALL be reps × a per-rep time. Reps come from the weekly target, or 10 while it has none. The per-rep time SHALL be the calibration's precise time divided by its reps to failure when it has a precise time, since that time is for the calibration set; otherwise 3 seconds for a `short` calibration time, 4 for `moderate`, 5 for `long`, and 4 with no calibration or no usable time. An exercise is a rough guess unless it has a precise time and its target has reps. The time SHALL be shown rounded to the nearest 5 minutes and at least 5, as "about 45 min" or "about 1 h 5 min", and as "0 min" for a day with no sets. Day entries whose exercise or weekly target can't be found SHALL be left out of the summary.

#### Scenario: Calibrated exercise with a precise time

- **WHEN** a day has 4 sets of Bench Press with 10 target reps, calibrated at 12 reps to failure in a precise 40 seconds with effort 4, and `restSeconds` 90
- **THEN** each set counts about 33 seconds plus rest, and the day reads "4 sets · about 10 min", Chest 4 and Triceps 4 indirect, and "👍 ×1", with no rough-guess note

#### Scenario: Uncalibrated exercise

- **WHEN** 1 set of an uncalibrated Squat is added to that day
- **THEN** mental effort reads "👍 ×1 · not calibrated ×1" and the note reads "Time is a rough guess for Squat."

#### Scenario: Approximate calibration time

- **WHEN** an exercise's calibration time is `long` and its target has 8 reps
- **THEN** each of its sets counts 40 seconds plus rest, as a rough guess

#### Scenario: Target with no reps

- **WHEN** an uncalibrated exercise's target has no reps
- **THEN** each of its sets counts 40 seconds plus rest, as a rough guess

#### Scenario: Empty day

- **WHEN** a day has no sets
- **THEN** it reads "0 sets · 0 min"

### Requirement: Warmup exercise data

The warmup menu SHALL be static, read-only data bundled from `data/warmupExercises.json`, loaded through `loadWarmupExercises()` in `src/data/warmupExercises.ts`, and kept separate from `data/exercises.json`. Each entry has the shape `{ id: string; name: string; instructions: string }`. The menu SHALL contain exactly these six entries, in this order (taken from the roughly 2 minute warmup menu in `research/14-warmup.md` Part B):

| id | name | instructions |
|---|---|---|
| `bodyweight_squats` | Bodyweight Squats | 10-15 reps, ~30 seconds |
| `band_pull_aparts` | Band Pull-Aparts | 15 reps, ~20 seconds |
| `arm_circles` | Arm Circles | 10 each direction, ~20 seconds |
| `hip_circles` | Hip Circles / Leg Swings | 10 per side, ~30 seconds |
| `cat_cow` | Cat-Cow | 8-10 reps, ~30 seconds |
| `shoulder_pass_throughs` | Shoulder Pass-Throughs | 10 reps, ~20 seconds |

Warmup exercises SHALL NOT appear in the calibration list or the exercise picker.

#### Scenario: Loading the warmup menu

- **WHEN** `loadWarmupExercises()` is called
- **THEN** it returns the six entries above, each with a non-empty id, name, and instructions
