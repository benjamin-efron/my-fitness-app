## MODIFIED Requirements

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
