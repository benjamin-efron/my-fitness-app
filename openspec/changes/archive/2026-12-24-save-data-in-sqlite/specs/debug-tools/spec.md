# Spec Delta

## MODIFIED Requirements

### Requirement: Clearing everything leaves nothing behind

The user SHALL be able to clear everything the app has saved at once, including leftovers that don't belong to any of the kinds listed. This works even when none of it can be read, and the app can save new data straight away.

#### Scenario: The app is as it was when first installed

- **WHEN** the user clears everything
- **THEN** nothing is calibrated, and there's no program, gym or workout

#### Scenario: Clearing everything fixes data from an older version

- **WHEN** the program was saved by an older version and no longer fits, and the user clears everything
- **THEN** a new program can be saved and is still there afterwards
