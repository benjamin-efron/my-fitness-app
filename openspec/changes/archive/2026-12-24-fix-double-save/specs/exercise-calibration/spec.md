# Spec Delta

## ADDED Requirements

### Requirement: A finished calibration is saved only once

Once the user saves a calibration, trying to save it again SHALL do nothing. The exception is when saving fails: what they entered stays, and they can save it again.

#### Scenario: Saving twice in a row counts once

- **WHEN** the user saves a calibration of Bench Press, and tries to save it again before the first save is done
- **THEN** it's saved once, and the user ends up where they would after saving once

#### Scenario: A failed save can be tried again

- **WHEN** saving 12 reps of Bench Press at 135 lbs fails, and the user saves again without changing anything
- **THEN** Bench Press is calibrated at 12 reps and 135 lbs
