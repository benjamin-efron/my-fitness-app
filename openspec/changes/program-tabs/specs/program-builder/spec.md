# Spec Delta

## ADDED Requirements

### Requirement: Starting from muscle groups

The program SHALL list all 12 muscle groups with their tier, bar, and direct and indirect sets, with the groups that have no tier yet first. For each one, the user can see how many more sets reach the next tier and which of the program's exercises work it directly and indirectly, and add another.

#### Scenario: Missing groups come first

- **WHEN** the program has nothing that works calves
- **THEN** calves are among the first groups listed, as having no sets

#### Scenario: Where a group's sets come from

- **WHEN** chest gets 6 direct sets from Bench Press and 4 indirect sets from Pull-Up
- **THEN** chest shows both exercises with their sets, with Pull-Up as indirect, and the user can change either one's target

### Requirement: Changes are kept as they're made

Every change to the program SHALL be kept as soon as it's made, with no separate step to save the whole program. A weekly target is one change, made when the user saves it.

#### Scenario: Closing the app loses nothing

- **WHEN** the user adds Bench Press, puts 2 sets on Day 1 and closes the app
- **THEN** Bench Press and its 2 sets on Day 1 are still there

#### Scenario: Backing out of adding changes nothing

- **WHEN** the user has added Bench Press, starts adding Squat and goes back
- **THEN** Bench Press is still in the program and Squat isn't

### Requirement: Undoing a removal

Removing an exercise or a day SHALL happen without asking, and be undoable until the program is changed again or the user moves on. Undoing puts everything back as it was, including sets on days.

#### Scenario: A removed exercise comes back whole

- **WHEN** Bench Press is on two days, and the user removes it and then undoes that
- **THEN** it's back in its place with its target, and on both days

#### Scenario: Undo only covers the last change

- **WHEN** the user removes an exercise and then changes something else
- **THEN** undo is no longer offered

### Requirement: Seeing the effect of a target

While the user sets an exercise's weekly sets, the muscle groups it works SHALL be shown by name, each with its bar previewing the result and the tier it would move from and to. For an exercise already in the program, the new number is previewed in place of the old one.

#### Scenario: Only the groups it works are shown

- **WHEN** calves have no sets, and the user sets 4 weekly sets for an exercise that works only calves
- **THEN** only calves are shown, going from no tier to tier 2

#### Scenario: The old number isn't counted too

- **WHEN** Bench Press is at 6 weekly sets and the user lowers it to 4
- **THEN** chest previews 4 sets from Bench Press, not 10

### Requirement: The warmup

The program SHALL have one warmup, made of any number of these: bodyweight squats, band pull-aparts, arm circles, hip circles or leg swings, cat-cow, and shoulder pass-throughs (source: `research/14-warmup.md`, beside this repo). Each comes with fixed instructions. The program shows only the chosen ones, so it's plain which are in it. Warmups have no weekly sets and don't count toward muscle groups.

#### Scenario: Only chosen warmups show

- **WHEN** the user chooses cat-cow and nothing else
- **THEN** the program's warmup shows only cat-cow

### Requirement: Placing sets on days

The user SHALL place each exercise's sets on days by hand, one set at a time. Days are numbered, not days of the week, and uneven splits are fine. A program with no sets on any day starts with 3 empty days. A day keeps its exercises in the order they were placed. Only a program with exercises can be split.

#### Scenario: An uneven split

- **WHEN** the user puts 2 sets of Bench Press on Day 1 and 1 on Day 2
- **THEN** the program has those sets on those days

#### Scenario: Looking at the days doesn't split the week

- **WHEN** the user opens the days of a program never split, places nothing and leaves
- **THEN** the program still counts as not split into days

## MODIFIED Requirements

### Requirement: Seeing the program

The whole program SHALL be seen and changed in one place, reachable from the home screen: its muscle groups, its exercises with their weekly targets, its warmup and its days. It starts with the muscle groups, or with the days when that's what the user came to fix. There is only one program.

#### Scenario: No program yet

- **WHEN** nothing has been added to the program
- **THEN** every muscle group shows as needing sets

#### Scenario: Coming to split the week

- **WHEN** the user comes from another screen because the program isn't split into days
- **THEN** the days are what they see first

#### Scenario: Returning after a change

- **WHEN** the user changes part of the program and goes back
- **THEN** they're back where they were, with the change showing

### Requirement: Picking exercises

Any exercise SHALL be available to add, calibrated or not, with the same search and filters as the calibration list. The list can also be narrowed to calibrated exercises, which is off to begin with. Filters start fresh each time, set to the muscle group when adding from one. Adding an exercise returns to where the user started.

#### Scenario: An uncalibrated exercise

- **WHEN** the user picks an exercise that isn't calibrated
- **THEN** they can set its weekly target and add it

#### Scenario: Adding for a muscle group

