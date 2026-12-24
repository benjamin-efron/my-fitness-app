# Spec Delta

## MODIFIED Requirements

### Requirement: A typed value counts without being set

A weight or reps SHALL count as soon as it's typed, whatever the user does next. Text that isn't valid, such as 0 reps or a weight below 0, never counts: the set keeps the value it had before typing. Until it's fixed, the user can't change anything else in that exercise, go to another exercise or save the workout, and trying to tells them what to type. They can still discard the workout.

#### Scenario: Completing a set uses the typed weight

- **WHEN** a set is at 135 lbs, and the user types 145 and completes it without setting it
- **THEN** the set is logged at 145 lbs

#### Scenario: Finishing uses a typed correction

- **WHEN** a set is logged at 135 lbs, and the user types 125 for it and finishes the workout without setting it
- **THEN** the workout is saved with that set at 125 lbs

#### Scenario: Closing the app keeps a typed value

- **WHEN** the user types 125 for a set at 135 lbs, closes the app without setting it and comes back
- **THEN** the set is at 125 lbs

#### Scenario: A typed value that isn't valid logs nothing

- **WHEN** the user types a weight that isn't a number and completes the set
- **THEN** nothing is logged, the typed text stays, and the user is told what to type

#### Scenario: A typed value that isn't valid holds up finishing

- **WHEN** a set is logged at 135 lbs, and the user types a weight for it that isn't a number and finishes the workout
- **THEN** the workout isn't finished, the typed text stays, and the user is told what to type
