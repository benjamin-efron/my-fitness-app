# workout-tracker Specification

## Purpose

Logs a workout while it's being done. It should take almost no effort mid-workout: the plan fills in everything it can, a tap is enough for most sets, and finished sets are clear at a glance. Doing more, less or only part of the plan is as easy as doing it exactly.

## Requirements

### Requirement: Any of the program's days with exercises can be started

The user SHALL be able to start a workout of any of the program's days with exercises on it, after seeing each day's exercises and sets. Without a program split into days, the user is told what's missing and how to fix it.

#### Scenario: A day with no exercises can't be started

- **WHEN** the program has exercises on Day 1 and none on Day 2
- **THEN** Day 1 can be started and Day 2 can't

#### Scenario: With no days to pick, the way to fix it is offered

- **WHEN** there is no program, or it isn't split into days yet
- **THEN** the user is told what's missing and how to fix it

### Requirement: A workout starts from a copy of the plan

Starting a day SHALL prepare every planned set of each exercise with the program's reps and weight. The workout keeps its own copy of the plan, so later changes to the program don't affect it, and nothing logged changes the program.

#### Scenario: Planned sets start filled in

- **WHEN** the user starts a day with Bench Press planned at 3 sets of 10 at 135 lbs
- **THEN** three sets are ready to do, each at 10 reps and 135 lbs

#### Scenario: A set can't be completed without reps

- **WHEN** an exercise has no planned reps or weight
- **THEN** its sets start with no weight, and reps have to be picked before a set can be completed

#### Scenario: Changing the program leaves the workout alone

- **WHEN** Bench Press is changed from 135 to 145 lbs in the program while a workout is unfinished
- **THEN** the workout still has it at 135

### Requirement: Progress counts sets against the plan

The workout SHALL show how many sets are logged out of those planned, for each exercise and overall, and which exercises are done. An exercise is done once its planned number of sets is logged.

#### Scenario: Logging every planned set makes an exercise done

- **WHEN** Bench Press has 2 of 2 sets logged and Squat has 0 of 3
- **THEN** Bench Press shows as done, Squat as not done, and the workout as 2 of 5 sets

### Requirement: Nothing is logged until the user completes it

A set SHALL be logged only when the user completes it, and its reps and weight can be changed freely until then. Sets can be completed in any order. Logged sets can be told apart from the ones still to do.

#### Scenario: Changing a set doesn't log it

- **WHEN** the user changes a set to 9 reps without completing it
- **THEN** nothing is logged until they complete it, and then it's logged at 9 reps

### Requirement: Small changes don't need typing

Reps close to the plan SHALL be pickable without typing, and weight SHALL go up or down 5 lbs at a time. Other values can be typed, and a weight can be cleared.

#### Scenario: Being a rep short doesn't need typing

- **WHEN** a set is planned at 10 reps and the user did 9
- **THEN** 9 can be picked without typing

### Requirement: A typed value counts without being set

A weight or reps SHALL count as soon as it's typed, whatever the user does next. Text that isn't valid, such as 0 reps or a weight below 0, never counts: the set keeps the value it had before typing. Until it's fixed, the user can't change anything else in that exercise, go to another exercise or save the workout, and trying to tells them what to type. They can still discard the workout.

#### Scenario: Completing a set uses the typed weight

- **WHEN** a set is at 135 lbs, and the user types 145 and completes it without setting it
- **THEN** the set is logged at 145 lbs

#### Scenario: Finishing uses a typed correction

- **WHEN** a set is logged at 135 lbs, and the user types 125 for it and finishes the workout without setting it
- **THEN** the workout is saved with that set at 125 lbs

#### Scenario: Closing the app keeps a typed value

- **WHEN** the user types 125 for a set at 135 lbs, closes the app without setting it and comes back
- **THEN** the set is at 125 lbs

#### Scenario: A typed value that isn't valid logs nothing

- **WHEN** the user types a weight that isn't a number and completes the set
- **THEN** nothing is logged, the typed text stays, and the user is told what to type

#### Scenario: A typed value that isn't valid holds up finishing

- **WHEN** a set is logged at 135 lbs, and the user types a weight for it that isn't a number and finishes the workout
- **THEN** the workout isn't finished, the typed text stays, and the user is told what to type

