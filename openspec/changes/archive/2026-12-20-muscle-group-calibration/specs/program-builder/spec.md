# Spec Delta

## MODIFIED Requirements

### Requirement: Any exercise can be added

The user SHALL be able to add any exercise, calibrated or not. They can search by name, and narrow the list by muscle group, equipment, gym (see `my-gym`) and, off to begin with, whether it's calibrated. An exercise has to pass every filter, but working any one of several muscle groups is enough. Filters start fresh each time. Adding from a muscle group starts with only what works it, direct ones first. Adding returns to where the user started.

#### Scenario: Calibrating first isn't needed

- **WHEN** the user picks an exercise that isn't calibrated
- **THEN** they can set its weekly target and add it

#### Scenario: Adding from a muscle group offers what works it

- **WHEN** the user adds an exercise from calves
- **THEN** the list starts with only exercises that work calves, the ones that work it directly first, and adding one returns to calves

### Requirement: Calibration fills in a new exercise's target

A new exercise SHALL start at 3 weekly sets and 90 seconds of rest. If it's calibrated, weight starts at the calibration's, or blank if it has none, and reps at the calibration's × 0.725, rounded to a whole number. That's the middle of the 70 to 75% of max reps that a working set should reach (source: `research/02-primitive-candidates.md`, beside this repo). Otherwise both start blank.

#### Scenario: Reps and weight come from the calibration

- **WHEN** the user adds an exercise calibrated at 12 reps and 135 lbs
- **THEN** it starts at 9 reps, 135 lbs, 90 seconds of rest and 3 weekly sets

#### Scenario: Calibrating again doesn't change the program

- **WHEN** an exercise in the program is calibrated again
- **THEN** its target keeps the reps and weight it had
