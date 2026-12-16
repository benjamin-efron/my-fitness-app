# exercise-calibration Specification

## Purpose

Working sets should be hard but stop short of failure, so the user needs to know what failure feels like on each exercise, and whether the exercise is worth doing at all. Calibrating an exercise records one set taken to failure: the reps, weight, time and mental effort. `program-builder` uses the results to fill in reps and weight and to estimate how long days take.

The list of exercises also shows which muscle groups the calibrated ones cover, to help plan a first program and decide what to calibrate next.

## Requirements

### Requirement: Browsing exercises

Calibration SHALL be reachable from the home screen and list the app's built-in exercises, those working the most muscle groups first. Each shows its name, equipment, whether it's calibrated, and its primary muscles set apart from its secondary ones, all in everyday names such as "Upper back". Any exercise can be opened, calibrated or not.

#### Scenario: Order of the list

- **WHEN** the list is shown with no muscle group picked
- **THEN** an exercise working 5 muscle groups comes before one working 2

#### Scenario: Coming back after calibrating

- **WHEN** the user saves a calibration and returns to the list
- **THEN** that exercise shows as calibrated

### Requirement: Searching and filtering

The list SHALL narrow by name, muscle group, equipment and, with a gym saved, what the gym can do (see `my-gym`). Several muscle groups or several kinds of equipment can be picked, and an exercise needs to match only one of each. A muscle group matches whether it's primary or secondary. An exercise is listed only if it passes every filter in use.

#### Scenario: Two muscle groups

- **WHEN** the user picks biceps and calves
- **THEN** exercises that work either one are listed

#### Scenario: Muscle group and equipment

- **WHEN** the user picks chest and barbell
- **THEN** only exercises that work chest and use a barbell are listed

#### Scenario: Searching by name

- **WHEN** the user searches for "curl"
- **THEN** every exercise with "curl" anywhere in its name is listed, in upper or lower case

### Requirement: Aiming at one muscle group

With exactly one muscle group picked, the list SHALL put exercises that work it as a primary muscle before those that work it only as a secondary muscle. The user can switch the two around.

#### Scenario: One group picked

- **WHEN** the user picks only biceps
- **THEN** exercises with biceps as a primary muscle come first

#### Scenario: A second group picked

- **WHEN** the user then picks calves too
- **THEN** the list goes back to its usual order, and the switch is gone

### Requirement: Seeing what's filtered

The muscle group and equipment filters SHALL each show what's picked even while closed. Opening one shows every option at once, with no sideways scrolling, and closes the other. Each can be cleared without changing any other filter.

#### Scenario: Nothing picked

- **WHEN** the list is first opened
- **THEN** both filters are closed and say that nothing is narrowed

#### Scenario: Several picked

- **WHEN** the user picks chest, lats and biceps and closes the filter
- **THEN** it still shows chest and that two more are picked

### Requirement: Hiding calibrated exercises

The user SHALL be able to hide the exercises already calibrated, leaving the ones still to do. They're shown unless the user hides them.

#### Scenario: Calibrating with the switch on

- **WHEN** calibrated exercises are hidden and the user calibrates one more
- **THEN** it's gone from the list when they return

### Requirement: Filters last one visit

Search, filters and switches SHALL stay as they are while the user opens exercises and returns, and go back to how they started once the user leaves the list.

#### Scenario: Opening an exercise and returning

- **WHEN** the user picks shoulders, opens an exercise and goes back
- **THEN** shoulders is still picked

#### Scenario: Leaving the list

- **WHEN** the user picks shoulders, returns to the home screen and opens the list again
- **THEN** no muscle group is picked

### Requirement: Muscle group coverage

The list SHALL show how many of the 12 muscle groups are covered and name the missing ones. A group is covered when at least one calibrated exercise works it as a primary muscle. Every calibrated exercise counts, including those the filters hide.

#### Scenario: Worked only indirectly