### Requirement: A new weight applies to the sets still to come

Changing the weight of a set still to do SHALL also change every later set of that exercise still to do. Earlier sets and logged sets keep theirs.

#### Scenario: Going lighter carries on to the later sets

- **WHEN** three sets are at 135 lbs and the user lowers the second to 130
- **THEN** the third is also at 130, and the first is still at 135

### Requirement: Any logged set can be corrected

The user SHALL be able to change the reps and weight of any logged set, or take it back so it's still to do. Correcting a set changes only that set.

#### Scenario: Correcting a set leaves the others alone

- **WHEN** two sets are logged at 9 reps and the user changes the first to 10
- **THEN** the first is logged at 10 reps, and the second is still at 9

#### Scenario: Taking back a set leaves the others logged

- **WHEN** two sets are logged and the user takes back the first
- **THEN** only the second is still logged, and the first is ready to do again with its reps and weight

### Requirement: Sets keep their place

An exercise's sets SHALL keep their number and order, whatever order they're completed, corrected or taken back in. A finished workout keeps the same order.

#### Scenario: Doing sets out of order doesn't renumber them

- **WHEN** the user completes set 3 at 8 reps and then set 1 at 10
- **THEN** set 3 still shows 8 reps and set 1 shows 10, with set 2 still to do

### Requirement: The plan isn't a limit

The user SHALL be able to add sets and to leave planned sets undone. An added set starts with the reps and weight of the last set still to do, or of the last one logged when none are left.

#### Scenario: An extra set copies the one before it

- **WHEN** all three planned sets are logged, the last at 8 reps and 135 lbs, and the user adds a set
- **THEN** a fourth set is ready at 8 reps and 135 lbs, and completing it logs 4 of 3 sets

### Requirement: Finishing an exercise leads to the next one

Completing the last set to do in an exercise SHALL lead straight to the next exercise that isn't done, in the day's order, coming back round to any that were skipped. Once every exercise is done, finishing the workout is the next step offered.

#### Scenario: A skipped exercise comes back round

- **WHEN** Squat was skipped, and the user completes the last set of the day's last exercise
- **THEN** Squat is the exercise they're led to

#### Scenario: An added set is done before moving on

- **WHEN** the user adds a fourth set to Bench Press and completes the third
- **THEN** they stay on Bench Press, with the fourth set ready

### Requirement: Closing the app loses nothing

Every change to an unfinished workout SHALL be kept as it's made. Coming back to log a workout returns to the unfinished one, at the first exercise that isn't done, instead of offering a day to pick.

#### Scenario: A change to a set that isn't completed yet is kept

- **WHEN** the user logs one set, changes the next to 8 reps, closes the app and comes back
- **THEN** the first set is logged and the next is still at 8 reps

### Requirement: Finishing saves straight away

Finishing a workout SHALL save it without asking, whether or not the plan is complete. It's saved once, with only its logged sets, and the user sees what was saved.

#### Scenario: Finishing early saves what was done

- **WHEN** the user finishes with 2 of 5 planned sets logged
- **THEN** the workout is saved with those 2 sets, and no workout is left unfinished

#### Scenario: With nothing logged, there's nothing to save

- **WHEN** the user finishes with no sets logged
- **THEN** they're told there's nothing to save, and can discard the workout or keep going

### Requirement: Discarding asks first

Discarding a workout SHALL ask for confirmation first, because its logged sets aren't saved.

#### Scenario: Deciding not to discard loses nothing

- **WHEN** the user has 2 sets logged, starts to discard the workout and then keeps going
- **THEN** the workout carries on with both sets still logged

### Requirement: Finished workouts don't change

A finished workout SHALL keep what was planned, what was logged, and when it started and finished, whatever later happens to the program.

#### Scenario: Changing the program leaves history alone

- **WHEN** a workout is finished with Bench Press planned at 135 lbs, and the program is then changed to 185
- **THEN** the finished workout still says 135

### Requirement: Damaged data costs only itself

Saved data that can't be read SHALL never stop the user from logging a workout, or lose the workouts that can be read.

#### Scenario: One damaged workout doesn't take the others with it

- **WHEN** one saved workout can't be read and another can
- **THEN** the readable one is kept, and new workouts can still be saved
