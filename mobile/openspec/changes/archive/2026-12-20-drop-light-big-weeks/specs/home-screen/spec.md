## REMOVED Requirements

### Requirement: When a day is done

**Reason**: Light weeks are removed, so the rule no longer needs its exception for them. It's replaced by "A day is done once a workout of it is finished this week".

**Migration**: None.

## ADDED Requirements

### Requirement: A day is done once a workout of it is finished this week

A day SHALL be done once a workout with its day number that started this week is finished, with weeks as `history` counts them.

#### Scenario: A workout from last week doesn't count

- **WHEN** Day 1 was finished last Sunday, and nothing has been finished since
- **THEN** home says Day 1 is next
