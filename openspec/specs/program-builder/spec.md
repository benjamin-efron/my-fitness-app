# program-builder Specification

## Purpose

Turns exercises into one standing weekly program. The week is the unit of planning: the user picks exercises and how many sets a week each gets, and sees straight away what that does for each muscle group (see `muscle-group-tiers`). They then split those sets across numbered days by hand, so there's something to pick from when starting a workout (see `workout-tracker`).

Calibration (see `exercise-calibration`) saves typing but is never required.

## Requirements

### Requirement: The whole program is in one place

The program SHALL be reachable from the home screen and show its muscle group bars, exact numbers for chosen muscle groups, its days, each exercise's weekly target, and its warmup with instructions. Changes are made from there: exercises and warmups in the weekly plan, days in the Day Plan. There is only one program.

#### Scenario: With no program, there is a way to start one

- **WHEN** nothing has been saved
- **THEN** the screen says so and leads to building one

#### Scenario: Going back shows the change

- **WHEN** the user changes the program and saves
- **THEN** they're back on the overview, showing the saved program

### Requirement: Any exercise can be added

Any exercise SHALL be available to add, calibrated or not, with the same search and filters as the calibration list. The list can also be narrowed to calibrated exercises, which is off to begin with. Filters start fresh each time.

#### Scenario: Calibrating first isn't needed

- **WHEN** the user picks an exercise that isn't calibrated
- **THEN** they can set its weekly target and add it

### Requirement: An exercise is in the program only once

The program SHALL hold an exercise at most once. Exercises already in it are marked when picking, and picking one opens its target to change instead of adding it again.

#### Scenario: Picking it again changes its target

- **WHEN** Bench Press is in the program at 6 weekly sets, and the user picks it and changes that to 3
- **THEN** the program has one Bench Press, at 3 weekly sets

### Requirement: A weekly target needs only a number of sets

Each exercise SHALL have a number of sets per week, which must be above 0, and reps, weight in pounds and rest in seconds for each set. Reps and weight can be left blank. Rest left blank is 90 seconds.

#### Scenario: 0 sets can't be saved

- **WHEN** the user confirms an exercise without entering weekly sets
- **THEN** it isn't added, and the form stays open

#### Scenario: Blank isn't the same as 0

- **WHEN** the user confirms 4 weekly sets with no reps or weight
- **THEN** the exercise is added with both shown as not set, rather than 0

### Requirement: Calibration fills in a new exercise's target

When adding a calibrated exercise, reps SHALL start at the calibration's reps × 0.725, rounded to a whole number, and weight at the calibration's weight. That's the middle of the 70 to 75% of max reps that a working set should reach (source: `research/02-primitive-candidates.md`, beside this repo). Without a calibration both start blank. Weekly sets always start blank, and rest at 90 seconds.

#### Scenario: Reps and weight come from the calibration

- **WHEN** the user adds an exercise calibrated at 12 reps and 135 lbs
- **THEN** it starts at 9 reps, 135 lbs and 90 seconds of rest, with weekly sets to fill in

#### Scenario: Calibrating again doesn't change the program

- **WHEN** an exercise in the program is calibrated again
- **THEN** its target keeps the reps and weight it had

### Requirement: Seeing the effect while typing

While the user enters an exercise's weekly sets, the muscle group bars SHALL stay in view and preview the result with every change. For an exercise already in the program, the new number is previewed in place of the old one. Tapping the bars shows details for the program without the unconfirmed number.

#### Scenario: Adding an exercise

- **WHEN** the user types 4 weekly sets for an exercise that works chest and triceps
- **THEN** the chest and triceps bars preview the added sets, and no other bar does

#### Scenario: Cancelling

- **WHEN** the user cancels
- **THEN** the preview is gone and the bars are as they were

#### Scenario: Checking details partway

- **WHEN** Bench Press is at 6 weekly sets, and the user types 2 and opens the details
- **THEN** the details still show 6, and closing them returns to the form with 2 typed in

### Requirement: The keyboard never traps the user

While typing a weekly target, the user SHALL always be able to close the keyboard without losing what they typed.

#### Scenario: Closing it keeps what was typed

- **WHEN** the user types 9 reps and closes the keyboard
- **THEN** the target still has 9 reps, and can be saved

### Requirement: Changing a target changes nothing else

The user SHALL be able to change any part of an exercise's weekly target. The exercise keeps its place in the program, and its sets stay on the days they're on.

#### Scenario: Raising a target doesn't move sets

- **WHEN** Bench Press has 6 weekly sets, all on days, and the user changes it to 8
- **THEN** the same 6 sets are on the days, with 2 left to place

