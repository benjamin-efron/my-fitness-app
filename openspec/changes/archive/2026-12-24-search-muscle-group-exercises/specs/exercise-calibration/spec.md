## RENAMED Requirements

- FROM: `### Requirement: Searching covers every exercise`
- TO: `### Requirement: Every exercise can be searched without choosing a muscle group`

## ADDED Requirements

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
