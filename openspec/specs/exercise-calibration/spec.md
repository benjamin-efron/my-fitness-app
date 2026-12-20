# exercise-calibration Specification

## Purpose

Working sets should be hard but stop short of failure, so the user needs to know what failure feels like on each exercise. They also need to know whether the exercise is worth doing every week. Calibrating an exercise answers both, by recording one set taken to failure.

The results give the program a starting point (see `program-builder`). They also show which muscle groups have no calibrated exercise yet, to help decide what to calibrate next.

## Requirements

### Requirement: Any exercise can be calibrated

The user SHALL be able to calibrate any of the app's built-in exercises by recording one set taken to failure: the reps, the weight in pounds, how long it took, how much they enjoyed the exercise, and any notes. Only the notes are optional.

#### Scenario: A finished calibration is kept

- **WHEN** the user records 12 reps of Bench Press at 135 lbs in 45 seconds, rated thumbs up, with no notes
- **THEN** Bench Press is calibrated with those values

#### Scenario: A calibration with something missing can't be saved

- **WHEN** the user has filled in reps, weight and time, but not how much they enjoyed it
- **THEN** it can't be saved yet

### Requirement: Enjoyment is always the user's own answer

The user SHALL rate how much they enjoyed the exercise, not how easy it was, on five steps from two thumbs down to two thumbs up. The app never suggests a rating for an exercise that hasn't been calibrated.

#### Scenario: A first calibration starts with no rating

- **WHEN** the user calibrates Squat for the first time
- **THEN** it has no rating until they choose one

### Requirement: The set's time can be exact or rough

The user SHALL be able to time the set in the app and correct the result, enter the seconds themselves, or only say it was short, moderate or long. A calibration keeps either an exact time or a rough one, never both.

#### Scenario: A timed set can be corrected

- **WHEN** the app timed the set at 42 seconds, and the user changes that to 38
- **THEN** the calibration's time is 38 seconds

#### Scenario: Changing to a rough time drops the exact one

- **WHEN** the user has entered 42 seconds, then says the set was moderate instead
- **THEN** the calibration's time is moderate, with no seconds

### Requirement: Calibrating again replaces the last result

An exercise SHALL have only one calibration. Calibrating it again starts from the last one's values, and saving replaces it. Earlier results aren't kept.

#### Scenario: Only what changed has to be entered

- **WHEN** Bench Press was calibrated at 10 reps and 135 lbs, and the user changes only the reps to 12
- **THEN** its one calibration is 12 reps at 135 lbs

### Requirement: Exercises can be compared before choosing one

The calibration list SHALL show each exercise's name, its equipment, whether it's calibrated, and which muscle groups it works directly (primary muscles) and indirectly (secondary muscles). Exercises that work the most muscle groups come first.

#### Scenario: Working more muscle groups puts an exercise higher

- **WHEN** one exercise works 5 muscle groups and another works 2
- **THEN** the one that works 5 comes first

### Requirement: Exercises can be found by name, muscle group and equipment

The user SHALL be able to narrow the list by any part of an exercise's name (ignoring capital letters), by muscle groups and by equipment, as well as by their gym (see `my-gym`). An exercise is listed only if it passes every filter in use. With several muscle groups or kinds of equipment picked, matching any one of them is enough. Working a muscle group indirectly counts as a match.

#### Scenario: Either of two muscle groups is enough

- **WHEN** the user picks biceps and calves
- **THEN** exercises that work only one of them are listed

#### Scenario: Different filters must all match

- **WHEN** the user picks chest and barbell
- **THEN** a dumbbell exercise that works chest isn't listed

#### Scenario: Capital letters don't matter in a name

- **WHEN** the user searches for "curl"
- **THEN** Hammer Curl is listed

### Requirement: Exercises that work a chosen muscle group directly come first

When the list is narrowed to exactly one muscle group, exercises that work it directly SHALL come before those that work it indirectly. The user can reverse that.

#### Scenario: Direct beats working more muscle groups

- **WHEN** the list is narrowed to biceps, one exercise works only biceps, and another works 5 muscle groups with biceps indirectly
- **THEN** the one that works only biceps comes first

### Requirement: The user can always tell which muscle groups and equipment are filtered

The list SHALL always say which muscle groups and equipment it's narrowed to. Each of the two can be cleared without changing the other.

#### Scenario: Clearing one filter keeps the other

- **WHEN** the list is narrowed to chest and barbell, and the user clears the muscle groups
- **THEN** it's still narrowed to barbell

### Requirement: Calibrated exercises can be hidden

The user SHALL be able to hide exercises that are already calibrated, leaving the ones still to do. They're shown until the user hides them.

#### Scenario: A newly calibrated exercise is hidden too

- **WHEN** calibrated exercises are hidden and the user calibrates Squat
- **THEN** Squat is no longer listed

### Requirement: Filters last until the user leaves the list

The search and every filter SHALL stay as they are while the user calibrates exercises from the list, and start fresh the next time they come to it.

#### Scenario: Calibrating an exercise keeps the filters

- **WHEN** the list is narrowed to shoulders and the user calibrates an exercise from it
- **THEN** the list is still narrowed to shoulders

#### Scenario: Coming back later starts fresh

- **WHEN** the list is narrowed to shoulders, and the user leaves it and comes back
- **THEN** it isn't narrowed to any muscle group

### Requirement: The user can see which muscle groups are covered

The app SHALL show how many of the 12 muscle groups are covered, which are missing, and which calibrated exercises work each one, directly or indirectly. A group is covered when at least one calibrated exercise works it directly. Every calibrated exercise counts, even if the list's filters leave it out. Missing groups come first.

#### Scenario: Indirect work doesn't cover a group

- **WHEN** only Bench Press (primary chest, secondary triceps) is calibrated
- **THEN** 1 of 12 groups is covered, and triceps is missing, with Bench Press shown as working it indirectly

### Requirement: Coverage leads to exercises for a muscle group

From any muscle group's coverage, the user SHALL be able to narrow the list to that group alone. This clears the search and any other muscle groups, and leaves the other filters as they were.

#### Scenario: An old search can't hide the results

- **WHEN** the user has searched for "squat" among dumbbell exercises, and goes from coverage to forearms
- **THEN** every dumbbell exercise that works forearms is listed

### Requirement: A damaged calibration never gets in the way

A saved calibration that can't be read SHALL count as not calibrated everywhere in the app, and calibrating the exercise again replaces it. Every other exercise and calibration keeps working.

#### Scenario: One damaged calibration doesn't affect another

- **WHEN** Squat's calibration can't be read and Bench Press's can
- **THEN** both exercises are listed, and only Bench Press shows as calibrated
