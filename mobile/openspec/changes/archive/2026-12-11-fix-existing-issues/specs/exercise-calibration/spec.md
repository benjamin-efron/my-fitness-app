## MODIFIED Requirements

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

### Requirement: Calibration form

`/calibrate/[id]` SHALL be a single screen (not a multi-step wizard) for one exercise, with a header showing the exercise name, its named primary and secondary muscles, and its equipment, followed by these fields:

- **Reps completed**: reps achieved to failure, entered on a number pad and stored as an integer.
- **Weight used (lbs)**: the weight for that set, a plain decimal field in pounds.
- **Mental effort**: a 5-point thumbs scale (two thumbs down, thumbs down, neutral, thumbs up, two thumbs up) stored as an integer 1 to 5. It SHALL have no default and requires an explicit tap.
- **Time taken**: precise or approximate, as defined in the time entry requirement.
- **Notes (optional)**: free text.

If `id` does not match any exercise in the database the screen SHALL show "Exercise not found." instead of the form.

The keyboard SHALL never trap the user or hide the field being typed in. Every text field, including notes, SHALL share a "Done" keyboard toolbar that dismisses the keyboard, because the number pads have no return key and return in the notes field adds a new line. The form SHALL scroll so that fields near the bottom can be brought above the keyboard while it is up, and dragging the form down SHALL also dismiss the keyboard.

#### Scenario: Opening the form for a known exercise

- **WHEN** the user opens `/calibrate/<id>` for an exercise in the database
- **THEN** the header shows that exercise's name, primary muscles, secondary muscles, and equipment, and no effort level is selected

#### Scenario: Dismissing the keyboard from notes

- **WHEN** the user is typing in the notes field and taps "Done" on the keyboard toolbar
- **THEN** the keyboard is dismissed

#### Scenario: Unknown exercise id

- **WHEN** the screen is opened with an id that is not in the database
- **THEN** it shows "Exercise not found."
