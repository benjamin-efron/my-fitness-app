# my-gym Specification

## Purpose

Records what equipment the user has, so that exercise lists offer only what can actually be done, without setting the equipment filter again every time.

## Requirements

### Requirement: A gym can have any equipment the exercises use

The user SHALL be able to tick any kind of equipment the app's exercises use, one by one or all at once.

#### Scenario: Every gym has bodyweight and no equipment

- **WHEN** the user sets up a gym
- **THEN** bodyweight and no equipment aren't there to tick, and the app says they're always included

### Requirement: The gym changes only when it's saved

Ticks SHALL count only once the user saves. There is one gym, and saving replaces it.

#### Scenario: Leaving without saving changes nothing

- **WHEN** the user ticks dumbbell and leaves without saving
- **THEN** the gym is as it was before

#### Scenario: A saved gym is kept for next time

- **WHEN** a gym with dumbbell and machine is saved and the user opens My Gym
- **THEN** only dumbbell and machine are ticked

#### Scenario: A gym with nothing ticked allows only exercises that need no equipment

- **WHEN** the user saves with nothing ticked
- **THEN** exercise lists offer only bodyweight and no-equipment exercises

### Requirement: Every kind of equipment is explained

Every kind of equipment SHALL have a short description of what it is.

#### Scenario: Reading about equipment doesn't tick it

- **WHEN** the user opens the description of smith machine
- **THEN** it says what a smith machine is, and smith machine isn't ticked

### Requirement: Exercise lists can show only what the gym can do

With a gym saved, the calibration list (see `exercise-calibration`) and the list for adding to the program (see `program-builder`) SHALL offer "My gym only", on each time the list is opened. With no gym saved, it isn't offered and nothing is left out.

#### Scenario: An exercise is left out if the gym lacks anything it needs

- **WHEN** the gym has a kettlebell and a cable machine, and the user opens the calibration list
- **THEN** kettlebell, cable and bodyweight exercises are listed, and any that need a barbell aren't

#### Scenario: Showing every exercise lasts until the list is closed

- **WHEN** the user turns "My gym only" off, leaves the list, and opens it again
- **THEN** every exercise was listed while it was off, and it's on again

#### Scenario: Other filters still apply

- **WHEN** the gym has no barbell and the user filters the list by barbell
- **THEN** no exercises are listed until "My gym only" is turned off

### Requirement: The gym never changes plans or records

The gym SHALL NOT change the program, its days, workouts or calibrations, even where they use equipment it doesn't have.

#### Scenario: The program keeps exercises the gym can't do

- **WHEN** Bench Press is in the program and a gym with no barbell is saved
- **THEN** Bench Press stays in the program

#### Scenario: Calibrations the gym can't do still count

- **WHEN** a calibrated barbell exercise is left out of the calibration list by "My gym only"
- **THEN** it still counts toward muscle group coverage
