## ADDED Requirements

### Requirement: Adding an exercise starts with the calibrated ones

When the user adds an exercise, only calibrated ones SHALL be listed to begin with, every time. The user can include the rest. If no calibrated exercise matches the search and the other filters but others do, the app says so.

#### Scenario: An empty list says when only uncalibrated exercises match

- **WHEN** no exercise that works calves is calibrated, and the user adds an exercise from calves
- **THEN** nothing is listed, and the user is told that exercises that aren't calibrated match

## MODIFIED Requirements

### Requirement: Any exercise can be added

The user SHALL be able to add any exercise, calibrated or not. They can search by name, and narrow the list by muscle group, equipment, gym (see `my-gym`) and whether it's calibrated. An exercise has to pass every filter, but working any one of several muscle groups is enough. Filters start fresh each time. Adding from a muscle group starts with only what works it, direct ones first. Adding returns to where the user started.

#### Scenario: Calibrating first isn't needed

- **WHEN** Squat isn't calibrated, and the user includes exercises that aren't
- **THEN** they can pick Squat, set its weekly target and add it

#### Scenario: Adding from a muscle group offers what works it

- **WHEN** Jump Rope (secondary calves), Calf Raise (primary calves) and Bench Press (primary chest) are calibrated, and the user adds an exercise from calves
- **THEN** the list starts with Calf Raise and then Jump Rope, without Bench Press, and adding one returns to calves
