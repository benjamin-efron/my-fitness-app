# exercise-calibration Specification

## Purpose

The program measures working sets by reps-in-reserve, so the user needs to know what failure feels like on each exercise and whether the exercise is worth programming at all. Calibration captures that: one set taken to failure at a self-selected weight, recorded as reps, weight, time taken, and mental effort. This capability covers the bundled exercise database, the browsable exercise list at `/calibrate` (search, filters, sort), a summary of which muscle groups the calibrated exercises cover (drawn by `muscle-group-tiers`), the per-exercise calibration form at `/calibrate/[id]`, and the stored calibration results that other capabilities read (`program-builder` uses them to pre-fill targets).

Out of scope, and constraining future changes until a change says otherwise:

- No calibration history. Only the latest result per exercise is kept.
- No per-muscle-group color coding. Muscle display is a two-level primary/secondary distinction only.
- No equipment inventory here. The equipment filter is transient and derived from the exercise database; the equipment the user has is saved by `my-gym`, which adds the "My gym only" filter to this list.
- No weight unit picker. Pounds are the only unit.
- No ranking or selection of exercises for a program. This capability only captures and stores data.
- iOS only.

## Requirements

### Requirement: Exercise database

The system SHALL provide the exercise database as static, read-only data bundled with the app from `data/exercises.json`, loaded through `loadExercises()` in `src/data/exercises.ts`. It MUST NOT be stored in or modified through AsyncStorage. Each entry has this shape:

```ts
type Exercise = {
  id: string;                 // stable snake_case slug, e.g. "ab_wheel_rollout"
  name: string;               // display name, e.g. "Ab Wheel Rollout"
  primaryMuscles: string[];   // e.g. ["chest"]
  secondaryMuscles: string[]; // e.g. ["triceps", "shoulders"]
  equipment: string[];        // e.g. ["barbell"]
};
```

Muscle values are raw identifiers drawn from the 12 groups `chest`, `upper_back`, `lats`, `shoulders`, `glutes`, `quads`, `hamstrings`, `biceps`, `triceps`, `core`, `calves`, `forearms`. The database currently holds 856 entries with unique ids.

#### Scenario: Loading the database

- **WHEN** any screen calls `loadExercises()`
- **THEN** it receives the full bundled list typed as `Exercise[]`, with every entry having a non-empty `id` and `name`

### Requirement: Home screen entry to calibration

The home screen (`/`) SHALL show a "Start Exercise Calibration" link that navigates to `/calibrate`.

#### Scenario: Opening the calibration list

- **WHEN** the user taps "Start Exercise Calibration" on the home screen
- **THEN** the app navigates to `/calibrate`

### Requirement: Exercise card and muscle display

Wherever an exercise is shown as a card (the `/calibrate` list and the Program Builder exercise picker), the card SHALL show the exercise name, its primary muscles, its secondary muscles, its equipment, and a "Calibrated" badge when a calibration result is stored for it. Primary and secondary muscles SHALL be rendered as two separate comma-joined lists, with primary muscles in a more prominent treatment and secondary muscles in a muted one. The calibration form header SHALL follow the same primary/secondary convention. The system MUST NOT assign a distinct color per muscle group.

Muscle and equipment values SHALL be shown to the user as readable names, never as their raw identifiers, on cards, in the calibration form header, and on filter chips. `displayName` in `src/data/displayNames.ts` makes the name: underscores become spaces and the first letter is capitalized (`upper_back` reads "Upper back"), except for a short hand-written list where that rule reads wrong (`ez_bar` reads "EZ bar", `none` reads "No equipment"). The raw identifiers remain the stored and filtered values.

#### Scenario: Card for a calibrated exercise

- **WHEN** an exercise with a stored calibration result is rendered as a card
- **THEN** the card shows its name, primary muscle list, secondary muscle list, equipment list, and a "Calibrated" badge

#### Scenario: Card for an uncalibrated exercise

- **WHEN** an exercise with no stored calibration result is rendered as a card
- **THEN** the card shows no "Calibrated" badge

