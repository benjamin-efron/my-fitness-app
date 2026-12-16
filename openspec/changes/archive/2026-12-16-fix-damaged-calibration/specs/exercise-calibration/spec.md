## ADDED Requirements

### Requirement: Damaged calibrations

A saved calibration that can't be read SHALL count as not calibrated, everywhere calibrations are used. It never stops the calibration list or the Program Builder's exercise picker from showing every exercise. Calibrating the exercise again replaces it.

#### Scenario: One damaged calibration

- **WHEN** one exercise's saved calibration can't be read and another's can
- **THEN** both lists show every exercise, with only the readable one marked calibrated

#### Scenario: Calibrating over a damaged one

- **WHEN** the user calibrates an exercise whose saved calibration can't be read
- **THEN** it shows as calibrated with the new values