- **WHEN** the user adds an exercise from calves
- **THEN** the list starts with only exercises that work calves, the ones that work it directly first, and adding one returns to calves

### Requirement: Weekly targets

Each exercise SHALL have a number of sets per week, which must be above 0, and reps, weight in pounds and rest in seconds for each set. Reps and weight can be left blank. Rest left blank is 90 seconds.

#### Scenario: No weekly sets

- **WHEN** weekly sets are at 0
- **THEN** the target can't be saved

#### Scenario: Reps and weight left blank

- **WHEN** the user confirms 4 weekly sets with no reps or weight
- **THEN** the exercise is added with both shown as not set, rather than 0

### Requirement: Starting values for a new exercise

When adding a calibrated exercise, reps SHALL start at the calibration's reps × 0.725, rounded to a whole number, and weight at the calibration's weight. That's the middle of the 70 to 75% of max reps that a working set should reach (source: `research/02-primitive-candidates.md`, beside this repo). Without a calibration both start blank. Weekly sets always start at 3, and rest at 90 seconds.

#### Scenario: A calibrated exercise

- **WHEN** the user adds an exercise calibrated at 12 reps and 135 lbs
- **THEN** it starts at 9 reps, 135 lbs, 90 seconds of rest and 3 weekly sets

#### Scenario: Calibrating again later

- **WHEN** an exercise in the program is calibrated again
- **THEN** its target keeps the reps and weight it had

### Requirement: Changing and removing exercises

The user SHALL be able to change any part of an exercise's target, or remove the exercise. Changing a target keeps the exercise's place in the program and leaves the days alone. Removing an exercise also takes it off every day.

#### Scenario: Removing an exercise that's on days

- **WHEN** Bench Press is on Day 1 and Day 2 with Squat also on Day 1, and the user removes Bench Press
- **THEN** Day 1 has only Squat, and Day 2 is still there with nothing on it

### Requirement: Adding and removing days

A program SHALL have from 1 to 7 days. Removing a day takes its sets with it, and later days move up a number.

#### Scenario: Removing a day with sets

- **WHEN** Squat has 2 sets on each of three days, and the user removes Day 2
- **THEN** Day 3 becomes Day 2, and Squat has 4 sets placed

### Requirement: Days that don't add up

The program SHALL show how many of each exercise's weekly sets are placed on days, and how many are left or over. The user can change the weekly target to match the sets placed, once there are any. A mismatch is never blocked. Once the program is split, the exercises that don't add up stand out among the others.

#### Scenario: Too few placed

- **WHEN** Bench Press has 6 weekly sets and 3 are placed
- **THEN** it shows 3 of 6 placed and 3 left

#### Scenario: Matching the target

- **WHEN** Squat has 4 weekly sets with 5 placed, and the user makes the target match
- **THEN** Squat's weekly target is 5, and it adds up

### Requirement: What a day adds up to

Each day SHALL show its total sets and estimated time, the day's direct and indirect sets for each muscle group, and how mentally demanding it is: how many of its exercises have each calibration effort rating, and how many aren't calibrated.

#### Scenario: A mixed day

- **WHEN** a day has 4 sets of Bench Press (primary chest, secondary triceps), calibrated at thumbs up, and 1 set of an uncalibrated Squat
- **THEN** it shows 5 sets, chest with 4 direct, triceps with 4 indirect, one exercise at thumbs up and one not calibrated

### Requirement: Estimating a day's time

A day's time SHALL be every set's lifting time plus its rest, without the warmup, to the nearest 5 minutes and at least 5. Lifting time is the planned reps at the pace of the exercise's calibration set. Without an exact calibration time, the pace comes from its rough time or is a typical one. Without planned reps, 10 are assumed. Either way, the user is told the time is a rough guess for that exercise.

#### Scenario: An exact calibration time

- **WHEN** a day has 4 sets of 10 reps with 90 seconds of rest, and the exercise's calibration took 40 seconds for 12 reps
- **THEN** each set counts as about 33 seconds plus rest, and the day shows about 10 minutes

#### Scenario: An uncalibrated exercise

- **WHEN** Squat isn't calibrated
- **THEN** its sets still count toward the day's time, and the user is told that time is a rough guess for Squat

## REMOVED Requirements

### Requirement: Nothing is kept until saved

**Reason**: Leaving the editor dropped every change without asking.

**Migration**: Replaced by "Changes are kept as they're made" and "Undoing a removal".

### Requirement: Seeing the effect while typing

**Reason**: Weekly sets are tapped instead of typed, and unnamed bars didn't say what an exercise changed.

**Migration**: Replaced by "Seeing the effect of a target".

### Requirement: Choosing warmups

**Reason**: Warmups no longer wait for the rest of the program to be saved.

**Migration**: Replaced by "The warmup".

### Requirement: Splitting the week into days

**Reason**: Sets on days are kept as they're placed.

**Migration**: Replaced by "Placing sets on days".
