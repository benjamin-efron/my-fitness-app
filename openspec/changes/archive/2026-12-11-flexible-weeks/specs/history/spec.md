## MODIFIED Requirements

### Requirement: Home screen entry to History

The home screen (`/`) SHALL show a "History" link, directly below "Start workout" and above the This week, Exercise Calibration, Program Builder and My Gym links, that navigates to `/history`.

#### Scenario: Opening History

- **WHEN** the user taps "History" on the home screen
- **THEN** the app navigates to `/history`

#### Scenario: Where the link sits

- **WHEN** the home screen is shown
- **THEN** its links read "Start workout", "History", "This week", "Start Exercise Calibration", "Program Builder" and "My Gym", in that order
