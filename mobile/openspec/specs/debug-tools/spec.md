# debug-tools Specification

## Purpose

Lets one part of the app be started over while trying it out, without deleting the app and losing everything else.

## Requirements

### Requirement: What's saved can be seen for each kind of data

The debug tools SHALL say what's saved for each of these: the unfinished workout, workout history, calibration, the program, and My Gym. Saved data the app can't read still shows as saved and can be cleared, and a kind with nothing saved can't be.

#### Scenario: Calibration shows how many exercises are calibrated

- **WHEN** two exercises are calibrated and nothing else is saved
- **THEN** calibration shows 2 exercises, and the rest show nothing saved and can't be cleared

#### Scenario: Data the app can't read can still be cleared

- **WHEN** the saved program is damaged
- **THEN** the program shows as saved but unreadable, and clearing it works

### Requirement: Clearing one kind leaves the rest alone

Clearing one kind SHALL remove all of it and nothing else. Clearing the program takes its days and warmups with it. Part of a kind, such as a single workout, can't be cleared on its own.

#### Scenario: Clearing calibration keeps the program

- **WHEN** two exercises are calibrated, a program is saved, and the user clears calibration
- **THEN** no exercise is calibrated, and the program is unchanged

### Requirement: Clearing everything leaves nothing behind

The user SHALL be able to clear everything the app has saved at once, including leftovers that don't belong to any of the kinds listed. This works even when none of it can be read, and the app can save new data straight away.

#### Scenario: The app is as it was when first installed

- **WHEN** the user clears everything
- **THEN** nothing is calibrated, and there's no program, gym or workout

#### Scenario: Clearing everything fixes data from an older version

- **WHEN** the program was saved by an older version and no longer fits, and the user clears everything
- **THEN** a new program can be saved and is still there afterwards

### Requirement: Nothing is cleared without confirming

Every clear SHALL say what will be removed and ask for confirmation first, about one thing at a time. If clearing fails, the screen says so.

#### Scenario: Cancelling clears nothing

- **WHEN** the user is asked to confirm clearing calibration and cancels
- **THEN** every calibration is still saved

#### Scenario: Confirming clears only the latest choice

- **WHEN** the user is asked about calibration and then chooses to clear the program and confirms
- **THEN** the program is cleared, and every calibration is still saved
