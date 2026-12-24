# saved-data Specification

## Purpose

Keeps everything the user records, on the phone. My Gym, Calibration, Program, Workout, History and the debug tools all save and read through it, so its promises hold for every one of them.

## Requirements

### Requirement: What's saved stays until it's replaced or cleared

The gym, calibrations, the program and workouts SHALL stay saved when the app or the phone restarts, until the user replaces or clears them. They're kept only on the phone.

#### Scenario: Everything is still there after a restart

- **WHEN** the user has a gym, a calibration, a program and a finished workout, and restarts the phone
- **THEN** all four are still there

### Requirement: What's read back is what was saved

Saved data SHALL be read back with the same values, in the same order. A blank value stays blank rather than becoming 0, and something saved with nothing in it is different from nothing saved.

#### Scenario: Order, fractions and blanks are kept

- **WHEN** a program is saved with Squat first, then Bench Press at 62.5 lbs with no reps
- **THEN** it's read back with Squat first, and Bench Press at 62.5 lbs with no reps

#### Scenario: A gym with no equipment is still a gym

- **WHEN** a gym with no equipment is saved
- **THEN** reading it gives a gym with no equipment, rather than no gym

### Requirement: A save happens completely or not at all

If a save fails or is interrupted, what was saved before SHALL stay exactly as it was. When a save fails, whatever asked for it is told.

#### Scenario: A failed save keeps the old program

- **WHEN** a program with 4 exercises is saved, and saving a change to it fails partway
- **THEN** the program still has the same 4 exercises, with the same days and warmup

#### Scenario: A workout is never both finished and unfinished

- **WHEN** the app stops while a workout is being finished
- **THEN** the workout is either finished or still unfinished with every set it had, and never both or neither

### Requirement: Saves and reads happen in the order they're asked for

Each save and read SHALL see the result of everything asked for before it, even when nothing waited for the earlier ones. One that fails doesn't stop the ones after it.

#### Scenario: A slow save can't undo a later discard

- **WHEN** a change to the unfinished workout is slow to save, and the user discards the workout before it's done
- **THEN** there's no unfinished workout afterwards

#### Scenario: Saving works again after a failure

- **WHEN** one save fails and another is asked for after it
- **THEN** the second is saved

### Requirement: A damaged gym or program counts as none

A saved gym or program that can't be read SHALL count as not saved, rather than being used in part, and saving a new one replaces it. The exception is sets on a program's day that don't fit the program, which are left out on their own. Damaged calibrations and workouts are covered in `exercise-calibration` and `workout-tracker`.

#### Scenario: A damaged program can be replaced

- **WHEN** the saved program has an exercise with no readable number of weekly sets
- **THEN** there's no program, and one saved after that is read back as usual

#### Scenario: Sets for an exercise that isn't in the program are left out

- **WHEN** Day 1 has sets of Squat and Deadlift, and Deadlift isn't in the program
- **THEN** Day 1 has only Squat, and the rest of the program is as it was saved

### Requirement: Failing to read isn't mistaken for nothing saved

When saved data can't be reached at all, reading the program or workouts SHALL fail rather than say there are none, so nothing that's still there gets replaced. The gym and calibrations count as not saved until they can be read again.

#### Scenario: Adding an exercise can't replace a program that couldn't be read

- **WHEN** the program has Bench Press, and the user adds Squat while the program can't be reached
- **THEN** the program still has Bench Press, and the user can try again

### Requirement: Data from an older version never stops the app

Data saved by an older version of the app isn't converted. Where it no longer fits, it SHALL count as not saved, without affecting the other kinds of data, and every screen still opens. New data of that kind can't be saved until the user clears everything (see `debug-tools`).

#### Scenario: An outdated program leaves everything else working

- **WHEN** the program was saved by an older version, and lacks something this version needs
- **THEN** the app shows no program, and the gym, calibrations and workouts are still there
