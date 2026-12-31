# Spec Delta

## ADDED Requirements

### Requirement: Clearing everything removes all that's recorded, and signs nobody out

The user SHALL be able to clear everything they've recorded in the app at once, including leftovers that don't belong to any of the kinds listed. This works even when none of it can be read, and the app can save new data straight away. Whoever is signed in stays signed in (see `sign-in`).

#### Scenario: Nothing recorded is left

- **WHEN** Sam is signed in and clears everything
- **THEN** nothing is calibrated, there's no program, gym or workout, and he's still signed in

#### Scenario: Clearing everything fixes data from an older version

- **WHEN** the program was saved by an older version and no longer fits, and the user clears everything
- **THEN** a new program can be saved and is still there afterwards

## REMOVED Requirements

### Requirement: Clearing everything leaves nothing behind

**Reason**: The app now also keeps a sign-in, which clearing everything leaves alone, so its title and one scenario would no longer be true.

**Migration**: "Clearing everything removes all that's recorded, and signs nobody out" replaces it, and keeps the rest of what it promised.
