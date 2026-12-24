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

### Requirement: Adding to the program starts with what the gym can do

With a gym saved, the list for adding to the program (see `program-builder`) SHALL leave out any exercise that needs something the gym doesn't have, unless the user chooses to include those until they leave the list. With no gym saved, no exercise is left out because of its equipment. Calibration uses the gym through its filters instead (see `exercise-filters`).

#### Scenario: An exercise is left out if the gym lacks anything it needs

- **WHEN** the gym has a kettlebell and a cable machine, Kettlebell Swing, Face Pull (cable), Pull-Up (bodyweight) and Bench Press (barbell) are calibrated, and the user adds an exercise to the program
- **THEN** Kettlebell Swing, Face Pull and Pull-Up are listed, and Bench Press isn't

#### Scenario: Showing every exercise lasts until the list is closed

- **WHEN** the user chooses to include exercises the gym can't do, leaves the list, and opens it again
- **THEN** the list is back to only what the gym can do

### Requirement: The gym never changes plans or records

The gym SHALL NOT change the program, its days, workouts or calibrations, even where they use equipment it doesn't have.

#### Scenario: The program keeps exercises the gym can't do

- **WHEN** Bench Press is in the program and a gym with no barbell is saved
- **THEN** Bench Press stays in the program

### Requirement: Saving the gym twice in a row saves it once

Once the user saves the gym, trying to save it again SHALL do nothing until they next open My Gym. The exception is when saving fails: the gym is as it was before, the ticks stay, and they can save again.

#### Scenario: A second try during the save changes nothing

- **WHEN** the user saves the gym, and tries to save it again before the first save is done
- **THEN** it's saved once, and the user ends up where they would after saving once

#### Scenario: A failed save can be tried again

- **WHEN** saving a gym with dumbbell ticked fails, and the user saves again without changing anything
- **THEN** the gym has dumbbell

### Requirement: Leaving while the gym is being saved doesn't stop the save or move the user

The user SHALL be able to leave My Gym while the gym is still being saved. Leaving doesn't stop the save, and when the save is done, the user stays where they went.

#### Scenario: Opening the program early still saves, and stays in the program

- **WHEN** the user ticks dumbbell and saves, then leaves and opens the program before the save is done
- **THEN** the gym has dumbbell, and the user is still in the program
