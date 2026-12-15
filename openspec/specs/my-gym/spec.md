# my-gym Specification

## Purpose

Records what equipment the user has, so that exercise lists offer only what can actually be done, without setting the equipment filter again every time.

## Requirements

### Requirement: Choosing equipment

My Gym SHALL be reachable from the home screen and list every kind of equipment the app's exercises use, to tick one by one or all at once. Bodyweight and no equipment aren't in the list to tick, because every gym has them, and the screen says they're included.

#### Scenario: Coming back to a saved gym

- **WHEN** a gym with dumbbell and machine is saved and the user opens My Gym
- **THEN** only dumbbell and machine are ticked

### Requirement: Saving the gym

Ticks SHALL count only once the user saves. There is one gym, and saving replaces it. A gym with nothing ticked can be saved, and means only exercises that need no equipment.

#### Scenario: Leaving without saving

- **WHEN** the user ticks dumbbell and leaves without saving
- **THEN** the gym is as it was before

#### Scenario: Nothing ticked

- **WHEN** the user saves with nothing ticked
- **THEN** exercise lists offer only bodyweight and no-equipment exercises

### Requirement: What each piece of equipment is

Every kind of equipment SHALL have a short description of what it is, opened and closed with a "?" beside it or a long press. Opening one never ticks anything, and several can be open at once.

#### Scenario: Looking up a name

- **WHEN** the user long presses smith machine
- **THEN** its description shows, and it isn't ticked

### Requirement: My gym only

With a gym saved, the calibration list (see `exercise-calibration`) and the list for adding to the program (see `program-builder`) SHALL offer "My gym only", on each time the list is opened. It leaves out exercises that need anything the gym doesn't have, and works together with the other filters. With no gym saved, it isn't offered and nothing is left out.

#### Scenario: A gym with some equipment

- **WHEN** the gym has a kettlebell and a cable machine, and the user opens the calibration list
- **THEN** kettlebell, cable and bodyweight exercises are listed, and barbell ones aren't

#### Scenario: Seeing everything

- **WHEN** the user turns "My gym only" off, leaves the list, and opens it again
- **THEN** every exercise was listed while it was off, and it's on again

#### Scenario: Filtering by equipment the gym lacks

- **WHEN** the gym has no barbell and the user filters the list by barbell
- **THEN** no exercises are listed until "My gym only" is turned off

### Requirement: The gym only narrows lists

The gym SHALL NOT change the program, its days, workouts or calibrations, even where they use equipment it doesn't have.

#### Scenario: A program exercise the gym can't do

- **WHEN** Bench Press is in the program and a gym with no barbell is saved
- **THEN** Bench Press stays in the program

#### Scenario: A calibration the gym can't do

- **WHEN** a calibrated barbell exercise is left out of the calibration list by "My gym only"
- **THEN** it still counts toward muscle group coverage