#### Scenario: Readable names

- **WHEN** an exercise with primary muscle `upper_back` and equipment `smith_machine` is rendered as a card
- **THEN** the card reads "Upper back" and "Smith machine"

#### Scenario: Exercise with no secondary muscles

- **WHEN** an exercise has an empty `secondaryMuscles` list
- **THEN** the card omits the secondary muscle line

### Requirement: Exercise list and default sort

The `/calibrate` screen SHALL list every exercise in the database as a virtualized list of cards. The default order SHALL be total muscle groups worked (primary count plus secondary count), most first. Exercises with equal totals keep their relative database order. Tapping a card SHALL open `/calibrate/<exerciseId>` whether or not the exercise is already calibrated.

#### Scenario: Default order

- **WHEN** the list is shown with no muscle-group filter selected
- **THEN** an exercise working 5 muscle groups appears above an exercise working 2

#### Scenario: Opening an exercise

- **WHEN** the user taps the card for exercise `ab_wheel_rollout`
- **THEN** the app pushes `/calibrate/ab_wheel_rollout`

### Requirement: Calibration status stays current on the list

The `/calibrate` list SHALL re-read every exercise's calibration status from storage each time the screen gains focus, not only when it first mounts, so that returning from the calibration form reflects a just-saved result without remounting.

#### Scenario: Returning after saving a calibration

- **WHEN** the user saves a calibration and is returned to the already-mounted list
- **THEN** that exercise's card shows the "Calibrated" badge and the hide-calibrated toggle, if on, hides it

### Requirement: Search by name

The list SHALL provide a search field that narrows the list to exercises whose name contains the typed text, case-insensitively, ignoring leading and trailing whitespace in the query. An empty query SHALL apply no narrowing.

#### Scenario: Typing a query

- **WHEN** the user types `curl` into the search field
- **THEN** only exercises whose name contains "curl" in any letter case remain listed

#### Scenario: Clearing the query

- **WHEN** the user clears the search field
- **THEN** the full list is restored

### Requirement: Hide calibrated toggle

The list SHALL provide a "Hide calibrated" toggle, off by default, that removes exercises with a stored calibration result from the list while on.

#### Scenario: Toggle on

- **WHEN** the user turns "Hide calibrated" on
- **THEN** calibrated exercises are removed from the list and uncalibrated ones remain

#### Scenario: Toggle off again

- **WHEN** the user turns "Hide calibrated" off
- **THEN** calibrated exercises reappear

### Requirement: Muscle group filter

The list SHALL provide a multi-select muscle group filter whose options are every distinct value appearing in `primaryMuscles` or `secondaryMuscles` across the database, derived in code rather than from a hand-maintained list. With one or more groups selected, an exercise matches if any selected group appears in either its primary or its secondary muscles. There SHALL be no "match all selected groups" mode and no primary-only or secondary-only matching mode. With no group selected the filter applies no narrowing.

#### Scenario: Single group selected

- **WHEN** the user selects `biceps`
- **THEN** only exercises with `biceps` in their primary or secondary muscles remain listed

#### Scenario: Multiple groups selected

- **WHEN** the user selects `biceps` and `calves`
- **THEN** exercises matching either group remain listed

### Requirement: Target muscle group sort

When exactly one muscle group is selected in the muscle group filter, the list SHALL switch to a two-tier sort: exercises where that group is a primary muscle first, then exercises where it is only a secondary muscle, each tier ordered internally by the default total-muscle-count sort. A "Secondary matches first" toggle SHALL be shown only while exactly one group is selected, and turning it on SHALL reverse the tier order. With zero or with two or more groups selected the default sort applies.

#### Scenario: One target selected

- **WHEN** exactly one muscle group is selected
- **THEN** exercises with that group as a primary muscle appear above exercises with it only as a secondary muscle

#### Scenario: Flipping the tier order

- **WHEN** exactly one muscle group is selected and the user turns on "Secondary matches first"
- **THEN** secondary-only matches appear above primary matches

#### Scenario: Second group selected

