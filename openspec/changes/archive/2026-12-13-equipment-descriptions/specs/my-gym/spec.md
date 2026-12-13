## ADDED Requirements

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
