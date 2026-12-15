# debug-tools Specification

## Purpose

Lets one part of the app be started over while trying it out, without deleting the app and losing everything else.

## Requirements

### Requirement: Seeing what's saved

The debug tools SHALL be reachable from the home screen and say what's saved for each of these: the unfinished workout, workout history, this week's light or big week, calibration, the program, and My Gym. Saved data the app can't read can still be cleared.

#### Scenario: Some data saved

- **WHEN** two exercises are calibrated and nothing else is saved
- **THEN** calibration shows 2 exercises, and the rest show nothing saved and can't be cleared

#### Scenario: Data that can't be read

- **WHEN** the saved program is damaged
- **THEN** the program shows as saved but unreadable, and clearing it works

#### Scenario: A light week from last week

- **WHEN** the saved light week was for an earlier week
- **THEN** it shows as saved but not in use

### Requirement: Clearing one kind of data

Clearing one kind SHALL remove all of it and nothing else. Clearing the program takes its days and warmups with it. Part of a kind, such as a single workout, can't be cleared on its own.

#### Scenario: Clearing calibration

- **WHEN** two exercises are calibrated, a program is saved, and the user clears calibration
- **THEN** no exercise is calibrated, and the program is unchanged

### Requirement: Clearing everything

The user SHALL be able to clear everything the app has saved at once, including leftovers that don't belong to any of the kinds listed.

#### Scenario: Starting over

- **WHEN** the user clears everything
- **THEN** the app is as it was when first installed

### Requirement: Asking before clearing

Every clear SHALL say what will be removed and ask for confirmation first, about one thing at a time. If clearing fails, the screen says so.

#### Scenario: Changing their mind

- **WHEN** the user is asked to confirm clearing calibration and cancels
- **THEN** every calibration is still saved

#### Scenario: Choosing something else instead

- **WHEN** the user is asked about calibration and then chooses to clear the program
- **THEN** only the question about the program is open
