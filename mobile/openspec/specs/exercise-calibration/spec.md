# exercise-calibration Specification

## Purpose

Working sets should be hard but stop short of failure, so the user needs to know what failure feels like on each exercise. They also need to know whether the exercise is worth doing every week. Calibrating an exercise answers both, by recording one set taken to failure.

The results give the program a starting point (see `program-builder`). They also show which muscle groups have no calibrated exercise yet, to help decide what to calibrate next.

## Requirements

### Requirement: Any exercise can be calibrated

The user SHALL be able to calibrate any of the app's built-in exercises by recording one set taken to failure: the reps, the weight in pounds, how long it took, how much they enjoyed the exercise, and any notes. Notes are optional. So is weight, for exercises that use only bodyweight, a band, a suspension trainer or no equipment.

#### Scenario: A finished calibration is kept

- **WHEN** the user records 12 reps of Bench Press at 135 lbs in 45 seconds, rated thumbs up, with no notes
- **THEN** Bench Press is calibrated with those values

#### Scenario: A calibration with something missing can't be saved

- **WHEN** the user has filled in reps, weight and time, but not how much they enjoyed it
- **THEN** it can't be saved yet

#### Scenario: A bodyweight exercise doesn't need a weight

- **WHEN** the user records 8 reps of Pull-Up in 30 seconds, rated thumbs up, with no weight
- **THEN** Pull-Up is calibrated at 8 reps with no weight, rather than 0 lbs

### Requirement: Enjoyment is always the user's own answer

The user SHALL rate how happy they'd be doing the exercise every week, not how easy it was, on five steps from two thumbs down to two thumbs up. The app says that's what the rating means, and never suggests one for an exercise that hasn't been calibrated.

#### Scenario: A first calibration starts with no rating

- **WHEN** the user calibrates Squat for the first time
- **THEN** it has no rating until they choose one

### Requirement: The set's time can be exact or rough

The user SHALL be able to time the set in the app and correct the result, enter the seconds themselves, or only say it was short, moderate or long. Saving while the app is still timing uses the time so far. A calibration keeps either an exact time or a rough one, never both.

#### Scenario: A timed set can be corrected

- **WHEN** the app timed the set at 42 seconds, and the user changes that to 38
- **THEN** the calibration's time is 38 seconds

#### Scenario: Changing to a rough time drops the exact one

- **WHEN** the user has entered 42 seconds, then says the set was moderate instead
- **THEN** the calibration's time is moderate, with no seconds

#### Scenario: Saving while still timing keeps the time so far

- **WHEN** Pull-Up was calibrated at 42 seconds, and the user times a new set and saves 30 seconds in
- **THEN** the calibration's time is 30 seconds

### Requirement: Calibrating again replaces the last result

An exercise SHALL have only one calibration. Calibrating it again starts from the last one's values, and saving replaces it. Earlier results aren't kept.

#### Scenario: Only what changed has to be entered

- **WHEN** Bench Press was calibrated at 10 reps and 135 lbs, and the user changes only the reps to 12
- **THEN** its one calibration is 12 reps at 135 lbs

### Requirement: Exercises can be compared before choosing one

Wherever the user chooses an exercise to calibrate or add to the program, each one SHALL show its name, its equipment, and which muscle groups it works directly (primary muscles) and indirectly (secondary muscles). Calibrated ones also show their last reps, weight and enjoyment. In Calibration, exercises that work the most muscle groups come first, after any order by direct and indirect work.

#### Scenario: Working more muscle groups puts an exercise higher

- **WHEN** one exercise works 5 muscle groups and another works 2
- **THEN** the one that works 5 comes first

#### Scenario: The last result shows without opening the exercise

- **WHEN** Bench Press was calibrated at 12 reps and 135 lbs, rated thumbs up
- **THEN** it's listed with 12 reps, 135 lbs and thumbs up

### Requirement: A damaged calibration never gets in the way

A saved calibration that can't be read SHALL count as not calibrated everywhere in the app, and calibrating the exercise again replaces it. Every other exercise and calibration keeps working.

#### Scenario: One damaged calibration doesn't affect another

- **WHEN** Squat's calibration can't be read and Bench Press's can
- **THEN** Squat is listed wherever exercises that aren't calibrated are, and only Bench Press shows as calibrated

### Requirement: Calibration starts with how many calibrated exercises work each muscle group

Calibration SHALL start with all 12 muscle groups, and how many calibrated exercises work each one directly and indirectly. Every calibrated exercise counts, even one the gym can't do. The groups are always in the same order, apart from any that aren't covered yet.

#### Scenario: Direct and indirect are counted apart

- **WHEN** Bench Press (primary chest) and Pull-Up (primary lats, secondary chest) are calibrated
- **THEN** chest has 1 direct and 1 indirect, and lats has 1 direct

