## MODIFIED Requirements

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
