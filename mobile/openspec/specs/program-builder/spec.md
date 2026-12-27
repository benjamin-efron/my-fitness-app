# program-builder Specification

## Purpose

Turns exercises into one standing weekly program. The week is the unit of planning: the user picks exercises and how many sets a week each gets, and sees straight away what that does for each muscle group (see `muscle-group-tiers`). They then split those sets across numbered days by hand, so there's something to pick from when starting a workout (see `workout-tracker`).

Calibration (see `exercise-calibration`) saves typing but is never required.

## Requirements

### Requirement: The whole program is in one place

The user SHALL see and change the whole program in one place, reachable from the home screen: its exercises, warmup, muscle groups and days. It starts with the exercises, or with the days when that's what the user came to fix. There is only one program.

#### Scenario: With no program, there is a way to start one

- **WHEN** nothing has been added to the program
- **THEN** every muscle group shows as needing sets, and the user can add an exercise to any of them

#### Scenario: Coming to split the week starts with the days

- **WHEN** the user comes from another screen because the program isn't split into days
- **THEN** the days are what they see first

#### Scenario: Going back shows the change

- **WHEN** the user changes part of the program and goes back
- **THEN** they're back where they were, with the change showing

### Requirement: Changes are kept as they're made

Every change to the program SHALL be kept as soon as it's made. A weekly target is one change, made when the user saves it.

#### Scenario: Closing the app loses nothing

- **WHEN** the user adds Bench Press, puts 2 sets on Day 1 and closes the app
- **THEN** Bench Press and its 2 sets on Day 1 are still there

#### Scenario: Backing out of adding changes nothing

- **WHEN** the user has added Bench Press, starts adding Squat and goes back
- **THEN** Bench Press is still in the program and Squat isn't

### Requirement: Removing something can be undone

Removing an exercise or a day SHALL happen without asking. The user can undo it until they change the program again or move on. Undoing puts everything back as it was, including sets on days.

#### Scenario: A removed exercise comes back whole

- **WHEN** Bench Press is on two days, and the user removes it and then undoes that
- **THEN** it's back in its place with its target, and on both days

#### Scenario: Undo only covers the last change

- **WHEN** the user removes an exercise and then changes something else
- **THEN** undo is no longer offered

### Requirement: Any exercise can be added

The user SHALL be able to add any exercise, calibrated or not. They can search by name, and narrow the list by muscle group, equipment, gym (see `my-gym`) and whether it's calibrated. An exercise has to pass every filter, but working any one of several muscle groups is enough. Filters start fresh each time. Adding from a muscle group starts with only what works it, direct ones first. Adding returns to where the user started.

#### Scenario: Calibrating first isn't needed

- **WHEN** Squat isn't calibrated, and the user includes exercises that aren't
- **THEN** they can pick Squat, set its weekly target and add it

#### Scenario: Adding from a muscle group offers what works it

- **WHEN** Jump Rope (secondary calves), Calf Raise (primary calves) and Bench Press (primary chest) are calibrated, and the user adds an exercise from calves
- **THEN** the list starts with Calf Raise and then Jump Rope, without Bench Press, and adding one returns to calves

### Requirement: An exercise is in the program only once

The program SHALL hold an exercise at most once. Exercises already in it are marked when picking, and picking one opens its target to change instead of adding it again.

#### Scenario: Picking it again changes its target

- **WHEN** Bench Press is in the program at 6 weekly sets, and the user picks it and changes that to 3
- **THEN** the program has one Bench Press, at 3 weekly sets

### Requirement: A weekly target needs only a number of sets

Each exercise SHALL have a number of sets per week, above 0, and the reps, weight in pounds and rest in seconds for each set. Reps and weight can be left blank. Rest left blank is 90 seconds.

#### Scenario: 0 sets can't be saved

- **WHEN** weekly sets are at 0
- **THEN** the target can't be saved

#### Scenario: Blank isn't the same as 0

- **WHEN** the user saves 4 weekly sets with no reps or weight
- **THEN** the exercise is added with both shown as not set, rather than 0

### Requirement: Calibration fills in a new exercise's target

A new exercise SHALL start at 3 weekly sets and 90 seconds of rest. If it's calibrated, weight starts at the calibration's, or blank if it has none, and reps at the calibration's × 0.725, rounded to a whole number. That's the middle of the 70 to 75% of max reps that a working set should reach (source: `research/02-primitive-candidates.md`, beside this repo). Otherwise both start blank.

#### Scenario: Reps and weight come from the calibration

- **WHEN** the user adds an exercise calibrated at 12 reps and 135 lbs
- **THEN** it starts at 9 reps, 135 lbs, 90 seconds of rest and 3 weekly sets

#### Scenario: Calibrating again doesn't change the program

- **WHEN** an exercise in the program is calibrated again
- **THEN** its target keeps the reps and weight it had

### Requirement: Setting a target shows what it does

While the user sets an exercise's weekly sets, each muscle group it works SHALL be shown by name, with its bar previewing the result and the tier it would move from and to.

#### Scenario: Only the groups it works are shown

- **WHEN** calves have no sets, and the user sets 4 weekly sets for an exercise that works only calves
- **THEN** only calves are shown, going from no tier to tier 2

