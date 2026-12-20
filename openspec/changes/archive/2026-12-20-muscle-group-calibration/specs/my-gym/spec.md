# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Exercise lists can show only what the gym can do`
- TO: `### Requirement: Adding to the program starts with what the gym can do`

## MODIFIED Requirements

### Requirement: Adding to the program starts with what the gym can do

With a gym saved, the list for adding to the program (see `program-builder`) SHALL leave out any exercise that needs something the gym doesn't have, unless the user chooses to see every exercise until they leave the list. With no gym saved, nothing is left out. Calibration uses the gym through its filters instead (see `exercise-filters`).

#### Scenario: An exercise is left out if the gym lacks anything it needs

- **WHEN** the gym has a kettlebell and a cable machine, and the user adds an exercise to the program
- **THEN** kettlebell, cable and bodyweight exercises are listed, and any that need a barbell aren't

#### Scenario: Showing every exercise lasts until the list is closed

- **WHEN** the user chooses to see every exercise, leaves the list, and opens it again
- **THEN** the list is back to only what the gym can do
