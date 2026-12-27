## MODIFIED Requirements

### Requirement: Home screen entry to My Gym

The home screen (`/`) SHALL show a "My Gym" link, below the Program Builder link and above the Debug tools link (see `debug-tools`), that navigates to `/gym`.

#### Scenario: Opening My Gym

- **WHEN** the user taps "My Gym" on the home screen
- **THEN** the app navigates to `/gym`

#### Scenario: Where the My Gym link sits

- **WHEN** the home screen is shown
- **THEN** "My Gym" comes directly before "Debug tools", the last link