### Requirement: Only muscle groups that nothing works stand out

A muscle group SHALL count as covered when at least one calibrated exercise works it, directly or indirectly. Groups that aren't covered come first, set apart from the rest. Once every group is covered, none is set apart.

#### Scenario: Indirect work covers a group

- **WHEN** only Bench Press (primary chest, secondary triceps) is calibrated
- **THEN** chest and triceps are covered, and the other 10 groups are set apart as not covered yet

#### Scenario: A group worked only indirectly isn't a problem to fix

- **WHEN** every group is covered, and forearms only indirectly
- **THEN** forearms is in its usual place with 1 indirect, and no group is set apart

### Requirement: Each muscle group has its exercises to calibrate and its calibrated ones

For any muscle group, the user SHALL be able to see the exercises that work it and aren't calibrated yet and, apart from those, the ones that are. Both start with the ones that work it directly. Filters (see `exercise-filters`) narrow only the ones not calibrated yet, and stay as they were after calibrating one.

#### Scenario: A direct exercise is easy to add to a group only worked indirectly

- **WHEN** calves are worked only by Barbell Lunge, indirectly, and the user goes to calves
- **THEN** exercises that work calves directly are listed first among those to calibrate, and Barbell Lunge is with the calibrated ones

#### Scenario: A calibrated exercise moves to the calibrated ones

- **WHEN** the user goes to calves, calibrates Single Leg Calf Raise and comes back
- **THEN** it's with the calibrated exercises, and the filters are as they were

### Requirement: Every exercise can be searched without choosing a muscle group

The user SHALL be able to search every exercise by name without choosing a muscle group first, including calibrated ones and ones that list no muscle groups. Exercises the gym can't do are listed after the rest, and said to be so.

#### Scenario: An exercise the gym can't do can still be found

- **WHEN** the gym has no band and the user searches for "band curl"
- **THEN** Band Curl is listed as needing equipment the gym doesn't have, and can be calibrated

### Requirement: Equipment stays chosen between muscle groups

The equipment the user filters by SHALL stay the same as they move between muscle groups, and start over the next time they come to Calibration. Other muscle groups they filter by last only until they leave the group they're looking at.

#### Scenario: The next muscle group keeps the equipment

- **WHEN** the user narrows biceps to dumbbell exercises that also work forearms, and then goes to chest
- **THEN** chest lists dumbbell exercises, whether or not they work forearms

### Requirement: A finished calibration is saved only once

Once the user saves a calibration, trying to save it again SHALL do nothing. The exception is when saving fails: what they entered stays, and they can save it again.

#### Scenario: Saving twice in a row counts once

- **WHEN** the user saves a calibration of Bench Press, and tries to save it again before the first save is done
- **THEN** it's saved once, and the user ends up where they would after saving once

#### Scenario: A failed save can be tried again

- **WHEN** saving 12 reps of Bench Press at 135 lbs fails, and the user saves again without changing anything
- **THEN** Bench Press is calibrated at 12 reps and 135 lbs

### Requirement: Leaving while a calibration is being saved doesn't stop the save or move the user

The user SHALL be able to leave a calibration while it's still being saved. Leaving doesn't stop the save, and when the save is done, the user stays where they went.

#### Scenario: Going back early still saves, and goes back only once

- **WHEN** the user saves Bench Press at 15 reps and 95 lbs, and goes back to the chest exercises before the save is done
- **THEN** Bench Press is calibrated at 15 reps and 95 lbs, and the user is still at the chest exercises

### Requirement: A muscle group's exercises can be searched

The user SHALL be able to search the exercises that work a muscle group by name, both the ones to calibrate and the calibrated ones. While searching, they can tell how many calibrated ones match, even while looking at the ones to calibrate. The search stays as it was after calibrating an exercise, and ends when they leave the muscle group.

#### Scenario: Only the muscle group's own exercises are found

- **WHEN** the user goes to biceps and searches for "curl"
- **THEN** Band Curl is listed, and Leg Curl, which doesn't work biceps, isn't

#### Scenario: An exercise that's already calibrated can still be found

- **WHEN** Dumbbell Curl is calibrated, and the user searches for "dumbbell curl" among the biceps exercises to calibrate
- **THEN** they're told that none left to calibrate has that name, and that 1 calibrated one matches

#### Scenario: Several matches can be calibrated in a row

- **WHEN** the user searches biceps for "curl", calibrates Band Curl and comes back
- **THEN** the other curls still to calibrate are listed, without searching again

#### Scenario: The next muscle group starts with no search

- **WHEN** the user searches biceps for "curl", and then goes to chest
- **THEN** chest's exercises aren't narrowed by name