- **WHEN** the user selects a second muscle group
- **THEN** the list returns to the default total-muscle-count sort and the "Secondary matches first" toggle is hidden

### Requirement: Equipment filter

The list SHALL provide a multi-select equipment filter whose options are every distinct value appearing in `equipment` across the database, derived in code. With one or more types selected, an exercise matches if its equipment includes any selected type. The equipment filter SHALL change list membership only, never sort order. The selection MUST NOT be persisted.

#### Scenario: One equipment type selected

- **WHEN** the user selects `dumbbell`
- **THEN** only exercises whose equipment includes `dumbbell` remain listed

### Requirement: Filters combine and are transient

Search, hide-calibrated, the muscle group filter, the equipment filter and, while a gym is saved, "My gym only" (see `my-gym`) SHALL all apply together, so an exercise is listed only if it passes every active one. All of this state is in-memory screen state and MUST NOT be written to storage. The saved gym itself belongs to `my-gym`; only whether "My gym only" is on is screen state here.

#### Scenario: Muscle and equipment filters together

- **WHEN** the user selects muscle group `chest` and equipment `barbell`
- **THEN** only exercises that match `chest` and also include `barbell` remain listed

### Requirement: Filter controls

The muscle group filter and the equipment filter SHALL each be shown as one button under the search field, labeled "Muscles" and "Equipment", that also shows what that filter has selected: "Any" with nothing selected, the readable names with one or two selected ("Chest, Lats"), and the first selected name plus a count of the rest with three or more ("Chest +2"). Names in a summary follow the panel's option order, not the order they were tapped. A button whose filter has a selection SHALL look selected.

Tapping a button SHALL open that filter's panel below the buttons, showing every option at once as chips that wrap onto new lines, with no sideways scrolling. Tapping the same button again, or the panel's "Done", SHALL close it. At most one panel SHALL be open at a time: opening one closes the other. A panel SHALL offer "Clear", shown only while its filter has a selection, which deselects every option in that filter. Both panels start closed.