### Requirement: Removing an exercise takes it off every day

The user SHALL be able to remove an exercise from the program. Saving then also takes it off every day.

#### Scenario: Only that exercise goes

- **WHEN** Bench Press is on Day 1 and Day 2 with Squat also on Day 1, and the user removes Bench Press and saves
- **THEN** Day 1 has only Squat, and Day 2 is still there with nothing on it

### Requirement: Choosing warmups

The program SHALL have one warmup, made of any number of these: bodyweight squats, band pull-aparts, arm circles, hip circles or leg swings, cat-cow, and shoulder pass-throughs (source: `research/14-warmup.md`, beside this repo). Each comes with fixed instructions. They're chosen on a page of their own, and the weekly plan lists only the chosen ones, so it's plain which are in the program. Warmups have no weekly sets and don't count toward muscle groups.

#### Scenario: Choosing while other changes are unsaved

- **WHEN** the user adds Bench Press, then chooses cat-cow as a warmup before saving
- **THEN** Bench Press is still there, and saving keeps both

### Requirement: Nothing is kept until saved

Changes to the weekly plan and the Day Plan SHALL be kept only when the user saves. Leaving without saving drops them without asking. Saving is always allowed, even with no exercises.

#### Scenario: Leaving without saving

- **WHEN** the user adds an exercise and goes back without saving
- **THEN** the program is as it was before

#### Scenario: An empty program

- **WHEN** the user removes every exercise and saves
- **THEN** the program is saved with no exercises

### Requirement: Splitting the week into days

The user SHALL place each exercise's sets on days by hand, one set at a time. Days are numbered, not days of the week, and uneven splits are fine. A program with no sets on any day starts with 3 empty days. A day keeps its exercises in the order they were placed. Only a program with exercises can be split.

#### Scenario: Placing sets

- **WHEN** the user puts 2 sets of Bench Press on Day 1 and 1 on Day 2, and saves
- **THEN** the program has those sets on those days

#### Scenario: Saving without placing anything

- **WHEN** the user opens the Day Plan of a program never split and saves
- **THEN** the program still counts as not split into days

### Requirement: A program has 1 to 7 days

A program SHALL have from 1 to 7 days. Removing a day takes its sets with it, and later days move up a number. Removing a day with sets asks first.

#### Scenario: Later days move up a number

- **WHEN** Squat has 2 sets on each of three days, and the user removes Day 2 and confirms
- **THEN** Day 3 becomes Day 2, and Squat has 4 sets placed

### Requirement: Days don't have to add up to the target

The Day Plan SHALL show how many of each exercise's weekly sets are placed, and how many are left or over. One tap changes the weekly target to match the sets placed, once there are any. A mismatch never blocks saving. The overview lists the exercises that don't add up once the program is split.

#### Scenario: Sets still to place are counted

- **WHEN** Bench Press has 6 weekly sets and 3 are placed
- **THEN** it shows 3 of 6 placed and 3 left, and can still be saved

#### Scenario: The target can follow the days

- **WHEN** Squat has 4 weekly sets with 5 placed, and the user makes the target match
- **THEN** Squat's weekly target is 5, and it adds up

### Requirement: Each day shows how much work it is

Each day SHALL show its total sets and estimated time, on the overview and in the Day Plan. The Day Plan also shows the day's direct and indirect sets for each muscle group, and how mentally demanding it is: how many of its exercises have each calibration effort rating, and how many aren't calibrated.

#### Scenario: Direct, indirect and uncalibrated are told apart

- **WHEN** a day has 4 sets of Bench Press (primary chest, secondary triceps), calibrated at thumbs up, and 1 set of an uncalibrated Squat
- **THEN** it shows 5 sets, chest with 4 direct, triceps with 4 indirect, one exercise at thumbs up and one not calibrated

### Requirement: A day's time covers lifting and rest

A day's time SHALL be every set's lifting time plus its rest, without the warmup, to the nearest 5 minutes and at least 5. Lifting time is the planned reps at the pace of the exercise's calibration set. Without an exact calibration time, the pace comes from its rough time or is a typical one. Without planned reps, 10 are assumed. Either way, the Day Plan names the exercise as a rough guess.

#### Scenario: An exact calibration sets the pace

- **WHEN** a day has 4 sets of 10 reps with 90 seconds of rest, and the exercise's calibration took 40 seconds for 12 reps
- **THEN** each set counts as about 33 seconds plus rest, and the day shows about 10 minutes

#### Scenario: Without a calibration, it's a rough guess

- **WHEN** Squat isn't calibrated
- **THEN** its sets still count toward the day's time, and the Day Plan says that time is a rough guess for Squat
