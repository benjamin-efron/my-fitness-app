# my-gym Specification

## Purpose

Records what equipment the user has, so the exercise lists offer only what can actually be done. `/gym` lists every kind of equipment in the exercise database as a row to tick, apart from what needs no gear (bodyweight and no equipment), which every gym has, with a "?" beside each that shows a short description of the equipment. "Save my gym" saves the ticked equipment on the phone. Once a gym is saved, the `/calibrate` list (see `exercise-calibration`) and the Program Builder's exercise picker (see `program-builder`) show a "My gym only" switch, on by default, that narrows them to exercises the gym can do; until then nothing narrows. This capability covers the home screen's "My Gym" link, the `/gym` screen, the saved gym in `src/data/gymStorage.ts` with its helpers in `src/data/gym.ts`, the equipment descriptions in `src/data/equipmentDescriptions.ts`, and the "My gym only" filter in the shared exercise filters.

Out of scope, and constraining future changes until a change says otherwise:

- One gym only. No named gyms or switching between places.
- No details of the user's own equipment: no weight ranges, counts or attachments. The descriptions say what each kind of equipment is in general.
- No swapping or flagging program exercises the gym can't do. The gym only narrows what the two exercise lists offer.
- The Equipment filter stays transient; only the gym is saved.

## Requirements

### Requirement: Home screen entry to My Gym

The home screen (`/`) SHALL show a "My Gym" link, below the Program Builder link and above the Debug tools link (see `debug-tools`), that navigates to `/gym`.

#### Scenario: Opening My Gym

- **WHEN** the user taps "My Gym" on the home screen
- **THEN** the app navigates to `/gym`

#### Scenario: Where the My Gym link sits

- **WHEN** the home screen is shown
- **THEN** "My Gym" comes directly before "Debug tools", the last link

### Requirement: Equipment rows

`/gym` SHALL show one row for each equipment value in the exercise database, derived in code, except the values that need no gear, `none` and `bodyweight`. Rows SHALL be listed alphabetically by readable name (see `displayName` in `exercise-calibration`), the order the Equipment filter uses, and each row SHALL be a checkbox named by that readable name. Above the rows the screen SHALL read "Always included: Bodyweight, No equipment", since every gym has what needs no gear.

Tapping a row SHALL tick it, or untick it if it was ticked. A "Select all" action, shown while any row is unticked, SHALL tick every row. A "Clear all" action, shown while any row is ticked, SHALL untick every row. Ticking changes nothing saved until "Save my gym" (see "Saving the gym").

#### Scenario: The rows

- **WHEN** the user opens `/gym` with exercises using barbell, dumbbell, EZ bar, machine, smith machine, bodyweight and no equipment
- **THEN** it shows rows for "Barbell", "Dumbbell", "EZ bar", "Machine" and "Smith machine", in that order, none for "Bodyweight" or "No equipment", and reads "Always included: Bodyweight, No equipment"

#### Scenario: Ticking and unticking

- **WHEN** the user taps "Dumbbell", then taps it again
- **THEN** "Dumbbell" is ticked after the first tap and unticked after the second

#### Scenario: Select all and Clear all

- **WHEN** no row is ticked and the user taps "Select all", then "Clear all"
- **THEN** every row is ticked and "Select all" is hidden after the first tap, and every row is unticked and "Clear all" is hidden after the second

### Requirement: Equipment descriptions

Each equipment row on `/gym` that has a description SHALL show a "?" button beside its checkbox, named "About" followed by the row's readable name. Tapping it SHALL show the description, one or two plain sentences saying what the equipment is, directly under that row, and tapping it again SHALL hide it. A long press on the row SHALL do the same as tapping its "?" and SHALL NOT tick or untick the row. The button SHALL report whether its description is showing.

Each row's description opens and closes on its own, so several can show at once, and ticking a row leaves its description as it was. Descriptions SHALL start hidden each time `/gym` opens, and which are showing MUST NOT be saved. A row with no description SHALL show no "?" button, and a long press on it SHALL do nothing.

Descriptions live in `src/data/equipmentDescriptions.ts`, written by hand because the exercise database has none, and every equipment value in the database SHALL have one.

