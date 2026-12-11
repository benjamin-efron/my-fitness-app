# program-builder Specification

## Purpose

Turns exercises from the exercise database into one standing weekly program. Today this is the Weekly Plan: the user decides which exercises are in the program and how many sets per week each gets, with reps, weight, and rest per exercise, while the muscle-group tier visualization (see `muscle-group-tiers`) updates live. The program also carries a single warmup routine chosen from a fixed menu. Calibration (see `exercise-calibration`) is a data source, not a gate: a calibrated exercise gets its reps and weight pre-filled, and an uncalibrated one can still be added. This capability covers the overview at `/program`, the editor at `/program/edit`, the stored program, and the warmup exercise data.

Not built yet: Day Plan (splitting weekly targets across working days). The stored program has no per-day data, the overview lists the weekly pool rather than days, and Save has no reconciliation gate.

Out of scope, and constraining future changes until a change says otherwise:

- One active program only. No named, saved, or historical programs.
- No draft or in-progress save. Edits live in memory until Save.
- No movement pattern tracking (squat, hinge, push, pull, and so on). Muscle groups only.
- No supersets or other exercise grouping.
- No goal-driven auto-targeting or exercise recommendation. The user picks exercises and set counts directly.
- No low/standard/high effort week preview, and no set ranges (min/max, core/reach). A program is fixed weekly targets.
- No workout execution. Tracking performed reps, weight, and time belongs to the unbuilt Workout Tracker.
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

`/program` SHALL read the stored program each time the screen comes into view, including when the user returns to it from the editor, and show one of two states.

- **No program stored**: an empty state with the message "No program yet — build one to get started." and a "Build your program" action that opens `/program/edit`.
- **A program is stored**: a scrollable, read-only summary consisting of the muscle-group tier summary view computed from the program's weekly targets, a "Set counts" section with the muscle-group filtered detail view (see `muscle-group-tiers`) for checking exact set counts, one row per programmed exercise, a "Warmup" section listing each selected warmup exercise's name and instructions in warmup-menu order, and an "Edit program" action that opens `/program/edit`.

Each exercise row SHALL show the exercise name and the line `<weeklySets> sets/wk · <reps> reps · <weight> lbs · <restSeconds>s rest`, with `—` in place of reps or weight when that value is `null`. Rows on the overview SHALL offer no edit or remove action. Pool entries whose `exerciseId` is not in the exercise database SHALL be omitted. A stored program with an empty exercise list still counts as a stored program.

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

### Requirement: Weekly Plan editor

`/program/edit` SHALL load the stored program, if any, into an in-memory pool of exercise targets and an in-memory warmup selection; with nothing stored it SHALL start with an empty pool and no warmups selected. The muscle-group tier summary view SHALL stay visible at the top of the editor in every state. Below it, the editor SHALL show exactly one of four views at a time:

- **Pool** (the initial view): an "Add exercise" action, the list of programmed exercises (or "No exercises in your program yet." when empty), the warmup selector, and the Save action.
- **Picker**: the exercise picker.
- **Add form**: the weekly target form for a newly picked exercise.
- **Edit form**: the weekly target form for an exercise already in the pool.

Nothing SHALL be written to storage until Save. Leaving the editor without saving discards all changes.

#### Scenario: Editing an existing program

- **WHEN** the editor opens with a stored program
- **THEN** the pool lists that program's exercises with their targets, the warmup selector shows the stored selection, and the tier summary reflects the pool

#### Scenario: New program

- **WHEN** the editor opens with nothing stored
- **THEN** the pool is empty and every muscle group's bar is at tier 1 with no fill

### Requirement: Exercise picker

Tapping "Add exercise" SHALL open a picker listing every exercise in the exercise database, in database order, using the same exercise cards as the calibration list including the "Calibrated" badge. The picker SHALL offer the same search field, muscle group filter (with its target muscle group sort), and equipment filter as the calibration list (see `exercise-calibration`), built from the same shared component and filtering code so the two stay alike; in the picker each half of the target sort keeps database order. It SHALL also offer a "Calibrated only" toggle, off by default, that narrows the list to exercises with a stored calibration result. All filters start cleared each time the picker opens and are never saved. Every listed exercise SHALL be selectable whether or not it is calibrated and whatever the filters' state.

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

- **WHEN** the pool and warmup list are taller than the screen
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

The pool view SHALL include a warmup selector listing every warmup exercise from the warmup menu, each showing its name and its fixed instructions with an on/off toggle. The user may select any number of them. The program has a single warmup routine. Warmup exercises SHALL have no sets, reps, weight, or rest entry; their instructions are static copy. When editing an existing program the selector SHALL start with the stored selection.

#### Scenario: Selecting warmups

- **WHEN** the user turns on "Cat-Cow" and "Arm Circles"
- **THEN** the in-memory warmup selection is `cat_cow` and `arm_circles`

#### Scenario: Deselecting a warmup

- **WHEN** the user turns a selected warmup back off
- **THEN** it is removed from the selection

#### Scenario: Stored selection restored

- **WHEN** the editor opens with a stored program whose warmups include `hip_circles`
- **THEN** the "Hip Circles / Leg Swings" toggle is on

### Requirement: Saving the program

The Save action SHALL always be enabled and SHALL apply no validation. Saving SHALL persist the current pool and warmup selection as the single stored program, replacing any previous one, and then return to the overview: by going back to the screen under the editor when there is one (normally the overview that opened it, which then reloads), or, when the editor was opened directly with nothing under it, by replacing the editor route with `/program`. Going back rather than replacing keeps a stale copy of the overview from being left in the navigation history. An empty pool with no warmups is a valid program to save.

#### Scenario: Saving a built program

- **WHEN** the user adds two exercises, selects one warmup, and taps Save
- **THEN** the stored program contains those two exercise targets and that warmup id, and the overview is shown

#### Scenario: Saving from the overview

- **WHEN** the user opened the editor from the overview and taps Save
- **THEN** the app goes back to that overview, which shows the saved program, and pressing Back from there goes to the home screen rather than to an older overview

#### Scenario: Saving an empty program

- **WHEN** the user taps Save with an empty pool and no warmups selected
- **THEN** a program with empty `exercises` and empty `warmupExerciseIds` is stored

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

type Program = {
  exercises: ProgramExerciseTarget[]; // the Weekly Plan pool, in order
  warmupExerciseIds: string[];        // ids into the warmup exercise list
  updatedAt: string;                  // ISO 8601, set on every save
};
```

`saveProgram` SHALL stamp `updatedAt` with the current time on every save, ignoring any caller-supplied value, and SHALL overwrite the previous program outright. `getProgram()` SHALL return the stored program or `null` if none has been saved. Because earlier builds could save an exercise twice, `getProgram()` SHALL drop any repeat of an `exerciseId`, keeping the first entry and the order. The stored shape has no `days` field or any per-day data.

#### Scenario: Round trip

- **WHEN** a program is saved and then read back
- **THEN** the same `exercises` and `warmupExerciseIds` are returned, with `updatedAt` set to the time of the save

#### Scenario: Nothing saved

- **WHEN** `getProgram()` is called before any save
- **THEN** it returns `null`

#### Scenario: Stored program with a repeated exercise

- **WHEN** the stored program lists `squat`, `bench`, then `squat` again
- **THEN** `getProgram()` returns `squat` (the first entry's values) and `bench`

#### Scenario: Second save

- **WHEN** a second program is saved
- **THEN** only the second program is stored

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
