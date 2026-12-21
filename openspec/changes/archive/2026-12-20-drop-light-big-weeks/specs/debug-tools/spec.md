## REMOVED Requirements

### Requirement: Each kind of data shows what's saved

**Reason**: Light and big weeks are removed, so this week's week is no longer a kind of data. It's replaced by "What's saved can be seen for each kind of data".

**Migration**: None. A week saved before this change stays in storage, unread, until everything is cleared.

## ADDED Requirements

### Requirement: What's saved can be seen for each kind of data

The debug tools SHALL say what's saved for each of these: the unfinished workout, workout history, calibration, the program, and My Gym.

#### Scenario: Calibration shows how many exercises are calibrated

- **WHEN** two exercises are calibrated and nothing else is saved
- **THEN** calibration shows 2 exercises, and the rest show nothing saved and can't be cleared

#### Scenario: Data the app can't read can still be cleared

- **WHEN** the saved program is damaged
- **THEN** the program shows as saved but unreadable, and clearing it works