#### Scenario: Descriptions start hidden

- **WHEN** the user opens `/gym`
- **THEN** every row has a "?" button that reports its description as hidden, and no description is shown

#### Scenario: Showing and hiding with the button

- **WHEN** the user taps "About Smith machine", then taps it again
- **THEN** the smith machine's description shows under its row after the first tap, with no other description shown and nothing ticked, and is hidden after the second

#### Scenario: Showing and hiding with a long press

- **WHEN** the user long presses the "Barbell" row, then long presses it again
- **THEN** the barbell's description shows after the first and is hidden after the second, and "Barbell" stays unticked

#### Scenario: Several at once, and ticking

- **WHEN** the user opens the smith machine's and the barbell's descriptions, then taps the "Smith machine" row
- **THEN** both descriptions still show and "Smith machine" is ticked

#### Scenario: A row without a description

- **WHEN** a row's equipment has no description
- **THEN** it has no "?" button, and a long press on it shows nothing and leaves it unticked

#### Scenario: Every kind of equipment is described

- **WHEN** the descriptions are checked against every equipment value in the exercise database
- **THEN** each one has a description

#### Scenario: Open descriptions aren't saved

- **WHEN** the user opens the dumbbell's description, ticks "Dumbbell" and taps "Save my gym"
- **THEN** the saved gym holds only `['dumbbell']`

### Requirement: Opening My Gym

`/gym` SHALL read the saved gym when it opens. With no gym saved, including when what is saved can't be read (see "Gym storage"), every row SHALL start unticked and the screen SHALL read "Not set up yet, so exercise lists show every exercise." With a gym saved, the rows for its equipment SHALL start ticked and that line SHALL NOT be shown.

#### Scenario: First visit

- **WHEN** the user opens `/gym` with no gym saved
- **THEN** every row is unticked and the screen reads "Not set up yet, so exercise lists show every exercise."

#### Scenario: Coming back to a saved gym

- **WHEN** a gym with dumbbell and machine is saved and the user opens `/gym`
- **THEN** "Dumbbell" and "Machine" are ticked, the other rows are not, and the "Not set up yet" line is not shown

#### Scenario: A broken save

- **WHEN** the `gym` key holds text that isn't a gym, and the user opens `/gym`
- **THEN** every row is unticked and the screen reads "Not set up yet, so exercise lists show every exercise."

### Requirement: Saving the gym

A "Save my gym" action SHALL save the ticked equipment as the gym and then go back to the previous screen, or replace the screen with home (`/`) when there is none to go back to. Saving with nothing ticked SHALL be allowed and saves a gym where only exercises needing no gear can be done. Leaving `/gym` without saving SHALL change nothing saved.

#### Scenario: Saving

- **WHEN** the user ticks "Dumbbell" and "Machine" and taps "Save my gym"
- **THEN** the saved gym holds `dumbbell` and `machine`, and the app goes back

#### Scenario: Saving with nothing ticked

- **WHEN** the user taps "Save my gym" with no row ticked
- **THEN** a gym with no equipment is saved, and the app goes back

#### Scenario: Nowhere to go back to

- **WHEN** `/gym` was opened directly, with no screen under it, and the user taps "Save my gym"
- **THEN** the gym is saved and the app replaces the screen with `/`

#### Scenario: Leaving without saving

- **WHEN** the user ticks "Dumbbell" and leaves `/gym` without tapping "Save my gym"
- **THEN** nothing is saved under the `gym` key

### Requirement: Gym storage

The gym SHALL be stored in AsyncStorage under the key `gym` as one JSON value, through `src/data/gymStorage.ts`:

```ts
type Gym = {
  equipment: string[]; // raw equipment ids that need gear, e.g. ["dumbbell", "machine"]
  updatedAt: string;   // ISO 8601, set on every save
};
```

`saveGym(equipment)` SHALL stamp `updatedAt` with the current time and drop repeated values and the values that need no gear (`none` and `bodyweight`). `getGym()` SHALL return the saved gym, or `null` when nothing is saved, when the saved value can't be read, or when it doesn't fit: not JSON, not an object, `equipment` not a list of strings, or `updatedAt` not a string. A value that doesn't fit reads as no gym at all, never as part of one. Saving a gym SHALL NOT change any other key.

