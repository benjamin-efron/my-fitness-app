## MODIFIED Requirements

### Requirement: A damaged calibration never gets in the way

A saved calibration that can't be read SHALL count as not calibrated everywhere in the app, and calibrating the exercise again replaces it. Every other exercise and calibration keeps working.

#### Scenario: One damaged calibration doesn't affect another

- **WHEN** Squat's calibration can't be read and Bench Press's can
- **THEN** Squat is listed wherever exercises that aren't calibrated are, and only Bench Press shows as calibrated
