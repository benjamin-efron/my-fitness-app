## REMOVED Requirements

### Requirement: Any day with exercises can be started

**Reason**: Light and big weeks are removed, so the days are always the program's. It's replaced by "Any of the program's days with exercises can be started".

**Migration**: None.

## ADDED Requirements

### Requirement: Any of the program's days with exercises can be started

The user SHALL be able to start a workout of any of the program's days with exercises on it, after seeing each day's exercises and sets.

#### Scenario: A day with no exercises can't be started

- **WHEN** the program has exercises on Day 1 and none on Day 2
- **THEN** Day 1 can be started and Day 2 can't

#### Scenario: With no days to pick, the way to fix it is offered

- **WHEN** there is no program, or it isn't split into days yet
- **THEN** the user is told what's missing and led to where they can fix it
