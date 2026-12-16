# workout-tracker Specification

## Purpose

Logs a workout while it's being done. It should take almost no effort mid-workout: the plan fills in everything it can, a tap is enough for most sets, and finished sets are clear at a glance. Doing more, less or only part of the plan is as easy as doing it exactly.

## Requirements

### Requirement: Choosing a day

The workout tracker SHALL be reachable from the home screen and let the user pick which day to do, showing each day's exercises and sets. The days are the program's, or this week's when a light or big week is in use (see `flexible-weeks`). A day with nothing on it can't be started.

#### Scenario: Picking from the program

- **WHEN** the program has exercises on Day 1 and none on Day 2
- **THEN** Day 1 can be started and Day 2 can't

#### Scenario: Picking from a light or big week

- **WHEN** a light or big week is in use, with at least one exercise that's still in the program
- **THEN** that week's days are offered instead of the program's, and the screen says which kind of week it is

#### Scenario: Nothing to pick from

- **WHEN** there is no program, or it isn't split into days yet
- **THEN** the screen says what's missing and leads to where it can be fixed

### Requirement: Starting from the plan

Starting a day SHALL prepare every planned set of each exercise with the program's reps and weight. The workout keeps its own copy of the plan, so changes to the program don't affect it, and nothing logged changes the program.

#### Scenario: A planned exercise

- **WHEN** the user starts a day with Bench Press planned at 3 sets of 10 at 135 lbs
- **THEN** three sets are ready to do, each at 10 reps and 135 lbs

#### Scenario: No reps or weight in the plan

- **WHEN** an exercise has no planned reps or weight
- **THEN** its sets start with no weight, and reps have to be picked before a set can be completed

#### Scenario: The program changes during a workout

- **WHEN** the program is changed while a workout is unfinished
- **THEN** the workout keeps the plan it started with

### Requirement: Seeing progress

The workout SHALL show which exercises are done and which are left, and how many sets are logged out of those planned, for each exercise and overall. An exercise is done once its planned number of sets is logged.

#### Scenario: Partway through

- **WHEN** Bench Press has 2 of 2 sets logged and Squat has 0 of 3
- **THEN** Bench Press shows as done, Squat as not done, and the workout as 2 of 5 sets

### Requirement: Logging a set

A set SHALL be logged only when the user completes it, and its reps and weight can be changed freely until then. A logged set looks different from one still to do and shows its reps and weight. Sets can be completed in any order.

#### Scenario: Changing a set before completing it

- **WHEN** the user changes a set's reps or weight without completing it
- **THEN** nothing is logged

#### Scenario: Completing a set

- **WHEN** the user completes a set at 9 reps and 135 lbs
- **THEN** it shows as logged, with 9 reps and 135 lbs

### Requirement: Taking back a set

The user SHALL be able to take back any logged set, not only the last one. It becomes a set still to do, with the reps and weight it was logged at.

#### Scenario: Taking back an earlier set

- **WHEN** two sets are logged and the user takes back the first
- **THEN** only the second is still logged, and the first is ready to do again with its reps and weight

### Requirement: Adjusting reps and weight

Reps close to the plan SHALL be one tap away, and weight SHALL go up or down 5 lbs at a time. Other values can be typed, and a weight can be cleared. The keyboard appears only when the user asks to type.

#### Scenario: A rep off the plan

- **WHEN** a set is planned at 10 reps and the user did 9
- **THEN** one tap changes it to 9

#### Scenario: Typing a value that isn't valid

- **WHEN** the user enters 0 reps, or a weight below 0
- **THEN** the set keeps the value it had

### Requirement: Typed values aren't dropped

A typed value SHALL be used, as if the user had set it first, when they make any other change to the exercise while it is still typed: completing, taking back or adding a set, changing a weight or reps, or typing another value. A typed value that isn't valid SHALL stop that change and tell the user what to type, as setting it does. A field the user hasn't changed, or an empty reps field, counts as nothing typed.

#### Scenario: Completing without setting a typed weight

- **WHEN** a set is at 135 lbs, and the user types 145 and completes it without setting it
- **THEN** the set is logged at 145 lbs, and the later sets are at 145 lbs

#### Scenario: Completing with a typed value that isn't valid

- **WHEN** the user types a weight that isn't a number and completes the set
- **THEN** nothing is logged, the typed text stays, and the user is told what to type

### Requirement: Weight carries forward

Changing a set's weight SHALL also change every later set of that exercise still to do. Earlier sets and logged sets keep theirs.

#### Scenario: Going lighter partway through

- **WHEN** three sets are at 135 lbs and the user lowers the second to 130
- **THEN** the third is also at 130, and the first is still at 135

### Requirement: Going over or under the plan

The plan SHALL NOT limit what can be logged: sets can be added, and planned sets can be left undone. An added set starts with the reps and weight of the last set still to do, or of the last one logged when none are left.

#### Scenario: An extra set

- **WHEN** all three planned sets are logged, the last at 8 reps and 135 lbs, and the user adds a set
- **THEN** a fourth set is ready at 8 reps and 135 lbs, and completing it logs 4 of 3 sets

### Requirement: Picking up an unfinished workout

Every change to an unfinished workout SHALL be saved as it's made. Opening the workout tracker with one saved returns to it, at the first exercise that isn't done, instead of offering a day to pick.

#### Scenario: Closing the app mid-workout

- **WHEN** the user changes one set, logs another, closes the app, and opens the workout tracker again
- **THEN** the workout is as they left it, including the change to the set not yet completed

### Requirement: Finishing or discarding

Finishing or discarding a workout SHALL ask for confirmation first. Finishing saves the workout once, with only its logged sets, and shows what was saved. Discarding saves nothing.

#### Scenario: Finishing early

- **WHEN** the user finishes with 2 of 5 planned sets logged and confirms
- **THEN** the workout is saved with those 2 sets, and no workout is left unfinished

#### Scenario: Finishing with nothing logged

- **WHEN** the user finishes with no sets logged
- **THEN** they're told there's nothing to save and can discard it or keep going

#### Scenario: Changing their mind

- **WHEN** the user is asked to confirm and chooses to keep going
- **THEN** the workout carries on unchanged

### Requirement: Finished workouts are a record

A finished workout SHALL keep what was planned, what was logged, and when it started and finished, whatever later happens to the program. Saved data that can't be read never stops the workout tracker from opening or loses the workouts that can be read.

#### Scenario: The program changes afterwards

- **WHEN** a workout is finished with Bench Press planned at 135 lbs, and the program is then changed to 185
- **THEN** the finished workout still says 135

#### Scenario: One damaged workout

- **WHEN** one saved workout can't be read and another can
- **THEN** the readable one is kept, and new workouts can still be saved
