# debug-tools Specification

## Purpose

Lets one kind of saved data be cleared without wiping the rest, for starting a feature over while trying the app. `/debug` lists the unfinished workout, workout history, this week's light or big week, calibration, the program and My Gym, each with what's saved now and a Clear button that asks first, plus "Clear everything". This capability covers the home screen's "Debug tools" link, the `/debug` screen, and the summaries and clears in `src/data/debugData.ts`.

Out of scope, and constraining future changes until a change says otherwise:

- No editing, exporting or seeding saved data.
- No clearing part of a kind, such as one exercise's calibration or one finished workout.

## Requirements

### Requirement: Home screen entry to the debug tools

The home screen (`/`) SHALL show a "Debug tools" link, last, below the My Gym link, that navigates to `/debug`.

#### Scenario: Opening the debug tools

- **WHEN** the user taps "Debug tools" on the home screen
- **THEN** the app navigates to `/debug`

#### Scenario: Where the link sits

- **WHEN** the home screen is shown
- **THEN** its links read "Start workout", "History", "This week", "Start Exercise Calibration", "Program Builder", "My Gym" and "Debug tools", in that order

### Requirement: A row for each kind of saved data

`/debug` SHALL show one row for each kind of saved data, in this order: "Unfinished workout" (the `currentWorkout` key), "Workout history" (`workouts`), "This week" (`week`), "Calibration" (every `calibration:` key), "Program" (`program`) and "My Gym" (`gym`). Each row SHALL show its name, a summary of what is saved, and a Clear button named "Clear" followed by the row's name. Until what is saved has been read, each summary SHALL read "Checking…".

The summary SHALL read "Nothing saved" when the kind has no key saved, and the Clear button SHALL then be disabled. Otherwise it SHALL describe what the app reads from it:

- Unfinished workout: "Day N, not finished".
- Workout history: "N finished workouts", or "1 finished workout".
- This week: "Light week, for this week" or "Big week, for this week"; "Saved, but not in use this week" when the saved week is for another week or can't be read.
- Calibration: "N exercises calibrated", or "1 exercise calibrated", counting only calibrations that name their exercise, followed by ", N can't be read" when some `calibration:` keys can't be read. When none can be read, it reads "Saved, but can't be read".
- Program: "N exercises", or "1 exercise", followed by " on N days" (or " on 1 day") when the program is split into days.
- My Gym: "N kinds of equipment", "1 kind of equipment", or "Bodyweight only" when the gym has none ticked.

A key that exists but can't be read (not JSON, or not the shape the app reads) SHALL read "Saved, but can't be read", with Clear enabled. Reading the summaries SHALL never crash the screen: if the saved keys themselves can't be listed, the screen SHALL read "Couldn't read what's saved. Go back and open this screen again." and keep the buttons usable.

#### Scenario: A fresh install

- **WHEN** the user opens `/debug` with nothing saved
- **THEN** every row reads "Nothing saved" and every row's Clear is disabled

#### Scenario: Data saved

- **WHEN** two exercises are calibrated, a program with one exercise not split into days is saved, and the user opens `/debug`
- **THEN** Calibration reads "2 exercises calibrated", Program reads "1 exercise", both their Clear buttons are enabled, and My Gym's Clear is disabled

#### Scenario: Everything saved

- **WHEN** an unfinished Day 2 workout, two finished workouts, a light week for this week, two calibrations, a program with two exercises on three days and a gym with three kinds of equipment are saved
- **THEN** the rows read "Day 2, not finished", "2 finished workouts", "Light week, for this week", "2 exercises calibrated", "2 exercises on 3 days" and "3 kinds of equipment"

#### Scenario: Some calibrations can't be read

- **WHEN** two calibrations are saved and a third `calibration:` key holds text that isn't JSON
- **THEN** Calibration reads "2 exercises calibrated, 1 can't be read"

#### Scenario: Storage can't be read

- **WHEN** listing the saved keys fails as `/debug` opens
- **THEN** the screen reads "Couldn't read what's saved. Go back and open this screen again."

#### Scenario: Leftover data

- **WHEN** the program, unfinished workout, workout history and gym keys hold text that isn't JSON, and the week key holds a week saved for an earlier week
- **THEN** those rows read "Saved, but can't be read", and This week reads "Saved, but not in use this week"

### Requirement: Clearing one kind

Tapping a row's Clear SHALL ask first, inside that row: "Clear X? This can't be undone.", where X is "the unfinished workout", "every finished workout", "this week's light or big week", "every calibration", "the program, with its Day Plan and warmups" or "the saved gym", with a "Cancel" button and a "Yes, clear" button. Nothing saved SHALL change until "Yes, clear" is tapped. "Cancel" SHALL close the question and change nothing. Only one question SHALL be open at a time: tapping another Clear SHALL close the first question and open its own.

"Yes, clear" SHALL remove that kind's keys and no others, then read every summary again, so the row reads "Nothing saved", and the screen SHALL read "Cleared X." If removing fails, the screen SHALL read "Couldn't clear that. Try again." and the row SHALL keep its summary.

#### Scenario: Asking first

- **WHEN** two exercises are calibrated and the user taps "Clear Calibration"
- **THEN** the Calibration row reads "Clear every calibration? This can't be undone." and both calibrations are still saved

#### Scenario: Confirming

- **WHEN** two exercises are calibrated, a program is saved, and the user taps "Clear Calibration", then "Yes, clear"
- **THEN** both `calibration:` keys are removed, the program is still saved, Calibration reads "Nothing saved" with Clear disabled, Program still shows its summary, and the screen reads "Cleared every calibration."

#### Scenario: Cancelling

- **WHEN** the user taps "Clear Calibration", then "Cancel"
- **THEN** the question closes and both calibrations are still saved

#### Scenario: One question at a time

- **WHEN** the user taps "Clear Calibration", then "Clear Program"
- **THEN** only the Program row's question is open, reading "Clear the program, with its Day Plan and warmups? This can't be undone."

#### Scenario: Each kind clears only its own keys

- **WHEN** one of every kind is saved, plus a key the app doesn't know about, and the user clears any one kind
- **THEN** only that kind's keys are removed

#### Scenario: A failed clear

- **WHEN** removing the calibrations fails after "Yes, clear"
- **THEN** the screen reads "Couldn't clear that. Try again." and Calibration still reads "2 exercises calibrated"

### Requirement: Clearing everything

Below the rows, a "Clear everything" button SHALL ask the same way: "Clear everything the app has saved? This can't be undone." with "Cancel" and "Yes, clear". Confirming SHALL remove every saved key, including keys no row covers, read the summaries again, and read "Cleared everything." It shares the one open question with the rows.

#### Scenario: Clearing everything

- **WHEN** calibrations, a program and a key the app doesn't know about are saved, and the user taps "Clear everything", then "Yes, clear"
- **THEN** no key is left, every row reads "Nothing saved", and the screen reads "Cleared everything."