- **WHEN** only Bench Press (primary chest, secondary triceps and shoulders) is calibrated
- **THEN** 1 of 12 groups is covered, and triceps and shoulders are not

#### Scenario: Nothing calibrated

- **WHEN** no exercise is calibrated
- **THEN** it shows 0 of 12 covered and suggests calibrating one, instead of naming all 12

### Requirement: Coverage details

Tapping the coverage SHALL open all 12 groups with the calibrated exercises that work each, marking the ones that work it only indirectly. Groups with nothing come first, then those worked only indirectly, then covered ones with the fewest exercises working them directly. Closing it returns to the list.

#### Scenario: Direct and indirect exercises

- **WHEN** Bench Press (primary chest, secondary triceps) and Dip (primary triceps, secondary chest) are calibrated
- **THEN** chest lists Bench Press, and Dip as indirect, while triceps lists Dip, and Bench Press as indirect

### Requirement: From a muscle group to its exercises

One tap on a group in the coverage details SHALL narrow the list to that group alone, with exercises that work it directly first. Any search is cleared, so it can't hide the results. The other filters stay as they were.

#### Scenario: Finding something for a missing group

- **WHEN** glutes is picked with a search typed in, and the user chooses forearms from the coverage details
- **THEN** the search is empty and the list is narrowed to forearms, not glutes

#### Scenario: An equipment filter in use

- **WHEN** only dumbbell exercises are listed and the user chooses forearms from the coverage details
- **THEN** only dumbbell exercises that work forearms are listed

### Requirement: Recording a calibration

A calibration SHALL record the reps reached at failure, the weight in pounds, the mental effort on a five-step scale from two thumbs down to two thumbs up, the time the set took, and optional notes. It can be saved once everything but the notes is filled in. Effort starts unpicked, so it's always the user's own answer.

#### Scenario: Effort not picked

- **WHEN** reps, weight and time are filled in but effort isn't
- **THEN** it can't be saved

#### Scenario: Saving

- **WHEN** the user fills in 12 reps, 135 lbs, thumbs up and 45 seconds, and saves
- **THEN** the exercise is calibrated with those values, and the user is back on the list

### Requirement: Recording the time

The time SHALL be either exact seconds, typed or taken with a stopwatch that shows the time as it runs, or a rough short, moderate or long. Only the kind that's selected when saving counts.

#### Scenario: Using the stopwatch

- **WHEN** the user starts the stopwatch and stops it 42 seconds later
- **THEN** the time is 42 seconds, and can still be changed by typing

#### Scenario: Switching to a rough time

- **WHEN** seconds are filled in, and the user switches to a rough time without picking one
- **THEN** it can't be saved until short, moderate or long is picked

### Requirement: Typing on the calibration form

The keyboard SHALL never trap the user. It can be closed from every field, including notes, and the form scrolls so that every field and Save can be reached while it's open.

#### Scenario: Writing notes

- **WHEN** the user is typing notes, where return starts a new line
- **THEN** the keyboard has a Done button that closes it

### Requirement: Calibrating again

Opening a calibrated exercise SHALL fill in its last calibration, and saving replaces it. Earlier calibrations aren't kept.

#### Scenario: A better result

- **WHEN** an exercise was calibrated at 10 reps and the user opens it, changes the reps to 12 and saves
- **THEN** its only calibration has 12 reps, with everything else as it was

### Requirement: Damaged calibrations

A saved calibration that can't be read SHALL count as not calibrated, everywhere calibrations are used. It never stops the calibration list or the Program Builder's exercise picker from showing every exercise. Calibrating the exercise again replaces it.

#### Scenario: One damaged calibration

- **WHEN** one exercise's saved calibration can't be read and another's can
- **THEN** both lists show every exercise, with only the readable one marked calibrated

#### Scenario: Calibrating over a damaged one

- **WHEN** the user calibrates an exercise whose saved calibration can't be read
- **THEN** it shows as calibrated with the new values