#### Scenario: Round trip

- **WHEN** `saveGym(['dumbbell', 'bodyweight', 'dumbbell', 'cable'])` is called and the gym is read back
- **THEN** it holds `['dumbbell', 'cable']` with `updatedAt` set to the time of the save

#### Scenario: Nothing saved

- **WHEN** `getGym()` is called with nothing under the `gym` key
- **THEN** it returns `null`

#### Scenario: A value that doesn't fit

- **WHEN** the `gym` key holds text that isn't JSON, a list, an object without `equipment`, or an `equipment` list holding a number
- **THEN** `getGym()` returns `null`

### Requirement: Narrowing exercise lists to the gym

While a gym is saved, the `/calibrate` list and the Program Builder exercise picker SHALL show a "My gym only" switch directly under the search field, above the screen's own switch. It SHALL be on whenever the list opens. While it is on, an exercise SHALL be listed only if every one of its equipment values is in the gym or needs no gear (`none`, `bodyweight`). Turning it off SHALL list exercises as if no gym were saved. With no gym saved the switch SHALL NOT be shown and nothing is narrowed.

"My gym only" combines with every other filter, and like them it changes list membership only, never sort order, and its state MUST NOT be saved. The Equipment filter keeps offering every equipment value in the database and narrows within the gym, so selecting equipment the gym lacks lists none of its exercises until "My gym only" is turned off.

`/calibrate` SHALL read the gym each time it comes into view, together with calibration status, so a gym saved elsewhere takes effect on return. The picker SHALL read it each time it opens, and "My gym only" starts on each time, as the picker's other filters start cleared.

#### Scenario: No gym saved

- **WHEN** no gym is saved and the user opens `/calibrate` or the picker
- **THEN** there is no "My gym only" switch and every exercise is listed

#### Scenario: A gym saved

- **WHEN** the saved gym holds kettlebell and cable, and the user opens `/calibrate`
- **THEN** "My gym only" is on, and the kettlebell, cable and bodyweight exercises are listed while the barbell, dumbbell and machine ones are not

#### Scenario: Showing everything

- **WHEN** a gym is saved and the user turns "My gym only" off
- **THEN** every exercise is listed again

#### Scenario: Equipment filter within the gym

- **WHEN** the saved gym holds kettlebell and cable, and the user selects Kettlebell and Barbell in the Equipment filter
- **THEN** only the kettlebell exercises are listed, and turning "My gym only" off adds the barbell ones

#### Scenario: Coming back after saving a gym

- **WHEN** `/calibrate` is open with no gym saved, a gym with kettlebell and cable is saved elsewhere, and the user comes back to `/calibrate`
- **THEN** "My gym only" is shown and on, and the barbell exercises are no longer listed

#### Scenario: The picker

- **WHEN** a gym with only smith machine is saved and the user opens the picker
- **THEN** "My gym only" is on, the barbell exercise is not listed, and turning it off lists it

#### Scenario: The picker starts narrowed each time

- **WHEN** a gym is saved, the user turns "My gym only" off in the picker, cancels, and opens the picker again
- **THEN** "My gym only" is on again

### Requirement: The gym leaves saved choices alone

The gym SHALL only narrow what the `/calibrate` list and the picker offer. It SHALL NOT change or narrow the program, its days, workouts, calibrations or the calibration coverage summary: an exercise the gym can't do stays in the program and the editor's pool, and a calibrated one still counts in the coverage summary.

#### Scenario: A program exercise the gym can't do

- **WHEN** the program has Bench Press, a barbell exercise, and the saved gym has no equipment
- **THEN** the editor's pool still lists Bench Press, while the picker does not offer it until "My gym only" is turned off

#### Scenario: A calibration the gym can't do

- **WHEN** a barbell exercise working chest and triceps directly is calibrated and the saved gym has no barbell
- **THEN** its card is not listed on `/calibrate` while "My gym only" is on, and the coverage summary still counts chest and triceps