#### Scenario: A new number replaces the old one

- **WHEN** Bench Press is at 6 weekly sets and the user lowers it to 4
- **THEN** chest previews 4 sets from Bench Press, not 10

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

The user SHALL be able to remove an exercise from the program, which also takes it off every day.

#### Scenario: Only that exercise goes

- **WHEN** Bench Press is on Day 1 and Day 2 with Squat also on Day 1, and the user removes Bench Press
- **THEN** Day 1 has only Squat, and Day 2 is still there with nothing on it

### Requirement: The program has one warmup

The program SHALL have one warmup, made of any number of these: bodyweight squats, band pull-aparts, arm circles, hip circles or leg swings, cat-cow, and shoulder pass-throughs (source: `research/14-warmup.md`, beside this repo). Each comes with fixed instructions. Warmups have no weekly sets and don't count toward muscle groups.

#### Scenario: Only chosen warmups show

- **WHEN** the user chooses cat-cow and nothing else
- **THEN** the program's warmup shows only cat-cow

### Requirement: Muscle groups with no tier yet are listed first

The program SHALL list all 12 muscle groups with their tier, bar, and direct and indirect sets, starting with the groups that have no tier yet.

#### Scenario: A group with no sets comes before one with a tier

- **WHEN** chest is at tier 3 and nothing in the program works calves
- **THEN** calves are listed before chest, as having no sets

### Requirement: Each muscle group shows what it gets and where from

For each muscle group, the user SHALL be able to see what its tier gives them, how close the next one is and which exercises work it. They can change those exercises' targets or add another exercise from there.

#### Scenario: Indirect exercises are told apart from direct ones

- **WHEN** chest gets 6 direct sets from Bench Press and 4 indirect sets from Pull-Up
- **THEN** chest shows both exercises with their sets, with Pull-Up as indirect

### Requirement: Sets are placed on days by hand

The user SHALL place each exercise's sets on days, one set at a time, once the program has exercises. Days are numbered, not days of the week, and there are 3 empty ones to start with. A day keeps its exercises in the order they were placed.

#### Scenario: Uneven splits are fine

- **WHEN** the user puts 2 sets of Bench Press on Day 1 and 1 on Day 2
- **THEN** the program has those sets on those days

#### Scenario: Looking at the days doesn't split the week

- **WHEN** the user looks at the days of a program never split and places nothing
- **THEN** the program still counts as not split into days

### Requirement: A program has 1 to 7 days

The user SHALL be able to add and remove days, keeping from 1 to 7. Removing a day takes its sets with it.

#### Scenario: Later days move up a number

- **WHEN** Squat has 2 sets on each of three days, and the user removes Day 2
- **THEN** Day 3 becomes Day 2, and Squat has 4 sets placed

### Requirement: Days don't have to add up to the target

The program SHALL show how many of each exercise's weekly sets are on days, and how many are left or over, without ever blocking a mismatch. Once the program is split, the exercises that don't add up stand out among the others.

#### Scenario: Sets still to place are counted

- **WHEN** Bench Press has 6 weekly sets and 3 are placed
- **THEN** it shows 3 of 6 placed and 3 left

#### Scenario: The target can follow the days

- **WHEN** Squat has 4 weekly sets with 5 placed, and the user makes the target match
- **THEN** Squat's weekly target is 5, and it adds up

### Requirement: Each day shows how much work it is

Each day SHALL show its total sets, its estimated time, and its direct and indirect sets for each muscle group. It also shows how much the user enjoys its exercises: how many have each enjoyment rating from calibration, and how many aren't calibrated.

#### Scenario: Direct, indirect and uncalibrated are told apart

- **WHEN** a day has 4 sets of Bench Press (primary chest, secondary triceps), calibrated at thumbs up, and 1 set of an uncalibrated Squat
- **THEN** it shows 5 sets, chest with 4 direct, triceps with 4 indirect, one exercise at thumbs up and one not calibrated

### Requirement: A day's time covers lifting and rest

A day's estimated time SHALL add up the lifting and rest of every set, without the warmup, to the nearest 5 minutes and at least 5. Lifting time is the planned reps, or 10 if there are none, at the pace of the exercise's calibration. If the calibration has only a rough time, that sets the pace, and with no calibration a typical pace is used. The user is told which exercises make the time a rough guess: any without an exact calibration time or planned reps.

#### Scenario: An exact calibration sets the pace

- **WHEN** a day has 4 sets of 10 reps with 90 seconds of rest, and the exercise's calibration took 40 seconds for 12 reps
- **THEN** each set counts as about 33 seconds plus rest, and the day shows about 10 minutes

#### Scenario: Without a calibration, it's a rough guess

- **WHEN** Squat isn't calibrated
- **THEN** its sets still count toward the day's time, and the user is told that time is a rough guess for Squat

### Requirement: Adding an exercise starts with the calibrated ones

When the user adds an exercise, only calibrated ones SHALL be listed to begin with, every time. The user can include the rest. If no calibrated exercise matches the search and the other filters but others do, the app says so.

#### Scenario: An empty list says when only uncalibrated exercises match

- **WHEN** no exercise that works calves is calibrated, and the user adds an exercise from calves
- **THEN** nothing is listed, and the user is told that exercises that aren't calibrated match
