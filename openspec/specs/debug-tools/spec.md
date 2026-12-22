# debug-tools Specification

## Purpose

Lets one part of the app be started over while trying it out, without deleting the app and losing everything else.

## Requirements

### Requirement: What's saved can be seen for each kind of data

The debug tools SHALL say what's saved for each of these: the unfinished workout, workout history, calibration, the program, and My Gym. Saved data the app can't read still shows as saved and can be cleared, and a kind with nothing saved can't be. That includes data an older version of the app saved in a form this version doesn't read, which never stops the app from opening. Clearing it is how the app starts saving that kind again, since older saved data isn't converted.

#### Scenario: Calibration shows how many exercises are calibrated

- **WHEN** two exercises are calibrated and nothing else is saved
- **THEN** calibration shows 2 exercises, and the rest show nothing saved and can't be cleared

#### Scenario: Data the app can't read can still be cleared

- **WHEN** the saved program is damaged
- **THEN** the program shows as saved but unreadable, and clearing it works

#### Scenario: A program saved by an older version can be cleared and replaced

- **WHEN** an older version of the app saved a program in a form this version can't read, and the user opens the app
- **THEN** the app opens, the debug tools show the program as saved but unreadable, and once it's cleared the user can build and save a new program

### Requirement: Clearing one kind leaves the rest alone

Clearing one kind SHALL remove all of it and nothing else. Clearing the program takes its days and warmups with it. Part of a kind, such as a single workout, can't be cleared on its own.

#### Scenario: Clearing calibration keeps the program

- **WHEN** two exercises are calibrated, a program is saved, and the user clears calibration
- **THEN** no exercise is calibrated, and the program is unchanged

### Requirement: Clearing everything leaves nothing behind

The user SHALL be able to clear everything the app has saved at once, including leftovers that don't belong to any of the kinds listed.

#### Scenario: The app is as it was when first installed

- **WHEN** the user clears everything
- **THEN** nothing is calibrated, and there's no program, gym or workout

### Requirement: Nothing is cleared without confirming

Every clear SHALL say what will be removed and ask for confirmation first, about one thing at a time. If clearing fails, the screen says so.

#### Scenario: Cancelling clears nothing

- **WHEN** the user is asked to confirm clearing calibration and cancels
- **THEN** every calibration is still saved

#### Scenario: Confirming clears only the latest choice

- **WHEN** the user is asked about calibration and then chooses to clear the program and confirms
- **THEN** the program is cleared, and every calibration is still saved
