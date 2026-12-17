# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Any logged set can be taken back`
- TO: `### Requirement: Any logged set can be corrected`
- FROM: `### Requirement: Finishing and discarding ask first`
- TO: `### Requirement: Finishing saves straight away`

## MODIFIED Requirements

### Requirement: Any logged set can be corrected

The user SHALL be able to change the reps and weight of any logged set, or take it back so it's still to do. Correcting a set changes only that set.

#### Scenario: Correcting a set leaves the others alone

- **WHEN** two sets are logged at 9 reps and the user changes the first to 10
- **THEN** the first is logged at 10 reps, and the second is still at 9

#### Scenario: Taking back a set leaves the others logged

- **WHEN** two sets are logged and the user takes back the first
- **THEN** only the second is still logged, and the first is ready to do again with its reps and weight

### Requirement: A new weight applies to the sets still to come

Changing the weight of a set still to do SHALL also change every later set of that exercise still to do. Earlier sets and logged sets keep theirs.

#### Scenario: Going lighter carries on to the later sets

- **WHEN** three sets are at 135 lbs and the user lowers the second to 130
- **THEN** the third is also at 130, and the first is still at 135

### Requirement: Finishing saves straight away

Finishing a workout SHALL save it without asking, whether or not the plan is complete. It's saved once, with only its logged sets, and the user sees what was saved.

#### Scenario: Finishing early saves what was done

- **WHEN** the user finishes with 2 of 5 planned sets logged
- **THEN** the workout is saved with those 2 sets, and no workout is left unfinished

#### Scenario: With nothing logged, there's nothing to save

- **WHEN** the user finishes with no sets logged
- **THEN** they're told there's nothing to save, and can discard the workout or keep going

## ADDED Requirements

### Requirement: Discarding asks first

Discarding a workout SHALL ask for confirmation first, because its logged sets aren't saved.

#### Scenario: Deciding not to discard loses nothing

- **WHEN** the user has 2 sets logged, starts to discard the workout and then keeps going
- **THEN** the workout carries on with both sets still logged

### Requirement: Sets keep their place

An exercise's sets SHALL keep their number and order, whatever order they're completed, corrected or taken back in. A finished workout keeps the same order.

#### Scenario: Doing sets out of order doesn't renumber them

- **WHEN** the user completes set 3 at 8 reps and then set 1 at 10
- **THEN** set 3 still shows 8 reps and set 1 shows 10, with set 2 still to do

### Requirement: Finishing an exercise leads to the next one

Completing the last set to do in an exercise SHALL lead straight to the next exercise that isn't done, in the day's order, coming back round to any that were skipped. Once every exercise is done, finishing the workout is the next step offered.

#### Scenario: A skipped exercise comes back round

- **WHEN** Squat was skipped, and the user completes the last set of the day's last exercise
- **THEN** Squat is the exercise they're led to

#### Scenario: An added set is done before moving on

- **WHEN** the user adds a fourth set to Bench Press and completes the third
- **THEN** they stay on Bench Press, with the fourth set ready