Muscle group options SHALL be listed in the order of `MUSCLE_GROUPS` (the order the Program overview's Set counts chips use), with any group from the database not in that list after them. Equipment options SHALL be listed alphabetically by readable name.

The calibration list and the Program Builder exercise picker SHALL share these controls.

#### Scenario: Nothing selected

- **WHEN** the list is first shown
- **THEN** the "Muscles" and "Equipment" buttons both read "Any" and no filter options are shown

#### Scenario: Opening a filter

- **WHEN** the user taps "Muscles"
- **THEN** a chip for every muscle group is shown

#### Scenario: One panel at a time

- **WHEN** the muscle group panel is open and the user taps "Equipment"
- **THEN** the equipment chips are shown and the muscle group chips are not

#### Scenario: Closing a filter

- **WHEN** a panel is open and the user taps "Done" or taps that filter's button again
- **THEN** the panel closes and its selection is kept

#### Scenario: Selection summary

- **WHEN** the user selects Lats, then Chest, then Biceps
- **THEN** the "Muscles" button reads "Lats", then "Chest, Lats", then "Chest +2", including after the panel is closed

#### Scenario: Clearing a filter

- **WHEN** the user taps "Clear" in a panel with options selected
- **THEN** every option in that filter is deselected, the list is no longer narrowed by it, and its button reads "Any"

#### Scenario: Option order

- **WHEN** a panel is open
- **THEN** muscle groups are listed in `MUSCLE_GROUPS` order and equipment types alphabetically by readable name

### Requirement: Muscle group coverage on the list

The `/calibrate` screen SHALL show the calibration coverage summary (see `muscle-group-tiers`) above the search field and filters, for the exercises calibrated at the moment, so it stays current with the list's calibration status each time the screen gains focus. The summary counts every calibrated exercise, whether or not the list currently shows it. Tapping it opens the coverage sheet. Tapping a group's "Show exercises" button in the sheet SHALL set the muscle group filter to exactly that group, replacing any groups already selected, clear the search text, and turn "Secondary matches first" off, leaving the equipment filter, "Hide calibrated" and "My gym only" as they were. The list then shows that group's exercises with the target muscle group sort, direct matches first. Clearing the search keeps leftover text from hiding the group's exercises.

#### Scenario: Coverage follows calibrations

- **WHEN** no calibrated exercise works a tracked muscle group directly, and the user returns to the list after calibrating an exercise with primary `chest` and `triceps` and secondary `shoulders` and `biceps`, and one with primary `glutes`
- **THEN** the summary changes from "0 of 12 muscle groups covered" to "3 of 12 muscle groups covered", names the nine missing groups, and the sheet's `chest` row lists the first exercise directly and its `biceps` row lists it as indirect

#### Scenario: Filtering to a group from the sheet

- **WHEN** `glutes` is selected in the muscle group filter, and the user opens the coverage sheet and taps "Show Forearms exercises"
- **THEN** the sheet closes, the "Muscles" button reads "Forearms", and only exercises that work `forearms` are listed

#### Scenario: A leftover search when filtering from the sheet

- **WHEN** `glutes` is selected with "Secondary matches first" on and a search that matches none of its exercises, and the user taps "Show Glutes exercises" in the coverage sheet
- **THEN** the search is cleared, "Secondary matches first" is off, and the glutes exercises are listed with direct matches first

#### Scenario: My gym only when filtering from the sheet

- **WHEN** a gym is saved, "My gym only" is off, and the user taps "Show Forearms exercises" in the coverage sheet
- **THEN** "My gym only" is still off, and the forearms exercises the gym can't do are listed

### Requirement: Calibration form

`/calibrate/[id]` SHALL be a single screen (not a multi-step wizard) for one exercise, with a header showing the exercise name, its named primary and secondary muscles, and its equipment, followed by these fields:

- **Reps completed**: reps achieved to failure, entered on a number pad and stored as an integer.
- **Weight used (lbs)**: the weight for that set, a plain decimal field in pounds.
- **Mental effort**: a 5-point thumbs scale (two thumbs down, thumbs down, neutral, thumbs up, two thumbs up) stored as an integer 1 to 5. It SHALL have no default and requires an explicit tap.
- **Time taken**: precise or approximate, as defined in the time entry requirement.
- **Notes (optional)**: free text.

If `id` does not match any exercise in the database the screen SHALL show "Exercise not found." instead of the form.

The keyboard SHALL never trap the user or hide the field being typed in. Every text field, including notes, SHALL have a "Done" keyboard toolbar that dismisses the keyboard, because the number pads have no return key and return in the notes field adds a new line. The form SHALL scroll so that fields near the bottom can be brought above the keyboard while it is up, and dragging the form down SHALL also dismiss the keyboard.

#### Scenario: Opening the form for a known exercise

- **WHEN** the user opens `/calibrate/<id>` for an exercise in the database
- **THEN** the header shows that exercise's name, primary muscles, secondary muscles, and equipment, and no effort level is selected

#### Scenario: Dismissing the keyboard from notes

- **WHEN** the user is typing in the notes field and taps "Done" on the keyboard toolbar
- **THEN** the keyboard is dismissed

#### Scenario: Unknown exercise id

- **WHEN** the screen is opened with an id that is not in the database
- **THEN** it shows "Exercise not found."

### Requirement: Time entry modes

The form SHALL offer two time modes, "Precise" (the default) and "Approximate", and a saved calibration SHALL store exactly one of them.

- In precise mode the user either types a number of seconds or uses an in-app stopwatch. Starting the stopwatch shows a live elapsed readout; stopping it writes the elapsed time, rounded to whole seconds, into the same seconds field, which remains editable afterward.
- In approximate mode the user picks one bucket: `short`, `moderate`, or `long`.

Only the value belonging to the currently selected mode counts toward validity and is saved; a leftover value in the other mode is ignored.

#### Scenario: Using the stopwatch

- **WHEN** the user starts the stopwatch and stops it 42 seconds later
- **THEN** the seconds field contains `42`

#### Scenario: Editing after the stopwatch

- **WHEN** the user edits the seconds field after stopping the stopwatch
- **THEN** the typed value replaces the stopwatch value

#### Scenario: Approximate mode saved

- **WHEN** the user switches to approximate mode, picks `moderate`, and saves
- **THEN** the stored time is `{ kind: 'approximate', bucket: 'moderate' }`

### Requirement: Save enablement

The Save action SHALL be disabled until all of the following hold: reps is non-blank and parses as a number; weight is non-blank and parses as a number; an effort level has been tapped; and the active time mode has a value (non-blank numeric seconds in precise mode, a picked bucket in approximate mode). Notes SHALL never be required.

#### Scenario: Empty form

- **WHEN** the form is opened for an uncalibrated exercise
- **THEN** Save is disabled

#### Scenario: Effort not tapped

- **WHEN** reps, weight, and time are filled in but no effort level has been tapped
- **THEN** Save stays disabled

#### Scenario: Approximate mode without a bucket

- **WHEN** the user switches to approximate mode and has not picked a bucket, even with seconds previously typed in precise mode
- **THEN** Save stays disabled

#### Scenario: Everything filled

- **WHEN** reps, weight, effort, and the active time mode all have values
- **THEN** Save is enabled

### Requirement: Saving a calibration

Saving SHALL write the result to storage for that exercise and navigate back to the previous screen. Notes SHALL be stored as an empty string when not provided.

#### Scenario: Saving with a precise time

- **WHEN** the user enters 12 reps, 135 lbs, effort 4, 45 seconds, and taps Save
- **THEN** a result with `repsCompleted: 12`, `weightUsed: 135`, `effort: 4`, and `time: { kind: 'precise', seconds: 45 }` is stored for that exercise and the app navigates back

### Requirement: Re-calibration overwrites

Opening the form for an already-calibrated exercise SHALL pre-fill reps, weight, effort, notes, the time mode that was used, and that mode's value from the stored result. Saving SHALL overwrite the stored result outright. The system MUST NOT keep a history of earlier calibration attempts.

#### Scenario: Pre-fill from a precise result

- **WHEN** the form opens for an exercise whose stored result has a precise time
- **THEN** reps, weight, effort, and notes are pre-filled, precise mode is selected, and the seconds field shows the stored seconds

#### Scenario: Pre-fill from an approximate result

- **WHEN** the form opens for an exercise whose stored result has an approximate time
- **THEN** approximate mode is selected with the stored bucket picked

#### Scenario: Saving again

- **WHEN** the user changes a value and saves an already-calibrated exercise
- **THEN** the single stored result for that exercise holds the new values and no second entry exists

### Requirement: Calibration storage

Calibration results SHALL be stored in AsyncStorage as one JSON value per exercise under the key `calibration:<exerciseId>`, through `src/data/calibrationStorage.ts`:

```ts
type TimeTaken =
  | { kind: 'precise'; seconds: number }
  | { kind: 'approximate'; bucket: 'short' | 'moderate' | 'long' };

type CalibrationResult = {
  exerciseId: string;
  repsCompleted: number; // reps to failure at weightUsed
  weightUsed: number;    // lbs
  time: TimeTaken;
  effort: number;        // 1-5, thumbs scale
  notes: string;         // "" if not provided
  calibratedAt: string;  // ISO 8601, set on every save
};
```

`saveCalibration` SHALL stamp `calibratedAt` with the current time on every save, ignoring any caller-supplied value. `getCalibration(exerciseId)` SHALL return the stored result or `null`. `isCalibrated(exerciseId)` SHALL return whether a result exists. `time` is a discriminated union so that a stored result always has exactly one time representation.

#### Scenario: Round trip

- **WHEN** a result is saved for an exercise and then read back
- **THEN** the same values are returned, with `calibratedAt` set to the time of the save

#### Scenario: Never calibrated

- **WHEN** `getCalibration` is called for an exercise with nothing stored
- **THEN** it returns `null` and `isCalibrated` returns `false`
